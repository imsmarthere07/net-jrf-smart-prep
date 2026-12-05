# COMPLETE TEST PLAN — NET/JRF SMART ACADEMY

## 1. Automated Verification Suite (`vitest run`)
All 4 test files (`53` unit & integration tests) are executed via `npm test`:

1. **`src/test/markdown.test.ts` (6 tests)**
   - Validates `MarkdownRenderer` (`react-markdown` + `remark-gfm`) for bold, italic, headings (`##`), unordered/ordered lists, GFM tables, blockquotes, inline code, fenced code blocks, and mixed Hindi Devanagari + English text without raw `**` markers.
2. **`src/test/securityAndProctoring.test.ts` (4 tests)**
   - `LoginPage` renders blank email/password inputs with zero pre-filled/hardcoded credentials.
   - `AdminLoginPage` renders blank owner credentials without any demo/sandbox bypass.
   - `AdminPortal` blocks unauthenticated visitors with an Access Denied screen.
   - Proctoring helper (`createProctoringEvent`, `computeRiskLevel`, `summarizeProctoringEvents`) classification checks.
3. **`src/test/academy.test.ts` (12 tests)**
   - Paper 1 (10 units) and Paper 2 Political Science (10 units) syllabus isolation.
   - `TEST_1_EXAMS` and `TEST_1_ALL_QUESTIONS` integrity and `computeExamScore` (+2 / 0 marking, accuracy, unattempted count).
   - `computeUnitBreakdown`, `formatDuration`, and local active attempt persistence (`saveActiveAttemptLocally`, `loadActiveAttemptLocally`, `clearActiveAttemptLocally`).
   - `parseQuestionsFromText` OCR question parser verification.
   - `createProctoringEvent` event structure verification.
   - `DEFAULT_STUDENT_PROFILE` privacy check (blank personal identity fields: name, college, university, graduation, postgraduation).
   - `INITIAL_MOTIVATIONS` non-empty bilingual motivation check.
   - `POLITICAL_SCIENCE_VIDEO_CATEGORIES` (18 categories), `YOUTUBE_CATEGORIES` (23 categories), and `extractYouTubeVideoId` valid/invalid URL handling.
   - AI Teacher Paper 2 context isolation & verified Test 1 Q52 grounding.
   - Public `LandingPage` rendering and `Student Login` CTA.
4. **`src/test/aiConversational.test.ts` (31 tests)**
   - Natural greeting (`"Hi"`, `"Hello!"`, `"Namaste"`) responses without dumping unsolicited study schedules.
   - Hinglish, Roman Hindi, typos, incomplete queries, follow-up simplification (`"Ye samjha nahi"`, `"Aur easy batao"`), contextual quiz generation (`"Iska test lo"`), revision continuation, answer-key explanation (`"Mera answer galat kyu hai?"`), and empathetic motivation.

## 2. Build & Type Safety Checks
- `npm run typecheck` (`tsc --noEmit`): 0 TypeScript errors.
- `npm run build` (`tsc -b && vite build`): Clean Vite + PWA production bundle generation (`dist/`).

## 3. Live Production Browser Verification (`https://imsmarthere07.github.io/net-jrf-smart-prep/`)
- **Mobile (`390x844`) & Desktop (`1280x800`)**:
  - Landing page loads with `HTTP 200` and `0` failed/404 asset requests.
  - Unauthenticated `#/app` redirects to `#/login` with blank email/password inputs.
  - Unauthenticated `#/admin` displays Access Denied.
  - `#/admin/login` displays blank owner login form.
  - Responsive layout without horizontal overflow.

## 4. Owner-Dependent End-to-End Flows (Pending Supabase SQL Execution)
- Student registration + email verification + login against live Supabase Auth & `student_profiles`.
- Private PDF upload (`study-materials` / `question-papers`) + signed URL download.
- Server-side `public.submit_exam_attempt(p_attempt_id)` RPC scoring.
- Owner Admin role verification via `public.user_roles` and admin CRUD persistence.
- Cloud OpenAI LLM via `supabase/functions/ai-teacher` (currently falls back cleanly to `Local Conversational Tutor` until `OPENAI_API_KEY` secret is configured).
