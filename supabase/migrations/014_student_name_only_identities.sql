-- 014_student_name_only_identities.sql
-- Adds server-managed, device-bound student identity mapping for Name-Only Student Sign In.
-- Preserves all existing profiles, student_usernames, exam_attempts, bookmarks, and study progress.
-- Plaintext device tokens are NEVER stored; only SHA-256 token_hash is persisted.

CREATE TABLE IF NOT EXISTS public.student_device_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_device_identities_user_id
  ON public.student_device_identities(user_id);

ALTER TABLE public.student_device_identities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students read own device identities" ON public.student_device_identities;
CREATE POLICY "Students read own device identities" ON public.student_device_identities
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage device identities" ON public.student_device_identities;
CREATE POLICY "Admins manage device identities" ON public.student_device_identities
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));
