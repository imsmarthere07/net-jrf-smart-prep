import React from 'react';
import { render, screen } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockDetectForVideo } = vi.hoisted(() => ({
  mockDetectForVideo: vi.fn(() => ({ detections: [] as unknown[] })),
}));
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: {
    forVisionTasks: vi.fn().mockResolvedValue({}),
  },
  FaceDetector: {
    createFromOptions: vi.fn().mockResolvedValue({
      detectForVideo: mockDetectForVideo,
      close: vi.fn(),
    }),
  },
  ObjectDetector: {
    createFromOptions: vi.fn().mockRejectedValue(new Error('disabled in unit test')),
  },
}));
import proctoringMigrationSql from '../../supabase/migrations/013_proctoring_question_analytics.sql?raw';
import { ProctoringIntegrityReport } from '../components/admin/ProctoringIntegrityReport';
import { computeExamScore } from '../lib/examEngine';
import {
  attachBrowserActivityListeners,
  buildAdminIntegrityReport,
  buildStudentProctoringSummary,
  createProctoringEvent,
  HINDI_WARNINGS,
  ProctoringEventBatcher,
  ProctoringWarningTracker,
  startOnDeviceFaceMonitor,
} from '../lib/proctoring';
import { ExamAttemptRecord, ExamQuestion, ProctoringEvent } from '../types';

