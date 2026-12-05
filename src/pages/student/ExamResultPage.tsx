import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Award, CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeUnitBreakdown, formatDuration } from '../../lib/examEngine';
import { buildStudentProctoringSummary } from '../../lib/proctoring';

export const ExamResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { attempts, exams, questions } = useApp();

  const attempt = attempts.find((a) => a.id === attemptId) || attempts[0];
  const exam = attempt ? exams.find((e) => e.id === attempt.examId) : null;

  const examQuestions = useMemo(() => {
    if (!exam) return [];
    return questions
      .filter((q) => q.questionNumber >= exam.questionStart && q.questionNumber <= exam.questionEnd)
      .sort((a, b) => a.questionNumber - b.questionNumber);
  }, [questions, exam]);

  const unitBreakdown = useMemo(() => {
    if (!attempt) return [];
    return computeUnitBreakdown(examQuestions, attempt.responses, attempt.timeLogs);
  }, [examQuestions, attempt]);

  if (!attempt) {
    return (
      <div className="card-premium p-8 text-center space-y-3">
        <p className="text-sm text-[#18243D]/70">कोई परीक्षा परिणाम उपलब्ध नहीं है।</p>
        <Link to="/app/tests" className="inline-block px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold">
          Go to Mock Tests
        </Link>
      </div>
    );
  }

  const weakUnits = unitBreakdown.filter((u) => u.isWeak);
  const pct = attempt.totalMarks > 0 ? Math.round((attempt.obtainedMarks / attempt.totalMarks) * 1000) / 10 : 0;
  const proctoringSummary = useMemo(
    () => buildStudentProctoringSummary(attempt.proctoringEvents || []),
    [attempt.proctoringEvents]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link to="/app/tests" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A1F44] hover:underline">
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Mock Tests</span>
        </Link>
      </div>

      {/* Overall Score Summary */}
      <section className="rounded-2xl shadow-md p-6 bg-gradient-to-r from-[#18243D] to-[#0A1F44] text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-[#C7A45A] font-semibold uppercase">Verified Exam Report</div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold">{attempt.examTitle}</h1>
            <div className="text-xs text-[#E9E3F7]/80">
              Submitted: {new Date(attempt.submittedAt || attempt.startedAt).toLocaleString()} • Status: {attempt.status}
            </div>
          </div>
          <div className="bg-white/10 rounded-2xl px-6 py-4 text-center">
            <div className="text-3xl font-heading font-bold text-[#C7A45A]">
              {attempt.obtainedMarks} <span className="text-base text-white/70">/ {attempt.totalMarks}</span>
            </div>
            <div className="text-xs text-[#E9E3F7]">{pct}% Score • {attempt.accuracyPct}% Accuracy</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card-premium p-4">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 mb-1" />
          <div className="font-heading text-xl font-bold">{attempt.correctCount}</div>
          <div className="text-xs text-[#18243D]/65">Correct Answers</div>
        </div>
        <div className="card-premium p-4">
          <XCircle className="w-4 h-4 text-rose-600 mb-1" />
          <div className="font-heading text-xl font-bold">{attempt.incorrectCount}</div>
          <div className="text-xs text-[#18243D]/65">Incorrect Answers</div>
        </div>
        <div className="card-premium p-4">
          <AlertCircle className="w-4 h-4 text-amber-600 mb-1" />
          <div className="font-heading text-xl font-bold">{attempt.unattemptedCount}</div>
          <div className="text-xs text-[#18243D]/65">Unattempted</div>
        </div>
        <div className="card-premium p-4">
          <Clock className="w-4 h-4 text-[#00AEEF] mb-1" />
          <div className="font-heading text-xl font-bold">{formatDuration(attempt.activeTimeSeconds)}</div>
          <div className="text-xs text-[#18243D]/65">Active Exam Time</div>
        </div>
      </div>

      {/* Student Proctoring Summary (Non-punitive, no internal admin notes) */}
      <section className="card-premium p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-bold flex items-center gap-2 text-[#0A1F44]">
            <ShieldCheck className="w-4 h-4 text-[#00AEEF]" />
            <span>Proctoring &amp; Session Summary (निगरानी सारांश)</span>
          </h2>
          <span className="text-[11px] text-[#18243D]/65">
            केवल सूचना — कोई अंक नहीं काटा गया
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10">
            <div className="text-[#18243D]/65">Warnings Shown</div>
            <div className="font-heading text-lg font-bold">{proctoringSummary.warningCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10">
            <div className="text-[#18243D]/65">Tab / Window Interruptions</div>
            <div className="font-heading text-lg font-bold">{proctoringSummary.tabAndWindowInterruptions}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10">
            <div className="text-[#18243D]/65">Fullscreen Exits</div>
            <div className="font-heading text-lg font-bold">{proctoringSummary.fullscreenExits}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10">
            <div className="text-[#18243D]/65">Background Duration</div>
            <div className="font-heading text-lg font-bold">
              {formatDuration(proctoringSummary.backgroundDurationSeconds)}
            </div>
          </div>
        </div>
      </section>

      {/* Weak Topics & Recommendations */}
      {weakUnits.length > 0 && (
        <section className="card-premium p-5 bg-amber-50/70 border-amber-200 space-y-2">
          <h2 className="font-heading text-sm font-bold text-amber-900 flex items-center gap-2">
            <Award className="w-4 h-4" />
            <span>AI Recommended Revision Focus (कमज़ोर इकाइयाँ)</span>
          </h2>
          <p className="text-xs text-amber-900/85">
            निम्नलिखित इकाइयों में आपकी सटीकता 60% से कम रही है—कल इनकी पुनरावृत्ति करें:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {weakUnits.map((u) => (
              <span key={`${u.paperType}-${u.unitNumber}`} className="px-3 py-1 rounded-full bg-white border border-amber-300 text-xs font-semibold text-amber-900">
                {u.paperType === 'paper_1' ? 'P1' : 'P2'} Unit {u.unitNumber}: {u.unitTitleHi} ({u.accuracyPct}%)
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Unit-wise Table */}
      <section className="card-premium p-5 space-y-3 overflow-x-auto">
        <h2 className="font-heading text-base font-semibold">Unit-Wise Performance Breakdown</h2>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF8F5] border-b">
            <tr>
              <th className="p-2.5">Paper / Unit</th>
              <th className="p-2.5">Attempted</th>
              <th className="p-2.5">Correct</th>
              <th className="p-2.5">Accuracy</th>
              <th className="p-2.5">Avg Time/Q</th>
            </tr>
          </thead>
          <tbody>
            {unitBreakdown.map((u) => (
              <tr key={`${u.paperType}-${u.unitNumber}`} className="border-b last:border-0">
                <td className="p-2.5 font-medium">
                  {u.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit {u.unitNumber}: {u.unitTitleHi}
                </td>
                <td className="p-2.5">{u.attempted}/{u.totalQuestions}</td>
                <td className="p-2.5 text-emerald-700 font-semibold">{u.correct}</td>
                <td className="p-2.5">{u.accuracyPct}%</td>
                <td className="p-2.5">{u.avgTimeSeconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Answer Key & Explanations Review */}
      <section className="card-premium p-5 space-y-4">
        <h2 className="font-heading text-base font-semibold">Question-by-Question Answer Key & Explanations</h2>
        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
          {examQuestions.map((q) => {
            const resp = attempt.responses[q.id];
            const picked = resp?.selectedOption;
            const isCorrect = picked === q.correctOption;
            return (
              <div key={q.id} className="p-4 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-semibold">
                  <span>Q{q.questionNumber} ({q.unitTitleHi})</span>
                  <span className={picked ? (isCorrect ? 'text-emerald-700' : 'text-rose-700') : 'text-amber-700'}>
                    {picked ? (isCorrect ? 'Correct (+2)' : `Incorrect (Your: ${picked})`) : 'Unattempted'}
                  </span>
                </div>
                <p className="text-[#18243D]">{q.questionTextHi}</p>
                <div className="text-emerald-800 font-semibold">
                  Verified Answer: ({q.correctOption}) {q.options.find((o) => o.label === q.correctOption)?.textHi}
                </div>
                <div className="text-[#18243D]/75">{q.explanationHi}</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
