import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Award, BarChart3, CheckCircle2, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeUnitBreakdown } from '../../lib/examEngine';

export const MyPerformancePage: React.FC = () => {
  const { attempts, questions, exams } = useApp();

  const scoreTrend = useMemo(
    () =>
      [...attempts]
        .reverse()
        .map((a, idx) => ({
          name: `Test ${idx + 1}`,
          percentage: a.totalMarks > 0 ? Math.round((a.obtainedMarks / a.totalMarks) * 100) : 0,
          accuracy: a.accuracyPct,
        })),
    [attempts]
  );

  const latestAttempt = attempts[0];
  const latestUnitBreakdown = useMemo(() => {
    if (!latestAttempt) return [];
    return computeUnitBreakdown(questions, latestAttempt.responses, latestAttempt.timeLogs).filter(
      (u) => u.attempted > 0
    );
  }, [latestAttempt, questions]);

  const strongestUnits = useMemo(
    () => [...latestUnitBreakdown].filter((u) => u.accuracyPct >= 70).sort((a, b) => b.accuracyPct - a.accuracyPct),
    [latestUnitBreakdown]
  );

  const weakestUnits = useMemo(
    () => [...latestUnitBreakdown].filter((u) => u.isWeak).sort((a, b) => a.accuracyPct - b.accuracyPct),
    [latestUnitBreakdown]
  );

  // Repeated mistakes across all attempts
  const repeatedMistakes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const att of attempts) {
      for (const q of questions) {
        const resp = att.responses[q.id];
        if (resp?.selectedOption && resp.selectedOption !== q.correctOption) {
          counts.set(q.id, (counts.get(q.id) || 0) + 1);
        }
      }
    }
    return questions
      .filter((q) => (counts.get(q.id) || 0) >= 1)
      .map((q) => ({ question: q, wrongCount: counts.get(q.id) || 0 }))
      .sort((a, b) => b.wrongCount - a.wrongCount)
      .slice(0, 5);
  }, [attempts, questions]);

  if (attempts.length === 0) {
    return (
      <div className="card-premium p-8 text-center space-y-3">
        <BarChart3 className="w-10 h-10 mx-auto text-[#C7A45A]" />
        <h1 className="font-heading text-xl font-bold">No Exam Performance Data Yet</h1>
        <p className="text-xs text-[#18243D]/70 max-w-md mx-auto">
          हम कोई भी काल्पनिक आँकड़े नहीं दिखाते। अपना वास्तविक AI प्रदर्शन विश्लेषण देखने के लिए कम से कम एक मॉक टेस्ट या Test 1 हल करें।
        </p>
        <Link
          to="/app/tests"
          className="inline-block px-5 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
        >
          Attempt Test 1 Now
        </Link>
      </div>
    );
  }

  const nextRecommendedExam =
    weakestUnits.some((u) => u.paperType === 'paper_1')
      ? exams.find((e) => e.mode === 'paper_1_practice')
      : exams.find((e) => e.mode === 'paper_2_practice');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">AI Performance Analysis</h1>
        <p className="text-xs text-[#18243D]/70">
          वास्तविक परीक्षा परिणामों पर आधारित मजबूत व कमजोर इकाइयाँ, दोहराई गई गलतियाँ और अभ्यास सुझाव
        </p>
      </div>

      {/* Strongest vs Weakest Topics */}
      <div className="grid md:grid-cols-2 gap-5">
        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-bold flex items-center gap-2 text-emerald-800">
            <CheckCircle2 className="w-4 h-4" />
            <span>Strongest Topics (≥70% Accuracy)</span>
          </h2>
          {strongestUnits.length === 0 ? (
            <p className="text-xs text-[#18243D]/60">70% से अधिक सटीकता वाली इकाई अभी दर्ज नहीं हुई है।</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {strongestUnits.map((u) => (
                <span key={`${u.paperType}-${u.unitNumber}`} className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  {u.paperType === 'paper_1' ? 'P1' : 'P2'} U{u.unitNumber}: {u.unitTitleHi} ({u.accuracyPct}%)
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-bold flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Weakest Topics & Revision Priority</span>
          </h2>
          {weakestUnits.length === 0 ? (
            <p className="text-xs text-[#18243D]/60">कोई कमजोर इकाई (60% से कम) नहीं पाई गई।</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakestUnits.map((u) => (
                <span key={`${u.paperType}-${u.unitNumber}`} className="px-3 py-1 rounded-full bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-900">
                  {u.paperType === 'paper_1' ? 'P1' : 'P2'} U{u.unitNumber}: {u.unitTitleHi} ({u.accuracyPct}%)
                </span>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-semibold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#00AEEF]" />
            <span>Score % & Accuracy Trend</span>
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={scoreTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#18243D15" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="percentage" stroke="#18243D" strokeWidth={2.5} name="Score %" />
                <Line type="monotone" dataKey="accuracy" stroke="#C7A45A" strokeWidth={2.5} name="Accuracy %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-semibold">Latest Attempt Unit Accuracy (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={latestUnitBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#18243D15" />
                <XAxis dataKey="unitNumber" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="accuracyPct" fill="#00AEEF" radius={[6, 6, 0, 0]} name="Accuracy %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Question-Level Mistakes & Next Practice Recommendation */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-bold">Question-Level & Repeated Mistakes</h2>
          {repeatedMistakes.length === 0 ? (
            <p className="text-xs text-[#18243D]/60">कोई गलत प्रश्न दर्ज नहीं है।</p>
          ) : (
            <div className="space-y-2">
              {repeatedMistakes.map(({ question, wrongCount }) => (
                <div key={question.id} className="p-3 rounded-xl bg-[#FAF8F5] border text-xs space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>Q{question.questionNumber} ({question.unitTitleHi})</span>
                    <span className="text-rose-700">Missed {wrongCount}×</span>
                  </div>
                  <p className="line-clamp-2 text-[#18243D]/80">{question.questionTextHi}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card-premium p-5 space-y-3 flex flex-col justify-between bg-[#E9E3F7]/30">
          <div className="space-y-2">
            <h2 className="font-heading text-sm font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-[#C7A45A]" />
              <span>AI Next Practice Test Recommendation</span>
            </h2>
            <p className="text-xs text-[#18243D]/80 leading-relaxed">
              आपके नवीनतम प्रदर्शन के आधार पर अनुशंसित अगला अभ्यास:
            </p>
            {nextRecommendedExam && (
              <div className="p-3.5 rounded-xl bg-white border border-[#18243D]/10 text-xs">
                <div className="font-bold">{nextRecommendedExam.title}</div>
                <div className="text-[#18243D]/65 mt-0.5">
                  {nextRecommendedExam.totalQuestions} Questions • {nextRecommendedExam.durationMinutes} min
                </div>
              </div>
            )}
          </div>
          {nextRecommendedExam && (
            <Link
              to={`/exam/${nextRecommendedExam.id}`}
              className="inline-block text-center px-4 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
            >
              Start Recommended Practice
            </Link>
          )}
        </section>
      </div>
    </div>
  );
};
