# FINAL SQL DEPLOYMENT APPROVAL — NET/JRF SMART PREP

> **Audit Scope:** Code-level PostgreSQL & Supabase security review of `012_atomic_rate_limit_and_idempotent_submit.sql`, `002`, `008`, `010`, `011`, `student-username-auth/index.ts`, and `ExamRunnerPage.tsx`. No production SQL was executed and no Edge Functions were deployed.

---

## 1. Executive Security Assessment

| Area | Status | Notes |
|---|---|---|
| **Migration 012 SQL Syntax & Dependencies** | **PASS** | Valid PostgreSQL `plpgsql`, depends only on `001`, `008`, `011`. |
| **Atomic Rate Limiting (`record_login_failure`)** | **PASS** (Static) / **NOT VERIFIED** (Live DB) | Single atomic `INSERT ... ON CONFLICT DO UPDATE`; `PUBLIC` revoked, `service_role` only. |
| **Exam Submission Idempotency (`submit_exam_attempt`)** | **PASS** (Static, after `v_unattempted` fix) / **NOT VERIFIED** (Live DB) | `FOR UPDATE` row lock, `student_id = auth.uid()`, early return when `status <> 'in_progress'`. |
| **Student Auth Rollback (`student-username-auth`)** | **PASS** (Static) / **BLOCKED** (Live Runtime) | `deleteUser(uid)` rolls back only newly created `uid` on duplicate/insert error. |
| **Migration Order (`002`–`008`, `010`–`012`, skip `009`)** | **PASS** | Non-destructive; preserves `001` tables and any existing rows. |
| **Local Regression Tests, Typecheck & Build** | **PASS** | Unit + static SQL checks pass; live Postgres concurrency requires post-deploy test. |

---

## 2. Migration 012 Statement-by-Statement Review
1. **`CREATE OR REPLACE FUNCTION public.record_login_failure(...)`:**
   - Uses `INSERT INTO public.login_rate_limits AS l (...) VALUES (p_scope_key, 1, NOW(), NULL) ON CONFLICT (scope_key) DO UPDATE SET ... RETURNING * INTO v_row;`.
   - Resets `failed_attempts := 1` when `first_failed_at` is stale (`< NOW() - make_interval(mins => p_lockout_minutes)`) or an expired `locked_until <= NOW()` has elapsed.
   - Sets `locked_until := NOW() + make_interval(mins => p_lockout_minutes)` once `failed_attempts >= p_max_attempts`.
   - `SECURITY DEFINER SET search_path = public`.
2. **`REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO service_role;`:** Blocks `anon` and `authenticated` clients from probing or resetting rate limits.
3. **`CREATE OR REPLACE FUNCTION public.submit_exam_attempt(p_attempt_id UUID)`:**
   - Replaces the `008` definition cleanly with the same signature & return columns.
   - Locks `exam_attempts` via `WHERE id = p_attempt_id AND student_id = auth.uid() FOR UPDATE`.
   - If `v_attempt.status <> 'in_progress'`, immediately returns the stored `obtained_marks`, `total_marks`, `correct_count`, `incorrect_count`, `unattempted_count`, `accuracy_pct`.
   - Calculates `v_obtained` and `v_acc` strictly from `question_answers` (`qa.is_admin_approved = TRUE`) and `exams` (`marks_per_question`, `negative_marks`).
   - **Fix Applied During This Review:** Updated `v_unattempted` from `COUNT(*) FILTER (WHERE sr.selected_option IS NULL)` (which undercounted questions without a `student_responses` row) to `GREATEST(0, COALESCE(v_exam.total_questions, v_correct + v_incorrect) - v_correct - v_incorrect)`.
   - Logs `EXAM_SUBMITTED` in `audit_logs` and sets `status = 'auto_submitted'` if `NOW() > server_deadline_at`.
4. **`REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated, service_role;`:** Blocks `anon` execution.

---

## 3. Function Security & Permissions Table

