import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Eye,
  FileText,
  Flame,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { computeUnitBreakdown, formatDuration } from '../../lib/examEngine';
import { computeRiskLevel, summarizeProctoringEvents } from '../../lib/proctoring';
import {
  draftToExamQuestion,
  ExtractedDraftQuestion,
  extractFromImageFile,
  extractFromPdfFile,
} from '../../lib/ocrPipeline';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getPrivateStudyMaterialUrl, uploadPrivateStudyPdf } from '../../lib/supabaseService';
import { parseAnswerKeyText } from '../../lib/studentNameAuth';
import { extractYouTubeVideoId, getYouTubeThumbnail, YOUTUBE_CATEGORIES } from '../../lib/youtube';
import {
  DifficultyLevel,
  ExamQuestion,
  MaterialCategory,
  MotivationVideoCategory,
  PaperType,
  QuestionLanguage,
  QuestionType,
  VideoCategory,
} from '../../types';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/notes', label: 'Notes Library', icon: FileText },
  { to: '/admin/pdf-upload', label: 'PDF Upload', icon: Upload },
  { to: '/admin/tests', label: 'Test Management', icon: BookOpen },
  { to: '/admin/upload', label: 'PDF Question Scanner', icon: PlusCircle },
  { to: '/admin/answers', label: 'Answer Key Scanner', icon: KeyRound },
  { to: '/admin/questions', label: 'Question Bank', icon: ClipboardList },
  { to: '/admin/students', label: 'Student Management', icon: Users },
  { to: '/admin/results', label: 'Exam Results', icon: BarChart3 },
  { to: '/admin/videos', label: 'Learning Videos', icon: Youtube },
  { to: '/admin/motivation', label: 'Motivation Videos', icon: Flame },
  { to: '/admin/audit-logs', label: 'Security and Audit Logs', icon: ShieldCheck },
  { to: '/admin/monitoring', label: 'Exam Monitoring', icon: Eye },
  { to: '/admin/settings', label: 'Admin Account Settings', icon: Settings },
];

const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'Paper 1 notes',
  'Political Science Paper 2 notes',
  'Unit-wise notes',
  'Topic-wise notes',
  'Previous-year question papers',
  'Model papers',
  'Revision notes',
  'Current affairs material',
  'Practice worksheets',
];

