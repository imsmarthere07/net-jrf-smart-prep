-- 005_privacy_cleanup.sql
-- Removes any accidentally pre-filled default personal academic values from schema defaults
-- and existing rows without touching genuine student-entered records.

ALTER TABLE public.student_profiles
  ALTER COLUMN college SET DEFAULT '',
  ALTER COLUMN university SET DEFAULT '',
  ALTER COLUMN graduation_degree SET DEFAULT '',
  ALTER COLUMN graduation_year DROP DEFAULT,
  ALTER COLUMN graduation_year DROP NOT NULL,
  ALTER COLUMN graduation_percentage DROP DEFAULT,
  ALTER COLUMN graduation_percentage DROP NOT NULL,
  ALTER COLUMN pg_degree SET DEFAULT '',
  ALTER COLUMN pg_session SET DEFAULT '',
  ALTER COLUMN class_12_stream SET DEFAULT '',
  ALTER COLUMN class_12_percentage DROP DEFAULT,
  ALTER COLUMN class_12_percentage DROP NOT NULL,
  ALTER COLUMN class_10_percentage DROP DEFAULT,
  ALTER COLUMN class_10_percentage DROP NOT NULL;

-- Clear only exact unauthorized reference defaults if present
UPDATE public.student_profiles
SET
  college = CASE WHEN college = 'M.D.D.M College, Muzaffarpur' THEN '' ELSE college END,
  university = CASE WHEN university = 'BRABU' THEN '' ELSE university END,
  graduation_degree = CASE WHEN graduation_degree = 'B.A. Political Science' AND graduation_percentage = 58.40 THEN '' ELSE graduation_degree END,
  graduation_year = CASE WHEN graduation_percentage = 58.40 THEN NULL ELSE graduation_year END,
  graduation_percentage = CASE WHEN graduation_percentage = 58.40 THEN NULL ELSE graduation_percentage END,
  pg_degree = CASE WHEN pg_degree = 'M.A. Political Science' AND pg_session = '2024–2026' THEN '' ELSE pg_degree END,
  pg_session = CASE WHEN pg_session = '2024–2026' THEN '' ELSE pg_session END,
  class_12_stream = CASE WHEN class_12_stream = 'Science' AND class_12_percentage = 76.20 THEN '' ELSE class_12_stream END,
  class_12_percentage = CASE WHEN class_12_percentage = 76.20 THEN NULL ELSE class_12_percentage END,
  class_10_percentage = CASE WHEN class_10_percentage = 71.20 THEN NULL ELSE class_10_percentage END;
