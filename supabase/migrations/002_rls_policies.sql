-- 002_rls_policies.sql
-- Hardened, Idempotent Row Level Security, Column-Level Triggers & Server-Side RPCs
-- Prevents mark/deadline tampering, cross-exam question injection, timing/audit forgery,
-- profile privilege escalation, role self-promotion, and pre-submit answer key leakage.

-- 1. Trusted server-side admin check
CREATE OR REPLACE FUNCTION public.is_admin(uid UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = uid AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

-- 2. Trusted server-side exam start RPC (computes started_at, server_deadline_at, total_marks server-side)
CREATE OR REPLACE FUNCTION public.start_exam_attempt(
  p_exam_id UUID,
  p_proctoring_consent BOOLEAN DEFAULT FALSE
)
RETURNS public.exam_attempts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_exam public.exams%ROWTYPE;
  v_attempt public.exam_attempts%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT * INTO v_exam
  FROM public.exams
  WHERE id = p_exam_id AND is_published = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Published exam not found.';
  END IF;

  INSERT INTO public.exam_attempts (
    exam_id,
    student_id,
    started_at,
    server_deadline_at,
    status,
    proctoring_consent_at,
    obtained_marks,
    total_marks,
    correct_count,
    incorrect_count,
    unattempted_count,
    accuracy_pct,
    active_time_seconds
  )
  VALUES (
    v_exam.id,
    v_uid,
    NOW(),
    NOW() + make_interval(mins => v_exam.duration_minutes),
    'in_progress',
    CASE WHEN p_proctoring_consent THEN NOW() ELSE NULL END,
    0,
    v_exam.total_marks,
    0,
    0,
    v_exam.total_questions,
    0,
    0
  )
  RETURNING * INTO v_attempt;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_uid, 'EXAM_STARTED', 'exam_attempts', v_attempt.id::TEXT, jsonb_build_object('exam_id', v_exam.id));

  RETURN v_attempt;
END;
$$;

