# DEPLOYMENT REPORT — NET/JRF SMART ACADEMY

## 1. Repository & Hosting
- **GitHub Repository:** `https://github.com/imsmarthere07/net-jrf-smart-prep`
- **Production URL:** `https://imsmarthere07.github.io/net-jrf-smart-prep/`
- **Branch:** `main`
- **Build Tooling:** Vite 6 + TypeScript + `vite-plugin-pwa` (HashRouter routing for GitHub Pages compatibility).

## 2. CI/CD Pipeline (GitHub Actions)
- Workflow builds `npm run build` (`tsc -b && vite build`) and deploys `dist/` to GitHub Pages.
- Production bundle outputs include service worker (`dist/sw.js`), manifest (`dist/manifest.webmanifest`), and code-split chunks (`pdf`, `charts`, `vision`, `ocr`, `supabase`, `vendor`).

## 3. Supabase Backend Configuration
- **Project URL:** `https://jnunywwmyumcesjhieqk.supabase.co`
- **Storage Buckets:** `study-materials` (`public: false`) and `question-papers` (`public: false`) verified (`200 OK`).
- **Pending Owner Actions in Supabase Dashboard:**
  1. Execute `supabase/migrations/001` through `008` in Supabase SQL Editor (`https://supabase.com/dashboard/project/jnunywwmyumcesjhieqk/sql`).
  2. Configure Auth Site URL and Redirect URLs to include `https://imsmarthere07.github.io/net-jrf-smart-prep/**`.
  3. Promote the owner account in `public.user_roles` (`role = 'admin'`).
  4. *(Optional)* Set `OPENAI_API_KEY` secret and deploy `supabase/functions/ai-teacher` for cloud LLM responses (otherwise `Local Conversational Tutor` handles chat).
