-- 001_initial_schema.sql
-- NET/JRF Smart Academy — Complete 25-Table Normalized PostgreSQL Schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'hi' CHECK (preferred_language IN ('hi', 'en', 'hinglish')),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'deactivated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin', 'reviewer')),
  assigned_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

-- 3. student_profiles
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  college TEXT NOT NULL DEFAULT 'M.D.D.M College, Muzaffarpur',
  university TEXT NOT NULL DEFAULT 'BRABU',
  graduation_degree TEXT NOT NULL DEFAULT 'B.A. Political Science',
  graduation_year INTEGER NOT NULL DEFAULT 2024,
  graduation_percentage NUMERIC(5,2) NOT NULL DEFAULT 58.40,
  pg_degree TEXT NOT NULL DEFAULT 'M.A. Political Science',
  pg_session TEXT NOT NULL DEFAULT '2024–2026',
  target_exam TEXT NOT NULL DEFAULT 'UGC NET/JRF',
  target_goal TEXT NOT NULL DEFAULT 'JRF' CHECK (target_goal IN ('JRF', 'NET', 'Both')),
  preferred_languages TEXT[] NOT NULL DEFAULT ARRAY['Hindi', 'English', 'Hinglish'],
  learning_style TEXT NOT NULL DEFAULT 'Simple explanations, conceptual clarity, factual accuracy and difficult MCQ practice',
  daily_study_target_minutes INTEGER NOT NULL DEFAULT 180,
  current_streak_days INTEGER NOT NULL DEFAULT 0,
  total_study_minutes INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. syllabus_units
CREATE TABLE IF NOT EXISTS public.syllabus_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_number INTEGER NOT NULL CHECK (unit_number BETWEEN 1 AND 10),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  overview_hi TEXT,
  overview_en TEXT,
  UNIQUE(subject_id, unit_number)
);

-- 6. syllabus_topics
CREATE TABLE IF NOT EXISTS public.syllabus_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id UUID NOT NULL REFERENCES public.syllabus_units(id) ON DELETE CASCADE,
  parent_topic_id UUID REFERENCES public.syllabus_topics(id) ON DELETE CASCADE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  subtopics TEXT[] DEFAULT ARRAY[]::TEXT[],
  key_concepts_hi TEXT,
  key_concepts_en TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1
);

-- 7. study_materials
CREATE TABLE IF NOT EXISTS public.study_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_id UUID REFERENCES public.syllabus_units(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.syllabus_topics(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  storage_bucket TEXT NOT NULL DEFAULT 'study-materials',
  storage_path TEXT NOT NULL,
  publish_date DATE NOT NULL DEFAULT CURRENT_DATE,
  scheduled_at TIMESTAMPTZ,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. question_papers
CREATE TABLE IF NOT EXISTS public.question_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subject_code TEXT NOT NULL DEFAULT '002',
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  total_marks INTEGER NOT NULL CHECK (total_marks > 0),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  negative_marking BOOLEAN NOT NULL DEFAULT FALSE,
  source_pdf_name TEXT,
  source_storage_path TEXT,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. paper_uploads
CREATE TABLE IF NOT EXISTS public.paper_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID REFERENCES public.question_papers(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_format TEXT NOT NULL CHECK (file_format IN ('pdf', 'jpg', 'jpeg', 'png', 'multi_image')),
  storage_path TEXT NOT NULL,
  ocr_status TEXT NOT NULL DEFAULT 'queued' CHECK (ocr_status IN ('queued', 'extracting', 'ocr_done', 'needs_review', 'approved', 'failed')),
  confidence_score NUMERIC(5,2),
  requires_manual_review BOOLEAN NOT NULL DEFAULT TRUE,
  uploaded_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. extracted_questions
CREATE TABLE IF NOT EXISTS public.extracted_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID REFERENCES public.question_papers(id) ON DELETE CASCADE,
  upload_id UUID REFERENCES public.paper_uploads(id) ON DELETE SET NULL,
  question_number INTEGER NOT NULL,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_id UUID REFERENCES public.syllabus_units(id) ON DELETE SET NULL,
  question_type TEXT NOT NULL DEFAULT 'mcq' CHECK (question_type IN ('mcq', 'assertion_reason', 'statement', 'match', 'chronological', 'comprehension', 'numerical', 'diagram')),
  question_text_hi TEXT NOT NULL,
  question_text_en TEXT,
  passage_text TEXT,
  table_data JSONB,
  source_page INTEGER,
  extraction_confidence NUMERIC(5,2) DEFAULT 100.00,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(paper_id, question_number)
);

-- 11. question_options
CREATE TABLE IF NOT EXISTS public.question_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  option_label CHAR(1) NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D')),
  option_text_hi TEXT NOT NULL,
  option_text_en TEXT,
  UNIQUE(question_id, option_label)
);

-- 12. question_answers
CREATE TABLE IF NOT EXISTS public.question_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL UNIQUE REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  is_admin_approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by UUID REFERENCES public.profiles(id),
  approved_at TIMESTAMPTZ
);

