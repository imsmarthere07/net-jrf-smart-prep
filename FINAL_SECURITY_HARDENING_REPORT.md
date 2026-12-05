# FINAL SECURITY HARDENING REPORT — NET/JRF SMART PREP

> **Scope:** Hardening applied on top of commit `564407b`. No production SQL was executed and no Edge Functions were deployed remotely.

---

## 1. Exact Files Changed
- `supabase/functions/student-username-auth/index.ts`
- `supabase/migrations/012_atomic_rate_limit_and_idempotent_submit.sql` *(new migration `012`)*
- `src/pages/student/ExamRunnerPage.tsx`
- `src/test/securityAndProctoring.test.ts`
- `FINAL_SECURITY_HARDENING_REPORT.md`

---

## 2. Security Fixes & SQL Changes (`012_atomic_rate_limit_and_idempotent_submit.sql`)

1. **Student Signup Race Condition (`supabase/functions/student-username-auth/index.ts`):**
   - Checks `student_usernames` insert error (`23505` / duplicate) and `profiles` upsert error.
   - On failure, immediately rolls back **only the newly created `uid`** via `adminDb.auth.admin.deleteUser(uid)` and returns `409` `"This username is already taken. Please choose another."` — never deleting any existing user's account.
2. **Atomic Login Rate Limiting (`public.record_login_failure` in `012` + Edge Function):**
   - Replaced non-atomic read-then-upsert in `recordFailure` with `adminDb.rpc('record_login_failure', ...)`.
   - Uses a single atomic `INSERT ... ON CONFLICT (scope_key) DO UPDATE` in PostgreSQL, preserving the 5-attempt / 15-minute lockout policy, resetting expired windows, and returning generic `"Invalid username or password."`.
3. **Exam Submission Idempotency (`public.submit_exam_attempt` in `012` + `ExamRunnerPage.tsx`):**
   - Locks the owned attempt row (`WHERE id = p_attempt_id AND student_id = auth.uid() FOR UPDATE`).
   - If `v_attempt.status <> 'in_progress'`, immediately returns the stored marks/counts without recalculating or overwriting `submitted_at`, `status`, or scores.
   - `ExamRunnerPage.tsx` guards `finalizeSubmission` with `submittedRef.current` and awaits `submit_exam_attempt` RPC gracefully.

---

## 3. Function Permissions (`012_atomic_rate_limit_and_idempotent_submit.sql`)
- `public.record_login_failure(TEXT, INTEGER, INTEGER)`: `REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO service_role;`
- `public.submit_exam_attempt(UUID)`: `REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated, service_role;`

---

## 4. Exact Final Migration Execution Order (Where `001` Has Already Run)
1. `002_rls_policies.sql`
2. `003_seed_syllabus_and_test1.sql`
3. `004_upgrade_learning_hub.sql`
4. `005_privacy_cleanup.sql`
5. `006_ai_conversations.sql`
6. `007_security_hardening_and_proctoring.sql`
7. `008_server_scoring_and_motivation_videos.sql`
8. *(Skip `009_code_based_auth.sql` — incompatible `TEXT` `user_id`)*
9. `010_owner_only_user_roles.sql`
10. `011_username_auth_and_audit.sql`
11. `012_atomic_rate_limit_and_idempotent_submit.sql`

---

## 5. Regression Test Results
- **`npm run typecheck`:** Passed (`0` errors).
- **`npm test`:** Passed — `4` test files, `60` tests passed (`securityAndProctoring.test.ts`: 11, `markdown.test.ts`: 6, `academy.test.ts`: 12, `aiConversational.test.ts`: 31).
- **`npm run build`:** Passed (`dist/` built cleanly).
- **Remaining Limitations:** Live Supabase RPC concurrency and Edge Function runtime behavior remain unverified against the live project until the owner executes migrations `002`–`008`, `010`–`012` and runs `supabase functions deploy student-username-auth --no-verify-jwt`.
