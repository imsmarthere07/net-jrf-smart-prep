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
import { BarChart3, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeUnitBreakdown } from '../../lib/examEngine';

export const MyPerformancePage: React.FC = () => {
  const { attempts, questions } = useApp();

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

  if (attempts.length === 0) {
    return (
      <div className="card-premium p-8 text-center space-y-3">
        <BarChart3 className="w-10 h-10 mx-auto text-[#C7A45A]" />
        <h1 className="font-heading text-xl font-bold">No Exam Performance Data Yet</h1>
        <p className="text-xs text-[#18243D]/70 max-w-md mx-auto">
          हम कोई भी काल्पनिक आँकड़े नहीं दिखाते। अपना वास्तविक प्रदर्शन विश्लेषण देखने के लिए कम से कम एक मॉक टेस्ट या Test 1 हल करें।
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">My Performance Analytics</h1>
        <p className="text-xs text-[#18243D]/70">
          वास्तविक परीक्षा प्रयासों पर आधारित ऐतिहासिक प्रगति एवं इकाई-वार सटीकता विश्लेषण
        </p>
      </div>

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
    </div>
  );
};
