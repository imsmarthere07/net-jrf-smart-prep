export type PaperType = 'paper_1' | 'paper_2';
export type UserRole = 'student' | 'admin';
export type PreferredLanguage = 'hi' | 'en' | 'hinglish';
export type QuestionType =
  | 'mcq'
  | 'assertion_reason'
  | 'statement'
  | 'match'
  | 'chronological'
  | 'comprehension'
  | 'numerical'
  | 'diagram';

export type QuestionStatus =
  | 'not_visited'
  | 'not_answered'
  | 'answered'
  | 'marked_review'
  | 'answered_marked';

export type ExamMode = 'paper_1_practice' | 'paper_2_practice' | 'full_combined' | 'unit_mock';

export interface StudentAcademicProfile {
  studentId: string;
  fullName: string;
  email: string;
  college: string;
  university: string;
  graduationDegree: string;
  graduationYear: number;
  graduationPercentage: number;
  pgDegree: string;
  pgSession: string;
  targetExam: string;
  targetGoal: 'JRF' | 'NET' | 'Both';
  preferredLanguage: PreferredLanguage;
  preferredLanguages: string[];
  learningStyle: string;
  dailyStudyTargetMinutes: number;
  isActive: boolean;
  approvalStatus: 'pending' | 'approved' | 'deactivated';
  role: UserRole;
}

export interface SyllabusTopic {
  id: string;
  unitId: string;
  titleEn: string;
  titleHi: string;
  subtopics: string[];
  keyConceptsHi: string;
  keyConceptsEn: string;
  completed?: boolean;
}

export interface SyllabusUnit {
  id: string;
  paperType: PaperType;
  unitNumber: number;
  titleEn: string;
  titleHi: string;
  overviewHi: string;
  overviewEn: string;
  topics: SyllabusTopic[];
}

export interface QuestionOption {
  label: 'A' | 'B' | 'C' | 'D';
  textHi: string;
  textEn?: string;
}

export interface ExamQuestion {
  id: string;
  questionNumber: number;
  paperType: PaperType;
  unitNumber: number;
  unitTitleHi: string;
  questionType: QuestionType;
  questionTextHi: string;
  questionTextEn?: string;
  passageText?: string;
  tableData?: {
    title: string;
    headers: string[];
    rows: string[][];
  };
  options: QuestionOption[];
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanationHi: string;
  explanationEn?: string;
  sourcePage: number;
  isAdminApproved: boolean;
  isPublished: boolean;
}

export interface ExamConfig {
  id: string;
  title: string;
  mode: ExamMode;
  totalQuestions: number;
  totalMarks: number;
  marksPerQuestion: number;
  negativeMarks: number;
  durationMinutes: number;
  proctoringEnabled: boolean;
  questionStart: number;
  questionEnd: number;
  isPublished: boolean;
}

export interface QuestionTimeLog {
  questionId: string;
  firstOpenedAt: string | null;
  activeSeconds: number;
  modificationCount: number;
  lastUpdatedAt: string;
}

export interface StudentResponseRecord {
  questionId: string;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  status: QuestionStatus;
}

export type ProctoringEventType =
  | 'visibility_hidden'
  | 'tab_switch'
  | 'fullscreen_exit'
  | 'camera_lost'
  | 'no_face'
  | 'multiple_faces'
  | 'network_offline'
  | 'network_restored';

export interface ProctoringEvent {
  id: string;
  attemptId: string;
  studentId: string;
  eventType: ProctoringEventType;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface ExamAttemptRecord {
  id: string;
  examId: string;
  examTitle: string;
  mode: ExamMode;
  studentId: string;
  startedAt: string;
  serverDeadlineAt: string;
  submittedAt: string | null;
  status: 'in_progress' | 'submitted' | 'auto_submitted';
  proctoringConsentAt: string | null;
  responses: Record<string, StudentResponseRecord>;
  timeLogs: Record<string, QuestionTimeLog>;
  proctoringEvents: ProctoringEvent[];
  obtainedMarks: number;
  totalMarks: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPct: number;
  activeTimeSeconds: number;
}

export interface StudyMaterial {
  id: string;
  paperType: PaperType;
  unitNumber: number;
  topicTitle: string;
  title: string;
  description: string;
  contentHi: string;
  contentEn?: string;
  storagePath?: string;
  publishDate: string;
  isArchived: boolean;
  bookmarked?: boolean;
  completed?: boolean;
}

export interface StudyTask {
  id: string;
  studentId: string;
  paperType: PaperType;
  unitNumber: number;
  title: string;
  scheduledDate: string;
  estimatedMinutes: number;
  isCompleted: boolean;
  completedAt?: string;
}
