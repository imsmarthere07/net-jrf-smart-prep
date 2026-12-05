-- 002_rls_policies.sql
-- Hardened, Idempotent Row Level Security & Column-Level Trigger Protections
-- Prevents mark tampering, profile privilege escalation, role self-promotion,
-- proctoring evidence tampering, and pre-submit answer key leakage.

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

-- 2. Column-level protection triggers (prevent students from mutating server-owned fields)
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
    IF OLD.status <> 'in_progress' THEN
      RAISE EXCEPTION 'Submitted exam attempts cannot be modified by students.';
    END IF;
    IF NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.exam_id IS DISTINCT FROM OLD.exam_id
       OR NEW.obtained_marks IS DISTINCT FROM OLD.obtained_marks
       OR NEW.total_marks IS DISTINCT FROM OLD.total_marks
       OR NEW.correct_count IS DISTINCT FROM OLD.correct_count
       OR NEW.incorrect_count IS DISTINCT FROM OLD.incorrect_count
       OR NEW.unattempted_count IS DISTINCT FROM OLD.unattempted_count
       OR NEW.accuracy_pct IS DISTINCT FROM OLD.accuracy_pct
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
       OR NEW.server_deadline_at IS DISTINCT FROM OLD.server_deadline_at
       OR NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Students cannot modify server-computed exam scores or status.';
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
  v_status TEXT;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    SELECT status INTO v_status FROM public.exam_attempts WHERE id = NEW.attempt_id;
    IF v_status IS DISTINCT FROM 'in_progress' THEN
      RAISE EXCEPTION 'Responses cannot be modified after exam submission.';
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

-- 3. Enable RLS on all 25 tables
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

-- 4. Profiles & Roles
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
CREATE POLICY "Student reads own academic profile" ON public.student_profiles
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Student updates own academic profile" ON public.student_profiles;
CREATE POLICY "Student updates own academic profile" ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins insert/delete academic profiles" ON public.student_profiles;
CREATE POLICY "Admins insert academic profiles" ON public.student_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete academic profiles" ON public.student_profiles;
CREATE POLICY "Admins delete academic profiles" ON public.student_profiles
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 5. Curriculum (Read by authenticated, write by admin only)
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

-- 6. Study Materials
DROP POLICY IF EXISTS "Students read published study materials" ON public.study_materials;
CREATE POLICY "Students read published study materials" ON public.study_materials
  FOR SELECT TO authenticated USING ((NOT is_archived AND publish_date <= CURRENT_DATE) OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage study materials" ON public.study_materials;
CREATE POLICY "Admins manage study materials" ON public.study_materials
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 7. Question Bank & Exams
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

-- 8. Exam Attempts & Responses (No student DELETE; scoring/status protected by triggers)
DROP POLICY IF EXISTS "Student owns exam attempts" ON public.exam_attempts;
DROP POLICY IF EXISTS "Student selects own exam attempts" ON public.exam_attempts;
CREATE POLICY "Student selects own exam attempts" ON public.exam_attempts
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student inserts own in_progress attempt" ON public.exam_attempts;
CREATE POLICY "Student inserts own in_progress attempt" ON public.exam_attempts
  FOR INSERT TO authenticated WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      auth.uid() = student_id
      AND status = 'in_progress'
      AND COALESCE(obtained_marks, 0) = 0
      AND COALESCE(correct_count, 0) = 0
      AND COALESCE(incorrect_count, 0) = 0
      AND COALESCE(unattempted_count, 0) = 0
      AND COALESCE(accuracy_pct, 0) = 0
      AND submitted_at IS NULL
    )
  );

DROP POLICY IF EXISTS "Student updates own active attempt" ON public.exam_attempts;
CREATE POLICY "Student updates own active attempt" ON public.exam_attempts
  FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()) OR (auth.uid() = student_id AND status = 'in_progress'))
  WITH CHECK (public.is_admin(auth.uid()) OR (auth.uid() = student_id AND status = 'in_progress'));

DROP POLICY IF EXISTS "Admins delete exam attempts" ON public.exam_attempts;
CREATE POLICY "Admins delete exam attempts" ON public.exam_attempts
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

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
      AND EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a.id = attempt_id AND a.student_id = auth.uid() AND a.status = 'in_progress')
    )
  );

DROP POLICY IF EXISTS "Student updates own responses" ON public.student_responses;
CREATE POLICY "Student updates own responses" ON public.student_responses
  FOR UPDATE TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a.id = attempt_id AND a.student_id = auth.uid() AND a.status = 'in_progress')
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      is_correct IS NULL
      AND COALESCE(marks_awarded, 0) = 0
      AND EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a.id = attempt_id AND a.student_id = auth.uid() AND a.status = 'in_progress')
    )
  );

DROP POLICY IF EXISTS "Admins delete responses" ON public.student_responses;
CREATE POLICY "Admins delete responses" ON public.student_responses
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- 9. Time Logs, Proctoring Evidence (Append-only for students), Performance (Admin/Server only)
DROP POLICY IF EXISTS "Student owns time logs" ON public.question_time_logs;
CREATE POLICY "Student owns time logs" ON public.question_time_logs
  FOR ALL TO authenticated
  USING (auth.uid() = student_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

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
CREATE POLICY "Admins update proctoring events" ON public.proctoring_events
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete proctoring events" ON public.proctoring_events;
CREATE POLICY "Admins delete proctoring events" ON public.proctoring_events
  FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student owns performance" ON public.student_performance;
DROP POLICY IF EXISTS "Student reads own performance" ON public.student_performance;
CREATE POLICY "Student reads own performance" ON public.student_performance
  FOR SELECT TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins manage student performance" ON public.student_performance;
CREATE POLICY "Admins manage student performance" ON public.student_performance
  FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- 10. Study Plans, Tasks, Bookmarks, Audit Logs
DROP POLICY IF EXISTS "Student owns study plans" ON public.study_plans;
CREATE POLICY "Student owns study plans" ON public.study_plans
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student owns study tasks" ON public.study_tasks;
CREATE POLICY "Student owns study tasks" ON public.study_tasks
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Student owns bookmarks" ON public.bookmarks;
CREATE POLICY "Student owns bookmarks" ON public.bookmarks
  FOR ALL TO authenticated USING (auth.uid() = student_id OR public.is_admin(auth.uid())) WITH CHECK (auth.uid() = student_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins read audit logs; system inserts" ON public.audit_logs;
CREATE POLICY "Admins read audit logs; system inserts" ON public.audit_logs
  FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated insert own audit logs" ON public.audit_logs;
CREATE POLICY "Authenticated insert own audit logs" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id);
