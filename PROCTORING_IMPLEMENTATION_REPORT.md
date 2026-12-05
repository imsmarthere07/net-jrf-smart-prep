# PROCTORING IMPLEMENTATION REPORT — NET/JRF SMART PREP

## 1. Architecture Summary

The AI Smart Exam Proctoring & Question-Wise Behaviour Analytics system extends the existing NET/JRF Smart Prep architecture (`exam_attempts`, `proctoring_events`, `ExamRunnerPage`, `ExamResultPage`, `AdminPortal`) without creating duplicate tables or altering exam scoring.

### Implemented Modules
1. **Camera-Based On-Device AI Detection (`src/lib/proctoring.ts`):**
   - Uses `@mediapipe/tasks-vision` (`FaceDetector` with `blaze_face_short_range`) for face presence (`no_face`, `face_left_frame`), `multiple_faces`, `face_repeatedly_missing`, and coarse 6-point facial landmark `head_pose_change`.
   - Optionally loads MediaPipe `ObjectDetector` (`efficientdet_lite0`, `'cell phone'` allowlist) at a lower interval (`7000ms`) for `possible_phone_detected`, gracefully disabling if unavailable.
   - Distinguishes `camera_permission_denied` (`NotAllowedError`) from mid-exam `camera_lost` (`track.onended`), with automatic fallback so the exam continues normally.
   - Configurable confidence thresholds, check intervals, consecutive-frame false-positive filtering, and clean stream/detector teardown on unmount.
2. **Browser & Window Activity Detection (`src/lib/proctoring.ts`):**
   - Tracks `visibilitychange` (`tab_switch` / `page_restored`), `window.blur` / `window.focus` (debounced 350ms against `visibilitychange`), `fullscreenchange` (`fullscreen_enter` / `fullscreen_exit`), `pagehide` (`page_navigation`), `offline` / `online`, `page_reload` on resume, and `BroadcastChannel` `duplicate_session_detected`.
3. **Question-Wise Event Tracking & Batching (`src/lib/proctoring.ts`, `src/pages/student/ExamRunnerPage.tsx`, `src/lib/supabaseService.ts`):**
   - Captures `questionSnapshotRef` (`examId`, `currentQuestionId`, `questionNumber`) at the exact moment an event starts.
   - When an episode ends after navigating to another question (e.g., started on Q12, returned on Q13), `onEventUpdated` records `endedAt` and `durationSeconds` while preserving the original `questionNumber`.
   - `ProctoringEventBatcher` deduplicates by `clientEventId`, persists unsynced events in `localStorage` when offline, and flushes in batches via `log_proctoring_events_batch`.
4. **Hindi-First Non-Blocking Warning System & Strict Warning-Only Policy:**
   - Displays exact Hindi warnings with per-category cooldown (`15s`), final reminder escalation on repeated warnings, and a collapsible warning history drawer.
   - **Never** auto-submits, stops, pauses, logs out, deducts marks, changes scores, cancels attempts, or labels a student as "Cheater".
5. **Admin Exam Integrity Report & Student Result Summary:**
   - Extended `AdminResultsView` and `AdminMonitoringView` via [ProctoringIntegrityReport.tsx](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/components/admin/ProctoringIntegrityReport.tsx) with:
     - **A. Summary**, **B. Question-Wise Breakdown**, **C. Chronological Timeline**, **D. Analytics** (Recharts bar chart + pattern detection), and **E. Final Admin Interpretation** (`No unusual activity recorded.`, `Some unusual activity recorded.`, `Repeated unusual activity — manual review suggested.`).
   - Extended [ExamResultPage.tsx](file:///c:/Users/Win_11/Downloads/net%20jrf%20prep/src/pages/student/ExamResultPage.tsx) with a student-friendly Proctoring & Session Summary (warning count, tab/window interruptions, fullscreen exits, background duration) without exposing internal admin notes.
6. **SQL Migration (`supabase/migrations/013_proctoring_question_analytics.sql`):**
   - Extends `public.proctoring_events`, adds RLS/trigger validation (`guard_proctoring_event_insert`), idempotent `log_proctoring_events_batch(JSONB)` RPC, and 30-day retention cleanup helper (`cleanup_expired_proctoring_events`).

---

## 2. Verification & Test Results

Executed locally after all edits:
- `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
- `npm test` (`vitest run`): **PASS** (`5` test files, `70` tests passed — including `10` new tests in `src/test/proctoringAnalytics.test.ts`)
- `npm run build` (`tsc -b && vite build`): **PASS** (clean production bundle + PWA precache)
- **Live Supabase / Production SQL & Browser Camera Hardware:** **NOT VERIFIED** (no production SQL executed and no Edge Functions deployed, per project constraints).

---

## 3. Deployment Instructions (Manual)

1. Execute pending migrations in Supabase SQL Editor (`jnunywwmyumcesjhieqk`) in exact order:
   - `002` → `003` → `004` → `005` → `006` → `007` → `008` → `010` → `011` → `012` → **`013_proctoring_question_analytics.sql`** (skip `009_code_based_auth.sql`).
2. Deploy Edge Functions if not already deployed:
   ```bash
   supabase functions deploy student-username-auth --no-verify-jwt
   ```
3. Push `main` and verify live exam consent, camera permission fallback, tab-switch warning, and Admin Exam Results integrity report.

---

## 4. Known Browser & API Limitations

- **OS-Level App Switching:** Browsers cannot inspect which external desktop/mobile application was opened or prevent the OS from minimizing the browser window.
- **Eye Tracking vs. Landmark Geometry:** MediaPipe `FaceDetector` provides 6-point facial landmarks for coarse head-direction estimation (`head_pose_change`), **not** clinical eye-gaze tracking.
- **Mobile Phone Detection:** Optional `ObjectDetector` (`efficientdet_lite0`) only detects `'cell phone'` objects visible inside the webcam frame when the model loads successfully; it cannot detect phones outside the camera's field of view.
- **Safari / iOS Fullscreen & Backgrounding:** iOS Safari restricts the Fullscreen API on non-video elements and may suspend background timers when the app is minimized.
