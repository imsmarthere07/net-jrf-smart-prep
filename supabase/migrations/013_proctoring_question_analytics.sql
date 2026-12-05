-- 013_proctoring_question_analytics.sql
-- Extends existing public.proctoring_events with question-wise behaviour analytics,
-- server-authoritative timestamps, idempotent client_event_id deduplication,
-- strict RLS/trigger validation, and 30-day retention policy helpers.
-- Safe to run once after migrations 001-008 and 010-012 (009 skipped).

-- 1. Extend public.proctoring_events in place (no duplicate tables)
ALTER TABLE public.proctoring_events
  ADD COLUMN IF NOT EXISTS exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS current_question_id UUID REFERENCES public.extracted_questions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS question_number INTEGER,
  ADD COLUMN IF NOT EXISTS event_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  ADD COLUMN IF NOT EXISTS warning_shown BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS warning_count INTEGER NOT NULL DEFAULT 0 CHECK (warning_count >= 0),
  ADD COLUMN IF NOT EXISTS detection_confidence NUMERIC(4,3) CHECK (
    detection_confidence IS NULL OR (detection_confidence >= 0 AND detection_confidence <= 1)
  ),
  ADD COLUMN IF NOT EXISTS event_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS client_event_id TEXT;

-- 2. Expand allowed event types while preserving all existing types
ALTER TABLE public.proctoring_events
  DROP CONSTRAINT IF EXISTS proctoring_events_event_type_check;

ALTER TABLE public.proctoring_events
  ADD CONSTRAINT proctoring_events_event_type_check
  CHECK (event_type IN (
    'visibility_hidden',
    'tab_switch',
    'browser_background',
    'window_blur',
    'window_focus',
    'fullscreen_enter',
    'fullscreen_exit',
    'camera_lost',
    'camera_permission_denied',
    'no_face',
    'face_left_frame',
    'face_repeatedly_missing',
    'multiple_faces',
    'head_pose_change',
    'possible_phone_detected',
    'audio_activity',
    'mic_unavailable',
    'network_offline',
    'network_restored',
    'page_reload',
    'page_navigation',
    'page_restored',
    'duplicate_session_detected'
  ));

-- 3. Indexes for question-wise analytics, chronological timelines, and idempotent batching
CREATE INDEX IF NOT EXISTS idx_proctoring_events_attempt_ts
  ON public.proctoring_events(attempt_id, event_timestamp);

CREATE INDEX IF NOT EXISTS idx_proctoring_events_exam_qnum
  ON public.proctoring_events(exam_id, question_number);

CREATE INDEX IF NOT EXISTS idx_proctoring_events_student_ts
  ON public.proctoring_events(student_id, event_timestamp);

CREATE UNIQUE INDEX IF NOT EXISTS idx_proctoring_events_attempt_client_evt_uidx
  ON public.proctoring_events(attempt_id, client_event_id)
  WHERE client_event_id IS NOT NULL;

-- 4. Server-side validation trigger on INSERT (protects direct inserts via RLS)
CREATE OR REPLACE FUNCTION public.guard_proctoring_event_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.exam_attempts%ROWTYPE;
BEGIN
  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = NEW.attempt_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found for proctoring event.';
  END IF;

  IF NOT public.is_admin(auth.uid()) THEN
    IF auth.uid() IS NULL OR v_attempt.student_id <> auth.uid() THEN
      RAISE EXCEPTION 'Unauthorized: cannot log proctoring event for another student attempt.';
    END IF;
    NEW.student_id := auth.uid();
    NEW.reviewed_by := NULL;
    NEW.review_note := NULL;
  END IF;

  -- Authoritatively bind exam_id from the attempt
  NEW.exam_id := v_attempt.exam_id;

  -- Server-authoritative timestamp bounds (clamped within attempt window and NOW())
  IF NEW.event_timestamp IS NULL OR NEW.event_timestamp > NOW() + INTERVAL '5 seconds' THEN
    NEW.event_timestamp := NOW();
  END IF;
  IF NEW.event_timestamp < v_attempt.started_at - INTERVAL '5 seconds' THEN
    NEW.event_timestamp := v_attempt.started_at;
  END IF;

  NEW.created_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_proctoring_event_insert ON public.proctoring_events;
CREATE TRIGGER trg_guard_proctoring_event_insert
  BEFORE INSERT ON public.proctoring_events
  FOR EACH ROW EXECUTE FUNCTION public.guard_proctoring_event_insert();

-- 5. Strengthen student INSERT policy (must own an in_progress/recent attempt, no review fields)
DROP POLICY IF EXISTS "Student appends own proctoring events" ON public.proctoring_events;
CREATE POLICY "Student appends own proctoring events" ON public.proctoring_events
  FOR INSERT TO authenticated WITH CHECK (
    public.is_admin(auth.uid())
    OR (
      auth.uid() = student_id
      AND reviewed_by IS NULL
      AND review_note IS NULL
      AND EXISTS (
        SELECT 1
        FROM public.exam_attempts ea
        WHERE ea.id = attempt_id
          AND ea.student_id = auth.uid()
      )
    )
  );

