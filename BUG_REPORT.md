# BUG REPORT — NET/JRF SMART ACADEMY

## Resolved Bugs & Gaps Fixed in This Release
1. **BUG-01 (Critical): Pre-filled Personal Identity in Default Student Profile**
   - **Status:** FIXED & VERIFIED (unit test + live verification).
   - **Resolution:** Cleared all personal academic fields in `DEFAULT_STUDENT_PROFILE` (`src/context/AppContext.tsx`); neutral placeholders shown for new registrations.
2. **BUG-02 (Critical): Unauthenticated Dashboard & Admin Access**
   - **Status:** FIXED & VERIFIED (`src/test/securityAndProctoring.test.ts` + live browser).
   - **Resolution:** Removed mock/demo auto-login bypasses; enforced Supabase Auth session checks on `#/app/*` and server-side `user_roles` check on `#/admin/*`.
3. **BUG-03 (High): Raw Markdown (`**`) Displayed in AI Teacher Chat**
   - **Status:** FIXED & VERIFIED (`src/test/markdown.test.ts`).
   - **Resolution:** Integrated `react-markdown` + `remark-gfm` in `MarkdownRenderer` with Devanagari/English spacing and responsive table scrolling.
4. **BUG-04 (High): Incomplete YouTube Political Science Categories (Missing 18-Category Coverage)**
   - **Status:** FIXED & VERIFIED (`src/lib/youtube.ts`, `src/types/index.ts`, `src/test/academy.test.ts`).
   - **Resolution:** Expanded `POLITICAL_SCIENCE_VIDEO_CATEGORIES` to all 18 required categories plus 5 Paper 1 categories (`23` total).
5. **BUG-05 (Medium): Motivation Hub Missing Motivation Video Section & Admin Motivation Video Form**
   - **Status:** FIXED & VERIFIED (`src/pages/student/MotivationHubPage.tsx`, `src/pages/admin/AdminPortal.tsx`).
   - **Resolution:** Updated heading to `JRF Motivation & Success Hub`, added 3-category Motivation Video grid + embedded modal player, and added `Add JRF Motivation Video` form in `AdminMotivationManagerView`.
6. **BUG-06 (Medium): Exam Runner "Next" Label & Missing Server-Side Scoring RPC**
   - **Status:** IMPLEMENTED (`src/pages/student/ExamRunnerPage.tsx`, `supabase/migrations/008_server_scoring_and_motivation_videos.sql`).
   - **Resolution:** Updated button to `Save & Next` (persists answer + advances) and added `public.submit_exam_attempt(p_attempt_id UUID)` RPC migration (pending owner execution in Supabase SQL Editor).
7. **BUG-07 (Medium): Missing PDF Size/MIME Validation & Private Signed URL Preview**
   - **Status:** IMPLEMENTED (`src/pages/admin/AdminPortal.tsx`, `src/pages/student/DailyNotesPage.tsx`).
   - **Resolution:** Enforced `.pdf` MIME/extension + 20 MB max size check in `AdminContentManagementView` and signed-URL retrieval (`getPrivateStudyMaterialUrl`) in `DailyNotesPage`.

## Open External Blockers (Not Code Bugs)
- **BLK-01:** Live Supabase PostgreSQL schema (`001`–`008` migrations) has not yet been executed in the Supabase SQL Editor by the database owner (`404 PGRST205` on unmigrated tables).
- **BLK-02:** `OPENAI_API_KEY` secret is not yet configured on Supabase Edge Functions (`ai-teacher` falls back to `Local Conversational Tutor`).