-- 13. question_explanations
CREATE TABLE IF NOT EXISTS public.question_explanations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL UNIQUE REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  explanation_hi TEXT NOT NULL,
  explanation_en TEXT,
  source_reference TEXT
);

-- 14. question_topics
CREATE TABLE IF NOT EXISTS public.question_topics (
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  topic_id UUID NOT NULL REFERENCES public.syllabus_topics(id) ON DELETE CASCADE,
  PRIMARY KEY (question_id, topic_id)
);

-- 15. exams
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID REFERENCES public.question_papers(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('paper_1_practice', 'paper_2_practice', 'full_combined', 'unit_mock')),
  total_questions INTEGER NOT NULL,
  total_marks INTEGER NOT NULL,
  marks_per_question NUMERIC(4,2) NOT NULL DEFAULT 2.00,
  negative_marks NUMERIC(4,2) NOT NULL DEFAULT 0.00,
  duration_minutes INTEGER NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  proctoring_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. exam_sections
CREATE TABLE IF NOT EXISTS public.exam_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  title TEXT NOT NULL,
  question_start INTEGER NOT NULL,
  question_end INTEGER NOT NULL
);

-- 17. exam_attempts
CREATE TABLE IF NOT EXISTS public.exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  server_deadline_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted')),
  proctoring_consent_at TIMESTAMPTZ,
  obtained_marks NUMERIC(6,2) DEFAULT 0,
  total_marks NUMERIC(6,2) NOT NULL,
  correct_count INTEGER DEFAULT 0,
  incorrect_count INTEGER DEFAULT 0,
  unattempted_count INTEGER DEFAULT 0,
  accuracy_pct NUMERIC(5,2) DEFAULT 0,
  active_time_seconds INTEGER DEFAULT 0,
  UNIQUE(exam_id, student_id, started_at)
);

-- 18. student_responses
CREATE TABLE IF NOT EXISTS public.student_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  selected_option CHAR(1) CHECK (selected_option IN ('A', 'B', 'C', 'D')),
  question_status TEXT NOT NULL DEFAULT 'not_visited' CHECK (question_status IN ('not_visited', 'not_answered', 'answered', 'marked_review', 'answered_marked')),
  is_correct BOOLEAN,
  marks_awarded NUMERIC(4,2) DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(attempt_id, question_id)
);

-- 19. question_time_logs
CREATE TABLE IF NOT EXISTS public.question_time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  first_opened_at TIMESTAMPTZ,
  active_seconds INTEGER NOT NULL DEFAULT 0,
  modification_count INTEGER NOT NULL DEFAULT 0,
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(attempt_id, question_id)
);

-- 20. proctoring_events
CREATE TABLE IF NOT EXISTS public.proctoring_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.exam_attempts(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('visibility_hidden', 'tab_switch', 'fullscreen_exit', 'camera_lost', 'no_face', 'multiple_faces', 'network_offline', 'network_restored')),
  details JSONB DEFAULT '{}'::JSONB,
  reviewed_by UUID REFERENCES public.profiles(id),
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. student_performance
CREATE TABLE IF NOT EXISTS public.student_performance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_id UUID REFERENCES public.syllabus_units(id) ON DELETE CASCADE,
  attempted_questions INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  accuracy_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  avg_time_seconds NUMERIC(6,2) NOT NULL DEFAULT 0,
  is_weak_unit BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, paper_type, unit_id)
);

-- 22. study_plans
CREATE TABLE IF NOT EXISTS public.study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  plan_type TEXT NOT NULL DEFAULT '7_day' CHECK (plan_type IN ('daily', '7_day', 'custom')),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. study_tasks
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_id UUID REFERENCES public.syllabus_units(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ
);

-- 24. bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  material_id UUID REFERENCES public.study_materials(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (material_id IS NOT NULL OR question_id IS NOT NULL)
);

-- 25. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_extracted_questions_paper ON public.extracted_questions(paper_id, paper_type);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_student ON public.exam_attempts(student_id, status);
CREATE INDEX IF NOT EXISTS idx_student_responses_attempt ON public.student_responses(attempt_id);
CREATE INDEX IF NOT EXISTS idx_proctoring_events_attempt ON public.proctoring_events(attempt_id);
CREATE INDEX IF NOT EXISTS idx_study_tasks_student_date ON public.study_tasks(student_id, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id, created_at DESC);
