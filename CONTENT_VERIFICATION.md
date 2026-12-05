# CONTENT VERIFICATION — NET/JRF SMART ACADEMY

## 1. Syllabus Structure (`src/data/syllabus.ts`)
- **Paper 1 (Teaching & Research Aptitude):** 10 UGC NET Paper 1 units verified (`PAPER_1_UNITS` length = `10`).
- **Paper 2 (Political Science):** 10 UGC NET Political Science units verified (`PAPER_2_UNITS` length = `10`).
- Paper 1 and Paper 2 contexts are strictly isolated in both mock tests and AI Teacher grounding.

## 2. MCQ Question Bank (`src/data/test1Questions.ts`)
- `TEST_1_EXAMS` and `TEST_1_ALL_QUESTIONS` verified with UGC NET marking scheme (+2 marks for correct answer, 0 negative marking).
- AI Teacher grounding verified against Test 1 Q52 in `src/test/academy.test.ts`.

## 3. YouTube Learning Hub (`src/lib/youtube.ts`, `src/types/index.ts`)
- **18 Political Science Categories (`POLITICAL_SCIENCE_VIDEO_CATEGORIES`):**
  1. Political Theory
  2. Political Thought — Western
  3. Political Thought — Indian
  4. Indian Government and Politics
  5. Comparative Political Analysis
  6. International Relations
  7. India's Foreign Policy
  8. Political Institutions
  9. Public Administration
  10. Governance and Public Policy
  11. Research Methodology
  12. Political Processes
  13. Constitutional and Political Developments
  14. Important Political Thinkers
  15. Previous Year Questions
  16. PYQ Analysis
  17. Unit-wise Revision
  18. Full-Length Mock Test Discussions
- **5 Paper 1 Categories (`YOUTUBE_CATEGORIES`):** Paper 1 Teaching Aptitude, Paper 1 Research Aptitude, Paper 1 Communication, Paper 1 ICT, Paper 1 Higher Education.
- **Total Categories:** `23` (`YOUTUBE_CATEGORIES` length = `23`).
- **Verified Video IDs Present in `INITIAL_VIDEO_RESOURCES`:** `7tDnetB-UpI`, `wOAJvqX-m0w`, `qOmx8nu76p8`, `S79jRKAVCGE`, `TdYP5JCWt6A`. No fabricated video IDs or view counts.

## 4. JRF Motivation & Success Hub (`src/pages/student/MotivationHubPage.tsx`, `src/data/motivationData.ts`)
- Bilingual Hindi + English motivation messages (`INITIAL_MOTIVATIONS`) with optional Islamic-friendly reminders and verified references.
- Live UGC NET/JRF exam countdown configurable from Admin Portal (`examTargetDate`).
- 3 Motivation Video categories: `Exam Motivation`, `Political Science Academic Motivation`, `Study Motivation Videos`.

## 5. Student Profile Privacy (`src/context/AppContext.tsx`)
- `DEFAULT_STUDENT_PROFILE` contains zero pre-filled personal identity fields (name, college, university, graduation, postgraduation are all blank).
