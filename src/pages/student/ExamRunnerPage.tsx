import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  clearActiveAttemptLocally,
  computeExamScore,
  formatDuration,
  loadActiveAttemptLocally,
  saveActiveAttemptLocally,
} from '../../lib/examEngine';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import {
  attachBrowserActivityListeners,
  computeRiskLevel,
  createProctoringEvent,
  PROCTORING_CONSENT_TEXT_EN,
  PROCTORING_LIMITATIONS_TEXT_HI,
  ProctoringEventBatcher,
  QuestionSnapshot,
  startOnDeviceAudioMonitor,
  startOnDeviceFaceMonitor,
} from '../../lib/proctoring';
import { syncProctoringEventsToDB } from '../../lib/supabaseService';
import {
  ExamAttemptRecord,
  ProctoringEvent,
  ProctoringWarningEntry,
  QuestionStatus,
  QuestionTimeLog,
  StudentResponseRecord,
} from '../../types';

export const ExamRunnerPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { user, exams, questions, recordAttempt, isOnline } = useApp();

  const exam = exams.find((e) => e.id === examId) || exams[0];
  const examQuestions = useMemo(
    () =>
      questions
        .filter(
          (q) =>
            q.isPublished &&
            q.questionNumber >= exam.questionStart &&
            q.questionNumber <= exam.questionEnd
        )
        .sort((a, b) => a.questionNumber - b.questionNumber),
    [questions, exam]
  );

  const [consented, setConsented] = useState(false);
  const [enableCamera, setEnableCamera] = useState(false);
  const [enableMic, setEnableMic] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [attempt, setAttempt] = useState<ExamAttemptRecord | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(exam.durationMinutes * 60);
  const [showPalette, setShowPalette] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [warningMsg, setWarningMsg] = useState<string | null>(null);
  const [warningHistory, setWarningHistory] = useState<ProctoringWarningEntry[]>([]);
  const [showWarningHistory, setShowWarningHistory] = useState(false);
  const submittedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const batcherRef = useRef<ProctoringEventBatcher | null>(null);
  const questionSnapshotRef = useRef<QuestionSnapshot>({
    examId: exam.id,
    questionId: null,
    questionNumber: null,
  });

  const currentQuestion = examQuestions[currentIndex];

  useEffect(() => {
    questionSnapshotRef.current = {
      examId: exam.id,
      questionId: currentQuestion?.id ?? null,
      questionNumber: currentQuestion?.questionNumber ?? null,
    };
  }, [exam.id, currentQuestion?.id, currentQuestion?.questionNumber]);

  // Initialize or resume attempt after consent
  const handleStartExam = () => {
    if (!user || !consentChecked) return;
    const existing = loadActiveAttemptLocally(exam.id);
    if (existing && existing.studentId === user.studentId && existing.status === 'in_progress') {
      const remaining = Math.max(
        0,
        Math.floor((new Date(existing.serverDeadlineAt).getTime() - Date.now()) / 1000)
      );
      const reloadEvt = createProctoringEvent(
        existing.id,
        user.studentId,
        'page_reload',
        { resumedAt: new Date().toISOString() },
        {
          examId: exam.id,
          currentQuestionId: examQuestions[0]?.id ?? null,
          questionNumber: examQuestions[0]?.questionNumber ?? null,
        }
      );
      const resumed: ExamAttemptRecord = {
        ...existing,
        proctoringEvents: [...existing.proctoringEvents, reloadEvt],
      };
      saveActiveAttemptLocally(resumed);
      setAttempt(resumed);
      setSecondsLeft(remaining);
      setConsented(true);
      return;
    }

    const now = new Date();
    const deadline = new Date(now.getTime() + exam.durationMinutes * 60 * 1000);
    const fresh: ExamAttemptRecord = {
      id: `attempt-${Date.now()}`,
      examId: exam.id,
      examTitle: exam.title,
      mode: exam.mode,
      studentId: user.studentId,
      startedAt: now.toISOString(),
      serverDeadlineAt: deadline.toISOString(),
      submittedAt: null,
      status: 'in_progress',
      proctoringConsentAt: now.toISOString(),
      responses: {},
      timeLogs: {},
      proctoringEvents: [],
      obtainedMarks: 0,
      totalMarks: exam.totalMarks,
      correctCount: 0,
      incorrectCount: 0,
      unattemptedCount: examQuestions.length,
      accuracyPct: 0,
      activeTimeSeconds: 0,
    };
    saveActiveAttemptLocally(fresh);
    setAttempt(fresh);
    setSecondsLeft(exam.durationMinutes * 60);
    setConsented(true);
  };

  // Finalize & Submit Exam (with duplicate prevention + server-authoritative scoring)
  const finalizeSubmission = useCallback(
    async (auto = false) => {
      if (!attempt || submittedRef.current) return;
      submittedRef.current = true;

      const score = computeExamScore(
        examQuestions,
        attempt.responses,
        attempt.timeLogs,
        exam.marksPerQuestion,
        exam.negativeMarks
      );

      let finalAttempt: ExamAttemptRecord = {
        ...attempt,
        submittedAt: new Date().toISOString(),
        status: auto ? 'auto_submitted' : 'submitted',
        obtainedMarks: score.obtainedMarks,
        totalMarks: score.totalMarks,
        correctCount: score.correctCount,
        incorrectCount: score.incorrectCount,
        unattemptedCount: score.unattemptedCount,
        accuracyPct: score.accuracyPct,
        activeTimeSeconds: score.totalActiveSeconds,
        riskLevel: computeRiskLevel(attempt.proctoringEvents),
        adminReviewDecision: 'pending',
      };

      if (batcherRef.current) {
        await batcherRef.current.flush().catch(() => {});
      }

      if (isSupabaseConfigured && supabase && /^[0-9a-f-]{36}$/i.test(finalAttempt.id)) {
        try {
          const { data } = await supabase.rpc('submit_exam_attempt', { p_attempt_id: finalAttempt.id });
          const row = Array.isArray(data) ? data[0] : data;
          if (row && typeof row.obtained_marks !== 'undefined') {
            finalAttempt = {
              ...finalAttempt,
              obtainedMarks: Number(row.obtained_marks),
              totalMarks: Number(row.total_marks),
              correctCount: Number(row.correct_count),
              incorrectCount: Number(row.incorrect_count),
              unattemptedCount: Number(row.unattempted_count),
              accuracyPct: Number(row.accuracy_pct),
            };
          }
        } catch {
          // Graceful fallback if already submitted or network offline
        }
      }

      recordAttempt(finalAttempt);
      clearActiveAttemptLocally(exam.id);
      navigate(`/app/results/${finalAttempt.id}`, { replace: true });
    },
    [attempt, examQuestions, exam, recordAttempt, navigate]
  );

  // Countdown timer synced to serverDeadlineAt (prevents client clock drift)
  useEffect(() => {
    if (!consented || !attempt) return;
    const interval = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(attempt.serverDeadlineAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        finalizeSubmission(true);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [consented, attempt, finalizeSubmission]);

  // Active question timer (pauses automatically when document.hidden)
  useEffect(() => {
    if (!consented || !attempt || !currentQuestion) return;
    const qId = currentQuestion.id;

    // Mark as visited if not_visited
    setAttempt((prev) => {
      if (!prev) return prev;
      const existingResp = prev.responses[qId];
      const existingLog = prev.timeLogs[qId];
      const nowIso = new Date().toISOString();

      const nextResp: StudentResponseRecord = existingResp || {
        questionId: qId,
        selectedOption: null,
        status: 'not_answered',
      };
      const nextLog: QuestionTimeLog = existingLog || {
        questionId: qId,
        firstOpenedAt: nowIso,
        activeSeconds: 0,
        modificationCount: 0,
        lastUpdatedAt: nowIso,
      };

      if (existingResp && existingLog) return prev;
      const updated = {
        ...prev,
        responses: { ...prev.responses, [qId]: nextResp },
        timeLogs: { ...prev.timeLogs, [qId]: nextLog },
      };
      saveActiveAttemptLocally(updated);
      return updated;
    });

    const tick = window.setInterval(() => {
      if (document.hidden) return; // Pause active question timing when hidden
      setAttempt((prev) => {
        if (!prev) return prev;
        const log = prev.timeLogs[qId] || {
          questionId: qId,
          firstOpenedAt: new Date().toISOString(),
          activeSeconds: 0,
          modificationCount: 0,
          lastUpdatedAt: new Date().toISOString(),
        };
        const updated = {
          ...prev,
          timeLogs: {
            ...prev.timeLogs,
            [qId]: {
              ...log,
              activeSeconds: log.activeSeconds + 1,
              lastUpdatedAt: new Date().toISOString(),
            },
          },
        };
        saveActiveAttemptLocally(updated);
        return updated;
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [consented, currentQuestion?.id]);

  // Ethical browser & MediaPipe proctoring listeners (question-wise, batched, warning-only)
  useEffect(() => {
    if (!consented || !attempt || !user) return;
    const isUuidAttempt = /^[0-9a-f-]{36}$/i.test(attempt.id);
    const batcher = new ProctoringEventBatcher(attempt.id, async (events) => {
      if (!isUuidAttempt) return true;
      return syncProctoringEventsToDB(events);
    });
    batcherRef.current = batcher;

    const onEvent = (evt: ProctoringEvent) => {
      batcher.enqueue(evt);
      setAttempt((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          proctoringEvents: [...prev.proctoringEvents, evt],
        };
        saveActiveAttemptLocally(updated);
        return updated;
      });
    };

    const onEventUpdated = (updatedEvt: ProctoringEvent) => {
      batcher.enqueue(updatedEvt);
      setAttempt((prev) => {
        if (!prev) return prev;
        const idx = prev.proctoringEvents.findIndex(
          (e) => (e.clientEventId || e.id) === (updatedEvt.clientEventId || updatedEvt.id)
        );
        const nextEvents =
          idx >= 0
            ? prev.proctoringEvents.map((e, i) => (i === idx ? updatedEvt : e))
            : [...prev.proctoringEvents, updatedEvt];
        const updated = {
          ...prev,
          proctoringEvents: nextEvents,
        };
        saveActiveAttemptLocally(updated);
        return updated;
      });
    };

    let warningTimer: number | null = null;
    const onWarning = (msg: string, entry?: ProctoringWarningEntry) => {
      setWarningMsg(msg);
      if (entry) {
        setWarningHistory((prev) => [entry, ...prev].slice(0, 30));
      }
      if (warningTimer !== null) window.clearTimeout(warningTimer);
      warningTimer = window.setTimeout(() => setWarningMsg(null), 6500);
    };

    const getQuestionSnapshot = () => questionSnapshotRef.current;

    const detachBrowser = attachBrowserActivityListeners(attempt.id, user.studentId, {
      onEvent,
      onEventUpdated,
      onWarning,
      getQuestionSnapshot,
    });

    const handleOnlineFlush = () => {
      void batcher.flush();
    };
    window.addEventListener('online', handleOnlineFlush);

    let stopCamera: (() => void) | null = null;
    if (enableCamera && videoRef.current) {
      startOnDeviceFaceMonitor(videoRef.current, attempt.id, user.studentId, {
        onEvent,
        onEventUpdated,
        onWarning,
        getQuestionSnapshot,
      }).then((cleanup) => {
        stopCamera = cleanup;
      });
    }

    let stopMic: (() => void) | null = null;
    if (enableMic) {
      startOnDeviceAudioMonitor(attempt.id, user.studentId, {
        onEvent,
        onEventUpdated,
        onWarning,
        getQuestionSnapshot,
      }).then((cleanup) => {
        stopMic = cleanup;
      });
    }

    return () => {
      if (warningTimer !== null) window.clearTimeout(warningTimer);
      window.removeEventListener('online', handleOnlineFlush);
      detachBrowser();
      stopCamera?.();
      stopMic?.();
      void batcher.flush();
      batcher.dispose();
      batcherRef.current = null;
    };
  }, [consented, attempt?.id, enableCamera, enableMic, user?.studentId]);

  const updateResponse = (selectedOption: 'A' | 'B' | 'C' | 'D' | null, status: QuestionStatus) => {
    if (!attempt || !currentQuestion) return;
    const qId = currentQuestion.id;
    const prevSelected = attempt.responses[qId]?.selectedOption || null;
    const modified = prevSelected !== null && prevSelected !== selectedOption;

    const updated: ExamAttemptRecord = {
      ...attempt,
      responses: {
        ...attempt.responses,
        [qId]: { questionId: qId, selectedOption, status },
      },
      timeLogs: {
        ...attempt.timeLogs,
        [qId]: {
          ...(attempt.timeLogs[qId] || {
            questionId: qId,
            firstOpenedAt: new Date().toISOString(),
            activeSeconds: 0,
            modificationCount: 0,
            lastUpdatedAt: new Date().toISOString(),
          }),
          modificationCount:
            (attempt.timeLogs[qId]?.modificationCount || 0) + (modified ? 1 : 0),
          lastUpdatedAt: new Date().toISOString(),
        },
      },
    };
    setAttempt(updated);
    saveActiveAttemptLocally(updated);
  };

  if (!consented) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] px-4 py-8 flex items-center justify-center">
        <div className="max-w-2xl w-full card-premium p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[#18243D] text-[#C7A45A]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold">{exam.title}</h1>
              <p className="text-xs text-[#18243D]/70">
                {exam.totalQuestions} Questions • {exam.totalMarks} Marks • {exam.durationMinutes} Minutes • No Negative Marking
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#E9E3F7]/50 text-xs space-y-2 leading-relaxed">
            <div className="font-semibold text-[#0A1F44]">परीक्षा निर्देश एवं नैतिक निगरानी नीति:</div>
            <p>{PROCTORING_LIMITATIONS_TEXT_HI}</p>
            <p className="text-[#18243D]/75">{PROCTORING_CONSENT_TEXT_EN}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 text-xs space-y-2">
            <div className="font-semibold">Mobile Phone Positioning Guidance:</div>
            <ul className="list-disc pl-5 space-y-1 text-[#18243D]/80">
              <li>फ़ोन को स्थिर रखें और पर्याप्त रोशनी में बैठें।</li>
              <li>यदि इंटरनेट अस्थायी रूप से बंद हो जाए, तो आपके उत्तर सुरक्षित सहेजे जाते रहेंगे।</li>
            </ul>
          </div>

          <label className="flex items-center gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={enableCamera}
              onChange={(e) => setEnableCamera(e.target.checked)}
            />
            <Camera className="w-4 h-4 text-[#0A1F44]" />
            <span>Enable optional on-device camera presence check (no video recorded)</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={enableMic}
              onChange={(e) => setEnableMic(e.target.checked)}
            />
            <span>Enable optional on-device ambient audio-activity check (no audio recorded)</span>
          </label>

          <label className="flex items-start gap-2.5 text-xs cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              मैंने परीक्षा निर्देश, निगरानी सीमाएँ और गोपनीयता नीति पढ़ ली है तथा परीक्षा प्रारंभ करने की सहमति देता/देती हूँ।
            </span>
          </label>

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => navigate('/app/tests')}
              className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleStartExam}
              disabled={!consentChecked}
              className="px-6 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold disabled:opacity-50"
            >
              Begin Examination
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion || !attempt) return null;

  const currentResp = attempt.responses[currentQuestion.id];
  const selectedOpt = currentResp?.selectedOption || null;
  const currentStatus = currentResp?.status || 'not_visited';

  const statusBadgeColor = (s: QuestionStatus) => {
    switch (s) {
      case 'answered':
        return 'bg-emerald-600 text-white border-emerald-600';
      case 'marked_review':
        return 'bg-purple-600 text-white border-purple-600';
      case 'answered_marked':
        return 'bg-indigo-700 text-white border-indigo-700 ring-2 ring-[#C7A45A]';
      case 'not_answered':
        return 'bg-rose-500 text-white border-rose-500';
      default:
        return 'bg-white text-[#18243D] border-[#18243D]/20';
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col">
      {/* Top Distraction-Free Exam Header */}
      <header className="sticky top-0 z-30 bg-[#18243D] text-white px-4 py-3 flex items-center justify-between gap-3 shadow">
        <div className="min-w-0">
          <div className="font-heading font-semibold text-xs sm:text-sm truncate">{exam.title}</div>
          <div className="text-[11px] text-[#E9E3F7]/80">
            Q{currentQuestion.questionNumber} of {examQuestions.length} •{' '}
            {currentQuestion.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} ({currentQuestion.unitTitleHi})
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isOnline && (
            <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-[11px] flex items-center gap-1">
              <WifiOff className="w-3.5 h-3.5" />
              Offline Safe
            </span>
          )}
          {warningHistory.length > 0 && (
            <button
              type="button"
              onClick={() => setShowWarningHistory((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 text-amber-200 text-[11px] font-semibold flex items-center gap-1"
              title="चेतावनी इतिहास देखें"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>चेतावनी ({warningHistory.length})</span>
            </button>
          )}
          <div className="px-3 py-1.5 rounded-xl bg-white/10 font-mono text-xs sm:text-sm font-bold flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#C7A45A]" />
            <span>{formatDuration(secondsLeft)}</span>
          </div>
          <button
            onClick={() => setShowPalette((v) => !v)}
            className="lg:hidden p-2 rounded-xl bg-white/10"
            aria-label="Question Palette"
          >
            <Grid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowConfirmSubmit(true)}
            className="px-3.5 py-1.5 rounded-xl bg-[#C7A45A] text-[#18243D] text-xs font-bold"
          >
            Submit
          </button>
        </div>
      </header>

      {warningMsg && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 mx-auto">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{warningMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setWarningMsg(null)}
            className="text-[11px] font-semibold text-amber-800 hover:underline shrink-0"
          >
            बंद करें
          </button>
        </div>
      )}

      {showWarningHistory && warningHistory.length > 0 && (
        <div className="bg-white border-b border-amber-200 px-4 py-3 text-xs">
          <div className="max-w-7xl mx-auto space-y-1.5">
            <div className="flex items-center justify-between font-semibold text-[#18243D]">
              <span>चेतावनी इतिहास (केवल सूचना — परीक्षा सामान्य रूप से जारी रहेगी)</span>
              <button
                type="button"
                onClick={() => setShowWarningHistory(false)}
                className="text-[11px] text-[#0A1F44] hover:underline"
              >
                छुपाएँ
              </button>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1">
              {warningHistory.map((w) => (
                <div key={w.id} className="flex items-center justify-between bg-amber-50/60 px-2.5 py-1 rounded-lg">
                  <span>
                    {w.questionNumber ? `Q${w.questionNumber}: ` : ''}
                    {w.message}
                  </span>
                  <span className="text-[10px] text-[#18243D]/60 shrink-0 ml-2">
                    {new Date(w.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Split */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 grid lg:grid-cols-4 gap-5">
        {/* Question Canvas */}
        <div className="lg:col-span-3 card-premium p-5 sm:p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#18243D]/65 border-b border-[#18243D]/10 pb-2.5">
              <span className="font-semibold text-[#0A1F44]">
                प्रश्न {currentQuestion.questionNumber} (Page {currentQuestion.sourcePage})
              </span>
              <span>+2 Marks • 0 Negative</span>
            </div>

            {currentQuestion.passageText && (
              <div className="p-4 rounded-xl bg-[#E9E3F7]/40 border border-[#18243D]/10 text-xs sm:text-sm leading-relaxed">
                <div className="font-semibold text-[#0A1F44] mb-1">निम्नलिखित गद्यांश को ध्यानपूर्वक पढ़िए:</div>
                {currentQuestion.passageText}
              </div>
            )}

            {currentQuestion.tableData && (
              <div className="overflow-x-auto rounded-xl border border-[#18243D]/15">
                <div className="bg-[#18243D] text-white px-3 py-2 text-xs font-semibold">
                  {currentQuestion.tableData.title}
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FAF8F5]">
                    <tr>
                      {currentQuestion.tableData.headers.map((h) => (
                        <th key={h} className="px-3 py-2 font-semibold border-b">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {currentQuestion.tableData.rows.map((r, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="text-sm sm:text-base font-medium whitespace-pre-line leading-relaxed">
              {currentQuestion.questionTextHi}
            </p>

            <div className="space-y-2.5 pt-2">
              {currentQuestion.options.map((opt) => {
                const isSelected = selectedOpt === opt.label;
                return (
                  <button
                    key={opt.label}
                    onClick={() =>
                      updateResponse(
                        opt.label,
                        currentStatus === 'marked_review' || currentStatus === 'answered_marked'
                          ? 'answered_marked'
                          : 'answered'
                      )
                    }
                    className={`w-full text-left p-3.5 rounded-xl border text-sm transition-all flex items-start gap-3 ${
                      isSelected
                        ? 'bg-[#E9E3F7] border-[#18243D] font-semibold shadow-sm'
                        : 'bg-white border-[#18243D]/15 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isSelected ? 'bg-[#18243D] text-white' : 'bg-[#FAF8F5] text-[#18243D]'
                      }`}
                    >
                      {opt.label}
                    </span>
                    <span className="pt-0.5">{opt.textHi}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Controls */}
          <div className="pt-4 border-t border-[#18243D]/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() =>
                  updateResponse(selectedOpt, selectedOpt ? 'answered_marked' : 'marked_review')
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-50 text-purple-800 border border-purple-200 text-xs font-semibold"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Mark for Review</span>
              </button>
              <button
                onClick={() => updateResponse(null, 'not_answered')}
                className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
              >
                Clear Response
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                disabled={currentIndex === examQuestions.length - 1}
                onClick={() => {
                  updateResponse(selectedOpt, selectedOpt ? 'answered' : 'not_answered');
                  setCurrentIndex((i) => Math.min(examQuestions.length - 1, i + 1));
                }}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold disabled:opacity-40"
              >
                <span>Save & Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Question Palette & Optional Camera Preview */}
        <aside className={`${showPalette ? 'block' : 'hidden'} lg:block space-y-4`}>
          {enableCamera && (
            <div className="card-premium p-3 space-y-1.5">
              <div className="text-[11px] font-semibold flex items-center gap-1.5 text-[#0A1F44]">
                <Camera className="w-3.5 h-3.5 text-[#00AEEF]" />
                <span>On-Device Presence Check</span>
              </div>
              <video ref={videoRef} muted playsInline className="w-full rounded-xl bg-black/90 h-28 object-cover" />
            </div>
          )}

          <div className="card-premium p-4 space-y-3">
            <h3 className="font-heading text-xs font-bold uppercase tracking-wider">Question Palette</h3>
            <div className="grid grid-cols-5 gap-1.5 max-h-[340px] overflow-y-auto pr-1">
              {examQuestions.map((q, idx) => {
                const st = attempt.responses[q.id]?.status || 'not_visited';
                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowPalette(false);
                    }}
                    className={`h-8 rounded-lg border text-xs font-semibold transition-all ${statusBadgeColor(st)} ${
                      idx === currentIndex ? 'ring-2 ring-[#00AEEF]' : ''
                    }`}
                  >
                    {q.questionNumber}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#18243D]/10 text-[10px]">
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-600" /> Answered</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-500" /> Not Answered</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-purple-600" /> Marked Review</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-white border border-[#18243D]/30" /> Not Visited</div>
            </div>
          </div>
        </aside>
      </div>

      {/* Confirmation Modal */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="card-premium max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-[#C7A45A]" />
              <h2 className="font-heading text-lg font-bold">Confirm Submission</h2>
            </div>
            <p className="text-xs text-[#18243D]/80 leading-relaxed">
              क्या आप वाकई परीक्षा सबमिट करना चाहते हैं? सबमिट करने के बाद आप उत्तर नहीं बदल सकेंगे।
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowConfirmSubmit(false)}
                className="px-4 py-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
              >
                Continue Exam
              </button>
              <button
                onClick={() => finalizeSubmission(false)}
                className="px-5 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
              >
                Confirm & Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
