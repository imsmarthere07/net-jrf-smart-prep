import React, { useState } from 'react';
import { Link, Route, Routes, NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  KeyRound,
  LayoutDashboard,
  PlusCircle,
  Settings,
  ShieldAlert,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  draftToExamQuestion,
  ExtractedDraftQuestion,
  extractFromImageFile,
  extractFromPdfFile,
} from '../../lib/ocrPipeline';
import { PaperType } from '../../types';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/students', label: 'Student Management', icon: Users },
  { to: '/admin/papers', label: 'Paper Management', icon: BookOpen },
  { to: '/admin/questions', label: 'Question Bank', icon: ClipboardList },
  { to: '/admin/upload', label: 'Upload Questions', icon: Upload },
  { to: '/admin/answers', label: 'Answer Key Mgmt', icon: KeyRound },
  { to: '/admin/notes', label: 'Notes & PDFs', icon: FileText },
  { to: '/admin/tests', label: 'Test Creation', icon: PlusCircle },
  { to: '/admin/monitoring', label: 'Exam Monitoring', icon: Eye },
  { to: '/admin/results', label: 'Results', icon: CheckCircle2 },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export const AdminPortal: React.FC = () => {
  const { user } = useApp();

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="card-premium p-6 max-w-md text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
          <h1 className="font-heading text-lg font-bold">Authorized Administrator Access Only</h1>
          <p className="text-xs text-[#18243D]/70">यह मार्ग केवल व्यवस्थापक (Admin) के लिए सुरक्षित है।</p>
          <Link to="/login" className="inline-block px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold">
            Sign In as Admin
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col lg:flex-row">
      <aside className="lg:w-64 bg-[#0A1F44] text-white p-4 space-y-4">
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
      </aside>

      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-6xl w-full">
        <Routes>
          <Route index element={<AdminDashboardView />} />
          <Route path="students" element={<AdminStudentsView />} />
          <Route path="papers" element={<AdminPapersView />} />
          <Route path="questions" element={<AdminQuestionBankView />} />
          <Route path="upload" element={<AdminUploadQuestionsView />} />
          <Route path="answers" element={<AdminAnswerKeyView />} />
          <Route path="notes" element={<AdminNotesView />} />
          <Route path="tests" element={<AdminTestCreatorView />} />
          <Route path="monitoring" element={<AdminMonitoringView />} />
          <Route path="results" element={<AdminResultsView />} />
          <Route path="analytics" element={<AdminAnalyticsView />} />
          <Route path="settings" element={<AdminSettingsView />} />
        </Routes>
      </main>
    </div>
  );
};

