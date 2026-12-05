# DEVELOPMENT ROADMAP — NET/JRF SMART ACADEMY

| Phase | Scope | Key Deliverables | Verification Gate |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Foundation | Vite + React + TS + Tailwind + PWA setup, Design System (`#18243D`, `#0A1F44`, `#E9E3F7`, `#FAF8F5`, `#C7A45A`, `#00AEEF`), `HashRouter`, Docs | `npm run build` passes |
| **Phase 2** | Student Portal | Student Dashboard, Profile (BRABU / M.D.D.M College academic profile), Mobile Bottom Nav & Desktop Sidebar, Paper 1 & Paper 2 Unit Browsers | Responsive check on mobile & desktop |
| **Phase 3** | Admin Portal | Admin Dashboard, Student Management (invite-only / approval), Paper & Subject Management, Daily Notes/PDF Manager | Role-gated `/admin/*` routes |
| **Phase 4** | Question Bank | PDF.js + Tesseract.js OCR Upload Pipeline, Question/Option/Type identification, Answer Key Verification, Publish workflow | Extract & preview sample PDF/image |
| **Phase 5** | Examination Engine | Exam screen, 5 question statuses, active-time tracking (pauses on hidden), server-authoritative deadline, local persistence, auto-submit | Unit tests on timer, scoring, persistence |
| **Phase 6** | Initial Test 1 | Exact 150 questions from `ugcnetjrfpoliticalsciencefullpredictedpaperhindi.pdf` (Q1–50 Paper 1, Q51–150 Paper 2), 3 modes (P1, P2, Combined), verified answer key | All 150 questions & keys validated |
| **Phase 7** | AI Teacher | Dedicated Paper 1 / Paper 2 AI Teacher, Simple Hindi + English terminology, Hinglish, MCQ explainer, 7-day revision planner | Verified responses without fabrication |
| **Phase 8** | Proctoring | Consent & privacy screen, visibility/tab/fullscreen/connectivity events, MediaPipe / camera presence check, non-punitive event log | Consent flow & event logging verified |
| **Phase 9** | Analytics | Overall & Unit-wise reports, Recharts trends, weak-topic detection, personalized study planner & admin analytics | Calculations match DB/attempt records |
| **Phase 10** | PWA & Deployment | Web App Manifest, Service Worker, GitHub Actions workflow for GitHub Pages, `TESTING_REPORT.md`, security audit | Full test suite + production build pass |
