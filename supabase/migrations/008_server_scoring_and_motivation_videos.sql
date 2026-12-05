-- 008_server_scoring_and_motivation_videos.sql
-- Adds server-side exam scoring RPC and Motivation Video support on video_resources

ALTER TABLE public.video_resources
  ADD COLUMN IF NOT EXISTS is_motivation_video BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS motivation_category TEXT CHECK (
    motivation_category IS NULL OR motivation_category IN (
      'Exam Motivation',
      'Political Science Academic Motivation',
      'Study Motivation Videos'
    )
  );

-- Server-authoritative exam scoring RPC (prevents client-side score manipulation)
CREATE OR REPLACE FUNCTION public.submit_exam_attempt(p_attempt_id UUID)
RETURNS TABLE (
  obtained_marks NUMERIC,
  total_marks NUMERIC,
  correct_count INTEGER,
  incorrect_count INTEGER,
  unattempted_count INTEGER,
  accuracy_pct NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt RECORD;
  v_exam RECORD;
  v_correct INTEGER := 0;
  v_incorrect INTEGER := 0;
  v_unattempted INTEGER := 0;
  v_obtained NUMERIC := 0;
  v_total NUMERIC := 0;
  v_acc NUMERIC := 0;
BEGIN
  SELECT * INTO v_attempt FROM public.exam_attempts WHERE id = p_attempt_id AND student_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or attempt not found';
  END IF;

  SELECT * INTO v_exam FROM public.exams WHERE id = v_attempt.exam_id;
  v_total := COALESCE(v_exam.total_marks, v_attempt.total_marks);

  SELECT
    COUNT(*) FILTER (WHERE sr.selected_option IS NOT NULL AND qa.is_admin_approved = TRUE AND sr.selected_option = qa.correct_option),
    COUNT(*) FILTER (WHERE sr.selected_option IS NOT NULL AND qa.is_admin_approved = TRUE AND sr.selected_option <> qa.correct_option),
    COUNT(*) FILTER (WHERE sr.selected_option IS NULL)
  INTO v_correct, v_incorrect, v_unattempted
  FROM public.student_responses sr
  LEFT JOIN public.question_answers qa ON qa.question_id = sr.question_id
  WHERE sr.attempt_id = p_attempt_id;

  v_obtained := GREATEST(0, (v_correct * COALESCE(v_exam.marks_per_question, 2)) - (v_incorrect * COALESCE(v_exam.negative_marks, 0)));
  v_acc := CASE WHEN (v_correct + v_incorrect) > 0 THEN ROUND((v_correct::NUMERIC / (v_correct + v_incorrect)) * 100, 1) ELSE 0 END;

  UPDATE public.exam_attempts
  SET
    status = CASE WHEN NOW() > server_deadline_at THEN 'auto_submitted' ELSE 'submitted' END,
    submitted_at = COALESCE(submitted_at, NOW()),
    obtained_marks = v_obtained,
    total_marks = v_total,
    correct_count = v_correct,
    incorrect_count = v_incorrect,
    unattempted_count = v_unattempted,
    accuracy_pct = v_acc
  WHERE id = p_attempt_id;

  RETURN QUERY SELECT v_obtained, v_total, v_correct, v_incorrect, v_unattempted, v_acc;
END;
$$;
