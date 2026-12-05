-- 010_owner_only_user_roles.sql
-- Safe, idempotent migration to establish owner-only admin authorization
-- without modifying or deleting any existing student accounts or data.
-- Does NOT grant admin privileges automatically.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Ensure public.user_roles exists (referencing auth.users directly so it works
--    even if public.profiles has not been populated yet, while staying compatible
--    with 001_initial_schema.sql if already created).
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin', 'reviewer')),
  assigned_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

-- 2. Enable Row Level Security
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Trusted server-side role check helper (pinned search_path prevents search_path hijacking)
CREATE OR REPLACE FUNCTION public.is_admin(uid UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = uid
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT role
      FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role = 'admin'
      LIMIT 1
    ),
    'student'
  );
$$;

-- Restrict direct execution of internal helper if desired; authenticated users can call get_my_role()
REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

-- 4. Strict RLS Policies on public.user_roles
--    - Students/users can ONLY read their own role row.
--    - Students CANNOT INSERT, UPDATE, or DELETE any row in public.user_roles.
--    - Only an existing server-verified admin (or service_role / SQL Editor owner) can manage roles.
DROP POLICY IF EXISTS "Users read own roles or admin manages" ON public.user_roles;
CREATE POLICY "Users read own roles or admin manages"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins insert roles" ON public.user_roles;
CREATE POLICY "Admins insert roles"
  ON public.user_roles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins update roles" ON public.user_roles;
CREATE POLICY "Admins update roles"
  ON public.user_roles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;
CREATE POLICY "Admins delete roles"
  ON public.user_roles
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 5. Backfill existing auth.users as 'student' only (never 'admin'), preserving all accounts
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'student'
FROM auth.users
ON CONFLICT (user_id, role) DO NOTHING;
