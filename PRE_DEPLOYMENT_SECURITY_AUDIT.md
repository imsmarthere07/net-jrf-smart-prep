# PRE-DEPLOYMENT SECURITY AUDIT — NET/JRF SMART PREP (COMMIT `564407b`)

> **Audit Scope:** Static & local verification of commit `564407b`. No production SQL was executed, no Edge Functions were deployed, and no live Supabase data was modified during this audit.

---

## Section-by-Section Audit Summary

| Section | Status | Key References |
|---|---|---|
| **1. Migration Dependency Audit (`001`–`011`)** | **PASS (with 1 conflict note)** | `supabase/migrations/001`–`008`, `010`, `011` (`009` skipped) |
| **2. Student Username Authentication Audit** | **PASS (2 concurrency hardening fixes recommended)** | `supabase/functions/student-username-auth/index.ts`, `src/lib/studentNameAuth.ts`, `011_username_auth_and_audit.sql` |
| **3. Owner Admin Security** | **PASS (live OTP BLOCKED until Supabase setup)** | `src/pages/public/AuthPages.tsx` (`AdminLoginPage`), `src/context/AppContext.tsx`, `src/pages/admin/AdminPortal.tsx` (`AdminSettingsView`) |
| **4. PDF & OCR Workflow** | **PASS** | `src/lib/supabaseService.ts`, `src/lib/ocrPipeline.ts`, `004_upgrade_learning_hub.sql`, `AdminPortal.tsx` |
| **5. Exam Security** | **PASS (1 idempotency hardening fix recommended)** | `002_rls_policies.sql` (`start_exam_attempt`, `record_question_time`), `008_server_scoring_and_motivation_videos.sql` (`submit_exam_attempt`), `ExamRunnerPage.tsx` |
| **6. Final Verification & Function Config** | **PASS (local) / BLOCKED (live JWT flag note)** | `npm run typecheck`, `npm test`, `npm run build`, `supabase/` (no `config.toml`) |

---

## 1. Migration Dependency Audit (`001`–`011`) — `PASS`
- **Why `009_code_based_auth.sql` MUST be skipped:** `009` defines `public.user_roles (user_id TEXT PRIMARY KEY)`, which conflicts with `001_initial_schema.sql` (`user_id UUID REFERENCES public.profiles(id)`), `002_rls_policies.sql` (`is_admin(uid UUID)`), `007`, and `010`.
- **Safe Single-Run Execution Order (where `001` has already run):**
  1. `002_rls_policies.sql` — `is_admin(UUID)`, `start_exam_attempt()`, `record_question_time()`, column triggers, RLS on all 25 tables.
  2. `003_seed_syllabus_and_test1.sql` — idempotent `ON CONFLICT DO NOTHING` seed for subjects/units/Test 1.
  3. `004_upgrade_learning_hub.sql` — `video_resources`, `daily_motivation`, private storage bucket policies (`study-materials`, `question-papers`). *(Uses `CREATE POLICY` without `DROP POLICY IF EXISTS`; safe to run once.)*
  4. `005_privacy_cleanup.sql` — resets schema defaults on `student_profiles`; clears only exact reference strings if present.
  5. `006_ai_conversations.sql` — `ai_conversations`, `ai_messages` + RLS. *(Run once.)*
  6. `007_security_hardening_and_proctoring.sql` — `handle_new_user()` trigger (assigns `'student'` only), `get_my_role()` RPC, extends `proctoring_events` check constraint.
  7. `008_server_scoring_and_motivation_videos.sql` — `submit_exam_attempt(UUID)` RPC + motivation video columns.
  8. `010_owner_only_user_roles.sql` — idempotent `user_roles` hardening + backfills `auth.users` as `'student'` only (never locks out owner or students).
  9. `011_username_auth_and_audit.sql` — `student_usernames` + `login_rate_limits` with strict RLS.

## 2. Student Authentication Audit — `PASS` (2 Concurrency Notes)
- **Verified:**
  - `student-username-auth/index.ts` normalizes usernames (`trim().toLowerCase()`), validates `^[a-z0-9._-]{3,40}$`, maps to unique synthetic email (`<username>.<uuid8>@students.internal.netjrf.local`, `email_confirm: true`), returns real Supabase Auth `access_token` + `refresh_token` (`supabase.auth.setSession`), and returns generic `"Invalid username or password."` on login failures.
  - `admin_reset_student_password` verifies caller via `adminDb.auth.getUser(token)` + `user_roles` (`role = 'admin'`).
  - `SUPABASE_SERVICE_ROLE_KEY` is never imported or bundled in `src/`.
