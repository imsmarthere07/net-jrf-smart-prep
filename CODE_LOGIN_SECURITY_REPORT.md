# CODE LOGIN SECURITY REPORT — NET/JRF SMART ACADEMY

## 1. Architecture Summary
Email/Gmail registration, email verification, and password reset flows have been removed and replaced with an individual **Student Access Code** and **Owner-Only Admin Secret** authentication system backed by Supabase PostgreSQL + Supabase Edge Functions.

## 2. Database & Migration (`supabase/migrations/009_code_based_auth.sql`) — `IMPLEMENTED`
- Preserves all existing `student_profiles`, tests, and `exam_attempts` records.
- Adds:
  - `public.student_accounts`: individual student accounts (`student_id`, `full_name`, `is_active`, `last_login_at`).
  - `public.student_access_credentials`: stores only `SHA-256(accessCode)` (`code_hash`), `code_hint`, and `is_revoked` (never plaintext codes).
  - `public.secure_sessions`: stores `SHA-256(sessionToken)` (`token_hash`), `subject_id`, `role`, `expires_at`, and `revoked_at`.
  - `public.login_rate_limits`: tracks failed attempts and enforces 15-minute lockouts after 5 failures.
  - `public.user_roles` & `public.admin_audit_logs`: preserved with RLS enabled.
- Strict RLS enabled on all credential/session tables with zero public read/write policies.

## 3. Server-Side Authentication (`supabase/functions/auth-code-login/index.ts`) — `IMPLEMENTED`
- `student_login`: verifies `SHA-256(accessCode)` + active status with rate limiting & lockout; issues revocable 24h session token; logs `STUDENT_CODE_LOGIN`.
- `admin_login`: verifies owner secret against server-only `ADMIN_ACCESS_SECRET` / `ADMIN_SECRET_HASH` using constant-time comparison with rate limiting & lockout; issues revocable 12h admin session token; logs `ADMIN_LOGIN_SUCCESS` / `ADMIN_LOGIN_FAILED`.
- `verify_session` & `logout`: validates or revokes `secure_sessions` server-side.
- `admin_create_student`, `admin_reset_student_code`, `admin_toggle_student_status`, `admin_list_students`: requires valid server-verified admin session token.

## 4. Frontend Changes — `VERIFIED`
- `src/pages/public/AuthPages.tsx`:
  - `LoginPage`: Student ID (optional) + Access Code input (blank, masked with toggle); zero Gmail/email registration, zero invitation code, zero forgot-password UI.
  - `AdminLoginPage`: Owner Admin Secret input (blank, masked with toggle); zero hardcoded credentials or `VITE_*` admin secrets.
- `src/App.tsx`: `/register` and `/reset-password` redirect to `/login`; `/app/*` and `/exam/*` require authenticated session; `/admin/*` requires server-verified `admin` role.
- `src/lib/codeAuth.ts`: High-entropy `NJ-XXXX-XXXX-XXXX` code generator (`crypto.getRandomValues`), `sha256Hex`, and `callCodeAuthApi`.
- `src/pages/admin/AdminPortal.tsx` (`AdminStudentsView`): Create student + generate code, Reset Code (rotates & revokes old sessions), Disable/Reactivate, and view activity.

## 5. Verification Results
- `npm run typecheck`: **VERIFIED** (`0` errors).
- `npm test`: **VERIFIED** (`4` test files, `55` tests passed — `securityAndProctoring.test.ts` updated to 6 tests verifying zero Gmail/signup/forgot-password UI, blank owner secret input, and strong code/hash generation).
- `npm run build`: **VERIFIED** locally.
- **Live Production URL & End-to-End Student/Admin Login:** **BLOCKED** pending owner setup steps below.

## 6. Required Owner Setup Steps to Activate Live Code Auth
1. **GitHub Actions Secret:** Add `VITE_SUPABASE_URL` = `https://jnunywwmyumcesjhieqk.supabase.co` in `https://github.com/imsmarthere07/net-jrf-smart-prep/settings/secrets/actions` and re-run the deployment workflow.
2. **Supabase SQL Migration:** Run `supabase/migrations/009_code_based_auth.sql` (and `001`–`008` if not yet run) in Supabase SQL Editor.
3. **Deploy Edge Function & Set Owner Admin Secret:**
   ```bash
   supabase secrets set ADMIN_ACCESS_SECRET="<your-new-strong-owner-secret>"
   supabase functions deploy auth-code-login
   ```
4. **Test Live Login:** Sign in at `#/admin/login` with your new `ADMIN_ACCESS_SECRET`, create a student account in **Student Accounts & Access Codes**, copy the generated `NJ-XXXX-XXXX-XXXX` code, and test student login at `#/login`.
