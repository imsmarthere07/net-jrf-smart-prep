import {
  ExamAttemptRecord,
  ExamQuestion,
  PaperType,
  QuestionTimeLog,
  StudentResponseRecord,
} from '../types';

export interface UnitBreakdownItem {
  paperType: PaperType;
  unitNumber: number;
  unitTitleHi: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  accuracyPct: number;
  avgTimeSeconds: number;
  isWeak: boolean;
}

export interface ExamScoreResult {
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  accuracyPct: number;
  totalActiveSeconds: number;
  avgQuestionSeconds: number;
}

export function computeExamScore(
  questions: ExamQuestion[],
  responses: Record<string, StudentResponseRecord>,
  timeLogs: Record<string, QuestionTimeLog>,
  marksPerQuestion = 2,
  negativeMarks = 0
): ExamScoreResult {
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let obtainedMarks = 0;
  let totalActiveSeconds = 0;

  for (const q of questions) {
    const resp = responses[q.id];
    const log = timeLogs[q.id];
    if (log) {
      totalActiveSeconds += log.activeSeconds;
    }

    if (!resp || !resp.selectedOption) {
      unattemptedCount += 1;
      continue;
    }

    if (!q.isAdminApproved) {
      // Do not score unapproved questions
      continue;
    }

    if (resp.selectedOption === q.correctOption) {
      correctCount += 1;
      obtainedMarks += marksPerQuestion;
    } else {
      incorrectCount += 1;
      obtainedMarks -= negativeMarks;
    }
  }

  const totalMarks = questions.length * marksPerQuestion;
  const attempted = correctCount + incorrectCount;
  const accuracyPct = attempted > 0 ? Math.round((correctCount / attempted) * 1000) / 10 : 0;
  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;
  const avgQuestionSeconds =
    questions.length > 0 ? Math.round((totalActiveSeconds / questions.length) * 10) / 10 : 0;

  return {
    obtainedMarks: Math.max(0, obtainedMarks),
    totalMarks,
    percentage,
    correctCount,
    incorrectCount,
    unattemptedCount,
    accuracyPct,
    totalActiveSeconds,
    avgQuestionSeconds,
  };
}

export function computeUnitBreakdown(
  questions: ExamQuestion[],
  responses: Record<string, StudentResponseRecord>,
  timeLogs: Record<string, QuestionTimeLog>
): UnitBreakdownItem[] {
  const map = new Map<
    string,
    {
      paperType: PaperType;
      unitNumber: number;
      unitTitleHi: string;
      totalQuestions: number;
      attempted: number;
      correct: number;
      incorrect: number;
      unattempted: number;
      totalSeconds: number;
    }
  >();

  for (const q of questions) {
    const key = `${q.paperType}-${q.unitNumber}`;
    if (!map.has(key)) {
      map.set(key, {
        paperType: q.paperType,
        unitNumber: q.unitNumber,
        unitTitleHi: q.unitTitleHi,
        totalQuestions: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unattempted: 0,
        totalSeconds: 0,
      });
    }
    const bucket = map.get(key)!;
    bucket.totalQuestions += 1;
    bucket.totalSeconds += timeLogs[q.id]?.activeSeconds || 0;

    const resp = responses[q.id];
    if (!resp || !resp.selectedOption) {
      bucket.unattempted += 1;
    } else {
      bucket.attempted += 1;
      if (q.isAdminApproved && resp.selectedOption === q.correctOption) {
        bucket.correct += 1;
      } else if (q.isAdminApproved) {
        bucket.incorrect += 1;
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) =>
      a.paperType === b.paperType
        ? a.unitNumber - b.unitNumber
        : a.paperType.localeCompare(b.paperType)
    )
    .map((b) => {
      const accuracyPct = b.attempted > 0 ? Math.round((b.correct / b.attempted) * 1000) / 10 : 0;
      const avgTimeSeconds =
        b.totalQuestions > 0 ? Math.round((b.totalSeconds / b.totalQuestions) * 10) / 10 : 0;
      return {
        ...b,
        accuracyPct,
        avgTimeSeconds,
        isWeak: b.attempted > 0 && accuracyPct < 60,
      };
    });
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const ATTEMPTS_KEY_PREFIX = 'netjrf_attempts_';
const ACTIVE_ATTEMPT_PREFIX = 'netjrf_active_attempt_';

export function saveActiveAttemptLocally(attempt: ExamAttemptRecord): void {
  try {
    localStorage.setItem(`${ACTIVE_ATTEMPT_PREFIX}${attempt.examId}`, JSON.stringify(attempt));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveAttemptLocally(examId: string): ExamAttemptRecord | null {
  try {
    const raw = localStorage.getItem(`${ACTIVE_ATTEMPT_PREFIX}${examId}`);
    return raw ? (JSON.parse(raw) as ExamAttemptRecord) : null;
  } catch {
    return null;
  }
}

export function clearActiveAttemptLocally(examId: string): void {
  try {
    localStorage.removeItem(`${ACTIVE_ATTEMPT_PREFIX}${examId}`);
  } catch {
    // ignore
  }
}

export function saveCompletedAttempt(attempt: ExamAttemptRecord): void {
  try {
    const key = `${ATTEMPTS_KEY_PREFIX}${attempt.studentId}`;
    const existing = loadCompletedAttempts(attempt.studentId);
    const deduped = [attempt, ...existing.filter((a) => a.id !== attempt.id)];
    localStorage.setItem(key, JSON.stringify(deduped));
  } catch {
    // ignore
  }
}

export function loadCompletedAttempts(studentId: string): ExamAttemptRecord[] {
  try {
    const raw = localStorage.getItem(`${ATTEMPTS_KEY_PREFIX}${studentId}`);
    return raw ? (JSON.parse(raw) as ExamAttemptRecord[]) : [];
  } catch {
    return [];
  }
}
