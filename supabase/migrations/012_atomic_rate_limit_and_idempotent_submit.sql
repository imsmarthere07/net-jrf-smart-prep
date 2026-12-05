-- 012_atomic_rate_limit_and_idempotent_submit.sql
-- 1. Atomic PostgreSQL RPC for brute-force login rate limiting (eliminates TOCTOU race)
-- 2. Transaction-safe, row-locked (FOR UPDATE), idempotent submit_exam_attempt(UUID)

-- 1. Atomic login failure counter
CREATE OR REPLACE FUNCTION public.record_login_failure(
  p_scope_key TEXT,
  p_max_attempts INTEGER DEFAULT 5,
  p_lockout_minutes INTEGER DEFAULT 15
)
RETURNS TABLE (
  failed_attempts INTEGER,
  is_locked BOOLEAN,
  locked_until TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.login_rate_limits%ROWTYPE;
BEGIN
  INSERT INTO public.login_rate_limits AS l (scope_key, failed_attempts, first_failed_at, locked_until)
  VALUES (p_scope_key, 1, NOW(), NULL)
  ON CONFLICT (scope_key) DO UPDATE
  SET
    failed_attempts = CASE
      WHEN l.first_failed_at IS NULL
        OR (l.locked_until IS NOT NULL AND l.locked_until <= NOW())
        OR (l.locked_until IS NULL AND l.first_failed_at < NOW() - make_interval(mins => p_lockout_minutes))
      THEN 1
      ELSE l.failed_attempts + 1
    END,
    first_failed_at = CASE
      WHEN l.first_failed_at IS NULL
        OR (l.locked_until IS NOT NULL AND l.locked_until <= NOW())
        OR (l.locked_until IS NULL AND l.first_failed_at < NOW() - make_interval(mins => p_lockout_minutes))
      THEN NOW()
      ELSE l.first_failed_at
    END,
    locked_until = CASE
      WHEN (
        CASE
          WHEN l.first_failed_at IS NULL
            OR (l.locked_until IS NOT NULL AND l.locked_until <= NOW())
            OR (l.locked_until IS NULL AND l.first_failed_at < NOW() - make_interval(mins => p_lockout_minutes))
          THEN 1
          ELSE l.failed_attempts + 1
        END
      ) >= p_max_attempts
      THEN NOW() + make_interval(mins => p_lockout_minutes)
      ELSE NULL
    END
  RETURNING * INTO v_row;

  RETURN QUERY SELECT
    v_row.failed_attempts,
    (v_row.locked_until IS NOT NULL AND v_row.locked_until > NOW()),
    v_row.locked_until;
END;
$$;

REVOKE ALL ON FUNCTION public.record_login_failure(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_login_failure(TEXT, INTEGER, INTEGER) TO service_role;

-- 2. Idempotent, row-locked server-side exam submission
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
  v_attempt public.exam_attempts%ROWTYPE;
  v_exam public.exams%ROWTYPE;
  v_correct INTEGER := 0;
  v_incorrect INTEGER := 0;
  v_unattempted INTEGER := 0;
  v_obtained NUMERIC := 0;
  v_total NUMERIC := 0;
  v_acc NUMERIC := 0;
BEGIN
  -- Lock the owned attempt row for the duration of this transaction
  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id AND student_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unauthorized or attempt not found';
  END IF;

  -- Idempotency guard: if already submitted/auto_submitted, return stored results unchanged
  IF v_attempt.status <> 'in_progress' THEN
    RETURN QUERY SELECT
      v_attempt.obtained_marks,
      v_attempt.total_marks,
      v_attempt.correct_count,
      v_attempt.incorrect_count,
      v_attempt.unattempted_count,
      v_attempt.accuracy_pct;
    RETURN;
  END IF;

  SELECT * INTO v_exam FROM public.exams WHERE id = v_attempt.exam_id;
  v_total := COALESCE(v_exam.total_marks, v_attempt.total_marks);

  SELECT
    COUNT(*) FILTER (WHERE sr.selected_option IS NOT NULL AND qa.is_admin_approved = TRUE AND sr.selected_option = qa.correct_option),
    COUNT(*) FILTER (WHERE sr.selected_option IS NOT NULL AND qa.is_admin_approved = TRUE AND sr.selected_option <> qa.correct_option)
  INTO v_correct, v_incorrect
  FROM public.student_responses sr
  LEFT JOIN public.question_answers qa ON qa.question_id = sr.question_id
  WHERE sr.attempt_id = p_attempt_id;

  v_unattempted := GREATEST(0, COALESCE(v_exam.total_questions, v_correct + v_incorrect) - v_correct - v_incorrect);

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

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    auth.uid(),
    'EXAM_SUBMITTED',
    'exam_attempts',
    p_attempt_id::TEXT,
    jsonb_build_object('obtained_marks', v_obtained, 'total_marks', v_total)
  );

  RETURN QUERY SELECT v_obtained, v_total, v_correct, v_incorrect, v_unattempted, v_acc;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_exam_attempt(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_exam_attempt(UUID) TO authenticated, service_role;
