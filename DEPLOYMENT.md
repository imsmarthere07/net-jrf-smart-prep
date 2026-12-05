# DEPLOYMENT GUIDE — NET/JRF SMART ACADEMY

## 1. Prerequisites
- Node.js 20+ and npm 10+
- A Supabase project (Free or Pro tier)
- A GitHub repository with GitHub Pages enabled (Source: **GitHub Actions**)

## 2. Backend Setup (Supabase)
1. Create a new Supabase project at https://supabase.com.
2. In the **SQL Editor**, run the migration files in order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   - `supabase/migrations/003_seed_syllabus_and_test1.sql`
3. In **Storage**, create two **private** buckets:
   - `study-materials`
   - `question-papers`
4. In **Authentication → Providers → Email**, configure email confirmation and password reset redirect URLs to match your GitHub Pages URL.
5. (Optional) Deploy Supabase Edge Functions in `supabase/functions/` for server-side AI proxy and admin user provisioning.

## 3. Local Development
```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

## 4. GitHub Pages Production Deployment
1. Push the repository to GitHub (`main` branch).
2. Add Repository Secrets under **Settings → Secrets and variables → Actions**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Ensure `vite.config.ts` `base` matches your repository path (handled automatically by `VITE_BASE_PATH` in `.github/workflows/deploy.yml`).
4. Push to `main` — GitHub Actions will type-check, test, build `dist/`, and deploy to GitHub Pages over HTTPS.
5. Note: The app uses `HashRouter` so SPA routes work natively on GitHub Pages without 404 errors.
