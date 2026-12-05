# STUDENT NAME-ONLY AUTHENTICATION REPORT — NET/JRF SMART PREP

> **Status:** Implemented & Verified Locally (No production SQL executed; no Edge Functions deployed)

---

## 1. UI Simplification (`src/pages/public/AuthPages.tsx`)

Both `/login` and `/register` render `LoginPage`, which now presents only:
- **NJ** logo
- **Student Sign In** heading
- One input field labelled **Student Name** (`placeholder="Enter your full name"`)
- One button labelled **Continue**

Removed from Student Sign In & Registration:
- Username, Password, Confirm Password, Forgot Password, Email/Gmail, Password visibility icon, mode-switch tabs, and extra authentication text.

**Admin Compatibility:** `AdminLoginPage` (`#/admin/login`) remains completely separate and unchanged.

---

## 2. Secure Authentication Architecture (Server-Managed Device-Bound Identity)

Because student display names are **not** unique, authenticating by name alone would allow one student to access another student's records. Instead, `name_continue` uses a **server-managed, device-bound cryptographic identity**:

1. **New Student or New Device:**
   - Even if another student already has the exact same `fullName` (e.g., two `"Aarav Sharma"`s), the Edge Function `student-username-auth` (`action: 'name_continue'`) creates a **brand-new isolated** `auth.users` account, `profiles` row, `student_profiles` row, and `user_roles (role = 'student')` row.
   - The server generates a 256-bit `deviceToken`, stores only its **SHA-256 hash (`token_hash`)** in `public.student_device_identities`, and returns `{ ok: true, session: { access_token, refresh_token }, userId, deviceToken }`.
   - Internal synthetic emails and internal secrets are **never** exposed to the student.
2. **Returning Student on Same Device:**
   - The client sends `{ action: 'name_continue', fullName, deviceToken }`.
   - The Edge Function hashes `deviceToken` (`SHA-256`), verifies `student_device_identities.token_hash`, confirms the user is **not** an admin (`user_roles.role = 'admin'` is blocked), mints a fresh Supabase Auth session via `adminDb.auth.admin.generateLink({ type: 'magiclink', email })` + `authClient.auth.verifyOtp(...)`, and signs the student into **their exact existing `user_id`**.
   - All existing `exam_attempts`, results, bookmarks, and study progress are preserved.
3. **Existing Data & Accounts:**
   - No existing student accounts, `student_usernames`, `profiles`, `exam_attempts`, `bookmarks`, or `study_plans` are deleted or overwritten.

---

## 3. Required Database Changes (`supabase/migrations/014_student_name_only_identities.sql`)

Created [014_student_name_only_identities.sql](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/supabase/migrations/014_student_name_only_identities.sql):
- Adds `public.student_device_identities` (`id`, `user_id` FK -> `profiles(id)`, `token_hash` UNIQUE, `display_name`, `last_seen_at`, `created_at`).
- Enables RLS: students can `SELECT` only their own rows (`auth.uid() = user_id`), admins can manage (`public.is_admin(auth.uid())`), and writes happen server-side via `service_role` in `student-username-auth`.

---

## 4. Files Changed

- [src/pages/public/AuthPages.tsx](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/pages/public/AuthPages.tsx) — Simplified `LoginPage` to `Student Name` + `Continue` only; `AdminLoginPage` unchanged.
- [src/lib/studentNameAuth.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/lib/studentNameAuth.ts) — Added `continueStudentByName(fullName)`.
- [src/context/AppContext.tsx](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/context/AppContext.tsx) — Added `continueWithName(fullName)`.
- [supabase/functions/student-username-auth/index.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/supabase/functions/student-username-auth/index.ts) — Added `action === 'name_continue'` with `sha256Hex`, admin-block check, isolated duplicate-name handling, and magic-link OTP session minting.
- [supabase/migrations/014_student_name_only_identities.sql](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/supabase/migrations/014_student_name_only_identities.sql) — New `student_device_identities` table & RLS.
- [src/test/securityAndProctoring.test.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/test/securityAndProctoring.test.ts) — Updated `LoginPage` UI test and added name-only identity isolation tests.

---

## 5. Verification Results

- `npm run typecheck`: **PASS** (`0` errors)
- `npm test`: **PASS** (`5` test files, `72` tests passed)
- `npm run build`: **PASS** (clean production bundle)
- **Live Supabase SQL / Edge Function Deployment:** Not executed (`NOT VERIFIED` live), awaiting owner approval.

### Manual Activation Order (When Approved)
1. Execute SQL migrations `002`–`008`, `010`–`014` (skip `009`).
2. Deploy Edge Function: `supabase functions deploy student-username-auth --no-verify-jwt`.