export const AdminPortal: React.FC = () => {
  const { user, logout } = useApp();
  const navigate = useNavigate();

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="card-premium p-6 max-w-md text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
          <h1 className="font-heading text-lg font-bold">Authorized Administrator Access Only</h1>
          <p className="text-xs text-[#18243D]/70">
            यह मार्ग केवल व्यवस्थापक (Admin) के लिए सुरक्षित है।
          </p>
          <Link
            to="/admin/login"
            className="inline-block px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
          >
            Go to Admin Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col lg:flex-row">
      <aside className="lg:w-64 bg-[#0A1F44] text-white p-4 space-y-4 shrink-0">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <div className="font-heading font-bold text-sm text-[#C7A45A]">ADMIN PORTAL</div>
            <div className="text-[11px] text-white/70">NET/JRF Smart Academy</div>
          </div>
          <Link to="/app" className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20">
            Student View
          </Link>
        </div>
        <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
          {ADMIN_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium ${
                    isActive ? 'bg-[#C7A45A] text-[#18243D] font-semibold' : 'text-white/80 hover:bg-white/10'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/admin/login'))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Secure Logout</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-6xl w-full">
        <Routes>
          <Route index element={<AdminExecutiveDashboard />} />
          <Route path="students" element={<AdminStudentsView />} />
          <Route path="notes" element={<AdminContentManagementView />} />
          <Route path="pdf-upload" element={<AdminContentManagementView />} />
          <Route path="mcq-builder" element={<AdminMcqBuilderView />} />
          <Route path="questions" element={<AdminQuestionBankView />} />
          <Route path="upload" element={<AdminUploadQuestionsView />} />
          <Route path="answers" element={<AdminAnswerKeyView />} />
          <Route path="tests" element={<AdminTestManagementView />} />
          <Route path="videos" element={<AdminYouTubeManagerView />} />
          <Route path="motivation" element={<AdminMotivationManagerView />} />
          <Route path="monitoring" element={<AdminMonitoringView />} />
          <Route path="audit-logs" element={<AdminAuditLogsView />} />
          <Route path="results" element={<AdminResultsView />} />
          <Route path="settings" element={<AdminSettingsView />} />
        </Routes>
      </main>
    </div>
  );
};

const AdminExecutiveDashboard: React.FC = () => {
  const { managedStudents, exams, questions, attempts, studyMaterials, videos } = useApp();
  const avgScore =
    attempts.length > 0
      ? Math.round((attempts.reduce((s, a) => s + a.accuracyPct, 0) / attempts.length) * 10) / 10
      : 0;

  const weakestUnits = useMemo(() => {
    if (attempts.length === 0) return [];
    const latest = attempts[0];
    return computeUnitBreakdown(questions, latest.responses, latest.timeLogs).filter((u) => u.isWeak);
  }, [attempts, questions]);

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Executive Dashboard</h1>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Registered Students', value: managedStudents.length },
          { label: 'Active Students', value: managedStudents.filter((s) => s.isActive).length },
          { label: 'PDFs / Notes Uploaded', value: studyMaterials.filter((m) => !m.isArchived).length },
          { label: 'Total Questions', value: questions.length },
          { label: 'Tests Created', value: exams.filter((e) => !e.isArchived).length },
          { label: 'Tests Attempted', value: attempts.length },
          { label: 'Average Accuracy', value: attempts.length > 0 ? `${avgScore}%` : '—' },
          { label: 'Approved Videos', value: videos.filter((v) => v.isPublished).length },
        ].map((s) => (
          <div key={s.label} className="card-premium p-4">
            <div className="font-heading text-2xl font-bold text-[#0A1F44]">{s.value}</div>
            <div className="text-xs text-[#18243D]/65">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card-premium p-5 space-y-2">
          <h2 className="font-heading text-sm font-bold">Weakest Topics (From Student Attempts)</h2>
          {weakestUnits.length === 0 ? (
            <p className="text-xs text-[#18243D]/60">No weak-topic alerts yet (awaiting test attempts).</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {weakestUnits.map((u) => (
                <span key={`${u.paperType}-${u.unitNumber}`} className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                  {u.paperType === 'paper_1' ? 'P1' : 'P2'} U{u.unitNumber}: {u.unitTitleHi} ({u.accuracyPct}%)
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="card-premium p-5 space-y-2">
          <h2 className="font-heading text-sm font-bold">Recent Student Activity</h2>
          {attempts.length === 0 ? (
            <p className="text-xs text-[#18243D]/60">No recent exam submissions recorded.</p>
          ) : (
            attempts.slice(0, 3).map((a) => (
              <div key={a.id} className="text-xs flex justify-between p-2 rounded-lg bg-[#FAF8F5]">
                <span>{a.examTitle}</span>
                <strong>{a.obtainedMarks}/{a.totalMarks}</strong>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const AdminStudentsView: React.FC = () => {
  const { managedStudents, toggleStudentActive, approveStudent, rejectStudent, attempts } = useApp();
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Student Management</h1>
      <div className="card-premium overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF8F5] border-b">
            <tr>
              <th className="p-3">Student</th>
              <th className="p-3">Academic Info</th>
              <th className="p-3">Tests / Avg</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {managedStudents.map((s) => {
              const sAttempts = attempts.filter((a) => a.studentId === s.studentId);
              const avg =
                sAttempts.length > 0
                  ? Math.round(sAttempts.reduce((sum, a) => sum + a.accuracyPct, 0) / sAttempts.length)
                  : 0;
              return (
                <tr key={s.studentId} className="border-b last:border-0">
                  <td className="p-3">
                    <div className="font-semibold">{s.fullName || 'Configurable Aspirant'}</div>
                    <div className="text-[#18243D]/60">{s.email}</div>
                  </td>
                  <td className="p-3">
                    {s.college || s.university || s.pgDegree
                      ? [s.college, s.university, s.pgDegree].filter(Boolean).join(' • ')
                      : 'Not provided'}
                  </td>
                  <td className="p-3">
                    {sAttempts.length} tests {sAttempts.length > 0 ? `• ${avg}%` : ''}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full font-semibold ${
                        s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {s.approvalStatus}
                    </span>
                  </td>
                  <td className="p-3 flex flex-wrap gap-1.5">
                    {s.approvalStatus === 'pending' && (
                      <>
                        <button
                          onClick={() => approveStudent(s.studentId)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => rejectStudent(s.studentId)}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 text-white"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => toggleStudentActive(s.studentId)}
                      className="px-2.5 py-1 rounded-lg bg-[#E9E3F7] text-[#18243D]"
                    >
                      {s.isActive ? 'Suspend' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminContentManagementView: React.FC = () => {
  const { studyMaterials, addStudyMaterial, updateStudyMaterial, deleteStudyMaterial, toggleArchiveMaterial } =
    useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [unitNumber, setUnitNumber] = useState(1);
  const [topicTitle, setTopicTitle] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('Political Science Paper 2 notes');
  const [language, setLanguage] = useState<'Hindi' | 'English' | 'Both'>('Both');
  const [publishDate, setPublishDate] = useState(new Date().toISOString().slice(0, 10));
  const [contentHi, setContentHi] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFileError('');
    if (!title.trim()) return;
    if (pdfFile) {
      if (!pdfFile.name.toLowerCase().endsWith('.pdf') && pdfFile.type !== 'application/pdf') {
        setFileError('Invalid file type: Only PDF (.pdf) files are allowed.');
        return;
      }
      if (pdfFile.size > 20 * 1024 * 1024) {
        setFileError('File too large: Maximum allowed PDF size is 20 MB.');
        return;
      }
    }
    setUploading(true);
    let storagePath: string | undefined;
    if (pdfFile) {
      const uploadedPath = await uploadPrivateStudyPdf(pdfFile, paperType, unitNumber);
      storagePath = uploadedPath || `local-pdf/${pdfFile.name}`;
    }
    addStudyMaterial({
      id: `mat-${Date.now()}`,
      paperType,
      unitNumber,
      topicTitle: topicTitle.trim() || `Unit ${unitNumber}`,
      category,
      language,
      title: title.trim(),
      description: description.trim() || contentHi.slice(0, 100),
      contentHi: contentHi.trim() || `PDF Resource: ${pdfFile?.name || title}`,
      fileName: pdfFile?.name,
      storagePath,
      publishDate,
      isPublished: true,
      isArchived: false,
    });
    setUploading(false);
    setTitle('');
    setDescription('');
    setContentHi('');
    setTopicTitle('');
    setPdfFile(null);
  };

  const filtered = studyMaterials.filter(
    (m) =>
      !search.trim() ||
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      (m.category || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">Content & PDF Upload Management</h1>
      <form onSubmit={handlePublish} className="card-premium p-5 space-y-3">
        <h2 className="font-heading text-sm font-bold">Upload PDF / Study Material</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            placeholder="Resource Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 rounded-xl border text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MaterialCategory)}
            className="px-3 py-2 rounded-xl border text-xs"
          >
            {MATERIAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select
            value={paperType}
            onChange={(e) => setPaperType(e.target.value as PaperType)}
            className="px-3 py-2 rounded-xl border text-xs"
          >
            <option value="paper_1">Paper 1</option>
            <option value="paper_2">Paper 2</option>
          </select>
          <input
            type="number"
            min={1}
            max={10}
            value={unitNumber}
            onChange={(e) => setUnitNumber(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border text-xs"
            placeholder="Unit (1-10)"
          />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'Hindi' | 'English' | 'Both')}
            className="px-3 py-2 rounded-xl border text-xs"
          >
            <option value="Both">Hindi + English</option>
            <option value="Hindi">Hindi</option>
            <option value="English">English</option>
          </select>
          <input
            type="date"
            value={publishDate}
            onChange={(e) => setPublishDate(e.target.value)}
            className="px-3 py-2 rounded-xl border text-xs"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <input
            type="text"
            placeholder="Topic Name"
            value={topicTitle}
            onChange={(e) => setTopicTitle(e.target.value)}
            className="px-3 py-2 rounded-xl border text-xs"
          />
          <input
            type="text"
            placeholder="Short Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="px-3 py-2 rounded-xl border text-xs"
          />
        </div>

        <textarea
          rows={3}
          placeholder="Study notes summary / Hindi-English key concepts..."
          value={contentHi}
          onChange={(e) => setContentHi(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border text-xs"
        />

        {fileError && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{fileError}</div>}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
            className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#E9E3F7] file:text-[#18243D] file:font-semibold"
          />
          <button
            type="submit"
            disabled={uploading}
            className="px-5 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold"
          >
            {uploading ? 'Uploading...' : 'Publish Resource'}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        <input
          type="text"
          placeholder="Filter resources..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border text-xs bg-white"
        />
        {filtered.map((m) => (
          <div key={m.id} className="card-premium p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-semibold">{m.title}</div>
              <div className="text-[#18243D]/60">
                {m.category || 'Notes'} • {m.paperType} • Unit {m.unitNumber} • {m.publishDate}
                {m.fileName ? ` • PDF: ${m.fileName}` : ''}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {m.storagePath && (
                <button
                  type="button"
                  onClick={async () => {
                    const url = await getPrivateStudyMaterialUrl(m.storagePath!);
                    if (url) window.open(url, '_blank', 'noopener,noreferrer');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border font-semibold"
                >
                  Preview PDF
                </button>
              )}
              <label className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border cursor-pointer">
                Replace PDF
                <input
                  type="file"
                  accept=".pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const newPath = await uploadPrivateStudyPdf(f, m.paperType, m.unitNumber);
                    updateStudyMaterial(m.id, {
                      fileName: f.name,
                      storagePath: newPath || `local-pdf/${f.name}`,
                    });
                  }}
                />
              </label>
              <button
                onClick={() => updateStudyMaterial(m.id, { isPublished: !(m.isPublished ?? true) })}
                className="px-2.5 py-1 rounded-lg bg-[#E9E3F7] text-[#18243D] font-semibold"
              >
                {m.isPublished === false ? 'Publish' : 'Visible'}
              </button>
              <button onClick={() => toggleArchiveMaterial(m.id)} className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border">
                {m.isArchived ? 'Unarchive' : 'Archive'}
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Delete "${m.title}"?`)) deleteStudyMaterial(m.id);
                }}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                aria-label="Delete material"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminMcqBuilderView: React.FC = () => {
  const { addQuestions, questions } = useApp();
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [unitNumber, setUnitNumber] = useState(1);
  const [questionType, setQuestionType] = useState<QuestionType>('mcq');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [language, setLanguage] = useState<QuestionLanguage>('hi');
  const [questionTextHi, setQuestionTextHi] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctOption, setCorrectOption] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [explanationHi, setExplanationHi] = useState('');
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSave = (publishNow: boolean) => {
    if (!questionTextHi.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) return;
    const nextNum = (questions.length > 0 ? Math.max(...questions.map((q) => q.questionNumber)) : 0) + 1;
    const newQ: ExamQuestion = {
      id: `manual-q-${Date.now()}`,
      questionNumber: nextNum,
      paperType,
      unitNumber,
      unitTitleHi: paperType === 'paper_1' ? `Paper 1 Unit ${unitNumber}` : `Paper 2 Unit ${unitNumber}`,
      difficulty,
      language,
      questionType,
      questionTextHi: questionTextHi.trim(),
      options: [
        { label: 'A', textHi: optA.trim() },
        { label: 'B', textHi: optB.trim() },
        { label: 'C', textHi: optC.trim() },
        { label: 'D', textHi: optD.trim() },
      ],
      correctOption,
      explanationHi: explanationHi.trim() || 'Verified by Administrator.',
      sourcePage: 1,
      isAdminApproved: true,
      isPublished: publishNow,
    };
    addQuestions([newQ]);
    setMsg(`Question Q${nextNum} saved (${publishNow ? 'Published' : 'Draft'}).`);
    setQuestionTextHi('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setExplanationHi('');
    setPreview(false);
  };

  const handleJsonBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<ExamQuestion>[];
      const baseNum = questions.length > 0 ? Math.max(...questions.map((q) => q.questionNumber)) : 0;
      const imported: ExamQuestion[] = parsed.map((p, idx) => ({
        id: `bulk-q-${Date.now()}-${idx}`,
        questionNumber: p.questionNumber || baseNum + idx + 1,
        paperType: p.paperType || 'paper_2',
        unitNumber: p.unitNumber || 1,
        unitTitleHi: p.unitTitleHi || 'Imported Unit',
        questionType: p.questionType || 'mcq',
        questionTextHi: p.questionTextHi || '',
        options: p.options || [],
        correctOption: p.correctOption || 'A',
        explanationHi: p.explanationHi || '',
        sourcePage: p.sourcePage || 1,
        isAdminApproved: false,
        isPublished: false,
      }));
      addQuestions(imported);
      setMsg(`Imported ${imported.length} questions into Review Queue (pending approval).`);
    } catch {
      setMsg('Invalid JSON file format.');
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-xl font-bold">MCQ Question Builder</h1>
        <label className="px-3 py-1.5 rounded-xl bg-[#E9E3F7] text-[#18243D] text-xs font-semibold cursor-pointer">
          Bulk Import JSON
          <input type="file" accept=".json" onChange={handleJsonBulkImport} className="hidden" />
        </label>
      </div>

      {msg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs">{msg}</div>}

      <div className="card-premium p-5 space-y-3 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <select value={paperType} onChange={(e) => setPaperType(e.target.value as PaperType)} className="px-2.5 py-2 rounded-xl border">
            <option value="paper_1">Paper 1</option>
            <option value="paper_2">Paper 2</option>
          </select>
          <input type="number" min={1} max={10} value={unitNumber} onChange={(e) => setUnitNumber(Number(e.target.value))} className="px-2.5 py-2 rounded-xl border" placeholder="Unit" />
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className="px-2.5 py-2 rounded-xl border">
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <select value={language} onChange={(e) => setLanguage(e.target.value as QuestionLanguage)} className="px-2.5 py-2 rounded-xl border">
            <option value="hi">Hindi</option>
            <option value="en">English</option>
            <option value="both">Both</option>
          </select>
        </div>

        <select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)} className="w-full px-3 py-2 rounded-xl border">
          <option value="mcq">Single Correct MCQ</option>
          <option value="assertion_reason">Assertion and Reason</option>
          <option value="statement">Statement I and II</option>
          <option value="match">Match the Following</option>
          <option value="chronological">Chronological Ordering</option>
          <option value="comprehension">Comprehension-based MCQ</option>
        </select>

        <textarea rows={3} placeholder="Question text (Hindi / English)..." value={questionTextHi} onChange={(e) => setQuestionTextHi(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm" />
        <div className="grid sm:grid-cols-2 gap-2.5">
          <input type="text" placeholder="Option (A)" value={optA} onChange={(e) => setOptA(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" placeholder="Option (B)" value={optB} onChange={(e) => setOptB(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" placeholder="Option (C)" value={optC} onChange={(e) => setOptC(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" placeholder="Option (D)" value={optD} onChange={(e) => setOptD(e.target.value)} className="px-3 py-2 rounded-xl border" />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <select value={correctOption} onChange={(e) => setCorrectOption(e.target.value as 'A' | 'B' | 'C' | 'D')} className="px-3 py-2 rounded-xl border font-semibold">
            <option value="A">Correct: A</option>
            <option value="B">Correct: B</option>
            <option value="C">Correct: C</option>
            <option value="D">Correct: D</option>
          </select>
          <input type="text" placeholder="Verified Explanation..." value={explanationHi} onChange={(e) => setExplanationHi(e.target.value)} className="sm:col-span-2 px-3 py-2 rounded-xl border" />
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" onClick={() => setPreview((v) => !v)} className="px-4 py-2 rounded-xl bg-[#FAF8F5] border font-semibold">
            {preview ? 'Hide Preview' : 'Preview Question'}
          </button>
          <button type="button" onClick={() => handleSave(false)} className="px-4 py-2 rounded-xl bg-[#E9E3F7] text-[#18243D] font-semibold">
            Save as Draft
          </button>
          <button type="button" onClick={() => handleSave(true)} className="px-4 py-2 rounded-xl bg-[#18243D] text-white font-semibold">
            Verify & Publish
          </button>
        </div>
      </div>

      {preview && questionTextHi && (
        <div className="card-premium p-5 bg-[#E9E3F7]/30 space-y-2 text-xs">
          <div className="font-bold">PREVIEW ({difficulty.toUpperCase()})</div>
          <p className="text-sm font-medium">{questionTextHi}</p>
          <div>(A) {optA} | (B) {optB} | (C) {optC} | (D) {optD}</div>
          <div className="text-emerald-800 font-semibold">Answer: ({correctOption}) — {explanationHi}</div>
        </div>
      )}
    </div>
  );
};

const AdminQuestionBankView: React.FC = () => {
  const { questions, publishQuestion, deleteQuestion } = useApp();
  const [filter, setFilter] = useState<'all' | PaperType>('all');
  const list = questions.filter((q) => filter === 'all' || q.paperType === filter);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-xl font-bold">Question Bank ({list.length})</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value as 'all' | PaperType)} className="px-3 py-1.5 rounded-xl border text-xs bg-white">
          <option value="all">All Papers</option>
          <option value="paper_1">Paper 1</option>
          <option value="paper_2">Paper 2</option>
        </select>
      </div>
      <div className="space-y-2 max-h-[550px] overflow-y-auto">
        {list.slice(0, 60).map((q) => (
          <div key={q.id} className="card-premium p-3.5 text-xs flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold">
                Q{q.questionNumber} • {q.paperType === 'paper_1' ? 'P1' : 'P2'} Unit {q.unitNumber} (Page {q.sourcePage})
              </div>
              <div className="text-[#18243D]/80 line-clamp-2 mt-0.5">{q.questionTextHi}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => publishQuestion(q.id, !q.isPublished)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  q.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                }`}
              >
                {q.isPublished ? 'Published' : 'Draft'}
              </button>
              <button
                onClick={() => {
                  if (window.confirm(`Delete Q${q.questionNumber}?`)) deleteQuestion(q.id);
                }}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                aria-label="Delete question"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const QUESTION_TYPES: QuestionType[] = [
  'mcq',
  'assertion_reason',
  'statement',
  'match',
  'chronological',
  'comprehension',
  'numerical',
  'diagram',
];

const AdminUploadQuestionsView: React.FC = () => {
  const { addQuestions, addExam } = useApp();
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [sourceFileName, setSourceFileName] = useState('');
  const [drafts, setDrafts] = useState<ExtractedDraftQuestion[]>([]);
  const [answerKeyRaw, setAnswerKeyRaw] = useState('');
  const [detectedAnswers, setDetectedAnswers] = useState<Record<number, 'A' | 'B' | 'C' | 'D'>>({});
  const [flaggedNums, setFlaggedNums] = useState<Record<number, boolean>>({});
  const [approvedAll, setApprovedAll] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [newTestTitle, setNewTestTitle] = useState('');
  const [paperMode, setPaperMode] = useState<'paper_1_practice' | 'paper_2_practice' | 'full_combined'>('paper_2_practice');
  const [marksPerQ, setMarksPerQ] = useState(2);
  const [negativeMarks, setNegativeMarks] = useState(0);
  const [newTestDuration, setNewTestDuration] = useState(60);
  const [publishNow, setPublishNow] = useState(true);
  const [savedMsg, setSavedMsg] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavedMsg('');
    setDrafts([]);
    setApprovedAll(false);
    setShowPreview(false);
    setSourceFileName(file.name);
    if (!newTestTitle) {
      setNewTestTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const res = await extractFromPdfFile(file, (pct, st) => {
        setProgress(pct);
        setStage(st);
      });
      setDrafts(res.drafts);
    } else {
      const res = await extractFromImageFile(file, (pct, st) => {
        setProgress(pct);
        setStage(st);
      });
      setDrafts(res.drafts);
    }
  };

  const handleAnswerKeyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let extracted = '';
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const res = await extractFromPdfFile(file, () => {});
      extracted = res.drafts.map((d) => `${d.questionNumber} ${d.questionTextHi}`).join('\n');
    } else if (file.type.startsWith('image/')) {
      const res = await extractFromImageFile(file, () => {});
      extracted = res.drafts.map((d) => `${d.questionNumber} ${d.questionTextHi}`).join('\n');
    } else {
      extracted = await file.text();
    }
    const merged = answerKeyRaw ? `${answerKeyRaw}\n${extracted}` : extracted;
    setAnswerKeyRaw(merged);
    setDetectedAnswers(parseAnswerKeyText(merged));
  };

  const handleApplyAnswerKey = () => {
    const map = parseAnswerKeyText(answerKeyRaw);
    setDetectedAnswers(map);
    const nextFlags: Record<number, boolean> = {};
    drafts.forEach((d) => {
      if (!map[d.questionNumber]) nextFlags[d.questionNumber] = true;
    });
    setFlaggedNums(nextFlags);
  };

  const updateDraft = (qNum: number, patch: Partial<ExtractedDraftQuestion>) => {
    setDrafts((prev) => prev.map((d) => (d.questionNumber === qNum ? { ...d, ...patch } : d)));
  };

  const handleImportDrafts = () => {
    addQuestions(drafts.map(draftToExamQuestion));
    setSavedMsg(`${drafts.length} OCR-extracted questions added to Review Queue (never auto-published).`);
    setDrafts([]);
  };

  const handleCreateTestFromScan = () => {
    if (drafts.length === 0 || !approvedAll) return;
    const keyMap = { ...parseAnswerKeyText(answerKeyRaw), ...detectedAnswers };
    const createdQuestions: ExamQuestion[] = drafts.map((d) => {
      const q = draftToExamQuestion(d);
      const mappedOpt = keyMap[d.questionNumber];
      return {
        ...q,
        correctOption: mappedOpt || q.correctOption || 'A',
        explanationHi: sourceFileName ? `Source: ${sourceFileName} (Page ${d.sourcePage})` : q.explanationHi,
        isAdminApproved: true,
        isPublished: publishNow,
      };
    });

    const examId = `scanned-test-${Date.now()}`;
    const title = newTestTitle.trim() || `Scanned Mock Test (${createdQuestions.length} Qs)`;

    addQuestions(createdQuestions);
    addExam({
      id: examId,
      title,
      mode: paperMode,
      totalQuestions: createdQuestions.length,
      totalMarks: createdQuestions.length * marksPerQ,
      marksPerQuestion: marksPerQ,
      negativeMarks,
      durationMinutes: Math.max(10, newTestDuration),
      isPublished: publishNow,
      proctoringEnabled: true,
      questionStart: 1,
      questionEnd: createdQuestions.length,
      selectedQuestionIds: createdQuestions.map((q) => q.id),
    });

    setSavedMsg(
      `${publishNow ? 'Published' : 'Saved Draft'} "${title}" (${createdQuestions.length} verified questions, source: ${sourceFileName || 'OCR'}).`
    );
    setDrafts([]);
    setAnswerKeyRaw('');
    setDetectedAnswers({});
    setApprovedAll(false);
    setShowPreview(false);
    setNewTestTitle('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-bold">PDF-to-Test Scanner (9-Step Verified Workflow)</h1>
        <p className="text-xs text-[#18243D]/70">
          1. Question PDF/Image → 2. Answer Key PDF/Image → 3–4. OCR &amp; Match → 5. Verify/Edit → 6. Approve → 7–8. Preview &amp; Config → 9. Publish
        </p>
      </div>

      <div className="card-premium p-6 space-y-4 text-xs">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1.5">Step 1: Upload Question Paper (PDF / Scanned Images)</label>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFile} className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-[#18243D] file:text-white file:font-semibold" />
          </div>
          <div>
            <label className="block font-semibold mb-1.5">Step 2: Upload Answer Key (PDF / Image / TXT)</label>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png,.txt,.csv" onChange={handleAnswerKeyFile} className="block w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-[#E9E3F7] file:text-[#18243D] file:font-semibold" />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-semibold">Step 4: Answer Key Text (Matched by Question Number)</label>
            <button type="button" onClick={handleApplyAnswerKey} className="px-3 py-1 rounded-lg bg-[#18243D] text-white font-semibold">
              Match Answers
            </button>
          </div>
          <textarea
            rows={2}
            placeholder="1:A, 2:C, 3:B, 4:D..."
            value={answerKeyRaw}
            onChange={(e) => setAnswerKeyRaw(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border"
          />
        </div>

        {stage && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span>{stage}</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#FAF8F5] overflow-hidden">
              <div className="h-full bg-[#00AEEF]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
        {savedMsg && <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs">{savedMsg}</div>}
      </div>

      {drafts.length > 0 && (
        <div className="card-premium p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-bold">
              Step 5: Verify Extracted Questions ({drafts.length})
            </h2>
            <button onClick={handleImportDrafts} className="px-3 py-1.5 rounded-xl bg-[#E9E3F7] text-[#18243D] font-semibold">
              Save Unverified Drafts to Review Queue
            </button>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {drafts.map((d) => {
              const ans = detectedAnswers[d.questionNumber];
              const isFlagged = flaggedNums[d.questionNumber] || !ans || d.requiresReview;
              return (
                <div key={d.questionNumber} className={`p-3 rounded-xl border space-y-2 ${isFlagged ? 'bg-amber-50/50 border-amber-300' : 'bg-[#FAF8F5]'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                    <span>Q{d.questionNumber} • Page {d.sourcePage} • Confidence: {Math.round(d.confidence)}%</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={d.questionType}
                        onChange={(e) => updateDraft(d.questionNumber, { questionType: e.target.value as QuestionType })}
                        className="px-2 py-1 rounded-lg border bg-white"
                      >
                        {QUESTION_TYPES.map((qt) => (
                          <option key={qt} value={qt}>{qt}</option>
                        ))}
                      </select>
                      <select
                        value={ans || ''}
                        onChange={(e) => {
                          const val = e.target.value as 'A' | 'B' | 'C' | 'D' | '';
                          if (val) setDetectedAnswers((p) => ({ ...p, [d.questionNumber]: val }));
                        }}
                        className="px-2 py-1 rounded-lg border bg-white"
                      >
                        <option value="">Uncertain/Missing</option>
                        <option value="A">Ans: A</option>
                        <option value="B">Ans: B</option>
                        <option value="C">Ans: C</option>
                        <option value="D">Ans: D</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setFlaggedNums((p) => ({ ...p, [d.questionNumber]: !p[d.questionNumber] }))}
                        className="px-2 py-1 rounded-lg border bg-white"
                      >
                        {flaggedNums[d.questionNumber] ? 'Flagged' : 'Flag'}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={d.questionTextHi}
                    onChange={(e) => updateDraft(d.questionNumber, { questionTextHi: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border bg-white"
                  />
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {d.options.map((opt) => (
                      <div key={opt.label} className="px-2 py-1 rounded bg-white border text-[11px]">
                        <strong>{opt.label}:</strong> {opt.textHi}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-[#FAF8F5] border space-y-3">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input type="checkbox" checked={approvedAll} onChange={(e) => setApprovedAll(e.target.checked)} />
              <span>Step 6: I have reviewed and approved all questions and answer keys (required before publish)</span>
            </label>

            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Step 8: Test Title"
                value={newTestTitle}
                onChange={(e) => setNewTestTitle(e.target.value)}
                className="px-3 py-2 rounded-xl border bg-white"
              />
              <select value={paperMode} onChange={(e) => setPaperMode(e.target.value as typeof paperMode)} className="px-3 py-2 rounded-xl border bg-white">
                <option value="paper_1_practice">Paper 1</option>
                <option value="paper_2_practice">Paper 2</option>
                <option value="full_combined">Combined</option>
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min={1} max={10} value={marksPerQ} onChange={(e) => setMarksPerQ(Number(e.target.value))} title="Marks per Q" className="px-2 py-2 rounded-xl border bg-white" />
                <input type="number" min={0} step={0.25} value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value))} title="Negative marks" className="px-2 py-2 rounded-xl border bg-white" />
                <input type="number" min={10} max={240} value={newTestDuration} onChange={(e) => setNewTestDuration(Number(e.target.value))} title="Duration (min)" className="px-2 py-2 rounded-xl border bg-white" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
                <span>Publish immediately to Students</span>
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowPreview((v) => !v)} className="px-4 py-2 rounded-xl bg-white border font-semibold">
                  {showPreview ? 'Hide Test Preview' : 'Step 7: Test Preview'}
                </button>
                <button
                  type="button"
                  disabled={!approvedAll}
                  onClick={handleCreateTestFromScan}
                  className="px-4 py-2 rounded-xl bg-[#18243D] text-white font-semibold disabled:opacity-50"
                >
                  Step 9: {publishNow ? 'Publish Verified Test' : 'Save Verified Draft'}
                </button>
              </div>
            </div>

            {showPreview && (
              <div className="p-3 rounded-xl bg-white border space-y-1 text-[11px]">
                <div className="font-bold">Preview: {newTestTitle || 'Untitled Test'}</div>
                <div>Questions: {drafts.length} • Total Marks: {drafts.length * marksPerQ} • Negative: -{negativeMarks} • Duration: {newTestDuration} mins • Source: {sourceFileName}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const AdminAnswerKeyView: React.FC = () => {
  const { questions, approveQuestionAnswer, publishQuestion } = useApp();
  const pending = questions.filter((q) => !q.isAdminApproved);
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Answer Key Verification</h1>
      <p className="text-xs text-[#18243D]/70">
        Approved: {questions.filter((q) => q.isAdminApproved).length} • Pending Verification: {pending.length}
      </p>
      {pending.length === 0 ? (
        <div className="card-premium p-6 text-xs text-emerald-800 bg-emerald-50">
          सभी प्रश्नों की उत्तर कुंजी व्यवस्थापक द्वारा सत्यापित है।
        </div>
      ) : (
        pending.map((q) => (
          <div key={q.id} className="card-premium p-4 text-xs space-y-2">
            <div className="font-semibold">Q{q.questionNumber}: {q.questionTextHi}</div>
            <div className="flex flex-wrap gap-2">
              {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                <button
                  key={opt}
                  onClick={() => {
                    approveQuestionAnswer(q.id, opt, 'Verified by Administrator');
                    publishQuestion(q.id, true);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#E9E3F7] font-semibold"
                >
                  Approve ({opt}) & Publish
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

const AdminTestManagementView: React.FC = () => {
  const { exams, addExam, updateExam } = useApp();
  const [title, setTitle] = useState('');
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [duration, setDuration] = useState(60);
  const [marksPerQ, setMarksPerQ] = useState(2);
  const [negativeMarks, setNegativeMarks] = useState(0);
  const [qStart, setQStart] = useState(51);
  const [qEnd, setQEnd] = useState(100);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const totalQs = Math.max(1, qEnd - qStart + 1);
    addExam({
      id: `exam-custom-${Date.now()}`,
      title: title.trim(),
      mode: paperType === 'paper_1' ? 'paper_1_practice' : 'paper_2_practice',
      paperType,
      totalQuestions: totalQs,
      totalMarks: totalQs * marksPerQ,
      marksPerQuestion: marksPerQ,
      negativeMarks,
      durationMinutes: duration,
      proctoringEnabled: true,
      questionStart: qStart,
      questionEnd: qEnd,
      isPublished: true,
      isArchived: false,
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">Test Management</h1>
      <form onSubmit={handleCreate} className="card-premium p-5 space-y-3 text-xs">
        <h2 className="font-heading text-sm font-bold">Create New Test</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <input type="text" required placeholder="Test Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <select value={paperType} onChange={(e) => setPaperType(e.target.value as PaperType)} className="px-3 py-2 rounded-xl border">
            <option value="paper_1">Paper 1</option>
            <option value="paper_2">Paper 2 (Political Science)</option>
          </select>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <input type="number" value={qStart} onChange={(e) => setQStart(Number(e.target.value))} className="px-3 py-2 rounded-xl border" placeholder="Start Q#" />
          <input type="number" value={qEnd} onChange={(e) => setQEnd(Number(e.target.value))} className="px-3 py-2 rounded-xl border" placeholder="End Q#" />
          <input type="number" value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="px-3 py-2 rounded-xl border" placeholder="Minutes" />
          <input type="number" value={marksPerQ} onChange={(e) => setMarksPerQ(Number(e.target.value))} className="px-3 py-2 rounded-xl border" placeholder="Marks/Q" />
          <input type="number" step="0.25" value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value))} className="px-3 py-2 rounded-xl border" placeholder="Neg Marks" />
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#18243D] text-white font-semibold">
          Create & Publish Test
        </button>
      </form>

      <div className="space-y-2">
        {exams.map((ex) => (
          <div key={ex.id} className="card-premium p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-semibold">{ex.title}</div>
              <div className="text-[#18243D]/60">
                Q{ex.questionStart}–Q{ex.questionEnd} ({ex.totalQuestions} Qs) • {ex.totalMarks} Marks • {ex.durationMinutes} min
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => updateExam(ex.id, { isPublished: !ex.isPublished })}
                className={`px-3 py-1 rounded-lg font-semibold ${ex.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}
              >
                {ex.isPublished ? 'Published' : 'Unpublished'}
              </button>
              <button
                onClick={() => updateExam(ex.id, { isArchived: !ex.isArchived })}
                className="px-3 py-1 rounded-lg bg-[#FAF8F5] border"
              >
                {ex.isArchived ? 'Archived' : 'Archive'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminYouTubeManagerView: React.FC = () => {
  const { videos, addVideo, updateVideo, deleteVideo } = useApp();
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [channelName, setChannelName] = useState('');
  const [category, setCategory] = useState<VideoCategory>('Political Theory');
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [unitNumber, setUnitNumber] = useState(1);
  const [language, setLanguage] = useState<'Hindi' | 'English' | 'Both'>('Hindi');
  const [relevanceNote, setRelevanceNote] = useState('');
  const [error, setError] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
      setError('Invalid YouTube URL or 11-character Video ID.');
      return;
    }
    addVideo({
      id: `vid-${Date.now()}`,
      videoId,
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title: title.trim(),
      channelName: channelName.trim(),
      category,
      paperType,
      unitNumber,
      topicTitle: category,
      language,
      relevanceNote: relevanceNote.trim(),
      isRecommended: true,
      isFeatured: false,
      isPublished: true,
      createdAt: new Date().toISOString(),
    });
    setUrl('');
    setTitle('');
    setChannelName('');
    setRelevanceNote('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">YouTube Learning Hub Manager</h1>
      <form onSubmit={handleAdd} className="card-premium p-5 space-y-3 text-xs">
        <h2 className="font-heading text-sm font-bold">Add Verified YouTube Lecture</h2>
        {error && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">{error}</div>}
        <div className="grid sm:grid-cols-2 gap-3">
          <input type="text" required placeholder="YouTube URL or Video ID" value={url} onChange={(e) => setUrl(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" required placeholder="Lecture Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" required placeholder="Channel Name" value={channelName} onChange={(e) => setChannelName(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <select value={category} onChange={(e) => setCategory(e.target.value as VideoCategory)} className="px-3 py-2 rounded-xl border">
            {YOUTUBE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <select value={paperType} onChange={(e) => setPaperType(e.target.value as PaperType)} className="px-3 py-2 rounded-xl border">
            <option value="paper_2">Paper 2</option>
            <option value="paper_1">Paper 1</option>
          </select>
          <input type="number" min={1} max={10} value={unitNumber} onChange={(e) => setUnitNumber(Number(e.target.value))} className="px-3 py-2 rounded-xl border" />
          <select value={language} onChange={(e) => setLanguage(e.target.value as 'Hindi' | 'English' | 'Both')} className="px-3 py-2 rounded-xl border">
            <option value="Hindi">Hindi</option>
            <option value="English">English</option>
            <option value="Both">Both</option>
          </select>
        </div>
        <input type="text" placeholder="UGC NET/JRF Relevance Note" value={relevanceNote} onChange={(e) => setRelevanceNote(e.target.value)} className="w-full px-3 py-2 rounded-xl border" />
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#18243D] text-white font-semibold">
          Publish Lecture
        </button>
      </form>

      <div className="space-y-2">
        {videos.map((v) => (
          <div key={v.id} className="card-premium p-3 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src={getYouTubeThumbnail(v.videoId)} alt="" className="w-16 h-10 object-cover rounded-lg shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold truncate">{v.title}</div>
                <div className="text-[#18243D]/60">{v.channelName} • {v.category}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button onClick={() => updateVideo(v.id, { isPublished: !v.isPublished })} className={`px-2.5 py-1 rounded-lg font-semibold ${v.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                {v.isPublished ? 'Published' : 'Hidden'}
              </button>
              <button onClick={() => { if (window.confirm(`Delete "${v.title}"?`)) deleteVideo(v.id); }} className="p-1.5 text-rose-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminMotivationManagerView: React.FC = () => {
  const {
    motivations,
    addMotivation,
    togglePublishMotivation,
    deleteMotivation,
    videos,
    addVideo,
    deleteVideo,
    examTargetDate,
    setExamTargetDate,
  } = useApp();
  const [messageHi, setMessageHi] = useState('');
  const [messageEn, setMessageEn] = useState('');
  const [isIslamic, setIsIslamic] = useState(false);
  const [refText, setRefText] = useState('');

  const [motVideoUrl, setMotVideoUrl] = useState('');
  const [motVideoTitle, setMotVideoTitle] = useState('');
  const [motChannel, setMotChannel] = useState('');
  const [motVideoCategory, setMotVideoCategory] = useState<MotivationVideoCategory>('Exam Motivation');
  const [motVideoError, setMotVideoError] = useState('');

  const motivationVideos = videos.filter((v) => v.isMotivationVideo);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageHi.trim() || !messageEn.trim()) return;
    addMotivation({
      id: `mot-${Date.now()}`,
      messageHi: messageHi.trim(),
      messageEn: messageEn.trim(),
      category: isIslamic ? 'islamic_friendly' : 'discipline',
      isIslamicFriendly: isIslamic,
      verifiedReference: refText.trim() || undefined,
      publishDate: new Date().toISOString().slice(0, 10),
      isPublished: true,
    });
    setMessageHi('');
    setMessageEn('');
    setRefText('');
  };

  const handleAddMotivationVideo = (e: React.FormEvent) => {
    e.preventDefault();
    setMotVideoError('');
    const videoId = extractYouTubeVideoId(motVideoUrl);
    if (!videoId) {
      setMotVideoError('Invalid YouTube URL or 11-character Video ID.');
      return;
    }
    addVideo({
      id: `motvid-${Date.now()}`,
      videoId,
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title: motVideoTitle.trim(),
      channelName: motChannel.trim(),
      category: 'Paper 1 Teaching Aptitude',
      paperType: 'paper_1',
      unitNumber: 1,
      topicTitle: motVideoCategory,
      language: 'Both',
      relevanceNote: motVideoCategory,
      isRecommended: true,
      isFeatured: false,
      isPublished: true,
      isMotivationVideo: true,
      motivationCategory: motVideoCategory,
      createdAt: new Date().toISOString(),
    });
    setMotVideoUrl('');
    setMotVideoTitle('');
    setMotChannel('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">Motivation & Exam Countdown Settings</h1>
      <div className="card-premium p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-semibold">UGC NET/JRF Target Exam Date</div>
          <div className="text-[#18243D]/60">Used for the live countdown on JRF Motivation & Daily Focus</div>
        </div>
        <input type="date" value={examTargetDate} onChange={(e) => setExamTargetDate(e.target.value)} className="px-3 py-2 rounded-xl border font-semibold" />
      </div>

      <form onSubmit={handleAdd} className="card-premium p-5 space-y-3 text-xs">
        <h2 className="font-heading text-sm font-bold">Publish Daily Motivation</h2>
        <textarea rows={2} required placeholder="Hindi Message..." value={messageHi} onChange={(e) => setMessageHi(e.target.value)} className="w-full px-3 py-2 rounded-xl border" />
        <textarea rows={2} required placeholder="English Message..." value={messageEn} onChange={(e) => setMessageEn(e.target.value)} className="w-full px-3 py-2 rounded-xl border" />
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={isIslamic} onChange={(e) => setIsIslamic(e.target.checked)} />
            <span>Islamic-Friendly Reminder</span>
          </label>
          {isIslamic && (
            <input type="text" placeholder="Verified Quran/Hadith Reference" value={refText} onChange={(e) => setRefText(e.target.value)} className="flex-1 px-3 py-1.5 rounded-xl border" />
          )}
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#18243D] text-white font-semibold">
          Publish Message
        </button>
      </form>

      <form onSubmit={handleAddMotivationVideo} className="card-premium p-5 space-y-3 text-xs">
        <h2 className="font-heading text-sm font-bold">Add JRF Motivation Video</h2>
        {motVideoError && <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700">{motVideoError}</div>}
        <div className="grid sm:grid-cols-2 gap-3">
          <input type="text" required placeholder="YouTube URL or Video ID" value={motVideoUrl} onChange={(e) => setMotVideoUrl(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" required placeholder="Video Title" value={motVideoTitle} onChange={(e) => setMotVideoTitle(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <input type="text" required placeholder="Channel / Speaker Name" value={motChannel} onChange={(e) => setMotChannel(e.target.value)} className="px-3 py-2 rounded-xl border" />
          <select value={motVideoCategory} onChange={(e) => setMotVideoCategory(e.target.value as MotivationVideoCategory)} className="px-3 py-2 rounded-xl border">
            <option value="Exam Motivation">Exam Motivation</option>
            <option value="Political Science Academic Motivation">Political Science Academic Motivation</option>
            <option value="Study Motivation Videos">Study Motivation Videos</option>
          </select>
        </div>
        <button type="submit" className="px-5 py-2 rounded-xl bg-[#18243D] text-white font-semibold">
          Publish Motivation Video
        </button>
      </form>

      {motivationVideos.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-heading text-xs font-bold uppercase tracking-wider text-[#18243D]/60">Published Motivation Videos</h3>
          {motivationVideos.map((v) => (
            <div key={v.id} className="card-premium p-3 text-xs flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold truncate">{v.title}</div>
                <div className="text-[#18243D]/60">{v.channelName} • {v.motivationCategory || 'Exam Motivation'}</div>
              </div>
              <button onClick={() => deleteVideo(v.id)} className="p-1.5 text-rose-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {motivations.map((m) => (
          <div key={m.id} className="card-premium p-3.5 text-xs flex items-start justify-between gap-3">
            <div>
              <p className="font-medium">{m.messageHi}</p>
              <p className="text-[#18243D]/60">{m.messageEn}</p>
            </div>
            <div className="flex gap-1.5 shrink-0">
              <button onClick={() => togglePublishMotivation(m.id)} className="px-2.5 py-1 rounded-lg bg-[#E9E3F7] font-semibold">
                {m.isPublished ? 'Published' : 'Draft'}
              </button>
              <button onClick={() => deleteMotivation(m.id)} className="p-1.5 text-rose-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminMonitoringView: React.FC = () => {
  const { attempts, updateAttemptReviewDecision } = useApp();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-bold">Admin Proctoring & Integrity Report</h1>
        <p className="text-xs text-[#18243D]/70">
          Risk indicators (Normal, Needs Review, High Suspicion) are review priorities only—not automated findings of guilt.
        </p>
      </div>
      {attempts.length === 0 ? (
        <div className="card-premium p-6 text-xs text-[#18243D]/60">कोई परीक्षा प्रयास या निगरानी घटना दर्ज नहीं है।</div>
      ) : (
        <div className="space-y-4">
          {attempts.map((a) => {
            const summary = summarizeProctoringEvents(a.proctoringEvents);
            const risk = a.riskLevel || computeRiskLevel(a.proctoringEvents);
            const riskBadge =
              risk === 'High Suspicion'
                ? 'bg-rose-100 text-rose-800 border-rose-300'
                : risk === 'Needs Review'
                ? 'bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200';

            return (
              <div key={a.id} className="card-premium p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#18243D]/10 pb-3">
                  <div className="space-y-0.5">
                    <div className="font-heading font-bold text-sm">{a.examTitle}</div>
                    <div className="text-[#18243D]/65">
                      Student ID: <code>{a.studentId}</code> • Attempt ID: <code>{a.id}</code>
                    </div>
                    <div className="text-[#18243D]/65">
                      Start: {new Date(a.startedAt).toLocaleString()} • Submitted: {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : 'In Progress'} • Duration: {formatDuration(a.activeTimeSeconds)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full border font-semibold ${riskBadge}`}>
                      Risk: {risk}
                    </span>
                    <select
                      value={a.adminReviewDecision || 'pending'}
                      onChange={(e) =>
                        updateAttemptReviewDecision(a.id, e.target.value as 'pending' | 'cleared' | 'flagged')
                      }
                      className="px-2.5 py-1 rounded-lg border font-semibold bg-white"
                    >
                      <option value="pending">Review: Pending</option>
                      <option value="cleared">Decision: Cleared</option>
                      <option value="flagged">Decision: Flagged</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Tab Switch: <strong>{summary.tabSwitches}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Inactivity: <strong>{summary.inactivityEvents}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Fullscreen Exit: <strong>{summary.fullscreenExits}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Camera Lost: <strong>{summary.cameraInterruptions}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Face Signals: <strong>{summary.faceEvents}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Audio Signals: <strong>{summary.audioEvents}</strong></div>
                  <div className="p-2 rounded-lg bg-[#FAF8F5]">Network: <strong>{summary.networkEvents}</strong></div>
                </div>

                {a.proctoringEvents.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1 pt-1">
                    {a.proctoringEvents.map((ev) => (
                      <div key={ev.id} className="flex justify-between text-[11px] px-2 py-1 rounded bg-[#FAF8F5]">
                        <span className="font-medium">{ev.eventType}</span>
                        <span className="text-[#18243D]/60">{new Date(ev.createdAt).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const AdminAuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<Array<{ id: string; action: string; entity_type: string; entity_id?: string; created_at: string }>>([]);
  const [status, setStatus] = useState('Loading audit logs...');

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setStatus('Supabase not configured.');
      return;
    }
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) {
          setStatus(`Could not load audit_logs: ${error.message}`);
          return;
        }
        setLogs(data || []);
        setStatus(data && data.length > 0 ? '' : 'No security or audit events recorded yet.');
      });
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Security &amp; Audit Logs</h1>
      {status ? (
        <div className="card-premium p-6 text-xs text-[#18243D]/70">{status}</div>
      ) : (
        <div className="card-premium overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F5] border-b">
              <tr>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b last:border-0">
                  <td className="p-3 font-semibold">{l.action}</td>
                  <td className="p-3">{l.entity_type} {l.entity_id ? `• ${l.entity_id}` : ''}</td>
                  <td className="p-3 text-[#18243D]/60">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const AdminResultsView: React.FC = () => {
  const { attempts } = useApp();
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Student Results & Analytics</h1>
      {attempts.length === 0 ? (
        <div className="card-premium p-6 text-xs text-[#18243D]/60">अभी तक कोई परीक्षा परिणाम उपलब्ध नहीं है।</div>
      ) : (
        attempts.map((a) => (
          <div key={a.id} className="card-premium p-4 text-xs flex justify-between">
            <div>
              <div className="font-semibold">{a.examTitle}</div>
              <div className="text-[#18243D]/60">Student: {a.studentId} • Accuracy: {a.accuracyPct}%</div>
            </div>
            <div className="font-bold text-sm">{a.obtainedMarks}/{a.totalMarks}</div>
          </div>
        ))
      )}
    </div>
  );
};

const AdminSettingsView: React.FC = () => {
  const { registrationMode, setRegistrationMode, sendAdminReauthOtp, updateAdminPasswordWithOtp, user } = useApp();
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpStatus, setOtpStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSendOtp = async () => {
    setBusy(true);
    const res = await sendAdminReauthOtp();
    setBusy(false);
    setOtpStatus(res);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await updateAdminPasswordWithOtp(otp, newPassword);
    setBusy(false);
    setOtpStatus(res);
    if (res.ok) {
      setOtp('');
      setNewPassword('');
    }
  };

  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="font-heading text-xl font-bold">Platform &amp; Admin Security Settings</h1>
      <div className="card-premium p-5 space-y-3 text-xs">
        <div className="font-semibold">Student Registration Mode</div>
        <select
          value={registrationMode}
          onChange={(e) => setRegistrationMode(e.target.value as 'invite_only' | 'admin_approval')}
          className="w-full px-3 py-2 rounded-xl border text-sm"
        >
          <option value="invite_only">Student Name + Password (No Gmail Required)</option>
          <option value="admin_approval">Public Registration with Admin Approval</option>
        </select>
      </div>

      <div className="card-premium p-5 space-y-3 text-xs">
        <div className="font-semibold">Change Owner Admin Password via Gmail OTP</div>
        <p className="text-[#18243D]/70">
          Verified Owner Email: <strong>{user?.email || 'Configured in Supabase Auth'}</strong>
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSendOtp()}
          className="px-4 py-2 rounded-xl bg-[#E9E3F7] text-[#18243D] font-semibold disabled:opacity-60"
        >
          Send Gmail OTP
        </button>
        {otpStatus && (
          <div className={`p-2.5 rounded-xl border ${otpStatus.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
            {otpStatus.message}
          </div>
        )}
        <form onSubmit={handleChangePassword} className="space-y-2.5 pt-1">
          <input
            type="text"
            required
            placeholder="Enter 6-digit Gmail OTP"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Admin Password (min 8 characters)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-[#18243D] text-white font-semibold disabled:opacity-60"
          >
            Update Admin Password with OTP
          </button>
        </form>
      </div>
    </div>
  );
};