| Function | `SECURITY DEFINER` | `search_path` | Allowed Roles | `PUBLIC` / `anon` |
|---|---|---|---|---|
| `public.is_admin(UUID)` (`002`) | Yes | `public` | `authenticated`, `service_role` | Revoked |
| `public.start_exam_attempt(UUID, BOOLEAN)` (`002`) | Yes | `public` | `authenticated`, `service_role` | Revoked |
| `public.record_question_time(UUID, UUID, INTEGER)` (`002`) | Yes | `public` | `authenticated`, `service_role` | Revoked |
| `public.get_my_role()` (`007`/`010`) | Yes | `public` | `authenticated`, `service_role` | Revoked |
| `public.record_login_failure(TEXT, INTEGER, INTEGER)` (`012`) | Yes | `public` | `service_role` ONLY | Revoked |
| `public.submit_exam_attempt(UUID)` (`012`) | Yes | `public` | `authenticated`, `service_role` | Revoked |

---

## 4. Rate-Limit & Exam Submission Concurrency Analysis
- **Rate-Limit Concurrency (`record_login_failure`):** Single-statement `INSERT ... ON CONFLICT DO UPDATE` acquires a row lock on `scope_key` in PostgreSQL, serializing parallel failed login attempts so the 5-attempt threshold cannot be bypassed by TOCTOU races. *(Static analysis: `PASS`; live PostgreSQL stress test: `NOT VERIFIED` until deployed.)*
- **Exam Submission Concurrency (`submit_exam_attempt`):** `SELECT ... FOR UPDATE` serializes concurrent `submit_exam_attempt` calls on the same `attempt_id`. The first transaction updates `status` and scores; the second transaction acquires the lock after commit, sees `v_attempt.status <> 'in_progress'`, and returns the exact stored result without overwriting `submitted_at` or `obtained_marks`. *(Static analysis: `PASS`; live PostgreSQL concurrency test: `NOT VERIFIED` until deployed.)*

---

## 5. Migration Compatibility & Execution Order
Where `001_initial_schema.sql` has already run:
1. `002_rls_policies.sql`
2. `003_seed_syllabus_and_test1.sql`
3. `004_upgrade_learning_hub.sql` *(run once)*
4. `005_privacy_cleanup.sql`
5. `006_ai_conversations.sql` *(run once)*
6. `007_security_hardening_and_proctoring.sql`
7. `008_server_scoring_and_motivation_videos.sql`
8. **SKIP `009_code_based_auth.sql`** *(conflicts on `user_roles.user_id TEXT` vs `UUID`)*
9. `010_owner_only_user_roles.sql`
10. `011_username_auth_and_audit.sql`
11. `012_atomic_rate_limit_and_idempotent_submit.sql`

---

## 6. Test Results & Scope Distinction
- **TypeScript (`npm run typecheck`):** `PASS` (`0` errors).
- **Unit & Static Security Checks (`npm test`):** `PASS` (`4` test files, `60` tests passed).
- **Production Bundle (`npm run build`):** `PASS`.
- **Actual PostgreSQL Integration / Live Supabase Tests:** `NOT VERIFIED` (no live SQL execution or Edge Function deployment has been performed yet).

---

## 7. Step-by-Step Owner Deployment Instructions
1. Open `https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql` and run migrations **`002` → `003` → `004` → `005` → `006` → `007` → `008` → `010` → `011` → `012`** in exact order (skip `009`).
2. Deploy the student username Edge Function:
   ```bash
   supabase functions deploy student-username-auth --no-verify-jwt
   ```
3. Create `3wasim56@gmail.com` in **Authentication → Users** with a strong password, then run:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = '3wasim56@gmail.com'
   ON CONFLICT (user_id, role) DO UPDATE SET role = 'admin';
   ```
4. Push `main` and verify live signup, login, owner admin login, and exam submission in a fresh browser session.

---

## Final Recommendation: **GO**
Safe to begin controlled migration execution in the exact order listed above (`002`–`008`, `010`–`012`, skipping `009`).
