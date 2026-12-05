import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_MOTIVATIONS } from '../data/motivationData';
import { INITIAL_STUDY_MATERIALS, TEST_1_ALL_QUESTIONS, TEST_1_EXAMS } from '../data/test1Questions';
import { loadCompletedAttempts, saveCompletedAttempt } from '../lib/examEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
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
  studentId: 'student-001',
  fullName: '',
  email: 'student@netjrf.academy',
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

const DEFAULT_ADMIN_PROFILE: StudentAcademicProfile = {
  ...DEFAULT_STUDENT_PROFILE,
  studentId: 'admin-001',
  fullName: 'Academy Administrator',
  email: 'admin@netjrf.academy',
  role: 'admin',
};

interface AppContextValue {
  user: StudentAcademicProfile | null;
  isAuthenticated: boolean;
  isOnline: boolean;
  supabaseReady: boolean;
  registrationMode: 'invite_only' | 'admin_approval';
  setRegistrationMode: (mode: 'invite_only' | 'admin_approval') => void;
  managedStudents: StudentAcademicProfile[];
  toggleStudentActive: (studentId: string) => void;
  approveStudent: (studentId: string) => void;
  rejectStudent: (studentId: string) => void;
  login: (email: string, password: string, roleHint?: UserRole) => Promise<{ ok: boolean; error?: string }>;
  register: (params: { fullName: string; email: string; password: string; inviteCode?: string }) => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<StudentAcademicProfile>) => void;
  attempts: ExamAttemptRecord[];
  recordAttempt: (attempt: ExamAttemptRecord) => void;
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
  SESSION_USER: 'netjrf_session_user',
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
  const [user, setUser] = useState<StudentAcademicProfile | null>(() => {
    const saved = readJson<StudentAcademicProfile | null>(STORAGE_KEYS.SESSION_USER, null);
    return saved ? sanitizeUnauthorizedDefaults(saved) : null;
  });
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [registrationMode, setRegistrationModeState] = useState<'invite_only' | 'admin_approval'>(() =>
    readJson(STORAGE_KEYS.REG_MODE, 'invite_only')
  );
  const [managedStudents, setManagedStudents] = useState<StudentAcademicProfile[]>(() =>
    readJson(STORAGE_KEYS.STUDENTS, [DEFAULT_STUDENT_PROFILE]).map(sanitizeUnauthorizedDefaults)
  );
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(() =>
    user ? loadCompletedAttempts(user.studentId) : []
  );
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
    readJson(STORAGE_KEYS.TASKS, [
      {
        id: 'task-init-1',
        studentId: 'student-001',
        paperType: 'paper_1',
        unitNumber: 1,
        title: 'Paper 1: शिक्षण के स्तर (Memory, Understanding, Reflective) नोट्स पढ़ें',
        scheduledDate: new Date().toISOString().slice(0, 10),
        estimatedMinutes: 45,
        isCompleted: false,
      },
      {
        id: 'task-init-2',
        studentId: 'student-001',
        paperType: 'paper_2',
        unitNumber: 1,
        title: 'Paper 2: जॉन रॉल्स (Justice as Fairness) और बर्लिन की स्वतंत्रता का अभ्यास करें',
        scheduledDate: new Date().toISOString().slice(0, 10),
        estimatedMinutes: 60,
        isCompleted: false,
      },
    ])
  );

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
    if (user) {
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

  const login = async (
    email: string,
    password: string,
    roleHint?: UserRole
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!email.trim() || !password.trim()) {
      return { ok: false, error: 'कृपया ईमेल और पासवर्ड दर्ज करें (Please enter email and password).' };
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.user) {
        const dbProfile = await fetchStudentProfileFromDB(data.user.id);
        const role: UserRole = dbProfile?.role || (roleHint === 'admin' ? 'admin' : 'student');
        if (roleHint === 'admin' && role !== 'admin') {
          await supabase.auth.signOut();
          return { ok: false, error: 'Access denied: Administrator role required in database.' };
        }
        const profile: StudentAcademicProfile = {
          ...(role === 'admin' ? DEFAULT_ADMIN_PROFILE : DEFAULT_STUDENT_PROFILE),
          ...(dbProfile || {}),
          studentId: data.user.id,
          email: data.user.email || email,
          role,
        };
        setUser(profile);
        localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(profile));
        void logAuditEvent(profile.studentId, 'USER_LOGIN', 'auth', profile.studentId);
        return { ok: true };
      }
      // If Supabase is configured and login failed, return explicit error
      if (error && !error.message.toLowerCase().includes('fetch')) {
        return { ok: false, error: error.message };
      }
    }

    // Local Sandbox Auth fallback
    const isAdmin = roleHint === 'admin';
    if (isAdmin) {
      setUser({ ...DEFAULT_ADMIN_PROFILE, email });
      localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify({ ...DEFAULT_ADMIN_PROFILE, email }));
      return { ok: true };
    }

    const found = managedStudents.find((s) => s.email.toLowerCase() === email.toLowerCase());
    if (found && (!found.isActive || found.approvalStatus === 'deactivated')) {
      return { ok: false, error: 'यह खाता निष्क्रिय है। कृपया व्यवस्थापक (Admin) से संपर्क करें।' };
    }
    const studentProfile = sanitizeUnauthorizedDefaults(
      found || readJson<StudentAcademicProfile>(STORAGE_KEYS.PROFILE, DEFAULT_STUDENT_PROFILE)
    );
    const loggedIn = { ...studentProfile, email };
    setUser(loggedIn);
    localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(loggedIn));
    return { ok: true };
  };

  const register = async (params: {
    fullName: string;
    email: string;
    password: string;
    inviteCode?: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (registrationMode === 'invite_only' && params.inviteCode?.trim() !== 'NETJRF2026') {
      return {
        ok: false,
        message: 'पंजीकरण वर्तमान में केवल आमंत्रण (Invite-Only) द्वारा है। वैध आमंत्रण कोड आवश्यक है।',
      };
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: { data: { full_name: params.fullName } },
      });
      if (error) return { ok: false, message: error.message };
      return {
        ok: true,
        message: 'खाता बनाया गया। कृपया अपने ईमेल की पुष्टि करें या एडमिन स्वीकृति की प्रतीक्षा करें।',
      };
    }

    const newStudent: StudentAcademicProfile = {
      ...DEFAULT_STUDENT_PROFILE,
      studentId: `student-${Date.now()}`,
      fullName: params.fullName,
      email: params.email,
      isActive: registrationMode === 'invite_only',
      approvalStatus: registrationMode === 'invite_only' ? 'approved' : 'pending',
    };
    const updated = [...managedStudents, newStudent];
    setManagedStudents(updated);
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(updated));

    return {
      ok: true,
      message:
        registrationMode === 'admin_approval'
          ? 'पंजीकरण अनुरोध भेजा गया। एडमिन अनुमोदन के बाद आप लॉगिन कर सकेंगे।'
          : 'पंजीकरण सफल! अब आप लॉगिन कर सकते हैं।',
    };
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
  };

  const updateProfile = (patch: Partial<StudentAcademicProfile>) => {
    if (!user) return;
    const updated = { ...user, ...patch };
    setUser(updated);
    localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(updated));
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated));
    void syncStudentProfileToDB(updated);
    setManagedStudents((prev) => {
      const next = prev.map((s) => (s.studentId === updated.studentId ? updated : s));
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const toggleStudentActive = (studentId: string) => {
    setManagedStudents((prev) => {
      const next = prev.map((s) =>
        s.studentId === studentId
          ? {
              ...s,
              isActive: !s.isActive,
              approvalStatus: (!s.isActive ? 'approved' : 'deactivated') as 'approved' | 'deactivated',
            }
          : s
      );
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const approveStudent = (studentId: string) => {
    setManagedStudents((prev) => {
      const next = prev.map((s) =>
        s.studentId === studentId ? { ...s, isActive: true, approvalStatus: 'approved' as const } : s
      );
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(next));
      return next;
    });
  };

  const rejectStudent = (studentId: string) => {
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
    });
  };

  const mergedQuestions: ExamQuestion[] = [...TEST_1_ALL_QUESTIONS, ...customQuestions]
    .filter((q) => !deletedQuestionIds.includes(q.id))
    .map((q) => (editedQuestions[q.id] ? { ...q, ...editedQuestions[q.id] } : q));

  const addQuestions = (newQs: ExamQuestion[]) => {
    setCustomQuestions((prev) => {
      const next = [...prev, ...newQs];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_QS, JSON.stringify(next));
      return next;
    });
  };

  const updateQuestion = (questionId: string, patch: Partial<ExamQuestion>) => {
    setEditedQuestions((prev) => {
      const next = { ...prev, [questionId]: { ...(prev[questionId] || {}), ...patch } };
      localStorage.setItem(STORAGE_KEYS.EDITED_QS, JSON.stringify(next));
      return next;
    });
  };

  const deleteQuestion = (questionId: string) => {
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
    setCustomExams((prev) => {
      const next = [...prev, exam];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_EXAMS, JSON.stringify(next));
      return next;
    });
  };

  const updateExam = (examId: string, patch: Partial<ExamConfig>) => {
    setEditedExams((prev) => {
      const next = { ...prev, [examId]: { ...(prev[examId] || {}), ...patch } };
      localStorage.setItem(STORAGE_KEYS.EDITED_EXAMS, JSON.stringify(next));
      return next;
    });
  };

  const addStudyMaterial = (mat: StudyMaterial) => {
    setStudyMaterials((prev) => {
      const next = [mat, ...prev];
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
    void syncStudyMaterialToDB(mat);
  };

  const updateStudyMaterial = (id: string, patch: Partial<StudyMaterial>) => {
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
    setStudyMaterials((prev) => {
      const target = prev.find((m) => m.id === id);
      if (target) void deleteStudyMaterialFromDB(id, target.storagePath);
      const next = prev.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(next));
      return next;
    });
  };

  const toggleArchiveMaterial = (id: string) => {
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
    setVideos((prev) => {
      const next = [video, ...prev];
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(next));
      return next;
    });
    void syncVideoResourceToDB(video);
  };

  const updateVideo = (id: string, patch: Partial<VideoResource>) => {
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
    setVideos((prev) => {
      const next = prev.filter((v) => v.id !== id);
      localStorage.setItem(STORAGE_KEYS.VIDEOS, JSON.stringify(next));
      return next;
    });
    void deleteVideoResourceFromDB(id);
  };

  const addMotivation = (mot: DailyMotivation) => {
    setMotivations((prev) => {
      const next = [mot, ...prev];
      localStorage.setItem(STORAGE_KEYS.MOTIVATIONS, JSON.stringify(next));
      return next;
    });
    void syncMotivationToDB(mot);
  };

  const deleteMotivation = (id: string) => {
    setMotivations((prev) => {
      const next = prev.filter((m) => m.id !== id);
      localStorage.setItem(STORAGE_KEYS.MOTIVATIONS, JSON.stringify(next));
      return next;
    });
  };

  const togglePublishMotivation = (id: string) => {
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
        isAuthenticated: Boolean(user),
        isOnline,
        supabaseReady: isSupabaseConfigured,
        registrationMode,
        setRegistrationMode,
        managedStudents,
        toggleStudentActive,
        approveStudent,
        rejectStudent,
        login,
        register,
        logout,
        updateProfile,
        attempts,
        recordAttempt,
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
        studyTasks: studyTasks.filter((t) => !user || t.studentId === user.studentId || t.studentId === 'student-001'),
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
