import React, { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_MOTIVATIONS } from '../data/motivationData';
import { INITIAL_STUDY_MATERIALS, TEST_1_ALL_QUESTIONS, TEST_1_EXAMS } from '../data/test1Questions';
import { loadCompletedAttempts, saveCompletedAttempt } from '../lib/examEngine';
import {
  getAuthRedirectUrl,
  mapAuthCallbackError,
  parseAuthCallbackParams,
} from '../lib/authCallback';
import {
  adminResetStudentPasswordApi,
  continueStudentByName,
  loginStudentByUsername,
  registerStudentByUsername,
} from '../lib/studentNameAuth';
import { getSupabaseConfigDiagnostic, isSupabaseConfigured, supabase } from '../lib/supabase';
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
  login: (email: string, password: string, expectedRole?: UserRole) => Promise<{ ok: boolean; error?: string; unverifiedEmail?: string }>;
  continueWithName: (fullName: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithUsername: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerWithUsername: (params: { fullName: string; username: string; password: string; acceptedPolicies: boolean }) => Promise<{ ok: boolean; message: string }>;
  resetStudentPasswordByAdmin: (studentId: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  register: (params: { fullName?: string; email: string; password: string; acceptedPolicies: boolean }) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: (email: string) => Promise<{ ok: boolean; message: string }>;
  processAuthCallback: () => Promise<{ ok: boolean; title: string; message: string; canResend?: boolean; type?: string | null; emailVerified?: boolean }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; message: string }>;
  sendAdminReauthOtp: () => Promise<{ ok: boolean; message: string }>;
  updateAdminPasswordWithOtp: (otp: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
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

function createLocalStudentProfile(): StudentAcademicProfile {
  const saved = readJson<Partial<StudentAcademicProfile> | null>(STORAGE_KEYS.PROFILE, null);
  return sanitizeUnauthorizedDefaults({
    ...DEFAULT_STUDENT_PROFILE,
    ...(saved || {}),
    studentId: saved?.studentId || 'local-student',
    fullName: saved?.fullName || 'NET/JRF Aspirant',
    role: 'student',
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<StudentAcademicProfile | null>(() => createLocalStudentProfile());
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(isSupabaseConfigured && supabase));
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

    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    const hydrateUser = async (uid: string, email: string) => {
      const dbProfile = await fetchStudentProfileFromDB(uid);
      const verifiedRole: UserRole = dbProfile?.role === 'admin' ? 'admin' : 'student';
      const profile: StudentAcademicProfile = sanitizeUnauthorizedDefaults({
        ...DEFAULT_STUDENT_PROFILE,
        ...(dbProfile || {}),
        studentId: uid,
        email,
        role: verifiedRole,
      });
      if (mounted) {
        setUser(profile);
        setAuthLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data.session?.user;
      if (sessionUser) {
        void hydrateUser(sessionUser.id, sessionUser.email || '');
      } else if (mounted) {
        setUser(createLocalStudentProfile());
        setAuthLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
      }
      if (session?.user) {
        void hydrateUser(session.user.id, session.user.email || '');
      } else if (mounted) {
        setUser(createLocalStudentProfile());
        setAuthLoading(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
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

  const login = async (
    email: string,
    password: string,
    expectedRole?: UserRole
  ): Promise<{ ok: boolean; error?: string; unverifiedEmail?: string }> => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'कृपया अपना ईमेल और पासवर्ड दर्ज करें (Please enter email and password).' };
    }

    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        error: getSupabaseConfigDiagnostic() || 'Authentication service is not configured. Please configure Supabase Auth.',
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      const msg = error?.message || 'Invalid email or password.';
      const isUnverified = /email not confirmed/i.test(msg);
      return {
        ok: false,
        error: isUnverified
          ? 'Your email is not verified yet. Please check your Gmail and click the verification link, or resend the email below.'
          : msg,
        ...(isUnverified ? { unverifiedEmail: cleanEmail } : {}),
      };
    }

    const dbProfile = await fetchStudentProfileFromDB(data.user.id);
    const verifiedRole: UserRole = dbProfile?.role === 'admin' ? 'admin' : 'student';

    if (expectedRole === 'admin' && verifiedRole !== 'admin') {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'Access Denied: This account does not have Administrator privileges.',
      };
    }

    if (dbProfile && (dbProfile.isActive === false || dbProfile.approvalStatus === 'deactivated')) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'This account is deactivated. Please contact the administrator.',
      };
    }

    const profile: StudentAcademicProfile = sanitizeUnauthorizedDefaults({
      ...DEFAULT_STUDENT_PROFILE,
      ...(dbProfile || {}),
      studentId: data.user.id,
      email: data.user.email || cleanEmail,
      role: verifiedRole,
    });

    setUser(profile);
    void logAuditEvent(profile.studentId, 'USER_LOGIN', 'auth', profile.studentId, {
      role: verifiedRole,
    });
    return { ok: true };
  };

  const register = async (params: {
    fullName?: string;
    email: string;
    password: string;
    acceptedPolicies: boolean;
  }): Promise<{ ok: boolean; message: string }> => {
    if (!params.acceptedPolicies) {
      return {
        ok: false,
        message: 'Please accept the Privacy Policy and Terms & Conditions to create an account.',
      };
    }
    if (params.password.length < 8) {
      return {
        ok: false,
        message: 'Password must be at least 8 characters long.',
      };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
      };
    }

    const redirectTo = getAuthRedirectUrl('/auth/callback');
    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        emailRedirectTo: redirectTo,
        data: { full_name: params.fullName?.trim() || '' },
      },
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return {
        ok: false,
        message: 'An account with this email already exists. Please sign in or reset your password.',
      };
    }

    return {
      ok: true,
      message: 'Verification email sent. Please check your Gmail.',
    };
  };

  const resendVerificationEmail = async (email: string): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      return { ok: false, message: 'Please enter your registered Gmail/email address.' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
      };
    }
    const redirectTo = getAuthRedirectUrl('/auth/callback');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: true,
      message: 'Verification email resent. Please check your Gmail inbox or spam folder.',
    };
  };

  const processAuthCallback = async (): Promise<{
    ok: boolean;
    title: string;
    message: string;
    canResend?: boolean;
    type?: string | null;
    emailVerified?: boolean;
  }> => {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        title: 'Configuration Error',
        message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.',
        canResend: false,
      };
    }

    const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

    if (parsed.error || parsed.errorCode) {
      const mapped = mapAuthCallbackError(parsed.errorCode, parsed.errorDescription);
      return { ok: false, ...mapped, type: parsed.type };
    }

    try {
      if (parsed.code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
        if (error || !data.user) {
          const mapped = mapAuthCallbackError(error?.code, error?.message);
          return { ok: false, ...mapped, type: parsed.type };
        }
        const verified = Boolean(data.user.email_confirmed_at);
        if (parsed.type === 'recovery') {
          setIsRecoveryMode(true);
          return {
            ok: true,
            title: 'Password Recovery Ready',
            message: 'Please set your new password.',
            type: 'recovery',
            emailVerified: verified,
          };
        }
        if (!verified) {
          return {
            ok: false,
            title: 'Email Not Yet Verified',
            message: 'Your email address is not confirmed yet. Please check your Gmail or resend the link.',
            canResend: true,
          };
        }
        return {
          ok: true,
          title: 'Email Verified Successfully',
          message: 'Your Gmail is verified and your student session is ready. Redirecting to Student Dashboard...',
          type: parsed.type || 'signup',
          emailVerified: true,
        };
      }

      if (parsed.tokenHash && parsed.type) {
        const otpType =
          parsed.type === 'recovery'
            ? 'recovery'
            : parsed.type === 'email_change'
            ? 'email_change'
            : 'signup';
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: parsed.tokenHash,
          type: otpType,
        });
        if (error || !data.user) {
          const mapped = mapAuthCallbackError(error?.code, error?.message);
          return { ok: false, ...mapped, type: parsed.type };
        }
        if (otpType === 'recovery') {
          setIsRecoveryMode(true);
          return {
            ok: true,
            title: 'Password Recovery Ready',
            message: 'Please set your new password.',
            type: 'recovery',
            emailVerified: Boolean(data.user.email_confirmed_at),
          };
        }
        return {
          ok: true,
          title: 'Email Verified Successfully',
          message: 'Your Gmail is verified. Redirecting to Student Dashboard...',
          type: otpType,
          emailVerified: Boolean(data.user.email_confirmed_at),
        };
      }

      if (parsed.accessToken && parsed.refreshToken) {
        const { data, error } = await supabase.auth.setSession({
          access_token: parsed.accessToken,
          refresh_token: parsed.refreshToken,
        });
        if (error || !data.user) {
          const mapped = mapAuthCallbackError(error?.code, error?.message);
          return { ok: false, ...mapped, type: parsed.type };
        }
        if (parsed.type === 'recovery') {
          setIsRecoveryMode(true);
          return {
            ok: true,
            title: 'Password Recovery Ready',
            message: 'Please set your new password.',
            type: 'recovery',
            emailVerified: Boolean(data.user.email_confirmed_at),
          };
        }
        return {
          ok: true,
          title: 'Email Verified Successfully',
          message: 'Your Gmail is verified. Redirecting to Student Dashboard...',
          type: parsed.type || 'signup',
          emailVerified: Boolean(data.user.email_confirmed_at),
        };
      }

      const { data } = await supabase.auth.getSession();
      if (data.session?.user && data.session.user.email_confirmed_at) {
        return {
          ok: true,
          title: 'Email Already Verified',
          message: 'Your email is already verified. Redirecting to Student Dashboard...',
          emailVerified: true,
        };
      }

      return {
        ok: false,
        title: 'Invalid Verification Link',
        message: 'No valid verification token was found in this URL. Please use the link from your Gmail or resend verification.',
        canResend: true,
      };
    } catch {
      return {
        ok: false,
        title: 'Network Error',
        message: 'Could not reach Supabase Auth to verify your link. Please check your internet connection and retry.',
        canResend: true,
      };
    }
  };

  const requestPasswordReset = async (email: string): Promise<{ ok: boolean; message: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.' };
    }
    const redirectTo = getAuthRedirectUrl('/reset-password');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: true,
      message: 'Password recovery link sent! Please check your registered Gmail inbox.',
    };
  };

  const updatePassword = async (newPassword: string): Promise<{ ok: boolean; message: string }> => {
    if (newPassword.length < 8) {
      return { ok: false, message: 'New password must be at least 8 characters long.' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, message: error.message };
    }
    setIsRecoveryMode(false);
    return { ok: true, message: 'Password updated successfully! You can now sign in with your new password.' };
  };

  const continueWithName = async (fullName: string): Promise<{ ok: boolean; error?: string }> => {
    return continueStudentByName(fullName);
  };

  const loginWithUsername = async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
    return loginStudentByUsername({ username, password });
  };

  const registerWithUsername = async (params: {
    fullName: string;
    username: string;
    password: string;
    acceptedPolicies: boolean;
  }): Promise<{ ok: boolean; message: string }> => {
    return registerStudentByUsername(params);
  };

  const resetStudentPasswordByAdmin = async (
    studentId: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (user?.role !== 'admin') return { ok: false, error: 'Unauthorized' };
    return adminResetStudentPasswordApi(studentId, newPassword);
  };

  const sendAdminReauthOtp = async (): Promise<{ ok: boolean; message: string }> => {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.' };
    }
    const { error } = await supabase.auth.reauthenticate();
    if (error) {
      return { ok: false, message: error.message };
    }
    if (user?.studentId) {
      void logAuditEvent(user.studentId, 'ADMIN_OTP_REQUESTED', 'auth', user.studentId, {});
    }
    return { ok: true, message: 'OTP sent to your owner Gmail! Enter the 6-digit OTP below.' };
  };

  const updateAdminPasswordWithOtp = async (otp: string, newPassword: string): Promise<{ ok: boolean; message: string }> => {
    if (newPassword.length < 8) {
      return { ok: false, message: 'New admin password must be at least 8 characters long.' };
    }
    if (!otp.trim()) {
      return { ok: false, message: 'Please enter the Gmail OTP.' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, message: getSupabaseConfigDiagnostic() || 'Authentication service is not configured.' };
    }
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
      nonce: otp.trim(),
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    await supabase.auth.signOut({ scope: 'others' });
    if (user?.studentId) {
      void logAuditEvent(user.studentId, 'ADMIN_PASSWORD_CHANGED_VIA_OTP', 'auth', user.studentId, {});
    }
    return { ok: true, message: 'Admin password updated securely via Gmail OTP! Other sessions revoked.' };
  };

  const logout = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setUser(createLocalStudentProfile());
    setIsRecoveryMode(false);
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
        login,
        continueWithName,
        loginWithUsername,
        registerWithUsername,
        resetStudentPasswordByAdmin,
        register,
        resendVerificationEmail,
        processAuthCallback,
        requestPasswordReset,
        updatePassword,
        sendAdminReauthOtp,
        updateAdminPasswordWithOtp,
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
