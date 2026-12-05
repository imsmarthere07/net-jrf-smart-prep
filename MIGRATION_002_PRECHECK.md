# MIGRATION 002 PRE-CHECK — NET/JRF SMART PREP

> **Target Project:** `jnunywwmyumcesjhieqk` (`https://jnunywwmyumcesjhieqk.supabase.co`)  
> **Status:** **BLOCKED / NOT VERIFIED FROM LOCAL ENVIRONMENT**  
> **Important:** No database objects were modified and Migration `002` was **not** executed.

---

## 1. Environment Access Gap (Actual Tool Output)

Direct read-only SQL catalog checks (`pg_tables`, `pg_policies`, `pg_proc`, `information_schema.triggers`) could **not** be executed from this workspace because:
- `supabase` CLI is not installed (`CommandNotFoundException`).
- `psql` is not installed.
- No Supabase MCP server is attached.
- `.env` contains only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_BASE_PATH` (no `SUPABASE_DB_URL`, `SUPABASE_SERVICE_ROLE_KEY`, or `SUPABASE_ACCESS_TOKEN`).
- Read-only PostgREST OpenAPI check (`GET /rest/v1/` with `anon` key) returned `HTTP 401` (`Exposed definitions count: 0`), and PostgREST cannot query `pg_catalog` or `information_schema`.

| Check | Status | Notes |
|---|---|---|
| 1. All 25 expected tables from migration 001 exist | **NOT VERIFIED** | Requires Supabase SQL Editor / `psql` |
| 2. Every public table & current RLS status | **NOT VERIFIED** | Requires `pg_tables` query |
| 3. Existing policies on all 25 expected tables | **NOT VERIFIED** | Requires `pg_policies` query |
| 4. Existing functions (`SECURITY DEFINER`, `search_path`, `EXECUTE` grants) | **NOT VERIFIED** | Requires `pg_proc` query |
| 5. Existing triggers on `profiles`, `exam_attempts`, `student_responses` | **NOT VERIFIED** | Requires `information_schema.triggers` query |
| 6. Confirm migration 002 has not already been applied | **NOT VERIFIED** | Requires function/policy/trigger check in SQL Editor |
| 7. Confirm no conflicting policies or triggers exist | **NOT VERIFIED** | Requires `pg_policies` & `information_schema.triggers` |

---

## 2. Read-Only Pre-Check SQL Queries (Run in Supabase SQL Editor)

Please run the following **read-only** queries in `https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql` and paste the actual outputs back before executing Migration `002`:

```sql
-- 1 & 2. Confirm all 25 expected tables from 001 exist and list RLS status
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 3. List existing policies on all public tables
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 4. List existing functions with SECURITY DEFINER, search_path, and EXECUTE grants
SELECT
  p.proname AS function_name,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config,
  ARRAY(
    SELECT grantee::regrole::text
    FROM information_schema.routine_privileges rp
    WHERE rp.routine_schema = 'public'
      AND rp.routine_name = p.proname
      AND rp.privilege_type = 'EXECUTE'
  ) AS execute_grantees
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname;

-- 5. List existing triggers on profiles, exam_attempts, and student_responses
SELECT trigger_name, event_object_table, action_timing, event_manipulation, action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND event_object_table IN ('profiles', 'exam_attempts', 'student_responses')
ORDER BY event_object_table, trigger_name;

-- 6 & 7. Check whether any 002 functions/triggers/policies already exist
SELECT
  (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname IN ('is_admin', 'start_exam_attempt', 'record_question_time')) AS migration_002_rpc_count,
  (SELECT COUNT(*) FROM information_schema.triggers
   WHERE trigger_schema = 'public' AND trigger_name IN ('trg_guard_profile_admin_fields', 'trg_guard_exam_attempt_immutable_fields', 'trg_guard_student_response_scoring')) AS migration_002_trigger_count,
  (SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public') AS total_public_policies;
```
