import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_MOTIVATIONS } from '../data/motivationData';
import { INITIAL_STUDY_MATERIALS, TEST_1_ALL_QUESTIONS, TEST_1_EXAMS } from '../data/test1Questions';
import { loadCompletedAttempts, saveCompletedAttempt } from '../lib/examEngine';
import {
  callCodeAuthApi,
  getStoredSessionToken,
  setStoredSessionToken,
} from '../lib/codeAuth';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured } from '../lib/supabase';
import {
  deleteStudyMaterialFromDB,
  deleteVideoResourceFromDB,
  fetchStudentProfileFromDB,
  logAuditEvent,
  syncExamAttemptToDB,
  syncMotivationToDB,
  syncStudentProfileToDB,
  syncStudyMaterialToDB,
  syncStudyTaskToDB,
  syncVideoResourceToDB,
} from '../lib/supabaseService';
import { INITIAL_VIDEO_RESOURCES } from '../lib/youtube';
import {
  DailyMotivation,
  ExamAttemptRecord,
  ExamConfig,
  ExamQuestion,
  StudentAcademicProfile,
  StudyMaterial,
  StudyTask,
  UserRole,
  VideoResource,
} from '../types';

export const DEFAULT_STUDENT_PROFILE: StudentAcademicProfile = {
  studentId: '',
  fullName: '',
  email: '',
  college: '',
  university: '',
  graduationDegree: '',
  graduationYear: null,
  graduationPercentage: null,
  pgDegree: '',
  pgSession: '',
  class12Stream: '',
  class12Percentage: null,
  class10Percentage: null,
  subject: 'Political Science',
  targetExam: 'UGC NET/JRF',
  targetGoal: 'JRF',
  preferredLanguage: 'hi',
  preferredLanguages: ['Hindi', 'English', 'Hinglish'],
  learningStyle: 'Conceptual explanations and MCQ practice',
  dailyStudyTargetMinutes: 180,
  motivationalRemindersEnabled: true,
  islamicRemindersEnabled: true,
  examTargetDate: '2026-06-15',
  isActive: true,
  approvalStatus: 'approved',
  role: 'student',
};