- **Student Password Recovery Process (No Gmail):** Student contacts the Academy Admin; Admin verifies identity and resets their password via **Student Management** → `admin_reset_student_password` (logged in `audit_logs`).
- **Recommended Hardening (Non-Blocking for single-instance, recommended before scale):**
  1. In `signup`, if `student_usernames` insert fails due to concurrent duplicate race, call `adminDb.auth.admin.deleteUser(uid)` to avoid an orphaned `auth.users` row.
  2. Replace read-then-upsert in `recordFailure` with an atomic PostgreSQL RPC increment to eliminate TOCTOU under parallel brute-force bursts.

## 3. Owner Admin Security — `PASS` (Live Verification `BLOCKED`)
- Only `3wasim56@gmail.com` (once created in `auth.users` and granted `'admin'` in `public.user_roles`) can access `#/admin`.
- Zero hardcoded passwords or `VITE_*` admin secrets in source code.
- `AdminSettingsView` uses `supabase.auth.reauthenticate()` (Gmail OTP) + `updateUser({ password, nonce })` + `signOut({ scope: 'others' })` + `logAuditEvent('ADMIN_PASSWORD_CHANGED_VIA_OTP')`.

## 4. PDF & OCR Workflow — `PASS`
- Private buckets `study-materials` and `question-papers` (`public: false`) protected by `004_upgrade_learning_hub.sql` storage policies (`is_admin()` for writes, authenticated signed URLs for published reads).
- `AdminContentManagementView` enforces `.pdf` MIME/extension + 20 MB limit.
- `AdminUploadQuestionsView` requires explicit Step 6 approval checkbox before publishing; never auto-publishes OCR drafts or fabricates missing answers.

## 5. Exam Security — `PASS` (1 Idempotency Note)
- `start_exam_attempt()` (`002`), `record_question_time()` (`002`), and `submit_exam_attempt()` (`008`) enforce `auth.uid()` ownership and server-side deadlines/scoring.
- `002` blocks direct student `INSERT`/`UPDATE`/`DELETE` on `exam_attempts` and `question_time_logs`, validates `student_responses` against active attempt + exact `paper_id` + `is_published`, and blocks `question_answers`/`question_explanations` before `status IN ('submitted', 'auto_submitted')`.
- **Recommended Hardening:** In `008_server_scoring_and_motivation_videos.sql`, add an early return if `v_attempt.status <> 'in_progress'` and `REVOKE ALL ON FUNCTION public.submit_exam_attempt(UUID) FROM PUBLIC; GRANT EXECUTE ... TO authenticated, service_role;`.

## 6. Final Verification & Edge Function JWT Config — `PASS` (Local)
- **`npm run typecheck`:** Passed (`0` errors).
- **`npm test`:** Passed (`4` test files, `58` tests passed).
- **`npm run build`:** Passed (`dist/` built cleanly).
- **CRITICAL Edge Function JWT Requirement:** `supabase/config.toml` is not present in the repo. Because `signup` and `login` are called by unauthenticated students, you **must** deploy `student-username-auth` with `--no-verify-jwt`:
  ```bash
  supabase functions deploy student-username-auth --no-verify-jwt
  ```
  *(While `ai-teacher` can remain JWT-verified.)*

---

## Final Recommendation: **NO-GO for Live Traffic Until Owner Executes Steps Below → GO Once Applied**
1. Run migrations `002` → `008` → `010` → `011` (skip `009`) in `https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql`.
2. Deploy Edge Function with `--no-verify-jwt`:
   `supabase functions deploy student-username-auth --no-verify-jwt`
3. Create `3wasim56@gmail.com` in **Authentication → Users** (with your chosen strong password), then run:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = '3wasim56@gmail.com'
   ON CONFLICT (user_id, role) DO UPDATE SET role = 'admin';
   ```
4. Verify live signup, login, admin login, and Gmail OTP in a fresh browser session.
