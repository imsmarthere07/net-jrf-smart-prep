-- 004_upgrade_learning_hub.sql
-- Extends NET/JRF Smart Academy with Class 10/12 academic profile, PDF categories,
-- MCQ difficulty/language, Test scheduling/archival, YouTube Learning Hub, Daily Motivation,
-- and Private Storage RLS policies.

-- 1. Extend student_profiles with verified Class 12 & Class 10 academic history and reminder preferences
ALTER TABLE public.student_profiles
  ADD COLUMN IF NOT EXISTS class_12_stream TEXT NOT NULL DEFAULT 'Science',
  ADD COLUMN IF NOT EXISTS class_12_percentage NUMERIC(5,2) NOT NULL DEFAULT 76.20,
  ADD COLUMN IF NOT EXISTS class_10_percentage NUMERIC(5,2) NOT NULL DEFAULT 71.20,
  ADD COLUMN IF NOT EXISTS motivational_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS islamic_reminders_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS exam_target_date DATE DEFAULT '2026-06-15';

-- 2. Extend study_materials for categorization, language, file_name, and publication visibility
ALTER TABLE public.study_materials
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Unit-wise notes',
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'Both' CHECK (language IN ('Hindi', 'English', 'Both')),
  ADD COLUMN IF NOT EXISTS file_name TEXT,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Extend extracted_questions with difficulty & language
ALTER TABLE public.extracted_questions
  ADD COLUMN IF NOT EXISTS difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'hi' CHECK (language IN ('hi', 'en', 'both'));

-- 4. Extend exams with scheduling, archival, and selected units
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS unit_numbers INTEGER[] DEFAULT ARRAY[1,2,3,4,5,6,7,8,9,10];

-- 5. Create video_resources table for YouTube Learning Hub
CREATE TABLE IF NOT EXISTS public.video_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id TEXT NOT NULL,
  youtube_url TEXT NOT NULL,
  title TEXT NOT NULL,
  channel_name TEXT NOT NULL,
  duration_text TEXT,
  category TEXT NOT NULL,
  paper_type TEXT NOT NULL CHECK (paper_type IN ('paper_1', 'paper_2')),
  unit_number INTEGER CHECK (unit_number BETWEEN 1 AND 10),
  topic_title TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'Hindi' CHECK (language IN ('Hindi', 'English', 'Both')),
  relevance_note TEXT NOT NULL DEFAULT '',
  playlist_name TEXT,
  is_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  added_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Create daily_motivation table for JRF Motivation & Daily Focus
CREATE TABLE IF NOT EXISTS public.daily_motivation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_hi TEXT NOT NULL,
  message_en TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'discipline' CHECK (category IN ('discipline', 'consistency', 'patience', 'islamic_friendly')),
  is_islamic_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  verified_reference TEXT,
  publish_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS on new tables
ALTER TABLE public.video_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_motivation ENABLE ROW LEVEL SECURITY;

-- RLS Policies for video_resources
CREATE POLICY "Students read published videos" ON public.video_resources
  FOR SELECT TO authenticated USING (is_published = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY "Admins manage videos" ON public.video_resources
  FOR ALL USING (public.is_admin(auth.uid()));

-- RLS Policies for daily_motivation
CREATE POLICY "Students read published motivation" ON public.daily_motivation
  FOR SELECT TO authenticated USING (
    (is_published = TRUE AND publish_date <= CURRENT_DATE) OR public.is_admin(auth.uid())
  );
CREATE POLICY "Admins manage motivation" ON public.daily_motivation
  FOR ALL USING (public.is_admin(auth.uid()));

-- Private Storage Bucket Policies (study-materials & question-papers)
CREATE POLICY "Authenticated students read study-materials" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'study-materials');
CREATE POLICY "Admins upload/update/delete study-materials" ON storage.objects
  FOR ALL TO authenticated USING (
    bucket_id IN ('study-materials', 'question-papers') AND public.is_admin(auth.uid())
  )
  WITH CHECK (
    bucket_id IN ('study-materials', 'question-papers') AND public.is_admin(auth.uid())
  );

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_video_resources_category ON public.video_resources(category, is_published);
CREATE INDEX IF NOT EXISTS idx_daily_motivation_date ON public.daily_motivation(publish_date DESC, is_published);
