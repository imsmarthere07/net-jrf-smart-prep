import React, { useMemo } from 'react';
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
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ALL_SYLLABUS_UNITS, PAPER_1_UNITS, PAPER_2_UNITS } from '../../data/syllabus';
import { computeUnitBreakdown, formatDuration } from '../../lib/examEngine';
import { getYouTubeThumbnail } from '../../lib/youtube';

export const StudentDashboard: React.FC = () => {
  const {
    user,
    attempts,
    questions,
    studyMaterials,
    studyTasks,
    completedTopicIds,
    toggleStudyTask,
    videos,
    motivations,
  } = useApp();

  const totalTests = attempts.length;
  const avgMarks =
    totalTests > 0
      ? Math.round((attempts.reduce((s, a) => s + a.obtainedMarks, 0) / totalTests) * 10) / 10
      : 0;
  const bestScore = totalTests > 0 ? Math.max(...attempts.map((a) => a.obtainedMarks)) : 0;
  const overallAccuracy =
    totalTests > 0
      ? Math.round((attempts.reduce((s, a) => s + a.accuracyPct, 0) / totalTests) * 10) / 10
      : 0;
  const totalStudySeconds = attempts.reduce((s, a) => s + a.activeTimeSeconds, 0);

  const totalTopicsCount = ALL_SYLLABUS_UNITS.reduce((sum, u) => sum + u.topics.length, 0);
  const progressPct =
    totalTopicsCount > 0 ? Math.round((completedTopicIds.length / totalTopicsCount) * 100) : 0;

  const p1Topics = PAPER_1_UNITS.flatMap((u) => u.topics);
  const p2Topics = PAPER_2_UNITS.flatMap((u) => u.topics);
  const p1Progress = p1Topics.length > 0 ? Math.round((p1Topics.filter((t) => completedTopicIds.includes(t.id)).length / p1Topics.length) * 100) : 0;
  const p2Progress = p2Topics.length > 0 ? Math.round((p2Topics.filter((t) => completedTopicIds.includes(t.id)).length / p2Topics.length) * 100) : 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysTasks = studyTasks.filter((t) => t.scheduledDate === todayStr || !t.isCompleted).slice(0, 3);
  const latestNotes = studyMaterials.filter((m) => !m.isArchived && m.isPublished !== false).slice(0, 2);
  const recommendedVideos = videos.filter((v) => v.isPublished && v.isRecommended).slice(0, 3);

  const dailyMot = motivations.find(
    (m) => m.isPublished && (!m.isIslamicFriendly || user?.islamicRemindersEnabled !== false)
  );

  const weakUnits = useMemo(() => {
    if (attempts.length === 0) return [];
    const latest = attempts[0];
    return computeUnitBreakdown(questions, latest.responses, latest.timeLogs).filter((u) => u.isWeak);
  }, [attempts, questions]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-2xl shadow-md p-6 bg-gradient-to-r from-[#18243D] to-[#0A1F44] text-white">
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
              {user?.pgDegree || user?.college || user?.university
                ? [user?.pgDegree, user?.college, user?.university].filter(Boolean).join(' • ')
                : `Subject: ${user?.subject || 'Political Science'} • ${user?.targetExam || 'UGC NET/JRF'}`}
            </p>
          </div>

          <div className="bg-white/10 rounded-2xl p-4 min-w-[240px] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#E9E3F7]">Overall Progress</span>
              <span className="font-bold text-[#C7A45A]">{progressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div className="h-full bg-[#C7A45A] rounded-full transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="flex justify-between text-[11px] text-white/80">
              <span>Paper 1: {p1Progress}%</span>
              <span>Paper 2 (Pol Sci): {p2Progress}%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Motivation Banner */}
      {user?.motivationalRemindersEnabled !== false && dailyMot && (
        <section className="card-premium p-4 bg-[#E9E3F7]/40 border-l-4 border-l-[#C7A45A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-[#0A1F44] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#C7A45A]" />
              <span>Daily JRF Focus</span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#18243D]">{dailyMot.messageHi}</p>
          </div>
          <Link to="/app/motivation" className="shrink-0 text-xs font-semibold text-[#0A1F44] hover:underline">
            Open Focus Timer →
          </Link>
        </section>
      )}

      {/* Performance Overview */}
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
            { to: '/app/videos', label: 'YouTube Hub', icon: Youtube, bg: 'bg-rose-50 text-rose-900' },
            { to: '/app/ai-teacher', label: 'Ask AI Teacher', icon: Bot, bg: 'bg-[#18243D] text-white' },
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

      {/* Recommended YouTube Lectures */}
      {recommendedVideos.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold flex items-center gap-2">
              <Youtube className="w-4 h-4 text-rose-600" />
              <span>Recommended YouTube Lectures</span>
            </h2>
            <Link to="/app/videos" className="text-xs font-semibold text-[#0A1F44] hover:underline">
              Browse All 15 Categories →
            </Link>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {recommendedVideos.map((v) => (
              <Link key={v.id} to="/app/videos" className="card-premium overflow-hidden hover:shadow-md transition-shadow">
                <img src={getYouTubeThumbnail(v.videoId)} alt={v.title} className="w-full h-32 object-cover" loading="lazy" />
                <div className="p-3 space-y-1">
                  <div className="text-[10px] font-semibold text-[#0A1F44]">{v.category}</div>
                  <div className="text-xs font-semibold line-clamp-2">{v.title}</div>
                  <div className="text-[11px] text-[#18243D]/60">{v.channelName}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Today's Study Plan & Recent Notes / Weak Topics */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="card-premium p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C7A45A]" />
              <span>Today's Study Plan</span>
            </h2>
            <Link to="/app/learning" className="text-xs text-[#0A1F44] font-semibold hover:underline">
              Manage Plan
            </Link>
          </div>
          <div className="space-y-2.5">
            {todaysTasks.map((task) => (
              <label key={task.id} className="flex items-start gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#18243D]/8 cursor-pointer">
                <input type="checkbox" checked={task.isCompleted} onChange={() => toggleStudyTask(task.id)} className="mt-1" />
                <div className="flex-1 text-xs">
                  <div className={task.isCompleted ? 'line-through text-[#18243D]/50' : 'font-medium'}>{task.title}</div>
                  <div className="text-[11px] text-[#18243D]/55 mt-0.5">
                    {task.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • {task.estimatedMinutes} min
                  </div>
                </div>
              </label>
            ))}
          </div>
          {weakUnits.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs">
              <strong className="text-amber-900">Revision Reminder (Weak Topics):</strong>{' '}
              {weakUnits.map((u) => `${u.unitTitleHi} (${u.accuracyPct}%)`).join(', ')}
            </div>
          )}
        </section>

        <section className="card-premium p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-semibold">Recently Uploaded PDFs & Notes</h2>
            <Link to="/app/notes" className="text-xs text-[#0A1F44] font-semibold hover:underline">
              View Library
            </Link>
          </div>
          {latestNotes.map((n) => (
            <div key={n.id} className="p-3.5 rounded-xl bg-[#E9E3F7]/35 border border-[#18243D]/10 space-y-1">
              <div className="text-[10px] font-semibold text-[#0A1F44] uppercase">
                {n.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit {n.unitNumber}
              </div>
              <div className="text-xs font-semibold">{n.title}</div>
              <p className="text-[11px] text-[#18243D]/70 line-clamp-1">{n.description}</p>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};
