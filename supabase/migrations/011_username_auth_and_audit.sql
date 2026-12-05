-- 011_username_auth_and_audit.sql
-- Adds server-side username mapping for students (no Gmail required),
-- brute-force rate limiting, and audit helper while preserving all 25 core tables.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Unique username -> Supabase auth.users(id) mapping
CREATE TABLE IF NOT EXISTS public.student_usernames (
  username_normalized TEXT PRIMARY KEY,
  display_username TEXT NOT NULL,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (char_length(username_normalized) BETWEEN 3 AND 40),
  CHECK (username_normalized ~ '^[a-z0-9._-]+$')
);

-- 2. Brute-force protection & temporary lockout tracking
CREATE TABLE IF NOT EXISTS public.login_rate_limits (
  scope_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  first_failed_at TIMESTAMPTZ,
  locked_until TIMESTAMPTZ
);

-- 3. Strict RLS (no public enumeration of usernames or rate limits)
ALTER TABLE public.student_usernames ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own username or admin reads all" ON public.student_usernames;
CREATE POLICY "Users read own username or admin reads all"
  ON public.student_usernames
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage student usernames" ON public.student_usernames;
CREATE POLICY "Admins manage student usernames"
  ON public.student_usernames
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- login_rate_limits: no client/student policies; accessed only by Edge Functions (service_role)