describe('AI Smart Exam Proctoring & Question-Wise Behaviour Analytics', () => {
  beforeEach(() => {
    localStorage.clear();
    mockDetectForVideo.mockReset();
    mockDetectForVideo.mockReturnValue({ detections: [] });
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('records tab switch with exact Hindi warning, preserves starting Q12 when ending on Q13, and computes duration', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T10:00:00.000Z'));

    let currentQ = { examId: 'exam-1', questionId: 'q-12', questionNumber: 12 };
    const events: ProctoringEvent[] = [];
    const warnings: string[] = [];

    const detach = attachBrowserActivityListeners('att-1', 'stu-1', {
      onEvent: (e) => events.push(e),
      onEventUpdated: (updated) => {
        const idx = events.findIndex((x) => x.id === updated.id);
        if (idx >= 0) events[idx] = updated;
      },
      onWarning: (msg) => warnings.push(msg),
      getQuestionSnapshot: () => currentQ,
    });

    // Simulate switching tab while on Q12
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));

    expect(warnings[0]).toBe(HINDI_WARNINGS.tabSwitch);
    expect(events[0].eventType).toBe('tab_switch');
    expect(events[0].questionNumber).toBe(12);
    expect(events[0].currentQuestionId).toBe('q-12');

    // Student moves to Q13 while away, then returns 14 seconds later
    vi.advanceTimersByTime(14_000);
    currentQ = { examId: 'exam-1', questionId: 'q-13', questionNumber: 13 };
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));

    // Original event keeps questionNumber = 12 and records durationSeconds = 14
    expect(events[0].questionNumber).toBe(12);
    expect(events[0].currentQuestionId).toBe('q-12');
    expect(events[0].durationSeconds).toBe(14);
    expect(events[0].endedAt).toBeTruthy();

    // page_restored is logged on Q13
    expect(events.some((e) => e.eventType === 'page_restored' && e.questionNumber === 13)).toBe(true);
    detach();
  });

  it('records window blur/focus and fullscreen exit with Hindi warnings', () => {
    vi.useFakeTimers();
    const events: ProctoringEvent[] = [];
    const warnings: string[] = [];

    const detach = attachBrowserActivityListeners('att-2', 'stu-1', {
      onEvent: (e) => events.push(e),
      onEventUpdated: (updated) => {
        const idx = events.findIndex((x) => x.id === updated.id);
        if (idx >= 0) events[idx] = updated;
      },
      onWarning: (msg) => warnings.push(msg),
      getQuestionSnapshot: () => ({ examId: 'exam-1', questionId: 'q-4', questionNumber: 4 }),
    });

    vi.advanceTimersByTime(500);
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(5000);
    window.dispatchEvent(new Event('focus'));

    expect(warnings).toContain(HINDI_WARNINGS.windowBlur);
    const blurEvt = events.find((e) => e.eventType === 'window_blur');
    expect(blurEvt?.durationSeconds).toBe(5);
    expect(blurEvt?.questionNumber).toBe(4);
    expect(events.some((e) => e.eventType === 'window_focus')).toBe(true);

    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null });
    document.dispatchEvent(new Event('fullscreenchange'));
    expect(warnings).toContain(HINDI_WARNINGS.fullscreenExit);
    expect(events.some((e) => e.eventType === 'fullscreen_exit' && e.questionNumber === 4)).toBe(true);

    detach();
  });

  it('enforces warning cooldown and triggers final reminder on repeated activity without spam', () => {
    const tracker = new ProctoringWarningTracker(15_000, 3);
    const t0 = 1_000_000;

    // First warning shown
    const w1 = tracker.tryWarn('tab', 'tab_switch', HINDI_WARNINGS.tabSwitch, 1, t0);
    expect(w1.shown).toBe(true);
    expect(w1.warningCount).toBe(1);

    // Within 15s cooldown -> suppressed
    const w2 = tracker.tryWarn('tab', 'tab_switch', HINDI_WARNINGS.tabSwitch, 1, t0 + 5_000);
    expect(w2.shown).toBe(false);
    expect(w2.warningCount).toBe(1);

    // Different category -> allowed
    const w3 = tracker.tryWarn('blur', 'window_blur', HINDI_WARNINGS.windowBlur, 2, t0 + 6_000);
    expect(w3.shown).toBe(true);
    expect(w3.warningCount).toBe(2);

    // Third warning reaches threshold -> includes repeatedSuspicious reminder
    const w4 = tracker.tryWarn('fs', 'fullscreen_exit', HINDI_WARNINGS.fullscreenExit, 3, t0 + 7_000);
    expect(w4.shown).toBe(true);
    expect(w4.warningCount).toBe(3);
    expect(w4.escalatedMessage).toBe(HINDI_WARNINGS.repeatedSuspicious);
  });

  it('handles camera permission denial gracefully as warning-only fallback', async () => {
    const events: ProctoringEvent[] = [];
    const warnings: string[] = [];
    const fakeVideo = document.createElement('video');

    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(deniedErr),
      },
    });

    const stop = await startOnDeviceFaceMonitor(fakeVideo, 'att-cam', 'stu-1', {
      onEvent: (e) => events.push(e),
      onWarning: (msg) => warnings.push(msg),
      getQuestionSnapshot: () => ({ examId: 'exam-1', questionId: 'q-1', questionNumber: 1 }),
    });

    expect(events.some((e) => e.eventType === 'camera_permission_denied')).toBe(true);
    expect(warnings).toContain(HINDI_WARNINGS.cameraDenied);
    stop();
  });

  it('detects camera track disconnect and cleans up tracks on stop', async () => {
    const events: ProctoringEvent[] = [];
    const warnings: string[] = [];
    const fakeVideo = document.createElement('video');
    fakeVideo.play = vi.fn().mockResolvedValue(undefined);

    const stopTrack = vi.fn();
    const fakeTrack: Partial<MediaStreamTrack> & { onended?: (() => void) | null } = {
      readyState: 'live',
      stop: stopTrack,
      onended: null,
    };
    const fakeStream = {
      getVideoTracks: () => [fakeTrack as MediaStreamTrack],
      getTracks: () => [fakeTrack as MediaStreamTrack],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(fakeStream),
      },
    });

    const stop = await startOnDeviceFaceMonitor(fakeVideo, 'att-disc', 'stu-1', {
      onEvent: (e) => events.push(e),
      onWarning: (msg) => warnings.push(msg),
      getQuestionSnapshot: () => ({ examId: 'exam-1', questionId: 'q-2', questionNumber: 2 }),
    });

    fakeTrack.onended?.();
    expect(events.some((e) => e.eventType === 'camera_lost')).toBe(true);
    expect(warnings).toContain(HINDI_WARNINGS.cameraLost);

    stop();
    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(fakeVideo.srcObject).toBeNull();
  });

  it('detects no_face (after consecutive filter) and multiple_faces with MediaPipe FaceDetector', async () => {
    vi.useFakeTimers();
    const events: ProctoringEvent[] = [];
    const warnings: string[] = [];
    const fakeVideo = {
      srcObject: null,
      play: vi.fn().mockResolvedValue(undefined),
      readyState: 4,
    } as unknown as HTMLVideoElement;

    const fakeTrack: Partial<MediaStreamTrack> = {
      readyState: 'live',
      stop: vi.fn(),
    };
    const fakeStream = {
      getVideoTracks: () => [fakeTrack as MediaStreamTrack],
      getTracks: () => [fakeTrack as MediaStreamTrack],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fakeStream) },
    });

    const stop = await startOnDeviceFaceMonitor(fakeVideo, 'att-mp', 'stu-1', {
      onEvent: (e) => events.push(e),
      onWarning: (msg) => warnings.push(msg),
      getQuestionSnapshot: () => ({ examId: 'exam-1', questionId: 'q-9', questionNumber: 9 }),
      config: { faceCheckIntervalMs: 1000, consecutiveFramesForNoFace: 2 },
    });

    // 1st empty frame -> filtered out (no false positive yet)
    mockDetectForVideo.mockReturnValue({ detections: [] });
    await vi.advanceTimersByTimeAsync(1000);
    expect(mockDetectForVideo).toHaveBeenCalledTimes(1);
    expect(events.some((e) => e.eventType === 'no_face')).toBe(false);

    // 2nd consecutive empty frame -> triggers no_face on Q9
    await vi.advanceTimersByTimeAsync(1000);
    expect(mockDetectForVideo).toHaveBeenCalledTimes(2);
    expect(events.some((e) => e.eventType === 'no_face' && e.questionNumber === 9)).toBe(true);
    expect(warnings).toContain(HINDI_WARNINGS.noFace);

    // Multiple faces -> triggers multiple_faces with detectionConfidence
    mockDetectForVideo.mockReturnValue({
      detections: [
        { categories: [{ score: 0.92 }] },
        { categories: [{ score: 0.85 }] },
      ],
    });
    await vi.advanceTimersByTimeAsync(1000);
    const multi = events.find((e) => e.eventType === 'multiple_faces');
    expect(multi).toBeDefined();
    expect(multi?.detectionConfidence).toBe(0.92);
    expect(warnings).toContain(HINDI_WARNINGS.multipleFaces);

    stop();
  });

  it('deduplicates events in ProctoringEventBatcher and persists offline queue safely', async () => {
    const sentBatches: ProctoringEvent[][] = [];
    const batcher = new ProctoringEventBatcher(
      'att-batch',
      async (batch) => {
        sentBatches.push(batch);
        return true;
      },
      0
    );

    const ev = createProctoringEvent('att-batch', 'stu-1', 'tab_switch', undefined, {
      clientEventId: 'cid-1',
      questionNumber: 5,
    });
    batcher.enqueue(ev);
    batcher.enqueue({ ...ev, durationSeconds: 12 }); // Same clientEventId updates in place, no duplicate
    expect(batcher.getPendingCount()).toBe(1);

    await batcher.flush();
    expect(sentBatches).toHaveLength(1);
    expect(sentBatches[0][0].durationSeconds).toBe(12);
    expect(batcher.getPendingCount()).toBe(0);

    // Re-enqueuing already sent clientEventId is ignored
    batcher.enqueue(ev);
    expect(batcher.getPendingCount()).toBe(0);
    batcher.dispose();
  });

  it('builds Admin Integrity Report (Question-wise, Timeline, 3-tier Interpretation without Cheater label) and Student Summary', () => {
    const events: ProctoringEvent[] = [
      createProctoringEvent('att-r', 'stu-1', 'tab_switch', undefined, {
        questionNumber: 4,
        durationSeconds: 20,
        warningShown: true,
        warningCount: 1,
      }),
      createProctoringEvent('att-r', 'stu-1', 'tab_switch', undefined, {
        questionNumber: 4,
        durationSeconds: 15,
        warningShown: true,
        warningCount: 2,
      }),
      createProctoringEvent('att-r', 'stu-1', 'no_face', undefined, {
        questionNumber: 9,
        durationSeconds: 8,
        warningShown: true,
        warningCount: 3,
      }),
      createProctoringEvent('att-r', 'stu-1', 'fullscreen_exit', undefined, {
        questionNumber: 14,
        warningShown: true,
        warningCount: 4,
      }),
    ];

    const report = buildAdminIntegrityReport(events, new Date().toISOString());
    expect(report.summary.tabSwitches).toBe(2);
    expect(report.summary.faceMissingWarnings).toBe(1);
    expect(report.summary.fullscreenExits).toBe(1);
    expect(report.summary.totalWarnings).toBe(4);
    expect(report.summary.totalBackgroundDurationSeconds).toBe(35);

    const q4 = report.questionBreakdown.find((q) => q.questionNumber === 4);
    expect(q4?.tabSwitches).toBe(2);
    expect(q4?.totalHiddenDurationSeconds).toBe(35);
    expect(q4?.warningsShown).toBe(2);

    expect(report.interpretation).toBe('Some unusual activity recorded.');

    const studentSummary = buildStudentProctoringSummary(events);
    expect(studentSummary.warningCount).toBe(4);
    expect(studentSummary.tabAndWindowInterruptions).toBe(2);
    expect(studentSummary.fullscreenExits).toBe(1);

    const mockAttempt: ExamAttemptRecord = {
      id: 'att-r',
      examId: 'exam-1',
      examTitle: 'Test 1',
      mode: 'full_combined',
      studentId: 'stu-1',
      startedAt: new Date().toISOString(),
      serverDeadlineAt: new Date(Date.now() + 3600_000).toISOString(),
      submittedAt: new Date().toISOString(),
      status: 'submitted',
      proctoringConsentAt: new Date().toISOString(),
      responses: {},
      timeLogs: {},
      proctoringEvents: events,
      obtainedMarks: 10,
      totalMarks: 20,
      correctCount: 5,
      incorrectCount: 0,
      unattemptedCount: 5,
      accuracyPct: 100,
      activeTimeSeconds: 600,
    };

    render(
      React.createElement(
        HashRouter,
        null,
        React.createElement(ProctoringIntegrityReport, {
          attempt: mockAttempt,
          defaultExpanded: true,
        })
      )
    );
    expect(screen.getByText(/Question 04/i)).toBeInTheDocument();
    expect(screen.getByText(/Final Admin Interpretation/i)).toBeInTheDocument();
    expect(screen.queryByText(/Cheater/i)).toBeNull();
  });

  it('keeps exam scoring completely unchanged regardless of proctoring warnings', () => {
    const qs: ExamQuestion[] = [
      {
        id: 'q1',
        paperType: 'paper_1',
        unitNumber: 1,
        unitTitleHi: 'Unit 1',
        questionNumber: 1,
        questionType: 'mcq',
        questionTextHi: 'Q1',
        options: [
          { label: 'A', textHi: 'A' },
          { label: 'B', textHi: 'B' },
          { label: 'C', textHi: 'C' },
          { label: 'D', textHi: 'D' },
        ],
        correctOption: 'A',
        explanationHi: 'Exp',
        sourcePage: 1,
        isAdminApproved: true,
        isPublished: true,
      },
    ];
    const score = computeExamScore(
      qs,
      { q1: { questionId: 'q1', selectedOption: 'A', status: 'answered' } },
      { q1: { questionId: 'q1', firstOpenedAt: null, activeSeconds: 10, modificationCount: 0, lastUpdatedAt: '' } },
      2,
      0
    );
    expect(score.obtainedMarks).toBe(2);
    expect(score.correctCount).toBe(1);
  });

  it('enforces RLS ownership, server validation, and idempotent batching in 013_proctoring_question_analytics.sql', () => {
    expect(proctoringMigrationSql).toContain('guard_proctoring_event_insert');
    expect(proctoringMigrationSql).toContain('v_attempt.student_id <> auth.uid()');
    expect(proctoringMigrationSql).toContain('reviewed_by IS NULL');
    expect(proctoringMigrationSql).toContain('review_note IS NULL');
    expect(proctoringMigrationSql).toContain('CREATE OR REPLACE FUNCTION public.log_proctoring_events_batch');
    expect(proctoringMigrationSql).toContain('ON CONFLICT (attempt_id, client_event_id)');
    expect(proctoringMigrationSql).toContain('REVOKE ALL ON FUNCTION public.log_proctoring_events_batch(JSONB) FROM PUBLIC');
    expect(proctoringMigrationSql).toContain('REVOKE ALL ON FUNCTION public.cleanup_expired_proctoring_events(INTEGER) FROM PUBLIC');
  });
});
