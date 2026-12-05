-- 003_seed_syllabus_and_test1.sql
-- Seeds Paper 1, Paper 2 (Political Science Code 002), all 20 Syllabus Units, and Test 1 Exam Configurations

INSERT INTO public.subjects (id, code, paper_type, name_en, name_hi, description)
VALUES
  ('11111111-1111-1111-1111-111111111101', '000', 'paper_1', 'General Paper on Teaching and Research Aptitude', 'सामान्य प्रश्नपत्र: शिक्षण एवं शोध अभिवृत्ति', 'UGC NET Paper 1 (50 Questions, 100 Marks)'),
  ('11111111-1111-1111-1111-111111111102', '002', 'paper_2', 'Political Science', 'राजनीति विज्ञान', 'UGC NET Paper 2 Political Science Subject Code 002 (100 Questions, 200 Marks)')
ON CONFLICT (code) DO NOTHING;

-- Paper 1 Units (1-10)
INSERT INTO public.syllabus_units (subject_id, paper_type, unit_number, title_en, title_hi) VALUES
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 1, 'Teaching Aptitude', 'शिक्षण अभिवृत्ति'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 2, 'Research Aptitude', 'अनुसंधान अभिवृत्ति'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 3, 'Comprehension', 'बोध (गद्यांश)'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 4, 'Communication', 'संप्रेषण'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 5, 'Mathematical Reasoning and Aptitude', 'गणितीय तर्क एवं अभिवृत्ति'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 6, 'Logical Reasoning', 'युक्तियुक्त तर्क'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 7, 'Data Interpretation', 'आँकड़ा व्याख्या'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 8, 'Information and Communication Technology (ICT)', 'सूचना एवं संचार प्रौद्योगिकी (ICT)'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 9, 'People, Development and Environment', 'लोग, विकास और पर्यावरण'),
  ('11111111-1111-1111-1111-111111111101', 'paper_1', 10, 'Higher Education System', 'उच्च शिक्षा प्रणाली')
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Paper 2 Units (1-10)
INSERT INTO public.syllabus_units (subject_id, paper_type, unit_number, title_en, title_hi) VALUES
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 1, 'Political Theory', 'राजनीतिक सिद्धांत'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 2, 'Political Thought (Western)', 'राजनीतिक चिंतन (पाश्चात्य)'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 3, 'Indian Political Thought', 'भारतीय राजनीतिक चिंतन'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 4, 'Comparative Political Analysis', 'तुलनात्मक राजनीतिक विश्लेषण'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 5, 'International Relations', 'अंतर्राष्ट्रीय संबंध'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 6, 'India''s Foreign Policy', 'भारत की विदेश नीति'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 7, 'Political Institutions in India', 'भारत में राजनीतिक संस्थाएँ'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 8, 'Political Processes in India', 'भारत में राजनीतिक प्रक्रियाएँ'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 9, 'Public Administration', 'लोक प्रशासन'),
  ('11111111-1111-1111-1111-111111111102', 'paper_2', 10, 'Governance and Public Policy', 'शासन एवं लोक नीति')
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Register Question Paper: UGC NET/JRF – MCQ Based Test 1
INSERT INTO public.question_papers (id, title, subject_code, total_questions, total_marks, duration_minutes, negative_marking, source_pdf_name, is_published)
VALUES (
  '22222222-2222-2222-2222-222222222201',
  'UGC NET/JRF – MCQ Based Test 1',
  '002',
  150,
  300,
  180,
  FALSE,
  'ugcnetjrfpoliticalsciencefullpredictedpaperhindi.pdf',
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Register 3 Examination Modes for Test 1
INSERT INTO public.exams (id, paper_id, title, mode, total_questions, total_marks, marks_per_question, negative_marks, duration_minutes, is_published, proctoring_enabled)
VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', 'UGC NET/JRF – MCQ Based Test 1 (Full Combined)', 'full_combined', 150, 300, 2.00, 0.00, 180, TRUE, TRUE),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222201', 'UGC NET/JRF – MCQ Based Test 1 (Paper 1 Practice)', 'paper_1_practice', 50, 100, 2.00, 0.00, 60, TRUE, TRUE),
  ('33333333-3333-3333-3333-333333333303', '22222222-2222-2222-2222-222222222201', 'UGC NET/JRF – MCQ Based Test 1 (Paper 2 Political Science)', 'paper_2_practice', 100, 200, 2.00, 0.00, 120, TRUE, TRUE)
ON CONFLICT (id) DO NOTHING;
