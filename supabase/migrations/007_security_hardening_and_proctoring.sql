-- 007_security_hardening_and_proctoring.sql
-- Enforces strict Supabase Auth triggers, server-side answer key protection,
-- server-side admin-only role protection, and upgraded exam proctoring events + risk review.

-- 1. Automatic profile + student role creation on Supabase Auth signup (NEVER assigns admin)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, is_active, approval_status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    TRUE,
    'approved'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.student_profiles (student_id)
  VALUES (NEW.id)
  ON CONFLICT (student_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'student')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Prevent students from reading answer keys before submitting an attempt for that exam
DROP POLICY IF EXISTS "Students read approved answers only after submit or admin" ON public.question_answers;
CREATE POLICY "Students read approved answers only after submit or admin" ON public.question_answers
  FOR SELECT TO authenticated USING (
    public.is_admin(auth.uid())
    OR (
      is_admin_approved = TRUE
      AND EXISTS (
        SELECT 1
        FROM public.exam_attempts ea
        JOIN public.exams ex ON ex.id = ea.exam_id
        JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
        WHERE eq.id = question_answers.question_id
          AND ea.student_id = auth.uid()
          AND ea.status IN ('submitted', 'auto_submitted')
      )
    )
  );

-- 3. Extend proctoring_events allowed event types
ALTER TABLE public.proctoring_events
  DROP CONSTRAINT IF EXISTS proctoring_events_event_type_check;

ALTER TABLE public.proctoring_events
  ADD CONSTRAINT proctoring_events_event_type_check
  CHECK (event_type IN (
    'visibility_hidden',
    'tab_switch',
    'window_blur',
    'window_focus',
    'fullscreen_exit',
    'camera_lost',
    'no_face',
    'face_left_frame',
    'multiple_faces',
    'audio_activity',
    'mic_unavailable',
    'network_offline',
    'network_restored'
  ));

-- 4. Add admin proctoring risk priority and human review decision to exam_attempts
ALTER TABLE public.exam_attempts
  ADD COLUMN IF NOT EXISTS risk_level TEXT NOT NULL DEFAULT 'Normal' CHECK (risk_level IN ('Normal', 'Needs Review', 'High Suspicion')),
  ADD COLUMN IF NOT EXISTS admin_review_decision TEXT NOT NULL DEFAULT 'pending' CHECK (admin_review_decision IN ('pending', 'cleared', 'flagged')),
  ADD COLUMN IF NOT EXISTS admin_review_note TEXT;

-- 5. Helper to verify role safely from client without exposing user_roles write access
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT role FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin' LIMIT 1),
    'student'
  );
$$;
