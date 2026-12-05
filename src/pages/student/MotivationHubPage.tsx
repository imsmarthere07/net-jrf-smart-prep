import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flame,
  HeartHandshake,
  Pause,
  Play,
  RotateCcw,
  Timer,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ALL_SYLLABUS_UNITS } from '../../data/syllabus';
import { getYouTubeEmbedUrl, getYouTubeThumbnail } from '../../lib/youtube';
import { MotivationVideoCategory, VideoResource } from '../../types';

const MOTIVATION_VIDEO_CATS: ('All' | MotivationVideoCategory)[] = [
  'All',
  'Exam Motivation',
  'Political Science Academic Motivation',
  'Study Motivation Videos',
];

export const MotivationHubPage: React.FC = () => {
  const {
    user,
    updateProfile,
    motivations,
    videos,
    studyTasks,
    toggleStudyTask,
    completedTopicIds,
    attempts,
    examTargetDate,
  } = useApp();

  const [motVideoCat, setMotVideoCat] = useState<'All' | MotivationVideoCategory>('All');
  const [activeMotVideo, setActiveMotVideo] = useState<VideoResource | null>(null);

  // Pomodoro state (25m Focus / 5m Break)
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const nextMode = mode === 'focus' ? 'break' : 'focus';
          setMode(nextMode);
          return nextMode === 'focus' ? 25 * 60 : 5 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const daysToExam = Math.max(
    0,
    Math.ceil((new Date(examTargetDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );

  const visibleMotivations = motivations.filter((m) => {
    if (!m.isPublished) return false;
    if (m.isIslamicFriendly && user?.islamicRemindersEnabled === false) return false;
    return true;
  });

  const totalTopics = ALL_SYLLABUS_UNITS.reduce((s, u) => s + u.topics.length, 0);
  const completedTasksCount = studyTasks.filter((t) => t.isCompleted).length;
  const bestScore = attempts.length > 0 ? Math.max(...attempts.map((a) => a.obtainedMarks)) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
            <Flame className="w-6 h-6 text-[#C7A45A]" />
            <span>JRF Motivation & Success Hub</span>
          </h1>
          <p className="text-xs text-[#18243D]/70">
            UGC NET + JRF लक्ष्य के लिए अनुशासन, निरंतरता, दैनिक लक्ष्य एवं पोमोडोरो फोकस सिस्टम
          </p>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-[#18243D] text-white text-xs flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#C7A45A]" />
          <span>
            Exam Countdown: <strong>{daysToExam} Days</strong> ({examTargetDate})
          </span>
        </div>
      </div>

      {/* Daily Motivation & Optional Islamic-Friendly Reminder */}
      {user?.motivationalRemindersEnabled !== false ? (
        <div className="grid md:grid-cols-2 gap-4">
          {visibleMotivations.slice(0, 2).map((m) => (
            <div
              key={m.id}
              className={`card-premium p-5 space-y-2 border-l-4 ${
                m.isIslamicFriendly ? 'border-l-[#C7A45A] bg-[#FAF8F5]' : 'border-l-[#0A1F44]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-[#0A1F44]">
                <span className="flex items-center gap-1.5">
                  <HeartHandshake className="w-3.5 h-3.5 text-[#C7A45A]" />
                  {m.isIslamicFriendly ? 'Sabr, Shukr & Sincere Effort' : 'Daily JRF Focus'}
                </span>
                <span>{m.publishDate}</span>
              </div>
              <p className="text-sm font-medium leading-relaxed text-[#18243D]">{m.messageHi}</p>
              <p className="text-xs text-[#18243D]/70 italic">{m.messageEn}</p>
              {m.verifiedReference && (
                <div className="text-[11px] font-semibold text-[#C7A45A]">
                  Verified Reference: {m.verifiedReference}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="card-premium p-4 text-xs text-[#18243D]/70 flex items-center justify-between">
          <span>Motivational reminders are currently disabled in your preferences.</span>
          <button
            onClick={() => updateProfile({ motivationalRemindersEnabled: true })}
            className="px-3 py-1.5 rounded-xl bg-[#18243D] text-white font-semibold"
          >
            Enable Reminders
          </button>
        </div>
      )}

      {/* Pomodoro Focus Timer + Genuine Progress Milestones */}
      <div className="grid lg:grid-cols-3 gap-6">
        <section className="card-premium p-6 space-y-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase text-[#0A1F44]">
            <Timer className="w-4 h-4 text-[#00AEEF]" />
            <span>{mode === 'focus' ? 'Deep Study Session (25m)' : 'Short Break (5m)'}</span>
          </div>
          <div className="font-mono text-4xl font-bold text-[#18243D]">
            {mins}:{secs}
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{running ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setMode('focus');
                setSecondsLeft(25 * 60);
              }}
              className="p-2 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </section>

        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-semibold flex items-center gap-2">
            <Award className="w-4 h-4 text-[#C7A45A]" />
            <span>Genuine Progress Milestones</span>
          </h2>
          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-[#FAF8F5] flex justify-between">
              <span>Syllabus Topics Completed</span>
              <strong>
                {completedTopicIds.length} / {totalTopics}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5] flex justify-between">
              <span>Today’s Study Tasks Done</span>
              <strong>
                {completedTasksCount} / {studyTasks.length}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5] flex justify-between">
              <span>Mock Tests Completed</span>
              <strong>{attempts.length}</strong>
            </div>
            <div className="p-3 rounded-xl bg-[#FAF8F5] flex justify-between">
              <span>Best Verified Score</span>
              <strong>{bestScore !== null ? `${bestScore}` : 'Attempt a test'}</strong>
            </div>
          </div>
        </section>

        <section className="card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Revision Checklist</span>
          </h2>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {studyTasks.map((t) => (
              <label key={t.id} className="flex items-start gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={t.isCompleted}
                  onChange={() => toggleStudyTask(t.id)}
                  className="mt-0.5"
                />
                <span className={t.isCompleted ? 'line-through text-[#18243D]/50' : ''}>{t.title}</span>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t border-[#18243D]/10 space-y-1.5 text-[11px]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={user?.motivationalRemindersEnabled !== false}
                onChange={(e) => updateProfile({ motivationalRemindersEnabled: e.target.checked })}
              />
              <span>Show Daily Motivation</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={user?.islamicRemindersEnabled !== false}
                onChange={(e) => updateProfile({ islamicRemindersEnabled: e.target.checked })}
              />
              <span>Show Islamic-Friendly Reflections</span>
            </label>
          </div>
        </section>
      </div>

      {/* Motivation Video Hub */}
      <section className="card-premium p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold flex items-center gap-2">
            <Youtube className="w-5 h-5 text-rose-600" />
            <span>JRF Motivation & Study Videos</span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {MOTIVATION_VIDEO_CATS.map((cat) => (
              <button
                key={cat}
                onClick={() => setMotVideoCat(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium ${
                  motVideoCat === cat ? 'bg-[#18243D] text-white' : 'bg-[#FAF8F5] text-[#18243D]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {videos.filter(
          (v) =>
            v.isPublished &&
            v.isMotivationVideo &&
            (motVideoCat === 'All' || v.motivationCategory === motVideoCat)
        ).length === 0 ? (
          <p className="text-xs text-[#18243D]/60">
            अभी इस श्रेणी में कोई प्रकाशित मोटिवेशन वीडियो नहीं है। Admin जल्द ही सत्यापित वीडियो जोड़ सकते हैं।
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos
              .filter(
                (v) =>
                  v.isPublished &&
                  v.isMotivationVideo &&
                  (motVideoCat === 'All' || v.motivationCategory === motVideoCat)
              )
              .map((v) => (
                <div key={v.id} className="rounded-xl border border-[#18243D]/10 overflow-hidden bg-[#FAF8F5]">
                  <img src={getYouTubeThumbnail(v.videoId)} alt={v.title} className="w-full h-36 object-cover" />
                  <div className="p-3 space-y-1.5">
                    <div className="text-[10px] font-semibold text-[#0A1F44]">{v.motivationCategory}</div>
                    <div className="text-xs font-semibold line-clamp-2">{v.title}</div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => setActiveMotVideo(v)}
                        className="flex-1 py-1.5 rounded-lg bg-[#18243D] text-white text-xs font-semibold"
                      >
                        Watch Here
                      </button>
                      <a
                        href={v.youtubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-white border text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {activeMotVideo && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="card-premium max-w-2xl w-full overflow-hidden">
            <div className="p-3 bg-[#18243D] text-white flex justify-between items-center text-xs font-semibold">
              <span className="truncate">{activeMotVideo.title}</span>
              <button onClick={() => setActiveMotVideo(null)} aria-label="Close video">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <iframe src={getYouTubeEmbedUrl(activeMotVideo.videoId)} title={activeMotVideo.title} className="w-full h-full" allowFullScreen />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
