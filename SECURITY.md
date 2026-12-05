# SECURITY & PRIVACY POLICY IMPLEMENTATION — NET/JRF SMART ACADEMY

## 1. Authentication & Access Control
- **Supabase Auth:** Email + password with secure session tokens, password recovery, and configurable email verification.
- **Registration Modes:** Defaults to **Invitation-Only** (`registration_mode = 'invite_only'`). Optional **Admin-Approval** mode queues new signups with `is_active = false` until an administrator activates them.
- **Role-Based Access Control (RBAC):** Roles (`student`, `admin`) are stored in `user_roles` and checked via a `SECURITY DEFINER` SQL helper `public.is_admin(uid)` in PostgreSQL RLS policies. Frontend route guards are purely UX conveniences; all data enforcement happens in PostgreSQL.

## 2. Student Data Isolation
- Every student-owned table (`student_profiles`, `exam_attempts`, `student_responses`, `question_time_logs`, `proctoring_events`, `student_performance`, `study_plans`, `study_tasks`, `bookmarks`) enforces:
  `USING (auth.uid() = student_id OR public.is_admin(auth.uid()))`
- Student A can never read, update, or enumerate Student B's attempts, scores, notes, or proctoring logs.

## 3. Private Storage & Key Hygiene
- Study PDFs and uploaded question papers reside in private Supabase Storage buckets (`study-materials`, `question-papers`).
- Access requires authenticated signed URLs (`createSignedUrl`) with short expiration times; no unrestricted public URLs are used.
- `.gitignore` excludes `.env`, `.env.local`, and key files. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are used client-side.

## 4. Ethical Exam Proctoring & Indian Data Protection Alignment
- Informed consent and explicit limitations are displayed before any exam starts.
- Camera frames are processed **on-device** (MediaPipe / browser) by default; no secret video recording occurs.
- Proctoring logs record observable events separately from human review and **never automatically deduct marks**.
- Students have self-service data export (JSON) and account deactivation/deletion request workflows in **My Profile**.
