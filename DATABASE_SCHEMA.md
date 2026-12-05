# DATABASE SCHEMA — NET/JRF SMART ACADEMY

PostgreSQL schema designed for Supabase with strict Row Level Security (RLS), foreign keys, check constraints, and audit logging.
Full SQL migration is located at `supabase/migrations/001_initial_schema.sql`.

## Core Tables (25 Normalized Tables)

1. `profiles` — Base user identity linked to `auth.users(id)`, full name, email, active status, preferred language.
2. `user_roles` — Role assignments (`student`, `admin`, `reviewer`) decoupled from profiles for secure RLS checks.
3. `student_profiles` — Academic metadata (College, University, Graduation degree/year/percentage, PG degree/session, Target exam/goal, Learning style).
4. `subjects` — Paper 1 (General Paper) and Paper 2 (Political Science - Code 002).
5. `syllabus_units` — 10 units for Paper 1 + 10 units for Paper 2 with ordering and descriptions.
6. `syllabus_topics` — Hierarchical topics and subtopics per unit.
7. `study_materials` — Daily notes & private PDF references (`storage_path`, `paper_type`, `unit_id`, `topic_id`, `publish_date`, `is_archived`).
8. `question_papers` — Registered source papers (e.g., `UGC NET/JRF – MCQ Based Test 1`).
9. `paper_uploads` — Admin upload jobs, OCR status, confidence score, and review state.
10. `extracted_questions` — Normalized questions with `paper_id`, `question_number`, `paper_type` (`paper_1` | `paper_2`), `question_type` (`mcq`, `assertion_reason`, `statement`, `match`, `chronological`, `comprehension`), `question_text_hi`, `question_text_en`, `passage_text`, `source_page`, `is_verified`, `is_published`.
11. `question_options` — Four options (`A`, `B`, `C`, `D`) per question preserving original order.
12. `question_answers` — Verified correct option (`A`–`D`), `is_admin_approved`, `approved_by`, `approved_at`.
13. `question_explanations` — Verified Hindi & English explanations per question.
14. `question_topics` — Many-to-many mapping between `extracted_questions` and `syllabus_topics`.
15. `exams` — Configured exams (Paper 1 Practice, Paper 2 Practice, Full Combined Test 1, Custom Mock Tests) with `duration_minutes`, `total_marks`, `marks_per_question`, `negative_marking`.
16. `exam_sections` — Section definitions (e.g., Paper 1 Q1–50, Paper 2 Q51–150).
17. `exam_attempts` — Student attempt records with `started_at`, `server_deadline_at`, `submitted_at`, `status` (`in_progress`, `submitted`, `auto_submitted`), `obtained_marks`, `total_marks`, `accuracy_pct`.
18. `student_responses` — Per-question response, `selected_option`, `status` (`not_visited`, `not_answered`, `answered`, `marked_review`, `answered_marked`), `is_correct`, `marks_awarded`.
19. `question_time_logs` — `first_opened_at`, `active_seconds`, `modification_count`, `last_updated_at`.
20. `proctoring_events` — Observable browser/camera events (`visibility_hidden`, `tab_switch`, `fullscreen_exit`, `camera_lost`, `no_face`, `multiple_faces`, `network_offline`) + consent timestamp. Never alters marks.
21. `student_performance` — Aggregated unit-wise & paper-wise accuracy, avg time, and weak topic flags.
22. `study_plans` — Personalized 7-day and daily study plans per student.
23. `study_tasks` — Actionable tasks linked to `study_plans`, `syllabus_topics`, and `study_materials`.
24. `bookmarks` — Student bookmarks and completion tracking for `study_materials` and `extracted_questions`.
25. `audit_logs` — Immutable security & admin action trail (`actor_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at`).