interface AppContextValue {
  user: StudentAcademicProfile | null;
  authLoading: boolean;
  isAuthenticated: boolean;
  isRecoveryMode: boolean;
  isOnline: boolean;
  supabaseReady: boolean;
  registrationMode: 'invite_only' | 'admin_approval';
  setRegistrationMode: (mode: 'invite_only' | 'admin_approval') => void;
  managedStudents: StudentAcademicProfile[];
  toggleStudentActive: (studentId: string) => void;
  approveStudent: (studentId: string) => void;
  rejectStudent: (studentId: string) => void;
  createStudentAccount: (fullName: string) => Promise<{ ok: boolean; studentId?: string; accessCode?: string; error?: string }>;
  resetStudentAccessCode: (studentId: string) => Promise<{ ok: boolean; accessCode?: string; error?: string }>;
  refreshManagedStudents: () => Promise<void>;
  loginWithStudentCode: (accessCode: string, studentId?: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithAdminSecret: (adminSecret: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<StudentAcademicProfile>) => void;
  attempts: ExamAttemptRecord[];
  recordAttempt: (attempt: ExamAttemptRecord) => void;
  updateAttemptReviewDecision: (attemptId: string, decision: 'pending' | 'cleared' | 'flagged', note?: string) => void;
  questions: ExamQuestion[];
  addQuestions: (newQs: ExamQuestion[]) => void;
  updateQuestion: (questionId: string, patch: Partial<ExamQuestion>) => void;
  deleteQuestion: (questionId: string) => void;
  approveQuestionAnswer: (questionId: string, correctOption: 'A' | 'B' | 'C' | 'D', explanationHi: string) => void;
  publishQuestion: (questionId: string, published: boolean) => void;
  exams: ExamConfig[];
  addExam: (exam: ExamConfig) => void;
  updateExam: (examId: string, patch: Partial<ExamConfig>) => void;
  studyMaterials: StudyMaterial[];
  addStudyMaterial: (mat: StudyMaterial) => void;
  updateStudyMaterial: (id: string, patch: Partial<StudyMaterial>) => void;
  deleteStudyMaterial: (id: string) => void;
  toggleArchiveMaterial: (id: string) => void;
  bookmarkedMaterialIds: string[];
  completedMaterialIds: string[];
  toggleBookmarkMaterial: (id: string) => void;
  toggleCompleteMaterial: (id: string) => void;
  completedTopicIds: string[];
  toggleTopicComplete: (topicId: string) => void;
  studyTasks: StudyTask[];
  addStudyTask: (task: Omit<StudyTask, 'id' | 'studentId'>) => void;
  toggleStudyTask: (taskId: string) => void;
  videos: VideoResource[];
  addVideo: (video: VideoResource) => void;
  updateVideo: (id: string, patch: Partial<VideoResource>) => void;
  deleteVideo: (id: string) => void;
  motivations: DailyMotivation[];
  addMotivation: (mot: DailyMotivation) => void;
  deleteMotivation: (id: string) => void;
  togglePublishMotivation: (id: string) => void;
  examTargetDate: string;
  setExamTargetDate: (date: string) => void;
  exportStudentData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEYS = {
  PROFILE: 'netjrf_student_profile',
  STUDENTS: 'netjrf_managed_students',
  REG_MODE: 'netjrf_reg_mode',
  TOPICS: 'netjrf_completed_topics',
  BOOKMARKS: 'netjrf_bookmarks',
  COMPLETED_MATS: 'netjrf_completed_materials',
  TASKS: 'netjrf_study_tasks',
  CUSTOM_QS: 'netjrf_custom_questions',
  EDITED_QS: 'netjrf_edited_questions',
  DELETED_QS: 'netjrf_deleted_questions',
  CUSTOM_EXAMS: 'netjrf_custom_exams',
  EDITED_EXAMS: 'netjrf_edited_exams',
  MATERIALS: 'netjrf_study_materials',
  VIDEOS: 'netjrf_youtube_videos',
  MOTIVATIONS: 'netjrf_daily_motivations',
  EXAM_DATE: 'netjrf_exam_target_date',
};

function sanitizeUnauthorizedDefaults(profile: StudentAcademicProfile): StudentAcademicProfile {
  const p = { ...profile };
  if (p.college === 'M.D.D.M College, Muzaffarpur') p.college = '';
  if (p.university === 'BRABU') p.university = '';
  if (p.graduationDegree === 'B.A. Political Science' && p.graduationPercentage === 58.4) {
    p.graduationDegree = '';
    p.graduationYear = null;
    p.graduationPercentage = null;
  }
  if (p.pgDegree === 'M.A. Political Science' && p.pgSession === '2024–2026') {
    p.pgDegree = '';
    p.pgSession = '';
  }
  if (p.class12Stream === 'Science' && p.class12Percentage === 76.2) {
    p.class12Stream = '';
    p.class12Percentage = null;
  }
  if (p.class10Percentage === 71.2) {
    p.class10Percentage = null;
  }
  if (!p.subject) p.subject = 'Political Science';
  return p;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StudentAcademicProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getStoredSessionToken()));
  const [isRecoveryMode, setIsRecoveryMode] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [registrationMode, setRegistrationModeState] = useState<'invite_only' | 'admin_approval'>(() =>
    readJson(STORAGE_KEYS.REG_MODE, 'invite_only')
  );
  const [managedStudents, setManagedStudents] = useState<StudentAcademicProfile[]>(() =>
    readJson<StudentAcademicProfile[]>(STORAGE_KEYS.STUDENTS, []).map(sanitizeUnauthorizedDefaults)
  );
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>([]);
  const [customQuestions, setCustomQuestions] = useState<ExamQuestion[]>(() =>
    readJson(STORAGE_KEYS.CUSTOM_QS, [])
  );
  const [editedQuestions, setEditedQuestions] = useState<Record<string, Partial<ExamQuestion>>>(() =>
    readJson(STORAGE_KEYS.EDITED_QS, {})
  );
  const [deletedQuestionIds, setDeletedQuestionIds] = useState<string[]>(() =>
    readJson(STORAGE_KEYS.DELETED_QS, [])
  );
  const [customExams, setCustomExams] = useState<ExamConfig[]>(() =>
    readJson(STORAGE_KEYS.CUSTOM_EXAMS, [])
  );
  const [editedExams, setEditedExams] = useState<Record<string, Partial<ExamConfig>>>(() =>
    readJson(STORAGE_KEYS.EDITED_EXAMS, {})
  );
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() =>
    readJson(STORAGE_KEYS.MATERIALS, INITIAL_STUDY_MATERIALS)
  );
  const [bookmarkedMaterialIds, setBookmarkedMaterialIds] = useState<string[]>(() =>
    readJson(STORAGE_KEYS.BOOKMARKS, [])
  );
  const [completedMaterialIds, setCompletedMaterialIds] = useState<string[]>(() =>
    readJson(STORAGE_KEYS.COMPLETED_MATS, [])
  );
  const [completedTopicIds, setCompletedTopicIds] = useState<string[]>(() =>
    readJson(STORAGE_KEYS.TOPICS, [])
  );
  const [videos, setVideos] = useState<VideoResource[]>(() =>
    readJson(STORAGE_KEYS.VIDEOS, INITIAL_VIDEO_RESOURCES)
  );
  const [motivations, setMotivations] = useState<DailyMotivation[]>(() =>
    readJson(STORAGE_KEYS.MOTIVATIONS, INITIAL_MOTIVATIONS)
  );
  const [examTargetDate, setExamTargetDateState] = useState<string>(() =>
    readJson(STORAGE_KEYS.EXAM_DATE, '2026-06-15')
  );
  const [studyTasks, setStudyTasks] = useState<StudyTask[]>(() =>
    readJson(STORAGE_KEYS.TASKS, [])
  );

  // Hydrate authenticated user strictly from Supabase Auth session (never localStorage or hardcoded defaults)
  useEffect(() => {
    try {
      localStorage.removeItem('netjrf_session_user');
    } catch {
      // ignore
    }

    const token = getStoredSessionToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    callCodeAuthApi('verify_session', { token }).then(async (res) => {
      if (!mounted) return;
      if (!res.ok || !res.subjectId) {
        setStoredSessionToken(null);
        setUser(null);
        setAuthLoading(false);
        return;
      }

      const dbProfile = res.role === 'student' ? await fetchStudentProfileFromDB(res.subjectId) : null;
      const verifiedRole: UserRole = res.role === 'admin' ? 'admin' : 'student';
      const profile: StudentAcademicProfile = sanitizeUnauthorizedDefaults({
        ...DEFAULT_STUDENT_PROFILE,
        ...(dbProfile || {}),
        studentId: res.subjectId,
        fullName: dbProfile?.fullName || res.fullName || '',
        email: '',
        role: verifiedRole,
      });
      if (mounted) {
        setUser(profile);
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (user?.studentId) {
      setAttempts(loadCompletedAttempts(user.studentId));
    } else {
      setAttempts([]);
    }
  }, [user?.studentId]);

  const setRegistrationMode = (mode: 'invite_only' | 'admin_approval') => {
    setRegistrationModeState(mode);
    localStorage.setItem(STORAGE_KEYS.REG_MODE, JSON.stringify(mode));
  };

  const setExamTargetDate = (date: string) => {
    setExamTargetDateState(date);
    localStorage.setItem(STORAGE_KEYS.EXAM_DATE, JSON.stringify(date));
  };

  const loginWithStudentCode = async (
    accessCode: string,
    studentId?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const cleanCode = accessCode.trim().toUpperCase();
    const cleanId = studentId?.trim().toUpperCase() || '';
    if (!cleanCode) {
      return { ok: false, error: 'Please enter your assigned access code.' };
    }
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
      };
    }

    const res = await callCodeAuthApi('student_login', {
      accessCode: cleanCode,
      ...(cleanId ? { studentId: cleanId } : {}),
    });

    if (!res.ok || !res.token || !res.subjectId) {
      return { ok: false, error: res.error || 'Invalid access code or account unavailable.' };
    }

    setStoredSessionToken(res.token);
    const dbProfile = await fetchStudentProfileFromDB(res.subjectId);
    const profile: StudentAcademicProfile = sanitizeUnauthorizedDefaults({
      ...DEFAULT_STUDENT_PROFILE,
      ...(dbProfile || {}),
      studentId: res.subjectId,
      fullName: dbProfile?.fullName || res.fullName || '',
      email: '',
      role: 'student',
    });

    setUser(profile);
    void logAuditEvent(profile.studentId, 'STUDENT_CODE_LOGIN', 'auth', profile.studentId, {});
    return { ok: true };
  };

  const loginWithAdminSecret = async (adminSecret: string): Promise<{ ok: boolean; error?: string }> => {
    if (!adminSecret.trim()) {
      return { ok: false, error: 'Please enter the owner administrator secret.' };
    }
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
      };
    }

    const res = await callCodeAuthApi('admin_login', { adminSecret });
    if (!res.ok || !res.token || res.role !== 'admin') {
      return { ok: false, error: res.error || 'Invalid administrator credentials.' };
    }

    setStoredSessionToken(res.token);
    const adminProfile: StudentAcademicProfile = {
      ...DEFAULT_STUDENT_PROFILE,
      studentId: res.subjectId || 'owner-admin',
      fullName: res.fullName || 'Academy Owner',
      email: '',
      role: 'admin',
    };
    setUser(adminProfile);
    return { ok: true };
  };

  const logout = async () => {
    const token = getStoredSessionToken();
    if (token && isSupabaseConfigured) {
      await callCodeAuthApi('logout', { token }, token);
    }
    setStoredSessionToken(null);
    setUser(null);
    setIsRecoveryMode(false);
  };

  const refreshManagedStudents = async () => {
    if (user?.role !== 'admin') return;
    const token = getStoredSessionToken();
    if (!token) return;
    const res = await callCodeAuthApi('admin_list_students', {}, token);
    if (res.ok && res.students) {
      const mapped: StudentAcademicProfile[] = res.students.map((s) => ({
        ...DEFAULT_STUDENT_PROFILE,
        studentId: s.student_id,
        fullName: s.full_name,
        isActive: s.is_active,
        approvalStatus: s.is_active ? 'approved' : 'deactivated',
        role: 'student',
      }));
      setManagedStudents(mapped);
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(mapped));
    }
  };

  const createStudentAccount = async (
    fullName: string
  ): Promise<{ ok: boolean; studentId?: string; accessCode?: string; error?: string }> => {
    if (user?.role !== 'admin') return { ok: false, error: 'Unauthorized' };
    const token = getStoredSessionToken();
    if (!token) return { ok: false, error: 'Missing admin session.' };

    const res = await callCodeAuthApi('admin_create_student', { fullName: fullName.trim() }, token);
    if (!res.ok || !res.studentId || !res.accessCode) {
      return { ok: false, error: res.error || 'Failed to create student account.' };
    }

    const created: StudentAcademicProfile = {
      ...DEFAULT_STUDENT_PROFILE,
      studentId: res.studentId,
      fullName: fullName.trim(),
      isActive: true,
      approvalStatus: 'approved',
      role: 'student',
    };
    setManagedStudents((prev) => {
      const next = [created, ...prev.filter((s) => s.studentId !== created.studentId)];
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
    return { ok: true, studentId: res.studentId, accessCode: res.accessCode };
  };

  const resetStudentAccessCode = async (
    studentId: string
  ): Promise<{ ok: boolean; accessCode?: string; error?: string }> => {
    if (user?.role !== 'admin') return { ok: false, error: 'Unauthorized' };
    const token = getStoredSessionToken();
    if (!token) return { ok: false, error: 'Missing admin session.' };
    const res = await callCodeAuthApi('admin_reset_student_code', { studentId }, token);
    if (!res.ok || !res.accessCode) {
      return { ok: false, error: res.error || 'Failed to reset access code.' };
    }
    return { ok: true, accessCode: res.accessCode };
  };

  const updateProfile = (patch: Partial<StudentAcademicProfile>) => {
    if (!user) return;
    // Never allow client-side role self-promotion
    const { role: _ignoredRole, ...safePatch } = patch;
    const updated = { ...user, ...safePatch };
    setUser(updated);
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated));
    void syncStudentProfileToDB(updated);
    setManagedStudents((prev) => {
      const next = prev.map((s) => (s.studentId === updated.studentId ? updated : s));
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const toggleStudentActive = (studentId: string) => {
    if (user?.role !== 'admin') return;
    let nextActive = false;
    setManagedStudents((prev) => {
      const next = prev.map((s) => {
        if (s.studentId !== studentId) return s;
        nextActive = !s.isActive;
        return {
          ...s,
          isActive: nextActive,
          approvalStatus: (nextActive ? 'approved' : 'deactivated') as 'approved' | 'deactivated',
        };
      });
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
    const token = getStoredSessionToken();
    if (token && isSupabaseConfigured) {
      void callCodeAuthApi('admin_toggle_student_status', { studentId, isActive: nextActive }, token);
    }
  };

  const approveStudent = (studentId: string) => {
    if (user?.role !== 'admin') return;
    setManagedStudents((prev) => {
      const next = prev.map((s) =>
        s.studentId === studentId ? { ...s, isActive: true, approvalStatus: 'approved' as const } : s
      );
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const rejectStudent = (studentId: string) => {
    if (user?.role !== 'admin') return;
    setManagedStudents((prev) => {
      const next = prev.map((s) =>
        s.studentId === studentId ? { ...s, isActive: false, approvalStatus: 'deactivated' as const } : s
      );
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const recordAttempt = (attempt: ExamAttemptRecord) => {
    saveCompletedAttempt(attempt);
    setAttempts((prev) => [attempt, ...prev.filter((a) => a.id !== attempt.id)]);
    void syncExamAttemptToDB(attempt);
    void logAuditEvent(attempt.studentId, 'EXAM_SUBMITTED', 'exam_attempts', attempt.id, {
      obtainedMarks: attempt.obtainedMarks,
      totalMarks: attempt.totalMarks,
      riskLevel: attempt.riskLevel,
    });
  };

  const updateAttemptReviewDecision = (
    attemptId: string,
    decision: 'pending' | 'cleared' | 'flagged',
    note?: string
  ) => {
    if (user?.role !== 'admin') return;
    setAttempts((prev) =>
      prev.map((a) => {
        if (a.id !== attemptId) return a;
        const updated = { ...a, adminReviewDecision: decision, adminReviewNote: note };
        saveCompletedAttempt(updated);
        return updated;
      })
    );
  };

  const mergedQuestions: ExamQuestion[] = [...TEST_1_ALL_QUESTIONS, ...customQuestions]
    .filter((q) => !deletedQuestionIds.includes(q.id))
    .map((q) => (editedQuestions[q.id] ? { ...q, ...editedQuestions[q.id] } : q));

  const addQuestions = (newQs: ExamQuestion[]) => {
    if (user?.role !== 'admin') return;
    setCustomQuestions((prev) => {
      const next = [...prev, ...newQs];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_QS, JSON.stringify(next));
      return next;
    });
  };

  const updateQuestion = (questionId: string, patch: Partial<ExamQuestion>) => {
    if (user?.role !== 'admin') return;
    setEditedQuestions((prev) => {
      const next = { ...prev, [questionId]: { ...(prev[questionId] || {}), ...patch } };
      localStorage.setItem(STORAGE_KEYS.EDITED_QS, JSON.stringify(next));
      return next;
    });
  };

  const deleteQuestion = (questionId: string) => {
    if (user?.role !== 'admin') return;
    setDeletedQuestionIds((prev) => {
      const next = [...prev, questionId];
      localStorage.setItem(STORAGE_KEYS.DELETED_QS, JSON.stringify(next));
      return next;
    });
  };

  const approveQuestionAnswer = (
    questionId: string,
    correctOption: 'A' | 'B' | 'C' | 'D',
    explanationHi: string
  ) => {
    updateQuestion(questionId, { correctOption, explanationHi, isAdminApproved: true });
  };

  const publishQuestion = (questionId: string, published: boolean) => {
    updateQuestion(questionId, { isPublished: published });
  };

  const mergedExams: ExamConfig[] = [...TEST_1_EXAMS, ...customExams].map((e) =>
    editedExams[e.id] ? { ...e, ...editedExams[e.id] } : e
  );

  const addExam = (exam: ExamConfig) => {
    if (user?.role !== 'admin') return;
    setCustomExams((prev) => {
      const next = [...prev, exam];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_EXAMS, JSON.stringify(next));
      return next;
    });
  };

  const updateExam = (examId: string, patch: Partial<ExamConfig>) => {
    if (user?.role !== 'admin') return;
    setEditedExams((prev) => {
      const next = { ...prev, [examId]: { ...(prev[examId] || {}), ...patch } };
      localStorage.setItem(STORAGE_KEYS.EDITED_EXAMS, JSON.stringify(next));
      return next;
    });
  };

  const addStudyMaterial = (mat: StudyMaterial) => {
    if (user?.role !== 'admin') return;
    setStudyMaterials((prev) => {
      const next = [mat, ...prev];
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
    void syncStudyMaterialToDB(mat);
  };

  const updateStudyMaterial = (id: string, patch: Partial<StudyMaterial>) => {
    if (user?.role !== 'admin') return;
    setStudyMaterials((prev) => {
      const next = prev.map((m) => {
        if (m.id !== id) return m;
        const updated = { ...m, ...patch };
        void syncStudyMaterialToDB(updated);
        return updated;
      });
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
  };

  const deleteStudyMaterial = (id: string) => {
    if (user?.role !== 'admin') return;
    setStudyMaterials((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target) void deleteStudyMaterialFromDB(id, target.storagePath);
      const next = prev.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
  };

  const toggleArchiveMaterial = (id: string) => {
    if (user?.role !== 'admin') return;
    setStudyMaterials((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, isArchived: !m.isArchived } : m));
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
  };

  const toggleBookmarkMaterial = (id: string) => {
    setBookmarkedMaterialIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(next));
      return next;
    });
  };

  const toggleCompleteMaterial = (id: string) => {
    setCompletedMaterialIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(STORAGE_KEYS.COMPLETED_MATS, JSON.stringify(next));
      return next;
    });
  };

  const toggleTopicComplete = (topicId: string) => {
    setCompletedTopicIds((prev) => {
      const next = prev.includes(topicId) ? prev.filter((x) => x !== topicId) : [...prev, topicId];
      localStorage.setItem(STORAGE_KEYS.TOPICS, JSON.stringify(next));
      return next;
    });
  };

  const addStudyTask = (task: Omit<StudyTask, 'id' | 'studentId'>) => {
    if (!user) return;
    const newTask: StudyTask = {
      ...task,
      id: `task-${Date.now()}`,
      studentId: user.studentId,
    };
    setStudyTasks((prev) => {
      const next = [newTask, ...prev];
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(next));
      return next;
    });
    void syncStudyTaskToDB(newTask);
  };

  const toggleStudyTask = (taskId: string) => {
    setStudyTasks((prev) => {
      const next = prev.map((t) => {
        if (t.id !== taskId) return t;
        const updated = {
          ...t,
          isCompleted: !t.isCompleted,
          completedAt: !t.isCompleted ? new Date().toISOString() : undefined,
        };
        void syncStudyTaskToDB(updated);
        return updated;
      });
      localStorage.setItem(STORAGE_KEYS.TASKS, JSON.stringify(next));
      return next;
    });
  };

  const addVideo = (video: VideoResource) => {
    if (user?.role !== 'admin') return;
    setVideos((prev) => {
      const next = [video, ...prev];
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(next));
      return next;
    });
    void syncVideoResourceToDB(video);
  };

  const updateVideo = (id: string, patch: Partial<VideoResource>) => {
    if (user?.role !== 'admin') return;
    setVideos((prev) => {
      const next = prev.map((v) => {
        if (v.id !== id) return v;
        const updated = { ...v, ...patch };
        void syncVideoResourceToDB(updated);
        return updated;
      });
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(next));
      return next;
    });
  };

  const deleteVideo = (id: string) => {
    if (user?.role !== 'admin') return;
    setVideos((prev) => {
      const next = prev.filter((v) => v.id !== id);
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(next));
      return next;
    });
    void deleteVideoResourceFromDB(id);
  };

  const addMotivation = (mot: DailyMotivation) => {
    if (user?.role !== 'admin') return;
    setMotivations((prev) => {
      const next = [mot, ...prev];
      localStorage.setItem(STORAGE_KEYS.MOTIVATIONS, JSON.stringify(next));
      return next;
    });
    void syncMotivationToDB(mot);
  };

  const deleteMotivation = (id: string) => {
    if (user?.role !== 'admin') return;
    setMotivations((prev) => {
      const next = prev.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MOTIVATIONS, JSON.stringify(next));
      return next;
    });
  };

  const togglePublishMotivation = (id: string) => {
    if (user?.role !== 'admin') return;
    setMotivations((prev) => {
      const next = prev.map((m) => {
        if (m.id !== id) return m;
        const updated = { ...m, isPublished: !m.isPublished };
        void syncMotivationToDB(updated);
        return updated;
      });
      localStorage.setItem(STORAGE_KEYS.MOTIVATIONS, JSON.stringify(next));
      return next;
    });
  };

  const exportStudentData = () => {
    if (!user) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: user,
      attempts,
      completedTopicIds,
      bookmarkedMaterialIds,
      studyTasks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netjrf-academy-export-${user.studentId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        isAuthenticated: Boolean(user),
        isRecoveryMode,
        isOnline,
        supabaseReady: isSupabaseConfigured,
        registrationMode,
        setRegistrationMode,
        managedStudents,
        toggleStudentActive,
        approveStudent,
        rejectStudent,
        createStudentAccount,
        resetStudentAccessCode,
        refreshManagedStudents,
        loginWithStudentCode,
        loginWithAdminSecret,
        logout,
        updateProfile,
        attempts,
        recordAttempt,
        updateAttemptReviewDecision,
        questions: mergedQuestions,
        addQuestions,
        updateQuestion,
        deleteQuestion,
        approveQuestionAnswer,
        publishQuestion,
        exams: mergedExams,
        addExam,
        updateExam,
        studyMaterials,
        addStudyMaterial,
        updateStudyMaterial,
        deleteStudyMaterial,
        toggleArchiveMaterial,
        bookmarkedMaterialIds,
        completedMaterialIds,
        toggleBookmarkMaterial,
        toggleCompleteMaterial,
        completedTopicIds,
        toggleTopicComplete,
        studyTasks: studyTasks.filter((t) => !user || t.studentId === user.studentId),
        addStudyTask,
        toggleStudyTask,
        videos,
        addVideo,
        updateVideo,
        deleteVideo,
        motivations,
        addMotivation,
        deleteMotivation,
        togglePublishMotivation,
        examTargetDate,
        setExamTargetDate,
        exportStudentData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
