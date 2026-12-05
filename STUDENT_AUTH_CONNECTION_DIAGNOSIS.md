# STUDENT AUTH CONNECTION DIAGNOSIS — NET/JRF SMART PREP

> **Diagnosis Date:** 2026-12-05  
> **Target Supabase Project:** `jnunywwmyumcesjhieqk` (`https://jnunywwmyumcesjhieqk.supabase.co`)  
> **Constraint Check:** No production SQL was executed and no Edge Functions were deployed. No keys or secrets are exposed in this report.

---

## 1. Exact Root Cause

The Student Login error `"Unable to reach authentication server. Please try again."` has **three connected causes**:

1. **Primary Root Cause — Edge Function `student-username-auth` is NOT deployed on Supabase:**
   - Live HTTP requests to `https://jnunywwmyumcesjhieqk.supabase.co/functions/v1/student-username-auth` return **`404 Not Found`** with body `{"code":"NOT_FOUND","message":"Requested function was not found"}` on both `OPTIONS` and `POST`.
   - In a real browser, a non-2xx `OPTIONS` preflight (`404`) causes CORS preflight rejection, so `fetch()` throws `TypeError: Failed to fetch` before `POST` even completes.
2. **Secondary Root Cause — Required Database Migrations (`011` and `012`) are NOT executed on `jnunywwmyumcesjhieqk`:**
   - Live REST/RPC probes confirm `public.student_usernames`, `public.login_rate_limits`, and `public.record_login_failure(...)` are not yet present in the target database schema cache (`404 PGRST205` / `PGRST202`). Even after deploying the Edge Function, login/signup would fail until migrations `002`–`008`, `010`–`013` (skipping `009`) are executed.
3. **Client Error-Handling Masking (`src/lib/studentNameAuth.ts`):**
   - Previously, `registerStudentByUsername` and `loginStudentByUsername` wrapped `fetch()` + `res.json()` in a generic `try/catch` that returned `"Unable to reach authentication server. Please try again."` for any network/CORS/parse failure without inspecting `res.status`, `data.code`, `data.errorCode`, or `navigator.onLine`.

---

## 2. Evidence from Network Probes & Code Inspection

### A. Frontend & Build Bundle (`Step 1`)
- `src/lib/supabase.ts` initializes `supabase` from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- `.github/workflows/deploy.yml` passes `secrets.VITE_SUPABASE_URL` and `secrets.VITE_SUPABASE_ANON_KEY` into `npm run build`.
- Verified `dist/assets/index-*.js` contains `jnunywwmyumcesjhieqk.supabase.co`.

### B. Edge Function (`Step 2`)
- `supabase/functions/student-username-auth/index.ts` handles `OPTIONS` and `POST` with CORS headers for `https://imsmarthere07.github.io`, `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173`, `http://127.0.0.1:4173`.
- Uses `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- There is no `supabase/config.toml`, so deploying requires `--no-verify-jwt` because students log in/sign up before having a JWT.

### C. Live Endpoint & Database Probes (`Steps 3 & 4`)
- **Edge Function `OPTIONS` (`Origin: https://imsmarthere07.github.io`):**
  - Request URL: `https://jnunywwmyumcesjhieqk.supabase.co/functions/v1/student-username-auth`
  - HTTP Status: `404` (`Access-Control-Allow-Origin: *`)
- **Edge Function `POST` (`action: "login"`):**
  - HTTP Status: `404`
  - Response Body: `{"code":"NOT_FOUND","message":"Requested function was not found"}`
- **Database Schema Probes (`/rest/v1/...`):**
  - `/rest/v1/student_usernames?select=user_id&limit=1` -> `404` `{"code":"PGRST205", ... "Could not find the table 'public.student_usernames' in the schema cache"}`
  - `/rest/v1/login_rate_limits?select=scope_key&limit=1` -> `404` `{"code":"PGRST205", ... "Could not find the table 'public.login_rate_limits' in the schema cache"}`
  - `/rest/v1/rpc/record_login_failure` -> `404` `{"code":"PGRST202", ... "Could not find the function public.record_login_failure(...) in the schema cache"}`

---

## 3. Required Fix

1. **Client & Edge Function Error Differentiation (Implemented Locally):**
   - `src/lib/studentNameAuth.ts`: Added `mapStudentAuthError` and `invokeStudentAuthFunction` to clearly distinguish:
     - Network offline (`navigator.onLine === false`)
     - Edge Function not deployed / unreachable (`404` / `NOT_FOUND` / online `TypeError`)
     - Invalid username/password (`401` / `INVALID_CREDENTIALS`)
     - Missing DB migrations (`DB_MIGRATION_MISSING` / `42P01`, `42883`, `PGRST205`, `PGRST202`)
     - Rate limit exceeded (`429` / `RATE_LIMIT_EXCEEDED`)
     - Server configuration error (`500` / `SERVER_CONFIG_ERROR`)
2. **Owner Production Actions Required (Not Executed Automatically):**
   - Execute SQL migrations in Supabase SQL Editor: `002` → `003` → `004` → `005` → `006` → `007` → `008` → `010` → `011` → `012` → `013` (**skip `009`**).
   - Deploy the Edge Function with JWT verification disabled for public signup/login:
     ```bash
     supabase functions deploy student-username-auth --no-verify-jwt
     ```

---

## 4. Files Changed

- [src/lib/studentNameAuth.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/lib/studentNameAuth.ts) — Added `mapStudentAuthError` and `invokeStudentAuthFunction`.
- [supabase/functions/student-username-auth/index.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/supabase/functions/student-username-auth/index.ts) — Added structured `errorCode` (`SERVER_CONFIG_ERROR`, `DB_MIGRATION_MISSING`, `RATE_LIMIT_EXCEEDED`, `INVALID_CREDENTIALS`).
- [src/test/securityAndProctoring.test.ts](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/test/securityAndProctoring.test.ts) — Added unit tests for all 6 error categories.
- [STUDENT_AUTH_CONNECTION_DIAGNOSIS.md](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/STUDENT_AUTH_CONNECTION_DIAGNOSIS.md) — This diagnosis report.

---

## 5. Local Verification Results

- `npm run typecheck`: **PASS** (`0` errors)
- `npm test`: **PASS** (`5` test files, `71` tests passed)
- `npm run build`: **PASS** (clean production bundle)

---

## 6. Manual Production Verification Steps

1. After running migrations (`002`–`008`, `010`–`013`, skipping `009`) and running `supabase functions deploy student-username-auth --no-verify-jwt`:
2. Push `main` to trigger GitHub Pages deployment.
3. Open `https://imsmarthere07.github.io/net-jrf-smart-prep/#/register` in a fresh browser tab and inspect DevTools Network tab:
   - `OPTIONS .../functions/v1/student-username-auth` should return `200 OK` with `Access-Control-Allow-Origin: https://imsmarthere07.github.io`.
   - `POST .../functions/v1/student-username-auth` should return `200` on valid signup/login, `401` on wrong password, and `429` after 5 failed attempts.