const AdminDashboardView: React.FC = () => {
  const { managedStudents, exams, questions, attempts, studyMaterials } = useApp();
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Admin Overview</h1>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Registered Students', value: managedStudents.length },
          { label: 'Active Students', value: managedStudents.filter((s) => s.isActive).length },
          { label: 'Published Questions', value: questions.filter((q) => q.isPublished).length },
          { label: 'Published Exams', value: exams.filter((e) => e.isPublished).length },
          { label: 'Completed Attempts', value: attempts.length },
          { label: 'Daily Notes/PDFs', value: studyMaterials.filter((m) => !m.isArchived).length },
        ].map((s) => (
          <div key={s.label} className="card-premium p-4">
            <div className="font-heading text-2xl font-bold text-[#0A1F44]">{s.value}</div>
            <div className="text-xs text-[#18243D]/65">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminStudentsView: React.FC = () => {
  const { managedStudents, toggleStudentActive, approveStudent } = useApp();
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Student Management</h1>
      <div className="card-premium overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FAF8F5] border-b">
            <tr>
              <th className="p-3">Student</th>
              <th className="p-3">College / University</th>
              <th className="p-3">Status</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {managedStudents.map((s) => (
              <tr key={s.studentId} className="border-b last:border-0">
                <td className="p-3">
                  <div className="font-semibold">{s.fullName || 'Configurable Aspirant'}</div>
                  <div className="text-[#18243D]/60">{s.email}</div>
                </td>
                <td className="p-3">{s.college} ({s.university})</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full font-semibold ${s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {s.approvalStatus}
                  </span>
                </td>
                <td className="p-3 flex gap-2">
                  {s.approvalStatus === 'pending' && (
                    <button onClick={() => approveStudent(s.studentId)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white">
                      Approve
                    </button>
                  )}
                  <button onClick={() => toggleStudentActive(s.studentId)} className="px-2.5 py-1 rounded-lg bg-[#E9E3F7] text-[#18243D]">
                    {s.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const AdminPapersView: React.FC = () => (
  <div className="space-y-4">
    <h1 className="font-heading text-xl font-bold">Paper Management</h1>
    <div className="grid sm:grid-cols-2 gap-4">
      <div className="card-premium p-5 space-y-2">
        <div className="text-xs font-semibold text-[#00AEEF]">PAPER 1</div>
        <h2 className="font-heading font-bold">General Paper on Teaching & Research Aptitude</h2>
        <p className="text-xs text-[#18243D]/70">10 Units • 50 Questions • 100 Marks (Isolated Question Bank)</p>
      </div>
      <div className="card-premium p-5 space-y-2">
        <div className="text-xs font-semibold text-[#C7A45A]">PAPER 2 (CODE 002)</div>
        <h2 className="font-heading font-bold">Political Science (राजनीति विज्ञान)</h2>
        <p className="text-xs text-[#18243D]/70">10 Units • 100 Questions • 200 Marks (Isolated Question Bank)</p>
      </div>
    </div>
  </div>
);

const AdminQuestionBankView: React.FC = () => {
  const { questions, publishQuestion } = useApp();
  const [filter, setFilter] = useState<'all' | PaperType>('all');
  const list = questions.filter((q) => filter === 'all' || q.paperType === filter);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-xl font-bold">Question Bank ({list.length})</h1>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | PaperType)}
          className="px-3 py-1.5 rounded-xl border text-xs bg-white"
        >
          <option value="all">All Papers</option>
          <option value="paper_1">Paper 1</option>
          <option value="paper_2">Paper 2</option>
        </select>
      </div>
      <div className="space-y-2 max-h-[550px] overflow-y-auto">
        {list.slice(0, 50).map((q) => (
          <div key={q.id} className="card-premium p-3.5 text-xs flex items-start justify-between gap-3">
            <div>
              <div className="font-semibold">
                Q{q.questionNumber} • {q.paperType === 'paper_1' ? 'P1' : 'P2'} Unit {q.unitNumber} (Page {q.sourcePage})
              </div>
              <div className="text-[#18243D]/80 line-clamp-2 mt-0.5">{q.questionTextHi}</div>
            </div>
            <button
              onClick={() => publishQuestion(q.id, !q.isPublished)}
              className={`shrink-0 px-2.5 py-1 rounded-lg font-semibold ${
                q.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
              }`}
            >
              {q.isPublished ? 'Published' : 'Draft'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminUploadQuestionsView: React.FC = () => {
  const { addQuestions } = useApp();
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [drafts, setDrafts] = useState<ExtractedDraftQuestion[]>([]);
  const [savedMsg, setSavedMsg] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavedMsg('');
    setDrafts([]);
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

  const handleImportDrafts = () => {
    addQuestions(drafts.map(draftToExamQuestion));
    setSavedMsg(`${drafts.length} प्रश्न Question Bank में ड्राफ्ट के रूप में जोड़े गए। कृपया Answer Key Management में उत्तर स्वीकृत करें।`);
    setDrafts([]);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-xl font-bold">Upload Question Paper (PDF / Image OCR)</h1>
        <p className="text-xs text-[#18243D]/70">
          UPLOAD → PDF EXTRACTION / OCR (PDF.js + Tesseract.js) → QUESTION IDENTIFICATION → ADMIN REVIEW → PUBLISH
        </p>
      </div>

      <div className="card-premium p-6 space-y-4">
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          onChange={handleFile}
          className="block w-full text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#18243D] file:text-white file:font-semibold"
        />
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
        <div className="card-premium p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold">Extracted Drafts ({drafts.length})</h2>
            <button onClick={handleImportDrafts} className="px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold">
              Import to Review Queue
            </button>
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {drafts.map((d) => (
              <div key={d.questionNumber} className="p-3 rounded-xl bg-[#FAF8F5] border text-xs space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>Q{d.questionNumber} (Page {d.sourcePage})</span>
                  <span className={d.requiresReview ? 'text-amber-700' : 'text-emerald-700'}>
                    Confidence: {Math.round(d.confidence)}% {d.requiresReview ? '• Manual Review Required' : ''}
                  </span>
                </div>
                <p>{d.questionTextHi}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const AdminAnswerKeyView: React.FC = () => {
  const { questions, approveQuestionAnswer } = useApp();
  const pending = questions.filter((q) => !q.isAdminApproved);
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Answer Key Management</h1>
      <p className="text-xs text-[#18243D]/70">
        Approved Questions: {questions.filter((q) => q.isAdminApproved).length} • Pending Approval: {pending.length}
      </p>
      {pending.length === 0 ? (
        <div className="card-premium p-6 text-xs text-emerald-800 bg-emerald-50">
          सभी वर्तमान प्रश्नों की उत्तर कुंजी व्यवस्थापक द्वारा सत्यापित है।
        </div>
      ) : (
        pending.map((q) => (
          <div key={q.id} className="card-premium p-4 text-xs space-y-2">
            <div className="font-semibold">Q{q.questionNumber}: {q.questionTextHi}</div>
            <div className="flex gap-2">
              {(['A', 'B', 'C', 'D'] as const).map((opt) => (
                <button
                  key={opt}
                  onClick={() => approveQuestionAnswer(q.id, opt, 'Verified by Admin')}
                  className="px-3 py-1 rounded-lg bg-[#E9E3F7] font-semibold"
                >
                  Approve ({opt})
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

const AdminNotesView: React.FC = () => {
  const { studyMaterials, addStudyMaterial, toggleArchiveMaterial } = useApp();
  const [title, setTitle] = useState('');
  const [paperType, setPaperType] = useState<PaperType>('paper_2');
  const [unitNumber, setUnitNumber] = useState(1);
  const [contentHi, setContentHi] = useState('');

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !contentHi.trim()) return;
    addStudyMaterial({
      id: `mat-${Date.now()}`,
      paperType,
      unitNumber,
      topicTitle: `Unit ${unitNumber}`,
      title: title.trim(),
      description: contentHi.slice(0, 90),
      contentHi,
      publishDate: new Date().toISOString().slice(0, 10),
      isArchived: false,
    });
    setTitle('');
    setContentHi('');
  };

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">Notes & PDFs Management</h1>
      <form onSubmit={handlePublish} className="card-premium p-5 space-y-3">
        <h2 className="font-heading text-sm font-bold">Publish New Study Note</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Note Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-xl border text-xs"
          />
          <select
            value={paperType}
            onChange={(e) => setPaperType(e.target.value as PaperType)}
            className="px-3 py-2 rounded-xl border text-xs"
          >
            <option value="paper_1">Paper 1</option>
            <option value="paper_2">Paper 2</option>
          </select>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            type="number"
            min={1}
            max={10}
            value={unitNumber}
            onChange={(e) => setUnitNumber(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border text-xs"
            placeholder="Unit (1-10)"
          />
          <textarea
            required
            rows={2}
            placeholder="Hindi/Bilingual content..."
            value={contentHi}
            onChange={(e) => setContentHi(e.target.value)}
            className="sm:col-span-2 px-3 py-2 rounded-xl border text-xs"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold">
          Publish Note
        </button>
      </form>

      <div className="space-y-2">
        {studyMaterials.map((m) => (
          <div key={m.id} className="card-premium p-3.5 text-xs flex items-center justify-between">
            <div>
              <div className="font-semibold">{m.title}</div>
              <div className="text-[#18243D]/60">{m.paperType} • Unit {m.unitNumber} • {m.publishDate}</div>
            </div>
            <button onClick={() => toggleArchiveMaterial(m.id)} className="px-3 py-1 rounded-lg bg-[#FAF8F5] border">
              {m.isArchived ? 'Unarchive' : 'Archive'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminTestCreatorView: React.FC = () => {
  const { addExam } = useApp();
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(60);
  const [created, setCreated] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    addExam({
      id: `exam-custom-${Date.now()}`,
      title,
      mode: 'unit_mock',
      totalQuestions: 50,
      totalMarks: 100,
      marksPerQuestion: 2,
      negativeMarks: 0,
      durationMinutes: duration,
      proctoringEnabled: true,
      questionStart: 1,
      questionEnd: 50,
      isPublished: true,
    });
    setTitle('');
    setCreated(true);
  };

  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="font-heading text-xl font-bold">Test Creation</h1>
      <form onSubmit={handleCreate} className="card-premium p-5 space-y-3">
        <input
          type="text"
          required
          placeholder="Exam Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full px-3 py-2 rounded-xl border text-sm"
        />
        <input
          type="number"
          min={15}
          max={180}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="w-full px-3 py-2 rounded-xl border text-sm"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#18243D] text-white text-xs font-semibold">
          Publish Test
        </button>
        {created && <div className="text-xs text-emerald-700">New test published!</div>}
      </form>
    </div>
  );
};

const AdminMonitoringView: React.FC = () => {
  const { attempts } = useApp();
  const events = attempts.flatMap((a) =>
    a.proctoringEvents.map((e) => ({ ...e, examTitle: a.examTitle }))
  );
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Exam Monitoring (Observable Events)</h1>
      <p className="text-xs text-[#18243D]/70">
        निगरानी घटनाएँ मानवीय समीक्षा के लिए अलग से दर्ज की जाती हैं और अंकों में स्वतः कटौती नहीं करतीं।
      </p>
      {events.length === 0 ? (
        <div className="card-premium p-6 text-xs text-[#18243D]/60">कोई निगरानी घटना दर्ज नहीं है।</div>
      ) : (
        <div className="space-y-2">
          {events.map((ev) => (
            <div key={ev.id} className="card-premium p-3 text-xs flex justify-between">
              <span><strong>{ev.eventType}</strong> • {ev.examTitle}</span>
              <span className="text-[#18243D]/60">{new Date(ev.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const AdminResultsView: React.FC = () => {
  const { attempts } = useApp();
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Student Results</h1>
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

const AdminAnalyticsView: React.FC = () => {
  const { attempts } = useApp();
  const avg =
    attempts.length > 0
      ? Math.round((attempts.reduce((s, a) => s + a.accuracyPct, 0) / attempts.length) * 10) / 10
      : 0;
  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">Admin Analytics</h1>
      <div className="card-premium p-5 text-xs space-y-2">
        <div>Total Completed Attempts: <strong>{attempts.length}</strong></div>
        <div>Overall Average Accuracy: <strong>{avg}%</strong></div>
      </div>
    </div>
  );
};

const AdminSettingsView: React.FC = () => {
  const { registrationMode, setRegistrationMode } = useApp();
  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="font-heading text-xl font-bold">Platform Settings</h1>
      <div className="card-premium p-5 space-y-3 text-xs">
        <div className="font-semibold">Student Registration Mode</div>
        <select
          value={registrationMode}
          onChange={(e) => setRegistrationMode(e.target.value as 'invite_only' | 'admin_approval')}
          className="w-full px-3 py-2 rounded-xl border text-sm"
        >
          <option value="invite_only">Invitation-Only Registration (Default)</option>
          <option value="admin_approval">Public Registration with Admin Approval</option>
        </select>
      </div>
    </div>
  );
};
