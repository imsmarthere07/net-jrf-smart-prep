-- 009_code_based_auth.sql
-- Reversible migration for individual Student Access Code authentication,
-- Owner-Only Admin secret verification, rate limiting, and revocable sessions.
-- Preserves all existing student_profiles, tests, and exam_attempts data.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Individual student accounts (separate from email auth)
CREATE TABLE IF NOT EXISTS public.student_accounts (
  student_id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

-- 2. Hashed student access credentials (never stores plaintext access codes)
CREATE TABLE IF NOT EXISTS public.student_access_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT NOT NULL REFERENCES public.student_accounts(student_id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL UNIQUE,
  code_hint TEXT NOT NULL DEFAULT '',
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rotated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_student_access_creds_student_id
  ON public.student_access_credentials(student_id);

-- 3. Server-side user roles (preserved if already present)
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Revocable server-side sessions (stores SHA-256 hash of opaque session token)
CREATE TABLE IF NOT EXISTS public.secure_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  subject_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_secure_sessions_subject
  ON public.secure_sessions(subject_id);

-- 5. Brute-force protection & temporary lockout tracking
CREATE TABLE IF NOT EXISTS public.login_rate_limits (
  scope_key TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  first_failed_at TIMESTAMPTZ,
  locked_until TIMESTAMPTZ
);

-- 6. Admin audit logs (preserved if already present)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all credential/session tables.
-- No public/anon policies are granted on credentials, sessions, or rate limits;
-- only the server-side Edge Function (service_role) accesses them.
ALTER TABLE public.student_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_access_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secure_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Reversible rollback reference (run manually only if reverting 009):
-- DROP TABLE IF EXISTS public.login_rate_limits;
-- DROP TABLE IF EXISTS public.secure_sessions;
-- DROP TABLE IF EXISTS public.student_access_credentials;
-- DROP TABLE IF EXISTS public.student_accounts;
