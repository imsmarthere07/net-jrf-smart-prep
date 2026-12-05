# DEPLOYMENT FAILURE ANALYSIS — NET/JRF SMART ACADEMY

## 1. Repository & Workflow Context
- **Repository:** `https://github.com/imsmarthere07/net-jrf-smart-prep`
- **Branch:** `main`
- **Production URL:** `https://imsmarthere07.github.io/net-jrf-smart-prep/`
- **Workflow File:** `.github/workflows/deploy.yml`

## 2. Exact Failure Details for Runs #12 and #11
Both Run #12 (`47527488886`, commit `52126f1`) and Run #11 (`47527413008`, commit `7378f4d`) passed:
1. `Set up job` — `success`
2. `Checkout` — `success`
3. `Setup Node.js` — `success`
4. `Install dependencies` — `success`
5. `Run Typecheck & Tests` — `success`

And both failed at:
- **Job:** `build`
- **Step #6:** `Verify Supabase Build Secrets` — `failure`
- **Exit Code:** `1`
- **Exact Error Message (from GitHub Check Run annotation on job `145697163773`):**
  `Missing GitHub Actions secret VITE_SUPABASE_URL. Add it under Settings -> Secrets and variables -> Actions.`
- **Subsequent Steps:** `Build Production Bundle`, `Upload artifact`, and `deploy` job were `skipped`.

## 3. Root Cause Determination
- **Actual Root Cause:** `VITE_SUPABASE_URL` is **missing or empty** in GitHub Actions Repository Secrets on `imsmarthere07/net-jrf-smart-prep`.
- **Why Run #10 succeeded yet broke Auth in production:** Run #10 (`f6d9810`) ran before the `Verify Supabase Build Secrets` guard existed. When GitHub Actions ran `npm run build`, `${{ secrets.VITE_SUPABASE_URL }}` evaluated to `""`, while `${{ secrets.VITE_SUPABASE_ANON_KEY }}` evaluated to the publishable key (`sb_publishable_...`). That produced `const hs="",sc="sb_publishable_..."` in the deployed bundle (`index-LKAHBHa-.js`), causing `isSupabaseConfigured` to be `false` and showing `"Authentication service is not configured."` to all users.
- **Not caused by:** TypeScript errors, unit test failures, YAML syntax errors, Vite base path, or GitHub Pages permissions (all passed).

## 4. Required Owner Action
Add the missing repository secret on GitHub:
- **Location:** `https://github.com/imsmarthere07/net-jrf-smart-prep/settings/secrets/actions`
- **Secret Name:** `VITE_SUPABASE_URL`
- **Secret Value:** `https://jnunywwmyumcesjhieqk.supabase.co`
Then re-run the `Deploy NET/JRF Smart Academy to GitHub Pages` workflow.
