# SECURITY AUDIT REPORT — NET/JRF SMART ACADEMY

## 1. Authentication Audit & Remediation
- **Removed:** All hardcoded sample credentials (`student@netjrf.academy`, `netjrf2026`, `admin@netjrf.academy`), `DEFAULT_ADMIN_PROFILE`, `localStorage` session bypass (`netjrf_session_user`), and mock sandbox authentication.
- **Implemented:**
  - Strict Supabase Auth (`signInWithPassword`, `signUp`, `getSession`, `onAuthStateChange`, `resetPasswordForEmail`, `updateUser`, `signOut`).
  - Combined Student Sign In + First-Time Signup (`#/login`) requiring email, strong password (min 8 chars), Privacy Policy/Terms acceptance, and email verification.
  - Password recovery (`#/reset-password`) with `PASSWORD_RECOVERY` session handling.
  - Unauthenticated visitors are blocked from `#/app/*`, `#/exam/*`, and `#/admin/*` and redirected to login.

## 2. Owner-Only Admin Authorization Audit
- **Removed:** Client-side admin bypasses and any automatic admin promotion.
- **Implemented:**
  - Dedicated `#/admin/login` verifying `public.user_roles` (`role = 'admin'`) via Supabase database queries (`fetchStudentProfileFromDB` / `public.is_admin(auth.uid())`).
  - `updateProfile` strips any `role` field so a student can never promote themselves.
  - Admin-only mutations in `AppContext` and Supabase RLS policies reject non-admin users.

## 3. Supabase Migrations & RLS Verification
Migrations in `supabase/migrations/`:
1. `001_initial_schema.sql` — 25 normalized tables
2. `002_rls_policies.sql` — Strict `auth.uid()` student isolation & `is_admin(auth.uid())`
3. `003_seed_syllabus_and_test1.sql` — Official syllabus & Test 1 seed
4. `004_upgrade_learning_hub.sql` — Video hub, motivation, and private Storage RLS
5. `005_privacy_cleanup.sql` — Clears any unauthorized reference academic defaults
6. `006_ai_conversations.sql` — Multi-turn AI chat RLS
7. `007_security_hardening_and_proctoring.sql` — `handle_new_user()` trigger (assigns `student` role only), answer-key RLS protection until exam submission, extended proctoring events, and `risk_level` / `admin_review_decision` columns.

## 4. Exam Proctoring & Integrity Report
- Tracks `visibilitychange`, `window_blur`, `window_focus`, `tab_switch`, `fullscreen_exit`, `network_offline`/`network_restored`, optional on-device MediaPipe face presence (`no_face`, `face_left_frame`, `multiple_faces`, `camera_lost`), and optional on-device ambient audio-activity (`audio_activity`, `mic_unavailable`) without recording or uploading continuous audio/video.
- Displays transparent pre-exam consent, 30-day retention policy, and mobile OS limitations.
- Admin Proctoring Report computes review priority (`Normal`, `Needs Review`, `High Suspicion`) and allows recording human review decisions (`Cleared` / `Flagged`).

## 5. Required Owner Setup in Supabase Dashboard
To activate live logins and your single Owner Admin account:
1. Run migrations `001` through `007` in **Supabase SQL Editor** (`https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql`).
2. In **Authentication → URL Configuration**, set:
   - **Site URL:** `https://imsmarthere07.github.io/net-jrf-smart-prep/`
   - **Redirect URLs:** `https://imsmarthere07.github.io/net-jrf-smart-prep/**`
3. Create your Owner Admin account in **Authentication → Users → Add user**, then promote **only that single user** in SQL Editor:
   ```sql
   INSERT INTO public.user_roles (user_id, role)
   SELECT id, 'admin' FROM auth.users WHERE email = '<YOUR_OWNER_EMAIL>'
   ON CONFLICT (user_id, role) DO NOTHING;
   ```
