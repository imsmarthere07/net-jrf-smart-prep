# PROJECT ARCHITECTURE — NET/JRF SMART ACADEMY

**Tagline:** Your Personal AI-Powered NET/JRF Preparation System  
**Target Examination:** UGC NET/JRF (Paper 1: General Paper on Teaching & Research Aptitude; Paper 2: Political Science, Subject Code 002)  
**Primary Client:** Mobile-first Progressive Web App (Google Chrome Mobile on Android, iOS Safari, Tablets, Desktops)

---

## 1. High-Level System Architecture

```
+-------------------------------------------------------------------+
|                   CLIENT (GitHub Pages / PWA)                     |
|  React 18 + TypeScript + Vite + Tailwind CSS + Recharts           |
|  - Service Worker (Workbox) + IndexedDB / LocalStorage Sync       |
|  - On-Device AI: PDF.js, Tesseract.js (OCR), MediaPipe (Face)     |
|  - Optional AI Teacher Provider (Gemini / OpenRouter / Local LLM) |
+---------------------------------+---------------------------------+
                                  | HTTPS / WSS (Anon Key + JWT)
                                  v
+-------------------------------------------------------------------+
|                   BACKEND (Supabase Platform)                     |
|  - Supabase Auth (Email/Password, Invite-Only / Admin Approval)   |
|  - PostgreSQL 15+ (25 Normalized Tables + Row Level Security)     |
|  - Supabase Storage (Private Buckets + Signed URLs for PDFs)      |
|  - Supabase Edge Functions (Server-side Scoring, AI Proxy, Admin) |
+-------------------------------------------------------------------+
```

---

## 2. Frontend Architecture (`src/`)

- `src/app/` — App shell, `HashRouter` (GitHub Pages SPA compatible), ErrorBoundary, AuthProvider, Theme/Language context.
- `src/components/`
  - `layout/` — Mobile Bottom Navigation Bar, Desktop Sidebar, Top Header, Offline/Connectivity Banner.
  - `ui/` — Reusable design-system primitives (Button, Card, Badge, Modal, Tabs, ProgressBar, Skeleton, Toast).
  - `exam/` — Distraction-free Exam Screen, Question Palette, Server-Authoritative Countdown Timer, Proctoring Consent & Camera Monitor.
- `src/pages/`
  - `public/` — LandingPage, LoginPage, RegisterPage, ResetPasswordPage, LegalPages (Privacy Policy, Terms).
  - `student/` — HomeDashboard, MyLearning, Paper1Units, Paper2Units, MockTests, ExamRunner, ExamResult, DailyNotes, AITeacher, MyPerformance, MyProfile, StudyPlanner.
  - `admin/` — AdminDashboard, StudentManagement, PaperManagement, QuestionBank, UploadQuestions (PDF/OCR), AnswerKeyManagement, NotesManager, TestCreator, ExamMonitoring, AdminResults, AdminAnalytics, AdminSettings.
- `src/lib/`
  - `supabase.ts` — Typed Supabase client (gracefully handles unconfigured env with clear setup diagnostics).
  - `examEngine.ts` — Question timing, active-visibility pause, local answer persistence & sync queue.
  - `proctoring.ts` — MediaPipe / on-device face presence & visibility event logger (ethical, non-punitive).
  - `ocrPipeline.ts` — PDF.js + Tesseract.js Hindi/English question & option extractor.
  - `aiTeacher.ts` — Context-isolated Paper 1 / Paper 2 tutor with verified local RAG + optional external LLM fallback.
- `src/data/`
  - `syllabus.ts` — Official 10 Paper 1 units & 10 Paper 2 (Political Science 002) units with topic hierarchies.
  - `test1Questions.ts` — Verified 150-question dataset extracted from `ugcnetjrfpoliticalsciencefullpredictedpaperhindi.pdf` (Q1–Q50 Paper 1, Q51–Q150 Paper 2) with source page references and verified answer key + explanations.

---

## 3. Strict Domain Isolation Rules

1. **Paper 1 vs. Paper 2 Isolation:** Separate question banks, separate unit hierarchies, separate AI Teacher contexts, and separate analytics breakdowns.
2. **Student Data Isolation:** Enforced at the PostgreSQL layer via Row Level Security (`auth.uid() = student_id`) and verified in Edge Functions.
3. **Zero Secret Exposure:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are exposed to the frontend bundle. Service role keys and AI provider secrets live exclusively in Supabase Edge Function secrets.
4. **Offline Resilience:** Exam answers and active question timers persist in `localStorage`/IndexedDB on every interaction and sync safely when connectivity returns.
