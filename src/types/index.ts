export type PaperType = 'paper_1' | 'paper_2';
export type UserRole = 'student' | 'admin';
export type PreferredLanguage = 'hi' | 'en' | 'hinglish';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type QuestionLanguage = 'hi' | 'en' | 'both';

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

export type MaterialCategory =
  | 'Paper 1 notes'
  | 'Political Science Paper 2 notes'
  | 'Unit-wise notes'
  | 'Topic-wise notes'
  | 'Previous-year question papers'
  | 'Model papers'
  | 'Revision notes'
  | 'Current affairs material'
  | 'Practice worksheets';

export type VideoCategory =
  | 'Political Theory'
  | 'Political Thought — Western'
  | 'Political Thought — Indian'
  | 'Indian Government and Politics'
  | 'Comparative Political Analysis'
  | 'International Relations'
  | "India's Foreign Policy"
  | 'Political Institutions'
  | 'Public Administration'
  | 'Governance and Public Policy'
  | 'Research Methodology'
  | 'Political Processes'
  | 'Constitutional and Political Developments'
  | 'Important Political Thinkers'
  | 'Previous Year Questions'
  | 'PYQ Analysis'
  | 'Unit-wise Revision'
  | 'Full-Length Mock Test Discussions'
  | 'Paper 1 Teaching Aptitude'
  | 'Paper 1 Research Aptitude'
  | 'Paper 1 Communication'
  | 'Paper 1 ICT'
  | 'Paper 1 Higher Education';

export type MotivationVideoCategory =
  | 'Exam Motivation'
  | 'Political Science Academic Motivation'
  | 'Study Motivation Videos';

export interface StudentAcademicProfile {
  studentId: string;
  fullName: string;
  email: string;
  college: string;
  university: string;
  graduationDegree: string;
  graduationYear: number | null;
  graduationPercentage: number | null;
  pgDegree: string;
  pgSession: string;
  class12Stream: string;
  class12Percentage: number | null;
  class10Percentage: number | null;
  subject: string;
  targetExam: string;
  targetGoal: 'JRF' | 'NET' | 'Both';
  preferredLanguage: PreferredLanguage;
  preferredLanguages: string[];
  learningStyle: string;
  dailyStudyTargetMinutes: number;
  motivationalRemindersEnabled: boolean;
  islamicRemindersEnabled: boolean;
  examTargetDate: string;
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
  topicTitle?: string;
  difficulty?: DifficultyLevel;
  language?: QuestionLanguage;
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
  paperType?: PaperType | 'both';
  unitNumbers?: number[];
  selectedQuestionIds?: string[];
  totalQuestions: number;
  totalMarks: number;
  marksPerQuestion: number;
  negativeMarks: number;
  durationMinutes: number;
  proctoringEnabled: boolean;
  questionStart: number;
  questionEnd: number;
  scheduledAt?: string;
  isPublished: boolean;
  isArchived?: boolean;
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
  | 'browser_background'
  | 'window_blur'
  | 'window_focus'
  | 'fullscreen_enter'
  | 'fullscreen_exit'
  | 'camera_lost'
  | 'camera_permission_denied'
  | 'no_face'
  | 'face_left_frame'
  | 'face_repeatedly_missing'
  | 'multiple_faces'
  | 'head_pose_change'
  | 'possible_phone_detected'
  | 'audio_activity'
  | 'mic_unavailable'
  | 'network_offline'
  | 'network_restored'
  | 'page_reload'
  | 'page_navigation'
  | 'page_restored'
  | 'duplicate_session_detected';

export type RiskLevel = 'Normal' | 'Needs Review' | 'High Suspicion';

export type AdminInterpretationCategory =
  | 'No unusual activity recorded.'
  | 'Some unusual activity recorded.'
  | 'Repeated unusual activity — manual review suggested.';

export interface ProctoringEvent {
  id: string;
  clientEventId?: string;
  attemptId: string;
  studentId: string;
  examId?: string;
  currentQuestionId?: string | null;
  questionNumber?: number | null;
  eventType: ProctoringEventType;
  eventTimestamp?: string;
  endedAt?: string | null;
  durationSeconds?: number | null;
  warningShown?: boolean;
  warningCount?: number;
  detectionConfidence?: number | null;
  eventMetadata?: Record<string, unknown>;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface ProctoringWarningEntry {
  id: string;
  eventType: ProctoringEventType;
  message: string;
  questionNumber?: number | null;
  timestamp: string;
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
  riskLevel?: RiskLevel;
  adminReviewDecision?: 'pending' | 'cleared' | 'flagged';
  adminReviewNote?: string;
}

export interface StudyMaterial {
  id: string;
  paperType: PaperType;
  unitNumber: number;
  topicTitle: string;
  category?: MaterialCategory;
  language?: 'Hindi' | 'English' | 'Both';
  title: string;
  description: string;
  contentHi: string;
  contentEn?: string;
  fileName?: string;
  storagePath?: string;
  publishDate: string;
  isPublished?: boolean;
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

export interface VideoResource {
  id: string;
  videoId: string;
  youtubeUrl: string;
  title: string;
  channelName: string;
  durationText?: string;
  category: VideoCategory;
  paperType: PaperType;
  unitNumber: number;
  topicTitle: string;
  language: 'Hindi' | 'English' | 'Both';
  relevanceNote: string;
  playlistName?: string;
  isMotivationVideo?: boolean;
  motivationCategory?: MotivationVideoCategory;
  isRecommended: boolean;
  isFeatured: boolean;
  isPublished: boolean;
  createdAt: string;
}

export interface DailyMotivation {
  id: string;
  messageHi: string;
  messageEn: string;
  category: 'discipline' | 'consistency' | 'patience' | 'islamic_friendly';
  isIslamicFriendly: boolean;
  verifiedReference?: string;
  publishDate: string;
  isPublished: boolean;
}
