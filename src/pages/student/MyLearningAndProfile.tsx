import React, { useState } from 'react';
import { Calendar, Download, Plus, Save, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaperType, PreferredLanguage } from '../../types';

export const MyLearningPage: React.FC = () => {
  const { studyTasks, addStudyTask, toggleStudyTask } = useApp();
  const [title, setTitle] = useState('');
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [unitNumber, setUnitNumber] = useState(1);
  const [minutes, setMinutes] = useState(45);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addStudyTask({
      title: title.trim(),
      paperType,
      unitNumber,
      scheduledDate: new Date().toISOString().slice(0, 10),
      estimatedMinutes: minutes,
      isCompleted: false,
    });
    setTitle('');
  };

  const completedCount = studyTasks.filter((t) => t.isCompleted).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">My Learning & Personalized Study Planner</h1>
        <p className="text-xs text-[#18243D]/70">
          दैनिक अध्ययन लक्ष्य, साप्ताहिक पुनरावृत्ति और व्यक्तिगत कार्य सूची ({completedCount}/{studyTasks.length} पूर्ण)
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <form onSubmit={handleAdd} className="card-premium p-5 space-y-3.5 h-fit">
          <h2 className="font-heading text-sm font-semibold flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#C7A45A]" />
            <span>Add Study Task</span>
          </h2>
          <div>
            <label className="block text-xs font-medium mb-1">Task Description</label>
            <input
              type="text"
              required
              placeholder="e.g., Revise Kautilya Saptanga Theory"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1">Paper</label>
              <select
                value={paperType}
                onChange={(e) => setPaperType(e.target.value as PaperType)}
                className="w-full px-2.5 py-2 rounded-xl border border-[#18243D]/15 text-xs"
              >
                <option value="paper_1">Paper 1</option>
                <option value="paper_2">Paper 2</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Unit (1–10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={unitNumber}
                onChange={(e) => setUnitNumber(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#18243D]/15 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Estimated Minutes</label>
            <input
              type="number"
              min={10}
              max={240}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold hover:bg-[#0A1F44]"
          >
            Add to Schedule
          </button>
        </form>

        <div className="lg:col-span-2 card-premium p-5 space-y-3">
          <h2 className="font-heading text-sm font-semibold flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#00AEEF]" />
            <span>Active Study Tasks</span>
          </h2>
          {studyTasks.map((t) => (
            <label
              key={t.id}
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#18243D]/10 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={t.isCompleted}
                onChange={() => toggleStudyTask(t.id)}
                className="mt-1"
              />
              <div className="flex-1">
                <div className={`text-sm font-medium ${t.isCompleted ? 'line-through text-[#18243D]/50' : ''}`}>
                  {t.title}
                </div>
                <div className="text-[11px] text-[#18243D]/60 mt-0.5">
                  {t.paperType === 'paper_1' ? 'Paper 1' : 'Paper 2'} • Unit {t.unitNumber} • {t.scheduledDate} • {t.estimatedMinutes} min
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export const MyProfilePage: React.FC = () => {
  const { user, updateProfile, exportStudentData } = useApp();
  const [subject, setSubject] = useState(user?.subject || 'Political Science');
  const [targetGoal, setTargetGoal] = useState<'JRF' | 'NET' | 'Both'>(user?.targetGoal || 'JRF');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(user?.preferredLanguage || 'hi');
  const [dailyTarget, setDailyTarget] = useState(user?.dailyStudyTargetMinutes || 180);
  const [learningStyle, setLearningStyle] = useState(
    user?.learningStyle || 'Conceptual explanations and MCQ practice'
  );
  const [motEnabled, setMotEnabled] = useState(user?.motivationalRemindersEnabled !== false);
  const [islamicEnabled, setIslamicEnabled] = useState(user?.islamicRemindersEnabled !== false);

  // Personal Academic Profile — Optional (genuinely blank until student voluntarily enters)
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [college, setCollege] = useState(user?.college || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [graduationDegree, setGraduationDegree] = useState(user?.graduationDegree || '');
  const [graduationYear, setGraduationYear] = useState(user?.graduationYear ? String(user.graduationYear) : '');
  const [graduationPercentage, setGraduationPercentage] = useState(
    user?.graduationPercentage !== null && user?.graduationPercentage !== undefined
      ? String(user.graduationPercentage)
      : ''
  );
  const [pgDegree, setPgDegree] = useState(user?.pgDegree || '');
  const [pgSession, setPgSession] = useState(user?.pgSession || '');
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      subject: subject.trim() || 'Political Science',
      targetGoal,
      preferredLanguage,
      dailyStudyTargetMinutes: dailyTarget,
      learningStyle: learningStyle.trim() || 'Conceptual explanations and MCQ practice',
      motivationalRemindersEnabled: motEnabled,
      islamicRemindersEnabled: islamicEnabled,
      fullName: fullName.trim(),
      college: college.trim(),
      university: university.trim(),
      graduationDegree: graduationDegree.trim(),
      graduationYear: graduationYear.trim() ? Number(graduationYear) : null,
      graduationPercentage: graduationPercentage.trim() ? Number(graduationPercentage) : null,
      pgDegree: pgDegree.trim(),
      pgSession: pgSession.trim(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold">My Learning Preferences & Profile</h1>
        <p className="text-xs text-[#18243D]/70">
          अध्ययन प्राथमिकताएँ (Learning Preferences) एवं वैकल्पिक व्यक्तिगत शैक्षणिक विवरण
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section A: Learning Preferences */}
        <section className="card-premium p-6 space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-[#18243D]/10">
            <div className="p-2.5 rounded-xl bg-[#E9E3F7] text-[#18243D]">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading font-semibold text-base">A. Learning Preferences</h2>
              <p className="text-xs text-[#18243D]/65">{user.email}</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Examination Goal (UGC NET/JRF)</label>
              <select
                value={targetGoal}
                onChange={(e) => setTargetGoal(e.target.value as 'JRF' | 'NET' | 'Both')}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              >
                <option value="JRF">JRF</option>
                <option value="NET">NET</option>
                <option value="Both">Both (NET + JRF)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred Explanation Language</label>
              <select
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as PreferredLanguage)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              >
                <option value="hi">Simple Hindi + English Terminology</option>
                <option value="hinglish">Hinglish</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Daily Study Target (Minutes)</label>
              <input
                type="number"
                min={30}
                max={600}
                value={dailyTarget}
                onChange={(e) => setDailyTarget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Learning Style</label>
              <input
                type="text"
                value={learningStyle}
                onChange={(e) => setLearningStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#E9E3F7]/40 text-xs flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={motEnabled} onChange={(e) => setMotEnabled(e.target.checked)} />
              <span>Enable Daily JRF Motivation</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={islamicEnabled} onChange={(e) => setIslamicEnabled(e.target.checked)} />
              <span>Enable Islamic-Friendly Reminders</span>
            </label>
          </div>
        </section>

        {/* Section B: Personal Academic Profile — Optional */}
        <section className="card-premium p-6 space-y-4">
          <div className="pb-2 border-b border-[#18243D]/10">
            <h2 className="font-heading font-semibold text-base">B. Personal Academic Profile — Optional</h2>
            <p className="text-xs text-[#18243D]/65">
              सभी व्यक्तिगत विवरण वैकल्पिक हैं और केवल आपकी सहमति से सहेजे जाते हैं।
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium mb-1">Student Name</label>
              <input
                type="text"
                placeholder="Enter your name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">College</label>
              <input
                type="text"
                placeholder="Enter your college"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">University</label>
              <input
                type="text"
                placeholder="Enter your university"
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Graduation Qualification</label>
              <select
                value={graduationDegree}
                onChange={(e) => setGraduationDegree(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 bg-white"
              >
                <option value="">Select your qualification</option>
                <option value="B.A. Political Science">B.A. Political Science</option>
                <option value="B.A. Humanities / Social Sciences">B.A. Humanities / Social Sciences</option>
                <option value="B.Sc. / B.Com. / Other">B.Sc. / B.Com. / Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Graduation Year (Optional)</label>
              <input
                type="number"
                placeholder="Enter graduation year"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Graduation % (Optional)</label>
              <input
                type="number"
                step="0.1"
                placeholder="Enter percentage"
                value={graduationPercentage}
                onChange={(e) => setGraduationPercentage(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Postgraduation Qualification</label>
              <select
                value={pgDegree}
                onChange={(e) => setPgDegree(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15 bg-white"
              >
                <option value="">Select your qualification</option>
                <option value="M.A. Political Science">M.A. Political Science</option>
                <option value="M.A. International Relations / Public Admin">M.A. International Relations / Public Admin</option>
                <option value="Other Postgraduate Degree">Other Postgraduate Degree</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Postgraduation Session (Optional)</label>
              <input
                type="text"
                placeholder="Enter PG session (e.g., 2024-2026)"
                value={pgSession}
                onChange={(e) => setPgSession(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#18243D]/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold hover:bg-[#0A1F44]"
            >
              <Save className="w-4 h-4" />
              <span>Save Preferences & Profile</span>
            </button>
            <button
              type="button"
              onClick={exportStudentData}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#18243D]/15 text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>Export My Data (JSON)</span>
            </button>
          </div>

          {saved && (
            <div className="text-xs text-emerald-700 font-medium">
              प्राथमिकताएँ एवं प्रोफ़ाइल सफलतापूर्वक सहेजी गईं!
            </div>
          )}
        </section>
      </form>
    </div>
  );
};
