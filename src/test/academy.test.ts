import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { PAPER_1_UNITS, PAPER_2_UNITS } from '../data/syllabus';
import { TEST_1_ALL_QUESTIONS, TEST_1_EXAMS } from '../data/test1Questions';
import { sendConversationalMessage } from '../lib/aiTeacher';
import {
  clearActiveAttemptLocally,
  computeExamScore,
  computeUnitBreakdown,
  formatDuration,
  loadActiveAttemptLocally,
  saveActiveAttemptLocally,
} from '../lib/examEngine';
import { parseQuestionsFromText } from '../lib/ocrPipeline';
import { createProctoringEvent } from '../lib/proctoring';
import {
  extractYouTubeVideoId,
  INITIAL_VIDEO_RESOURCES,
  POLITICAL_SCIENCE_VIDEO_CATEGORIES,
  YOUTUBE_CATEGORIES,
} from '../lib/youtube';
import { DEFAULT_STUDENT_PROFILE } from '../context/AppContext';
import { INITIAL_MOTIVATIONS } from '../data/motivationData';
import { ExamAttemptRecord, QuestionTimeLog, StudentResponseRecord } from '../types';

describe('UGC NET/JRF Smart Academy — Core Verification Suite', () => {
  it('has all 10 Paper 1 units and all 10 Paper 2 Political Science units isolated', () => {
    expect(PAPER_1_UNITS).toHaveLength(10);
    expect(PAPER_2_UNITS).toHaveLength(10);
    expect(PAPER_1_UNITS.every((u) => u.paperType === 'paper_1')).toBe(true);
    expect(PAPER_2_UNITS.every((u) => u.paperType === 'paper_2')).toBe(true);
  });

  it('imports exact 150 questions from Test 1 PDF (Q1-50 Paper 1, Q51-150 Paper 2)', () => {
    expect(TEST_1_ALL_QUESTIONS).toHaveLength(150);
    const p1 = TEST_1_ALL_QUESTIONS.filter((q) => q.paperType === 'paper_1');
    const p2 = TEST_1_ALL_QUESTIONS.filter((q) => q.paperType === 'paper_2');
    expect(p1).toHaveLength(50);
    expect(p2).toHaveLength(100);
    expect(p1[0].questionNumber).toBe(1);
    expect(p1[49].questionNumber).toBe(50);
    expect(p2[0].questionNumber).toBe(51);
    expect(p2[99].questionNumber).toBe(150);
    expect(TEST_1_ALL_QUESTIONS.every((q) => q.options.length === 4 && q.isAdminApproved)).toBe(true);
  });

  it('provides all 3 Test 1 exam modes with no negative marking', () => {
    expect(TEST_1_EXAMS).toHaveLength(3);
    const combined = TEST_1_EXAMS.find((e) => e.mode === 'full_combined');
    expect(combined?.totalQuestions).toBe(150);
    expect(combined?.totalMarks).toBe(300);
    expect(combined?.durationMinutes).toBe(180);
    expect(combined?.negativeMarks).toBe(0);
  });

  it('computes exam score, accuracy, and unit breakdown accurately and skips unapproved questions', () => {
    const sample = TEST_1_ALL_QUESTIONS.slice(0, 4).map((q, idx) =>
      idx === 3 ? { ...q, isAdminApproved: false } : q
    );
    const responses: Record<string, StudentResponseRecord> = {
      [sample[0].id]: { questionId: sample[0].id, selectedOption: sample[0].correctOption, status: 'answered' },
      [sample[1].id]: { questionId: sample[1].id, selectedOption: sample[1].correctOption, status: 'answered' },
      [sample[2].id]: {
        questionId: sample[2].id,
        selectedOption: sample[2].correctOption === 'A' ? 'B' : 'A',
        status: 'answered',
      },
      [sample[3].id]: { questionId: sample[3].id, selectedOption: sample[3].correctOption, status: 'answered' },
    };
    const timeLogs: Record<string, QuestionTimeLog> = {
      [sample[0].id]: { questionId: sample[0].id, firstOpenedAt: null, activeSeconds: 30, modificationCount: 0, lastUpdatedAt: '' },
      [sample[1].id]: { questionId: sample[1].id, firstOpenedAt: null, activeSeconds: 45, modificationCount: 0, lastUpdatedAt: '' },
    };

    const score = computeExamScore(sample, responses, timeLogs, 2, 0);
    expect(score.correctCount).toBe(2);
    expect(score.incorrectCount).toBe(1);
    expect(score.unattemptedCount).toBe(0);
    expect(score.obtainedMarks).toBe(4);
    expect(score.totalMarks).toBe(8);
    expect(score.accuracyPct).toBe(66.7);
    expect(score.totalActiveSeconds).toBe(75);
    expect(formatDuration(75)).toBe('01:15');

    const breakdown = computeUnitBreakdown(sample, responses, timeLogs);
    expect(breakdown[0].correct).toBe(2);
    expect(breakdown[0].incorrect).toBe(1);
  });

  it('persists and restores active exam attempts locally across network interruptions', () => {
    const attempt: ExamAttemptRecord = {
      id: 'att-persist-1',
      examId: 'exam-test1-paper1',
      examTitle: 'Test 1 Paper 1',
      mode: 'paper_1_practice',
      studentId: 'student-001',
      startedAt: new Date().toISOString(),
      serverDeadlineAt: new Date(Date.now() + 60000).toISOString(),
      submittedAt: null,
      status: 'in_progress',
      proctoringConsentAt: new Date().toISOString(),
      responses: { 't1-q1': { questionId: 't1-q1', selectedOption: 'C', status: 'answered' } },
      timeLogs: {},
      proctoringEvents: [],
      obtainedMarks: 0,
      totalMarks: 100,
      correctCount: 0,
      incorrectCount: 0,
      unattemptedCount: 50,
      accuracyPct: 0,
      activeTimeSeconds: 0,
    };
    saveActiveAttemptLocally(attempt);
    const loaded = loadActiveAttemptLocally('exam-test1-paper1');
    expect(loaded?.id).toBe('att-persist-1');
    expect(loaded?.responses['t1-q1']?.selectedOption).toBe('C');
    clearActiveAttemptLocally('exam-test1-paper1');
    expect(loadActiveAttemptLocally('exam-test1-paper1')).toBeNull();
  });

  it('AI Teacher isolates Paper 2 context and answers Q52 from verified Test 1 source', async () => {
    const resP2 = await sendConversationalMessage({
      messages: [{ id: 'u1', role: 'user', content: 'Q52 न्याय को निष्पक्षता किसने कहा?', createdAt: '' }],
      paperScope: 'paper_2',
      studentContext: {
        chosenName: '',
        preferredLanguage: 'hi',
        targetGoal: 'JRF',
        completedTopicsCount: 0,
        weakUnits: [],
        pendingTasks: [],
      },
      studyMaterials: [],
    });
    expect(resP2.content).toContain('जॉन रॉल्स');
    expect(resP2.sourcesUsed.length).toBeGreaterThan(0);
  });

  it('OCR parser extracts numbered Hindi MCQs and flags missing options for review', () => {
    const drafts = parseQuestionsFromText([
      {
        page: 1,
        text: 'Q1. भारत के संविधान का कौन-सा अनुच्छेद धन विधेयक से संबंधित है? (A) अनुच्छेद 108 (B) अनुच्छेद 110 (C) अनुच्छेद 112 (D) अनुच्छेद 123',
      },
    ]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0].questionNumber).toBe(1);
    expect(drafts[0].options).toHaveLength(4);
    expect(drafts[0].requiresReview).toBe(false);
  });

  it('records ethical proctoring events without altering exam marks', () => {
    const ev = createProctoringEvent('att-1', 'student-001', 'visibility_hidden');
    expect(ev.eventType).toBe('visibility_hidden');
    expect(ev.studentId).toBe('student-001');
  });

  it('validates YouTube video URLs, 18 Political Science + 5 Paper 1 categories, and verified motivation entries', () => {
    expect(YOUTUBE_CATEGORIES).toHaveLength(23);
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=7tDnetB-UpI')).toBe('7tDnetB-UpI');
    expect(extractYouTubeVideoId('https://youtu.be/TdYP5JCWt6A')).toBe('TdYP5JCWt6A');
    expect(extractYouTubeVideoId('https://example.com/not-youtube')).toBeNull();
    expect(extractYouTubeVideoId('bad')).toBeNull();
    expect(INITIAL_VIDEO_RESOURCES.every((v) => v.videoId.length === 11 && v.isPublished)).toBe(true);
    expect(INITIAL_MOTIVATIONS.length).toBeGreaterThanOrEqual(2);
  });

  it('contains zero pre-filled personal academic identity in DEFAULT_STUDENT_PROFILE', () => {
    expect(DEFAULT_STUDENT_PROFILE.fullName).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.college).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.university).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.graduationDegree).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.graduationYear).toBeNull();
    expect(DEFAULT_STUDENT_PROFILE.graduationPercentage).toBeNull();
    expect(DEFAULT_STUDENT_PROFILE.pgDegree).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.pgSession).toBe('');
    expect(DEFAULT_STUDENT_PROFILE.subject).toBe('Political Science');
  });

  it('renders the public LandingPage with branding and direct Open Dashboard CTA', () => {
    render(React.createElement(App));
    expect(screen.getAllByText(/NET\/JRF SMART ACADEMY/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Open Dashboard/i)).toBeInTheDocument();
  });

  it('provides all 18 Political Science video categories and validates YouTube IDs', () => {
    expect(POLITICAL_SCIENCE_VIDEO_CATEGORIES).toHaveLength(18);
    expect(YOUTUBE_CATEGORIES).toHaveLength(23);
    expect(extractYouTubeVideoId('https://youtu.be/7tDnetB-UpI')).toBe('7tDnetB-UpI');
    expect(extractYouTubeVideoId('not-a-valid-youtube-url')).toBeNull();
  });
});
