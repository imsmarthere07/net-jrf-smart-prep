# SECURITY AUDIT — NET/JRF SMART ACADEMY

## 1. Authentication & Session Security
- **Student Auth (`src/context/AppContext.tsx`, `src/pages/auth/LoginPage.tsx`):**
  - Real Supabase Auth (`getSession`, `onAuthStateChange`, `signInWithPassword`, `signUp`, `resetPasswordForEmail`, `updateUser`, `signOut`).
  - Zero hardcoded passwords, zero demo auto-login, zero mock sessions.
  - Blank email/password inputs verified by `src/test/securityAndProctoring.test.ts`.
- **Owner-Only Admin Auth (`src/pages/admin/AdminLoginPage.tsx`, `src/pages/admin/AdminPortal.tsx`):**
  - Admin route verifies authenticated session + `public.user_roles` (`role = 'admin'`) via `fetchStudentProfileFromDB`.
  - Unauthenticated or non-admin users receive an Access Denied view.

## 2. Database & Row Level Security (RLS)
- **Migrations `supabase/migrations/001` through `008`:**
  - Enforces RLS on student profiles, exam attempts, responses, proctoring events, study materials, and admin roles.
  - Migration `008_server_scoring_and_motivation_videos.sql` adds `public.submit_exam_attempt(p_attempt_id UUID)` (`SECURITY DEFINER`) so final exam scoring is computed on the server rather than trusting client-calculated scores.
  - **Deployment Status:** Migrations are authored in-repo and **BLOCKED on owner execution** in the Supabase SQL Editor (`https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql`).

## 3. Storage & File Upload Security
- **Private Buckets:** `study-materials` and `question-papers` are configured as `public: false` on `https://jnunywwmyumcesjhieqk.supabase.co`.
- **Upload Validation:** `AdminContentManagementView` validates `.pdf` MIME type/extension and a 20 MB maximum file size before upload.
- **Signed URLs:** `DailyNotesPage` uses `getPrivateStudyMaterialUrl` to request time-limited signed URLs rather than exposing public bucket URLs.

## 4. Secrets & Client Bundle Hygiene
- Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key) are used in the frontend.
- `SUPABASE_SECRET_KEY` and `OPENAI_API_KEY` are never bundled in `dist/` or committed to Git.

## 5. Exam Integrity & Proctoring
- Tab-switch, fullscreen exit, copy/paste, and webcam/MediaPipe events are logged via `src/lib/proctoring.ts` and categorized as `Normal`, `Needs Review`, or `High Suspicion` for human admin review (never automated punishment).