-- 6. Idempotent batch logging RPC for debounced/offline-safe proctoring events
CREATE OR REPLACE FUNCTION public.log_proctoring_events_batch(
  p_events JSONB
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_item JSONB;
  v_attempt public.exam_attempts%ROWTYPE;
  v_inserted INTEGER := 0;
  v_attempt_id UUID;
  v_q_id UUID;
  v_q_num INTEGER;
  v_evt_type TEXT;
  v_evt_ts TIMESTAMPTZ;
  v_ended_at TIMESTAMPTZ;
  v_dur INTEGER;
  v_warn_shown BOOLEAN;
  v_warn_cnt INTEGER;
  v_conf NUMERIC(4,3);
  v_meta JSONB;
  v_client_id TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_events IS NULL OR jsonb_typeof(p_events) <> 'array' THEN
    RETURN 0;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_events)
  LOOP
    v_attempt_id := NULLIF(v_item->>'attempt_id', '')::UUID;
    IF v_attempt_id IS NULL THEN
      CONTINUE;
    END IF;

    SELECT * INTO v_attempt
    FROM public.exam_attempts
    WHERE id = v_attempt_id
      AND student_id = v_uid;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Unauthorized attempt reference in proctoring batch.';
    END IF;

    v_evt_type := v_item->>'event_type';
    v_client_id := NULLIF(v_item->>'client_event_id', '');
    v_q_num := NULLIF(v_item->>'question_number', '')::INTEGER;
    v_dur := CASE
      WHEN NULLIF(v_item->>'duration_seconds', '') IS NOT NULL
      THEN GREATEST(0, (v_item->>'duration_seconds')::INTEGER)
      ELSE NULL
    END;
    v_warn_shown := COALESCE((v_item->>'warning_shown')::BOOLEAN, FALSE);
    v_warn_cnt := GREATEST(0, COALESCE((v_item->>'warning_count')::INTEGER, 0));
    v_conf := CASE
      WHEN NULLIF(v_item->>'detection_confidence', '') IS NOT NULL
      THEN LEAST(1.000, GREATEST(0.000, (v_item->>'detection_confidence')::NUMERIC(4,3)))
      ELSE NULL
    END;
    v_meta := COALESCE(v_item->'event_metadata', '{}'::JSONB);

    -- Optional UUID question reference (only if valid UUID in extracted_questions)
    v_q_id := NULL;
    IF COALESCE(v_item->>'current_question_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      SELECT eq.id INTO v_q_id
      FROM public.extracted_questions eq
      WHERE eq.id = (v_item->>'current_question_id')::UUID;
    END IF;

    v_evt_ts := COALESCE(NULLIF(v_item->>'event_timestamp', '')::TIMESTAMPTZ, NOW());
    IF v_evt_ts > NOW() + INTERVAL '5 seconds' THEN
      v_evt_ts := NOW();
    END IF;
    IF v_evt_ts < v_attempt.started_at - INTERVAL '5 seconds' THEN
      v_evt_ts := v_attempt.started_at;
    END IF;

    v_ended_at := NULLIF(v_item->>'ended_at', '')::TIMESTAMPTZ;

    INSERT INTO public.proctoring_events (
      attempt_id,
      student_id,
      exam_id,
      current_question_id,
      question_number,
      event_type,
      event_timestamp,
      ended_at,
      duration_seconds,
      warning_shown,
      warning_count,
      detection_confidence,
      details,
      event_metadata,
      client_event_id
    )
    VALUES (
      v_attempt.id,
      v_uid,
      v_attempt.exam_id,
      v_q_id,
      v_q_num,
      v_evt_type,
      v_evt_ts,
      v_ended_at,
      v_dur,
      v_warn_shown,
      v_warn_cnt,
      v_conf,
      v_meta,
      v_meta,
      v_client_id
    )
    ON CONFLICT (attempt_id, client_event_id)
    WHERE client_event_id IS NOT NULL
    DO NOTHING;

    IF FOUND THEN
      v_inserted := v_inserted + 1;
    END IF;
  END LOOP;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.log_proctoring_events_batch(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_proctoring_events_batch(JSONB) TO authenticated, service_role;

-- 7. Documented 30-day retention cleanup helper (Admin / Service Role only)
COMMENT ON TABLE public.proctoring_events IS
  'Privacy-conscious proctoring metadata (no continuous video/audio). Default retention policy: 30 days.';

CREATE OR REPLACE FUNCTION public.cleanup_expired_proctoring_events(
  p_retention_days INTEGER DEFAULT 30
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER := 0;
  v_days INTEGER := GREATEST(1, COALESCE(p_retention_days, 30));
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only administrators or service_role may purge expired proctoring events.';
  END IF;

  DELETE FROM public.proctoring_events
  WHERE event_timestamp < NOW() - make_interval(days => v_days);

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_expired_proctoring_events(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_proctoring_events(INTEGER) TO service_role;
