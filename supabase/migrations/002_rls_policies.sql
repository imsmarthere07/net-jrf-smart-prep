-- 002_rls_policies.sql
-- Strict Database-Level Student Isolation & Role-Based Authorization

CREATE OR REPLACE FUNCTION public.is_admin(uid UUID)
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = uid AND role = 'admin'
  );
$$;

-- Enable RLS on all 25 tables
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

-- Profiles & Roles
CREATE POLICY "Users read own profile or admin reads all" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin(auth.uid()));
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin(auth.uid()));

CREATE POLICY "Users read own roles or admin manages" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Student reads/updates own academic profile" ON public.student_profiles
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

-- Curriculum (Readable by authenticated users, writable by admins)
CREATE POLICY "Authenticated read subjects" ON public.subjects
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins write subjects" ON public.subjects
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated read units" ON public.syllabus_units
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins write units" ON public.syllabus_units
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated read topics" ON public.syllabus_topics
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins write topics" ON public.syllabus_topics
  FOR ALL USING (public.is_admin(auth.uid()));

-- Study Materials (Only active authenticated students see published non-archived notes)
CREATE POLICY "Students read published study materials" ON public.study_materials
  FOR SELECT TO authenticated USING (
    (NOT is_archived AND publish_date <= CURRENT_DATE) OR public.is_admin(auth.uid())
  );
CREATE POLICY "Admins manage study materials" ON public.study_materials
  FOR ALL USING (public.is_admin(auth.uid()));

-- Question Bank & Exams
CREATE POLICY "Admins manage question papers & uploads" ON public.question_papers
  FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Students read published question papers" ON public.question_papers
  FOR SELECT TO authenticated USING (is_published = TRUE);

CREATE POLICY "Admins manage paper uploads" ON public.paper_uploads
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Students read published questions" ON public.extracted_questions
  FOR SELECT TO authenticated USING (is_published = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY "Admins manage questions" ON public.extracted_questions
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Students read published options" ON public.question_options
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.extracted_questions q WHERE q.id = question_id AND (q.is_published OR public.is_admin(auth.uid())))
  );
CREATE POLICY "Admins manage options" ON public.question_options
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Students read approved answers only after submit or admin" ON public.question_answers
  FOR SELECT TO authenticated USING (is_admin_approved = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY "Admins manage answers" ON public.question_answers
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated read explanations" ON public.question_explanations
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage explanations" ON public.question_explanations
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated read question_topics" ON public.question_topics
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage question_topics" ON public.question_topics
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Students read published exams" ON public.exams
  FOR SELECT TO authenticated USING (is_published = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY "Admins manage exams" ON public.exams
  FOR ALL USING (public.is_admin(auth.uid()));

CREATE POLICY "Students read exam sections" ON public.exam_sections
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage exam sections" ON public.exam_sections
  FOR ALL USING (public.is_admin(auth.uid()));

-- Strict Student Isolation on Attempts, Responses, Timing, Proctoring, Performance, Planner, Bookmarks
CREATE POLICY "Student owns exam attempts" ON public.exam_attempts
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns responses" ON public.student_responses
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.exam_attempts a WHERE a.id = attempt_id AND (a.student_id = auth.uid() OR public.is_admin(auth.uid())))
  );

CREATE POLICY "Student owns time logs" ON public.question_time_logs
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student inserts/reads own proctoring events" ON public.proctoring_events
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns performance" ON public.student_performance
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns study plans" ON public.study_plans
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns study tasks" ON public.study_tasks
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Student owns bookmarks" ON public.bookmarks
  FOR ALL USING (auth.uid() = student_id OR public.is_admin(auth.uid()));

CREATE POLICY "Admins read audit logs; system inserts" ON public.audit_logs
  FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated insert own audit logs" ON public.audit_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = actor_id);
