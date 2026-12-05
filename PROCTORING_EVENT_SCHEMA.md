# PROCTORING EVENT SCHEMA — NET/JRF SMART PREP

This document describes the extended schema for `public.proctoring_events` introduced in `supabase/migrations/013_proctoring_question_analytics.sql`. No duplicate tables were created; the existing `public.proctoring_events` table was extended in place.

---

## 1. Table Columns (`public.proctoring_events`)

| Column | Type | Nullable | Default / Constraint | Purpose |
|---|---|---|---|---|
| `id` | `UUID` | No | `gen_random_uuid()` PK | Unique database row identifier |
| `attempt_id` | `UUID` | No | FK -> `exam_attempts(id) ON DELETE CASCADE` | Links event to exam attempt |
| `student_id` | `UUID` | No | FK -> `profiles(id) ON DELETE CASCADE` | Authoritatively bound to `auth.uid()` |
| `exam_id` | `UUID` | Yes | FK -> `exams(id) ON DELETE CASCADE` | Authoritatively bound from `exam_attempts.exam_id` |
| `current_question_id` | `UUID` | Yes | FK -> `extracted_questions(id) ON DELETE SET NULL` | Active question UUID at event start (if DB-backed) |
| `question_number` | `INTEGER` | Yes | — | Question number snapshot at event start |
| `event_type` | `TEXT` | No | `CHECK (event_type IN (...))` | Categorized proctoring / lifecycle signal |
| `event_timestamp` | `TIMESTAMPTZ` | No | `NOW()` (clamped server-side) | Timestamp when event started |
| `ended_at` | `TIMESTAMPTZ` | Yes | — | Timestamp when episode ended (e.g. return to tab) |
| `duration_seconds` | `INTEGER` | Yes | `>= 0` | Measured episode duration in seconds |
| `warning_shown` | `BOOLEAN` | No | `FALSE` | Whether a Hindi warning was displayed |
| `warning_count` | `INTEGER` | No | `0` (`>= 0`) | Cumulative warning count at time of event |
| `detection_confidence` | `NUMERIC(4,3)` | Yes | `0.000` to `1.000` | Model confidence (when applicable) |
| `details` | `JSONB` | Yes | `'{}'::JSONB` | Legacy/compatible metadata payload |
| `event_metadata` | `JSONB` | No | `'{}'::JSONB` | Structured event telemetry metadata |
| `client_event_id` | `TEXT` | Yes | Unique per `(attempt_id, client_event_id)` | Idempotency key for batching & offline retries |
| `reviewed_by` | `UUID` | Yes | FK -> `profiles(id)` | Admin reviewer (enforced `NULL` on student insert) |
| `review_note` | `TEXT` | Yes | — | Admin review note (enforced `NULL` on student insert) |
| `created_at` | `TIMESTAMPTZ` | No | `NOW()` | Server insertion timestamp |

---

## 2. Allowed `event_type` Values

- **Browser / Window / Session:** `visibility_hidden`, `tab_switch`, `browser_background`, `window_blur`, `window_focus`, `fullscreen_enter`, `fullscreen_exit`, `page_reload`, `page_navigation`, `page_restored`, `duplicate_session_detected`
- **Network:** `network_offline`, `network_restored`
- **Camera / On-Device Vision:** `camera_lost`, `camera_permission_denied`, `no_face`, `face_left_frame`, `face_repeatedly_missing`, `multiple_faces`, `head_pose_change`, `possible_phone_detected`
- **Audio (Optional):** `audio_activity`, `mic_unavailable`

---

## 3. Security, RLS & Retention Policy

- **RLS:** Students can `SELECT` and `INSERT` only for their own `exam_attempts`, with `reviewed_by IS NULL` and `review_note IS NULL`. Students have **no** `UPDATE` or `DELETE` permissions.
- **Trigger (`trg_guard_proctoring_event_insert`):** Binds `student_id = auth.uid()`, binds `exam_id` from `exam_attempts`, clamps `event_timestamp` within the attempt window and `NOW()`, and forces `created_at = NOW()`.
- **Batch RPC (`public.log_proctoring_events_batch(p_events JSONB)`):** `SECURITY DEFINER SET search_path = public`, `PUBLIC` revoked, granted to `authenticated, service_role`, deduplicates via `ON CONFLICT (attempt_id, client_event_id) DO NOTHING`.
- **Retention Policy:** Default **30 days** metadata-only retention (`public.cleanup_expired_proctoring_events(p_retention_days INTEGER DEFAULT 30)` restricted to `service_role`). No continuous video or audio is recorded or uploaded by default.
