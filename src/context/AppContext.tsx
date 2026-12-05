import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_STUDY_MATERIALS, TEST_1_ALL_QUESTIONS, TEST_1_EXAMS } from '../data/test1Questions';
import { loadCompletedAttempts, saveCompletedAttempt } from '../lib/examEngine';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchStudentProfileFromDB,
  logAuditEvent,
  syncExamAttemptToDB,
  syncStudentProfileToDB,
  syncStudyMaterialToDB,
  syncStudyTaskToDB,
} from '../lib/supabaseService';
import {
  ExamAttemptRecord,
  ExamConfig,
  ExamQuestion,
  StudentAcademicProfile,
  StudyMaterial,
  StudyTask,
  UserRole,
} from '../types';

const DEFAULT_STUDENT_PROFILE: StudentAcademicProfile = {
  studentId: 'student-001',
  fullName: '',
  email: 'student@netjrf.academy',
  college: 'M.D.D.M College, Muzaffarpur',
  university: 'BRABU',
  graduationDegree: 'B.A. Political Science',
  graduationYear: 2024,
  graduationPercentage: 58.4,
  pgDegree: 'M.A. Political Science',
  pgSession: '2024–2026',
  targetExam: 'UGC NET/JRF',
  targetGoal: 'JRF',
  preferredLanguage: 'hi',
  preferredLanguages: ['Hindi', 'English', 'Hinglish'],
  learningStyle: 'Simple explanations, conceptual clarity, factual accuracy and difficult MCQ practice',
  dailyStudyTargetMinutes: 180,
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
  login: (email: string, password: string, roleHint?: UserRole) => Promise<{ ok: boolean; error?: string }>;
  register: (params: { fullName: string; email: string; password: string; inviteCode?: string }) => Promise<{ ok: boolean; message: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<StudentAcademicProfile>) => void;
  attempts: ExamAttemptRecord[];
  recordAttempt: (attempt: ExamAttemptRecord) => void;
  questions: ExamQuestion[];
  addQuestions: (newQs: ExamQuestion[]) => void;
  approveQuestionAnswer: (questionId: string, correctOption: 'A' | 'B' | 'C' | 'D', explanationHi: string) => void;
  publishQuestion: (questionId: string, published: boolean) => void;
  exams: ExamConfig[];
  addExam: (exam: ExamConfig) => void;
  studyMaterials: StudyMaterial[];
  addStudyMaterial: (mat: StudyMaterial) => void;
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
  CUSTOM_EXAMS: 'netjrf_custom_exams',
  MATERIALS: 'netjrf_study_materials',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StudentAcademicProfile | null>(() =>
    readJson<StudentAcademicProfile | null>(STORAGE_KEYS.SESSION_USER, null)
  );
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [registrationMode, setRegistrationModeState] = useState<'invite_only' | 'admin_approval'>(() =>
    readJson(STORAGE_KEYS.REG_MODE, 'invite_only')
  );
  const [managedStudents, setManagedStudents] = useState<StudentAcademicProfile[]>(() =>
    readJson(STORAGE_KEYS.STUDENTS, [DEFAULT_STUDENT_PROFILE])
  );
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(() =>
    user ? loadCompletedAttempts(user.studentId) : []
  );
  const [customQuestions, setCustomQuestions] = useState<ExamQuestion[]>(() =>
    readJson(STORAGE_KEYS.CUSTOM_QS, [])
  );
  const [customExams, setCustomExams] = useState<ExamConfig[]>(() =>
    readJson(STORAGE_KEYS.CUSTOM_EXAMS, [])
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
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Authentication failed.' };
      }
      const dbProfile = await fetchStudentProfileFromDB(data.user.id);
      const role: UserRole =
        dbProfile?.role || (email.toLowerCase().includes('admin') ? 'admin' : 'student');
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

    // Local Sandbox Auth
    const isAdmin = roleHint === 'admin' || email.toLowerCase().includes('admin');
    if (isAdmin) {
      setUser(DEFAULT_ADMIN_PROFILE);
      localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(DEFAULT_ADMIN_PROFILE));
      return { ok: true };
    }

    const found = managedStudents.find((s) => s.email.toLowerCase() === email.toLowerCase());
    if (found && (!found.isActive || found.approvalStatus === 'deactivated')) {
      return { ok: false, error: 'यह खाता निष्क्रिय है। कृपया व्यवस्थापक (Admin) से संपर्क करें।' };
    }
    const studentProfile = found || readJson<StudentAcademicProfile>(STORAGE_KEYS.PROFILE, DEFAULT_STUDENT_PROFILE);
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

  const recordAttempt = (attempt: ExamAttemptRecord) => {
    saveCompletedAttempt(attempt);
    setAttempts((prev) => [attempt, ...prev.filter((a) => a.id !== attempt.id)]);
    void syncExamAttemptToDB(attempt);
    void logAuditEvent(attempt.studentId, 'EXAM_SUBMITTED', 'exam_attempts', attempt.id, {
      obtainedMarks: attempt.obtainedMarks,
      totalMarks: attempt.totalMarks,
    });
  };

  const addQuestions = (newQs: ExamQuestion[]) => {
    setCustomQuestions((prev) => {
      const next = [...prev, ...newQs];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_QS, JSON.stringify(next));
      return next;
    });
  };

  const approveQuestionAnswer = (
    questionId: string,
    correctOption: 'A' | 'B' | 'C' | 'D',
    explanationHi: string
  ) => {
    setCustomQuestions((prev) => {
      const next = prev.map((q) =>
        q.id === questionId ? { ...q, correctOption, explanationHi, isAdminApproved: true } : q
      );
      localStorage.setItem(STORAGE_KEYS.CUSTOM_QS, JSON.stringify(next));
      return next;
    });
  };

  const publishQuestion = (questionId: string, published: boolean) => {
    setCustomQuestions((prev) => {
      const next = prev.map((q) => (q.id === questionId ? { ...q, isPublished: published } : q));
      localStorage.setItem(STORAGE_KEYS.CUSTOM_QS, JSON.stringify(next));
      return next;
    });
  };

  const addExam = (exam: ExamConfig) => {
    setCustomExams((prev) => {
      const next = [...prev, exam];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_EXAMS, JSON.stringify(next));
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
        login,
        register,
        logout,
        updateProfile,
        attempts,
        recordAttempt,
        questions: [...TEST_1_ALL_QUESTIONS, ...customQuestions],
        addQuestions,
        approveQuestionAnswer,
        publishQuestion,
        exams: [...TEST_1_EXAMS, ...customExams],
        addExam,
        studyMaterials,
        addStudyMaterial,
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
