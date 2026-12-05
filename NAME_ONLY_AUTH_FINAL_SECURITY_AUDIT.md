# FINAL SECURITY REVIEW — NAME-ONLY STUDENT AUTHENTICATION

> **Review Scope:** Code-level security audit of `supabase/migrations/014_student_name_only_identities.sql`, `supabase/functions/student-username-auth/index.ts` (`name_continue`), and `src/lib/studentNameAuth.ts`.  
> **Constraint Check:** No production SQL executed; no Edge Functions deployed.

---

## 1. 12-Point Security Inspection Findings

| # | Inspection Item | Status | Finding |
|---|---|---|---|
| 1 | `deviceToken` generation, storage & recovery | **PASS** | Generated server-side (`2` concatenated `crypto.randomUUID()` values stripped of `-`, ~244 bits CSPRNG entropy). Stored in browser `localStorage` (`net_jrf_student_device_token`), hashed with SHA-256 (`token_hash`) in `public.student_device_identities`. |
| 2 | Token security & log hygiene | **PASS** | Only `token_hash` is persisted in PostgreSQL (`UNIQUE`). Plaintext `deviceToken`, internal synthetic email, and internal secret are never written to `audit_logs` or `console.log`. |
| 3 | Cleared browser storage | **LIMITATION** | Clearing `localStorage` removes `deviceToken`; the next `Continue` creates a **new** isolated `user_id` so no stranger can hijack the old account. Original data remains preserved under the old `user_id`. |
| 4 | Device or browser change | **LIMITATION** | A new device/browser has no `deviceToken` and starts an isolated session. Cross-device continuity requires an explicit recovery/transfer mechanism (see Section 3). |
| 5 | Impersonation by entering another student's name | **PASS (Blocked)** | Entering another student's name never looks up or merges accounts by `full_name` or `display_name`. Lookup is strictly by cryptographic `token_hash`. |
| 6 | Duplicate student names | **PASS** | Two students entering `"Aarav Sharma"` on different devices receive distinct `auth.users` UUIDs and isolated RLS-protected records. |
| 7 | Returning students & exam history | **PASS** | Returning on the same browser with a valid `deviceToken` re-authenticates into the exact existing `user_id`, preserving all `exam_attempts`, results, bookmarks, and study progress. |
| 8 | `generateLink` + `verifyOtp` session scoping | **PASS** | Server-side `adminDb.auth.admin.generateLink({ type: 'magiclink', email })` + `authClient.auth.verifyOtp({ token_hash, type: 'magiclink' })` mints a standard Supabase Auth JWT scoped to `auth.uid() = profile.id`. |
| 9 | Existing authenticated student switching identity | **PASS** | `LoginPage` only runs when unauthenticated or explicitly submitted; `deviceToken` is bound to a single `user_id`. |
| 10 | Unlimited account creation via repeated submissions | **FIXED (PASS)** | **Gap found & fixed:** Previously `name_continue` cleared `name_continue:${ip}` on success and never incremented a signup counter. Added `name_signup:${ip}` atomic rate limiting via `record_login_failure(..., 5, 60)` before `createUser`. |
| 11 | Rate limiting against automated creation | **PASS (Static) / NOT VERIFIED (Live)** | Enforces max `5` new student accounts per IP per `60` minutes (`429 RATE_LIMIT_EXCEEDED`), while allowing legitimate returning `deviceToken` sessions. |
| 12 | Admin accounts excluded from name-only auth | **PASS** | `name_continue` checks `user_roles` for `role = 'admin'` and returns `403` (`Use Owner Admin Login for administrator access.`). Also fixed a gap where a deactivated student's `deviceToken` previously fell through to `createUser` — it now returns `403`. |

---

## 2. Explicit Security & Identity Honesty Statement

**Name-only authentication is NOT strong identity verification.** It is a low-friction, **device-bound pseudonymous session** designed to:
- Prevent unauthorized cross-student data access via strict cryptographic `token_hash` isolation and Supabase RLS.
- Never trust a display name alone to grant access to existing records.
- Protect Owner Admin access completely separately via email + password + Gmail OTP.

---

## 3. Recovery Strategy (Preserving Name + Continue UI)

1. **Login UI stays untouched:** Only `Student Name` + `Continue`.
2. **Data Preservation:** Original exam attempts, results, bookmarks, and study progress remain intact in Supabase under the student's `user_id` even if browser storage is cleared.
3. **Recommended Future Admin-Assisted Recovery (Optional Phase):** Allow the Owner Admin in **Admin Portal → Student Management** to generate a one-time transfer link for a student's `user_id` if they switch phones, without adding passwords or Gmail fields to the Student Login page.

---

## 4. Verification Results

- `npm run typecheck`: **PASS** (`0` errors)
- `npm test`: **PASS** (`5` test files, `72` tests passed)
- `npm run build`: **PASS** (clean production bundle)
- **Live Supabase SQL / Edge Function Runtime:** **NOT VERIFIED** (no production SQL executed; no Edge Functions deployed).

---

## 5. Final Recommendation: **GO** (for controlled deployment after migrations `002`–`008`, `010`–`014`, skipping `009`)
The two security gaps discovered during this audit (unlimited new-account creation and deactivated-account fallthrough) have been fixed and verified locally.