REVOKE ALL ON FUNCTION public.start_exam_attempt(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_exam_attempt(UUID, BOOLEAN) TO authenticated, service_role;

-- 3. Trusted server-side question timing RPC (clamps delta, prevents forging first_opened_at/deleting logs)
CREATE OR REPLACE FUNCTION public.record_question_time(
  p_attempt_id UUID,
  p_question_id UUID,
  p_delta_seconds INTEGER
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clamped INTEGER := LEAST(GREATEST(COALESCE(p_delta_seconds, 0), 0), 60);
  v_valid BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.exam_attempts ea
    JOIN public.exams ex ON ex.id = ea.exam_id
    JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
    WHERE ea.id = p_attempt_id
      AND ea.student_id = v_uid
      AND ea.status = 'in_progress'
      AND ea.server_deadline_at >= NOW()
      AND eq.id = p_question_id
      AND eq.is_published = TRUE
  ) INTO v_valid;

  IF NOT v_valid THEN
    RAISE EXCEPTION 'Invalid or expired exam attempt or question.';
  END IF;

  INSERT INTO public.question_time_logs (
    attempt_id,
    question_id,
    student_id,
    first_opened_at,
    active_seconds,
    modification_count,
    last_updated_at
  )
  VALUES (
    p_attempt_id,
    p_question_id,
    v_uid,
    NOW(),
    v_clamped,
    0,
    NOW()
  )
  ON CONFLICT (attempt_id, question_id) DO UPDATE
  SET
    active_seconds = public.question_time_logs.active_seconds + v_clamped,
    last_updated_at = NOW();
END;
$$;

REVOKE ALL ON FUNCTION public.record_question_time(UUID, UUID, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_question_time(UUID, UUID, INTEGER) TO authenticated, service_role;

-- 4. Column-level protection triggers (defense-in-depth)
CREATE OR REPLACE FUNCTION public.guard_profile_admin_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
      RAISE EXCEPTION 'Students cannot modify is_active or approval_status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_admin_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_admin_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_admin_fields();

CREATE OR REPLACE FUNCTION public.guard_exam_attempt_immutable_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.exam_id IS DISTINCT FROM OLD.exam_id
       OR NEW.started_at IS DISTINCT FROM OLD.started_at
       OR NEW.server_deadline_at IS DISTINCT FROM OLD.server_deadline_at
       OR NEW.proctoring_consent_at IS DISTINCT FROM OLD.proctoring_consent_at
       OR NEW.active_time_seconds IS DISTINCT FROM OLD.active_time_seconds
       OR NEW.obtained_marks IS DISTINCT FROM OLD.obtained_marks
       OR NEW.total_marks IS DISTINCT FROM OLD.total_marks
       OR NEW.correct_count IS DISTINCT FROM OLD.correct_count
       OR NEW.incorrect_count IS DISTINCT FROM OLD.incorrect_count
       OR NEW.unattempted_count IS DISTINCT FROM OLD.unattempted_count
       OR NEW.accuracy_pct IS DISTINCT FROM OLD.accuracy_pct
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Students cannot modify server-controlled exam attempt fields.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_exam_attempt_immutable_fields ON public.exam_attempts;
CREATE TRIGGER trg_guard_exam_attempt_immutable_fields
  BEFORE UPDATE ON public.exam_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_exam_attempt_immutable_fields();

CREATE OR REPLACE FUNCTION public.guard_student_response_scoring()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_valid BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams ex ON ex.id = ea.exam_id
      JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
      WHERE ea.id = NEW.attempt_id
        AND ea.student_id = auth.uid()
        AND ea.status = 'in_progress'
        AND ea.server_deadline_at >= NOW()
        AND eq.id = NEW.question_id
        AND eq.is_published = TRUE
    ) INTO v_valid;

    IF NOT v_valid THEN
      RAISE EXCEPTION 'Response rejected: attempt must be active and question must belong to the exam.';
    END IF;
    IF NEW.is_correct IS NOT NULL OR COALESCE(NEW.marks_awarded, 0) <> 0 THEN
      RAISE EXCEPTION 'Students cannot set is_correct or marks_awarded.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_student_response_scoring ON public.student_responses;
CREATE TRIGGER trg_guard_student_response_scoring
  BEFORE INSERT OR UPDATE ON public.student_responses
  FOR EACH ROW EXECUTE FUNCTION public.guard_student_response_scoring();

-- 5. Enable RLS on all 25 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.syllabus_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.paper_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracted_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proctoring_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_performance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 6. Profiles & Roles
DROP POLICY IF EXISTS "Users read own profile or admin reads all" ON public.profiles;
CREATE POLICY "Users read own profile or admin reads all" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users read own roles or admin manages" ON public.user_roles;
CREATE POLICY "Users read own roles or admin manages" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins insert roles" ON public.user_roles;
CREATE POLICY "Admins insert roles" ON public.user_roles
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins update roles" ON public.user_roles;
CREATE POLICY "Admins update roles" ON public.user_roles
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete roles" ON public.user_roles;
CREATE POLICY "Admins delete roles" ON public.user_roles
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student reads/updates own academic profile" ON public.student_profiles;
DROP POLICY IF EXISTS "Student reads own academic profile" ON public.student_profiles;
CREATE POLICY "Student reads own academic profile" ON public.student_profiles
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Student updates own academic profile" ON public.student_profiles;
CREATE POLICY "Student updates own academic profile" ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins insert/delete academic profiles" ON public.student_profiles;
DROP POLICY IF EXISTS "Admins insert academic profiles" ON public.student_profiles;
CREATE POLICY "Admins insert academic profiles" ON public.student_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete academic profiles" ON public.student_profiles;
CREATE POLICY "Admins delete academic profiles" ON public.student_profiles
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 7. Curriculum & Study Materials
DROP POLICY IF EXISTS "Authenticated read subjects" ON public.subjects;
CREATE POLICY "Authenticated read subjects" ON public.subjects FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins write subjects" ON public.subjects;
CREATE POLICY "Admins write subjects" ON public.subjects FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated read units" ON public.syllabus_units;
CREATE POLICY "Authenticated read units" ON public.syllabus_units FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins write units" ON public.syllabus_units;
CREATE POLICY "Admins write units" ON public.syllabus_units FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated read topics" ON public.syllabus_topics;
CREATE POLICY "Authenticated read topics" ON public.syllabus_topics FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins write topics" ON public.syllabus_topics;
CREATE POLICY "Admins write topics" ON public.syllabus_topics FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students read published study materials" ON public.study_materials;
CREATE POLICY "Students read published study materials" ON public.study_materials
  FOR SELECT TO authenticated USING ((NOT is_archived AND publish_date <= CURRENT_DATE) OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage study materials" ON public.study_materials;
CREATE POLICY "Admins manage study materials" ON public.study_materials
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 8. Question Bank & Exams
DROP POLICY IF EXISTS "Admins manage question papers & uploads" ON public.question_papers;
CREATE POLICY "Admins manage question papers & uploads" ON public.question_papers
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Students read published question papers" ON public.question_papers;
CREATE POLICY "Students read published question papers" ON public.question_papers
  FOR SELECT TO authenticated USING (is_published = TRUE);

DROP POLICY IF EXISTS "Admins manage paper uploads" ON public.paper_uploads;
CREATE POLICY "Admins manage paper uploads" ON public.paper_uploads
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students read published questions" ON public.extracted_questions;
CREATE POLICY "Students read published questions" ON public.extracted_questions
  FOR SELECT TO authenticated USING (is_published = TRUE OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage questions" ON public.extracted_questions;
CREATE POLICY "Admins manage questions" ON public.extracted_questions
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students read published options" ON public.question_options;
CREATE POLICY "Students read published options" ON public.question_options
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.extracted_questions q WHERE q.id = question_id AND (q.is_published OR public.is_admin(auth.uid())))
  );
DROP POLICY IF EXISTS "Admins manage options" ON public.question_options;
CREATE POLICY "Admins manage options" ON public.question_options
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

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
DROP POLICY IF EXISTS "Admins manage answers" ON public.question_answers;
CREATE POLICY "Admins manage answers" ON public.question_answers
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated read explanations" ON public.question_explanations;
CREATE POLICY "Authenticated read explanations" ON public.question_explanations
  FOR SELECT TO authenticated USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.exam_attempts ea
      JOIN public.exams ex ON ex.id = ea.exam_id
      JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
      WHERE eq.id = question_explanations.question_id
        AND ea.student_id = auth.uid()
        AND ea.status IN ('submitted', 'auto_submitted')
    )
  );
