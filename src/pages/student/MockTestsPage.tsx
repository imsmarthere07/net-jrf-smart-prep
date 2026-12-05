import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileCheck2, Play, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const MockTestsPage: React.FC = () => {
  const { exams, attempts } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Mock Tests & UGC NET/JRF Test 1</h1>
        <p className="text-xs text-[#18243D]/70">
          पेपर 1, पेपर 2 (राजनीति विज्ञान) और पूर्ण संयुक्त परीक्षा मोड (बिना नकारात्मक अंकन)
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        {exams
          .filter((e) => e.isPublished)
          .map((exam) => {
            const past = attempts.filter((a) => a.examId === exam.id);
            const best = past.length > 0 ? Math.max(...past.map((p) => p.obtainedMarks)) : null;

            return (
              <div key={exam.id} className="card-premium p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full bg-[#E9E3F7] text-[#18243D] text-[11px] font-semibold">
                      {exam.mode === 'full_combined'
                        ? 'Combined (P1 + P2)'
                        : exam.mode === 'paper_1_practice'
                        ? 'Paper 1 Only'
                        : 'Paper 2 Only'}
                    </span>
                    {exam.proctoringEnabled && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#0A1F44]">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#C7A45A]" />
                        Proctored
                      </span>
                    )}
                  </div>
                  <h2 className="font-heading font-bold text-base leading-snug">{exam.title}</h2>
                  <div className="text-xs text-[#18243D]/70 space-y-1">
                    <div>Questions: Q{exam.questionStart}–Q{exam.questionEnd} ({exam.totalQuestions} Qs)</div>
                    <div>Total Marks: {exam.totalMarks} ({exam.marksPerQuestion} marks/Q • No Negative)</div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Duration: {exam.durationMinutes} minutes</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#18243D]/10 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-[#18243D]/65">
                    {best !== null ? `Best: ${best}/${exam.totalMarks}` : 'Not attempted yet'}
                  </div>
                  <Link
                    to={`/exam/${exam.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18243D] hover:bg-[#0A1F44] text-white text-xs font-semibold"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Exam</span>
                  </Link>
                </div>
              </div>
            );
          })}
      </div>

      {/* Recent Attempts */}
      {attempts.length > 0 && (
        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-base font-semibold flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#00AEEF]" />
            <span>Recent Exam Attempts</span>
          </h2>
          <div className="space-y-2">
            {attempts.slice(0, 5).map((a) => (
              <div
                key={a.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 text-xs"
              >
                <div>
                  <div className="font-semibold">{a.examTitle}</div>
                  <div className="text-[#18243D]/60">
                    {new Date(a.submittedAt || a.startedAt).toLocaleString()} • Accuracy: {a.accuracyPct}%
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sm text-[#0A1F44]">
                    {a.obtainedMarks} / {a.totalMarks}
                  </span>
                  <Link
                    to={`/app/results/${a.id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#E9E3F7] text-[#18243D] font-semibold"
                  >
                    View Report
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
