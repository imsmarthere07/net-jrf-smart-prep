import React from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  Target,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ALL_SYLLABUS_UNITS } from '../../data/syllabus';
import { formatDuration } from '../../lib/examEngine';

export const StudentDashboard: React.FC = () => {
  const { user, attempts, studyMaterials, studyTasks, completedTopicIds, toggleStudyTask } = useApp();

  const totalTests = attempts.length;
  const avgMarks =
    totalTests > 0
      ? Math.round((attempts.reduce((s, a) => s + a.obtainedMarks, 0) / totalTests) * 10) / 10
      : 0;
  const bestScore =
    totalTests > 0 ? Math.max(...attempts.map((a) => a.obtainedMarks)) : 0;
  const overallAccuracy =
    totalTests > 0
      ? Math.round((attempts.reduce((s, a) => s + a.accuracyPct, 0) / totalTests) * 10) / 10
      : 0;
  const totalStudySeconds = attempts.reduce((s, a) => s + a.activeTimeSeconds, 0);

  const totalTopicsCount = ALL_SYLLABUS_UNITS.reduce((sum, u) => sum + u.topics.length, 0);
  const progressPct =
    totalTopicsCount > 0 ? Math.round((completedTopicIds.length / totalTopicsCount) * 100) : 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysTasks = studyTasks.filter((t) => t.scheduledDate === todayStr || !t.isCompleted).slice(0, 3);
  const latestNote = studyMaterials.find((m) => !m.isArchived);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="card-premium p-6 bg-gradient-to-r from-[#18243D] to-[#0A1F44] text-white border-none">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[#C7A45A] text-[11px] font-semibold">
              <Target className="w-3.5 h-3.5" />
              <span>Target: {user?.targetExam} ({user?.targetGoal})</span>
            </div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold">
              नमस्ते, {user?.fullName ? user.fullName : 'विद्यार्थी (Aspirant)'}
            </h1>
            <p className="text-xs text-[#E9E3F7]/85">
              {user?.pgDegree} ({user?.pgSession}) • {user?.college}, {user?.university}
            </p>
          </div>

          <div className="bg-white/10 rounded-2xl p-4 min-w-[220px] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#E9E3F7]">Syllabus Progress</span>
              <span className="font-bold text-[#C7A45A]">{progressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#C7A45A] rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="text-[11px] text-white/75">
              आज का लक्ष्य: {user?.dailyStudyTargetMinutes || 180} मिनट अध्ययन
            </div>
          </div>
        </div>
      </section>

      {/* Performance Overview (from actual attempts) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Tests Attempted', value: String(totalTests), icon: ClipboardCheck, color: 'text-[#0A1F44]' },
          { label: 'Average Marks', value: totalTests > 0 ? `${avgMarks}` : '—', icon: Award, color: 'text-[#C7A45A]' },
          { label: 'Best Score', value: totalTests > 0 ? `${bestScore}` : '—', icon: BarChart3, color: 'text-[#00AEEF]' },
          { label: 'Overall Accuracy', value: totalTests > 0 ? `${overallAccuracy}%` : '—', icon: CheckCircle2, color: 'text-emerald-600' },
          { label: 'Exam Study Time', value: totalStudySeconds > 0 ? formatDuration(totalStudySeconds) : '00:00', icon: Clock, color: 'text-[#18243D]' },
          { label: 'Active Tasks Done', value: `${studyTasks.filter((t) => t.isCompleted).length}`, icon: Flame, color: 'text-amber-600' },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="card-premium p-4 space-y-1.5">
              <Icon className={`w-4 h-4 ${stat.color}`} />
              <div className="font-heading text-xl font-bold">{stat.value}</div>
              <div className="text-[11px] text-[#18243D]/65">{stat.label}</div>
            </div>
          );
        })}
      </section>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-heading text-base font-semibold">Quick Actions (त्वरित कार्य)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { to: '/app/paper-1', label: 'Start Paper 1', icon: BookOpen, bg: 'bg-[#00AEEF]/10 text-[#0A1F44]' },
            { to: '/app/paper-2', label: 'Start Paper 2', icon: GraduationCap, bg: 'bg-[#E9E3F7] text-[#18243D]' },
            { to: '/app/tests', label: 'Attempt Mock Test', icon: ClipboardCheck, bg: 'bg-[#C7A45A]/20 text-[#18243D]' },
            { to: '/app/notes', label: 'Open Daily Notes', icon: FileText, bg: 'bg-emerald-50 text-emerald-900' },
            { to: '/app/ai-teacher', label: 'Ask AI Teacher', icon: Bot, bg: 'bg-[#18243D] text-white' },
            { to: '/app/performance', label: 'Performance Report', icon: BarChart3, bg: 'bg-white border border-[#18243D]/15 text-[#18243D]' },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className={`rounded-2xl p-4 flex flex-col items-start gap-2.5 text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity ${act.bg}`}
              >
                <Icon className="w-5 h-5" />
                <span>{act.label}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Today's Learning & Scheduled Test */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-premium p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C7A45A]" />
              <span>Today's Study Plan (आज की अध्ययन योजना)</span>
            </h2>
            <Link to="/app/learning" className="text-xs text-[#0A1F44] font-semibold hover:underline">
              Manage Plan
            </Link>
          </div>
          <div className="space-y-2.5">
            {todaysTasks.map((task) => (
              <label
                key={task.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/8 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={task.isCompleted}
                  onChange={() => toggleStudyTask(task.id)}
                  className="mt-1 rounded border-[#18243D]/30"
                />
                <div className="flex-1 text-xs">
                  <div className={task.isCompleted ? 'line-through text-[#18243D]/50' : 'font-medium'}>
                    {task.title}
                  </div>
                  <div className="text-[11px] text-[#18243D]/55 mt-0.5">
                    {task.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • {task.estimatedMinutes} min
                  </div>
                </div>
              </label>
            ))}
          </div>
        </section>

        <section className="card-premium p-5 space-y-4">
          <h2 className="font-heading text-base font-semibold">Today's Note & Featured Test</h2>
          {latestNote && (
            <div className="p-4 rounded-xl bg-[#E9E3F7]/40 border border-[#18243D]/10 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#0A1F44] uppercase">
                Daily Note • {latestNote.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'}
              </div>
              <div className="text-sm font-semibold">{latestNote.title}</div>
              <p className="text-xs text-[#18243D]/75 line-clamp-2">{latestNote.description}</p>
              <Link to="/app/notes" className="inline-block text-xs font-semibold text-[#0A1F44] pt-1 hover:underline">
                Read Note →
              </Link>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[#18243D] text-white flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-[11px] text-[#C7A45A] font-semibold">RECOMMENDED MOCK TEST</div>
              <div className="text-sm font-semibold">UGC NET/JRF – MCQ Based Test 1</div>
              <div className="text-xs text-white/75">150 Questions • 300 Marks • 180 Min</div>
            </div>
            <Link
              to="/app/tests"
              className="shrink-0 px-4 py-2 rounded-xl bg-[#C7A45A] text-[#18243D] text-xs font-semibold"
            >
              Open Tests
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};