DROP POLICY IF EXISTS "Admins manage explanations" ON public.question_explanations;
CREATE POLICY "Admins manage explanations" ON public.question_explanations
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated read question_topics" ON public.question_topics;
CREATE POLICY "Authenticated read question_topics" ON public.question_topics FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage question_topics" ON public.question_topics;
CREATE POLICY "Admins manage question_topics" ON public.question_topics FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students read published exams" ON public.exams;
CREATE POLICY "Students read published exams" ON public.exams FOR SELECT TO authenticated USING (is_published = TRUE OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage exams" ON public.exams;
CREATE POLICY "Admins manage exams" ON public.exams FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Students read exam sections" ON public.exam_sections;
CREATE POLICY "Students read exam sections" ON public.exam_sections FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Admins manage exam sections" ON public.exam_sections;
CREATE POLICY "Admins manage exam sections" ON public.exam_sections FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 9. Exam Attempts (Students SELECT only; INSERT/UPDATE/DELETE via Admins or start_exam_attempt/submit_exam_attempt RPCs)
DROP POLICY IF EXISTS "Student owns exam attempts" ON public.exam_attempts;
DROP POLICY IF EXISTS "Student selects own exam attempts" ON public.exam_attempts;
CREATE POLICY "Student selects own exam attempts" ON public.exam_attempts
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student inserts own in_progress attempt" ON public.exam_attempts;
DROP POLICY IF EXISTS "Admins insert exam attempts" ON public.exam_attempts;
CREATE POLICY "Admins insert exam attempts" ON public.exam_attempts
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student updates own active attempt" ON public.exam_attempts;
DROP POLICY IF EXISTS "Admins update exam attempts" ON public.exam_attempts;
CREATE POLICY "Admins update exam attempts" ON public.exam_attempts
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins delete exam attempts" ON public.exam_attempts;
CREATE POLICY "Admins delete exam attempts" ON public.exam_attempts
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 10. Student Responses (Validated against active owned attempt AND exact exam paper_id)
DROP POLICY IF EXISTS "Student owns responses" ON public.student_responses;
DROP POLICY IF EXISTS "Student selects own responses" ON public.student_responses;
CREATE POLICY "Student selects own responses" ON public.student_responses
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a.id = attempt_id AND (a.student_id = auth.uid() OR public.is_admin(auth.uid())))
  );

DROP POLICY IF EXISTS "Student inserts own responses" ON public.student_responses;
CREATE POLICY "Student inserts own responses" ON public.student_responses
  FOR INSERT TO authenticated WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      is_correct IS NULL
      AND COALESCE(marks_awarded, 0) = 0
      AND EXISTS (
        SELECT 1
        FROM public.exam_attempts a
        JOIN public.exams ex ON ex.id = a.exam_id
        JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
        WHERE a.id = attempt_id
          AND a.student_id = auth.uid()
          AND a.status = 'in_progress'
          AND a.server_deadline_at >= NOW()
          AND eq.id = question_id
          AND eq.is_published = TRUE
      )
    )
  );

DROP POLICY IF EXISTS "Student updates own responses" ON public.student_responses;
CREATE POLICY "Student updates own responses" ON public.student_responses
  FOR UPDATE TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.exam_attempts a
      WHERE a.id = attempt_id AND a.student_id = auth.uid() AND a.status = 'in_progress' AND a.server_deadline_at >= NOW()
    )
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      is_correct IS NULL
      AND COALESCE(marks_awarded, 0) = 0
      AND EXISTS (
        SELECT 1
        FROM public.exam_attempts a
        JOIN public.exams ex ON ex.id = a.exam_id
        JOIN public.extracted_questions eq ON eq.paper_id = ex.paper_id
        WHERE a.id = attempt_id
          AND a.student_id = auth.uid()
          AND a.status = 'in_progress'
          AND a.server_deadline_at >= NOW()
          AND eq.id = question_id
          AND eq.is_published = TRUE
      )
    )
  );

DROP POLICY IF EXISTS "Admins delete responses" ON public.student_responses;
CREATE POLICY "Admins delete responses" ON public.student_responses
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 11. Question Time Logs (Students SELECT only; writes via record_question_time RPC or Admin)
DROP POLICY IF EXISTS "Student owns time logs" ON public.question_time_logs;
DROP POLICY IF EXISTS "Student reads own time logs" ON public.question_time_logs;
CREATE POLICY "Student reads own time logs" ON public.question_time_logs
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage time logs" ON public.question_time_logs;
CREATE POLICY "Admins manage time logs" ON public.question_time_logs
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 12. Proctoring Evidence (Append-only for students; no review fields, no UPDATE/DELETE)
DROP POLICY IF EXISTS "Student inserts/reads own proctoring events" ON public.proctoring_events;
DROP POLICY IF EXISTS "Student reads own proctoring events" ON public.proctoring_events;
CREATE POLICY "Student reads own proctoring events" ON public.proctoring_events
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student appends own proctoring events" ON public.proctoring_events;
CREATE POLICY "Student appends own proctoring events" ON public.proctoring_events
  FOR INSERT TO authenticated WITH CHECK (
    public.is_admin(auth.uid())
    OR (auth.uid() = student_id AND reviewed_by IS NULL AND review_note IS NULL)
  );

DROP POLICY IF EXISTS "Admins update/delete proctoring events" ON public.proctoring_events;
DROP POLICY IF EXISTS "Admins update proctoring events" ON public.proctoring_events;
CREATE POLICY "Admins update proctoring events" ON public.proctoring_events
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete proctoring events" ON public.proctoring_events;
CREATE POLICY "Admins delete proctoring events" ON public.proctoring_events
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 13. Student Performance (Read-only for students; Admin/Server writes only)
DROP POLICY IF EXISTS "Student owns performance" ON public.student_performance;
DROP POLICY IF EXISTS "Student reads own performance" ON public.student_performance;
CREATE POLICY "Student reads own performance" ON public.student_performance
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage student performance" ON public.student_performance;
CREATE POLICY "Admins manage student performance" ON public.student_performance
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 14. Study Plans, Tasks, Bookmarks
DROP POLICY IF EXISTS "Student owns study plans" ON public.study_plans;
CREATE POLICY "Student owns study plans" ON public.study_plans
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student owns study tasks" ON public.study_tasks;
CREATE POLICY "Student owns study tasks" ON public.study_tasks
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student owns bookmarks" ON public.bookmarks;
CREATE POLICY "Student owns bookmarks" ON public.bookmarks
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

-- 15. Audit Logs (Admin SELECT/INSERT only; server-side RPCs log student events)
DROP POLICY IF EXISTS "Admins read audit logs; system inserts" ON public.audit_logs;
CREATE POLICY "Admins read audit logs" ON public.audit_logs
  FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated insert own audit logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Admins insert audit logs" ON public.audit_logs;
CREATE POLICY "Admins insert audit logs" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
