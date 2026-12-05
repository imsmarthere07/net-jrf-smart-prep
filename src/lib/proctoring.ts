import {
  AdminInterpretationCategory,
  ProctoringEvent,
  ProctoringEventType,
  ProctoringWarningEntry,
  RiskLevel,
} from '../types';

export interface QuestionSnapshot {
  examId?: string;
  questionId: string | null;
  questionNumber: number | null;
}

export interface ProctoringConfig {
  faceConfidenceThreshold: number;
  phoneConfidenceThreshold: number;
  faceCheckIntervalMs: number;
  phoneCheckIntervalMs: number;
  consecutiveFramesForNoFace: number;
  repeatedMissingWindowMs: number;
  repeatedMissingThreshold: number;
  headPoseConsecutiveThreshold: number;
  headYawRatioThreshold: number;
  warningCooldownMs: number;
  repeatedActivityWarningThreshold: number;
  batchFlushIntervalMs: number;
  enablePhoneDetection: boolean;
}

export const DEFAULT_PROCTORING_CONFIG: ProctoringConfig = {
  faceConfidenceThreshold: 0.55,
  phoneConfidenceThreshold: 0.6,
  faceCheckIntervalMs: 3500,
  phoneCheckIntervalMs: 7000,
  consecutiveFramesForNoFace: 2,
  repeatedMissingWindowMs: 120_000,
  repeatedMissingThreshold: 3,
  headPoseConsecutiveThreshold: 2,
  headYawRatioThreshold: 0.34,
  warningCooldownMs: 15_000,
  repeatedActivityWarningThreshold: 5,
  batchFlushIntervalMs: 10_000,
  enablePhoneDetection: true,
};

export interface ProctoringCallbacks {
  onEvent: (event: ProctoringEvent) => void;
  onEventUpdated?: (event: ProctoringEvent) => void;
  onWarning: (message: string, entry?: ProctoringWarningEntry) => void;
  getQuestionSnapshot?: () => QuestionSnapshot;
  getExamId?: () => string | undefined;
  config?: Partial<ProctoringConfig>;
}

export const PROCTORING_LIMITATIONS_TEXT_HI =
  'महत्वपूर्ण तकनीकी एवं नैतिक सीमाएँ: मोबाइल या डेस्कटॉप वेब ब्राउज़र ऑपरेटिंग सिस्टम के बाहर के ऐप स्विच को पूर्णतः नहीं देख सकता। यह प्रणाली कोई भी वीडियो या ऑडियो गुप्त रूप से रिकॉर्ड या अपलोड नहीं करती है। कैमरा और ऑडियो गतिविधि विश्लेषण केवल आपके डिवाइस पर (On-device) होता है। निगरानी डेटा केवल परीक्षा अखंडता समीक्षा के लिए 30 दिनों तक सुरक्षित रखा जाता है और कभी भी स्वतः अंक नहीं काटता या परीक्षा बंद नहीं करता।';

export const PROCTORING_CONSENT_TEXT_EN =
  'Transparent Monitoring Policy (Warning-Only): Browser visibility, window focus/blur, tab-switch, fullscreen-exit, connectivity, and optional on-device camera face-presence / microphone audio-activity signals are logged as metadata for authorized administrator review (retained 30 days). No continuous video or audio is recorded or uploaded. Warnings never auto-submit, stop, pause, or deduct marks.';

export const HINDI_WARNINGS = {
  tabSwitch:
    '⚠️ चेतावनी: आपने परीक्षा के दौरान दूसरी टैब खोली है। कृपया परीक्षा पर ध्यान केंद्रित करें।',
  browserBackground:
    '⚠️ आपका परीक्षा पेज बैकग्राउंड में चला गया है। कृपया परीक्षा विंडो पर वापस आएँ।',
  windowBlur:
    '⚠️ आपका ब्राउज़र विंडो फोकस में नहीं है। कृपया परीक्षा स्क्रीन पर वापस आएँ।',
  fullscreenExit:
    '⚠️ आपने फुलस्क्रीन मोड छोड़ दिया है। कृपया दोबारा फुलस्क्रीन में आएँ।',
  noFace:
    '⚠️ आपका चेहरा कैमरे में दिखाई नहीं दे रहा है। कृपया कैमरे के सामने रहें।',
  multipleFaces:
    '⚠️ कैमरे में एक से अधिक चेहरे दिखाई दे रहे हैं। कृपया परीक्षा अकेले दें।',
  repeatedSuspicious:
    '⚠️ अंतिम रिमाइंडर: परीक्षा के दौरान असामान्य गतिविधियाँ रिकॉर्ड की गई हैं। कृपया परीक्षा के नियमों का पालन करें।',
  headPoseChange:
    '⚠️ कृपया स्क्रीन की ओर ध्यान केंद्रित रखें। बार-बार सिर की दिशा बदलना रिकॉर्ड किया गया है।',
  possiblePhone:
    '⚠️ कैमरे के फ्रेम में संभावित मोबाइल फ़ोन जैसी वस्तु दिखाई दी है। कृपया परीक्षा नियमों का पालन करें।',
  cameraLost:
    '⚠️ कैमरा स्ट्रीम बाधित हो गई है। आपकी परीक्षा जारी रहेगी, कृपया कैमरा कनेक्शन जांचें।',
  cameraDenied:
    '⚠️ कैमरा अनुमति अस्वीकृत है। आपकी परीक्षा बिना कैमरे के सामान्य रूप से जारी रहेगी।',
  duplicateSession:
    '⚠️ चेतावनी: इसी परीक्षा का एक अन्य सत्र/टैब खुला हुआ प्रतीत होता है। कृपया केवल एक ही टैब में परीक्षा दें।',
  networkOffline:
    '⚠️ इंटरनेट कनेक्शन अस्थायी रूप से बाधित है। आपके उत्तर और घटनाएँ सुरक्षित सहेजी जा रही हैं।',
} as const;

export const EVENT_TYPE_LABELS_HI: Record<ProctoringEventType, string> = {
  visibility_hidden: 'पेज छिपा (Visibility Hidden)',
  tab_switch: 'टैब स्विच (Tab Switch)',
  browser_background: 'ब्राउज़र बैकग्राउंड / मिनिमाइज़',
  window_blur: 'विंडो फोकस छूटा (Window Blur)',
  window_focus: 'विंडो फोकस वापस (Window Focus)',
  fullscreen_enter: 'फुलस्क्रीन प्रारंभ',
  fullscreen_exit: 'फुलस्क्रीन से बाहर',
  camera_lost: 'कैमरा कनेक्शन बाधित',
  camera_permission_denied: 'कैमरा अनुमति अस्वीकृत',
  no_face: 'चेहरा दिखाई नहीं दिया',
  face_left_frame: 'चेहरा फ्रेम से बाहर गया',
  face_repeatedly_missing: 'चेहरा बार-बार अनुपस्थित',
  multiple_faces: 'एक से अधिक चेहरे',
  head_pose_change: 'सिर की दिशा में बार-बार बदलाव',
  possible_phone_detected: 'संभावित मोबाइल फ़ोन दृश्यता',
  audio_activity: 'आसपास ध्वनि गतिविधि',
  mic_unavailable: 'माइक्रोफ़ोन अनुपलब्ध',
  network_offline: 'नेटवर्क ऑफ़लाइन',
  network_restored: 'नेटवर्क बहाल',
  page_reload: 'पेज रीलोड',
  page_navigation: 'पेज नेविगेशन / बाहर जाना',
  page_restored: 'बैकग्राउंड से वापसी',
  duplicate_session_detected: 'डुप्लिकेट परीक्षा सत्र',
};

export interface CreateProctoringEventOptions {
  examId?: string;
  currentQuestionId?: string | null;
  questionNumber?: number | null;
  endedAt?: string | null;
  durationSeconds?: number | null;
  warningShown?: boolean;
  warningCount?: number;
  detectionConfidence?: number | null;
  eventMetadata?: Record<string, unknown>;
  clientEventId?: string;
}

export function createProctoringEvent(
  attemptId: string,
  studentId: string,
  eventType: ProctoringEventType,
  details?: Record<string, unknown>,
  options?: CreateProctoringEventOptions
): ProctoringEvent {
  const nowIso = new Date().toISOString();
  const id = `proc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const metadata = { ...(details || {}), ...(options?.eventMetadata || {}) };
  return {
    id,
    clientEventId: options?.clientEventId || id,
    attemptId,
    studentId,
    examId: options?.examId,
    currentQuestionId: options?.currentQuestionId ?? null,
    questionNumber: options?.questionNumber ?? null,
    eventType,
    eventTimestamp: nowIso,
    endedAt: options?.endedAt ?? null,
    durationSeconds: options?.durationSeconds ?? null,
    warningShown: options?.warningShown ?? false,
    warningCount: options?.warningCount ?? 0,
    detectionConfidence: options?.detectionConfidence ?? null,
    eventMetadata: metadata,
    details: metadata,
    createdAt: nowIso,
  };
}

export class ProctoringWarningTracker {
  private lastWarnedByCategory = new Map<string, number>();
  private lastRepeatedReminderAt = 0;
  private totalWarnings = 0;
  private history: ProctoringWarningEntry[] = [];
  private cooldownMs: number;
  private repeatedThreshold: number;

  constructor(cooldownMs = DEFAULT_PROCTORING_CONFIG.warningCooldownMs, repeatedThreshold = DEFAULT_PROCTORING_CONFIG.repeatedActivityWarningThreshold) {
    this.cooldownMs = cooldownMs;
    this.repeatedThreshold = repeatedThreshold;
  }

  public tryWarn(
    category: string,
    eventType: ProctoringEventType,
    message: string,
    questionNumber?: number | null,
    nowMs = Date.now()
  ): { shown: boolean; warningCount: number; entry?: ProctoringWarningEntry; escalatedMessage?: string } {
    const prev = this.lastWarnedByCategory.get(category) ?? 0;
    if (nowMs - prev < this.cooldownMs) {
      return { shown: false, warningCount: this.totalWarnings };
    }
    this.lastWarnedByCategory.set(category, nowMs);
    this.totalWarnings += 1;
    const entry: ProctoringWarningEntry = {
      id: `warn-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      eventType,
      message,
      questionNumber: questionNumber ?? null,
      timestamp: new Date(nowMs).toISOString(),
    };
    this.history.push(entry);

    let escalatedMessage: string | undefined;
    if (
      this.totalWarnings >= this.repeatedThreshold &&
      nowMs - this.lastRepeatedReminderAt >= this.cooldownMs * 2
    ) {
      this.lastRepeatedReminderAt = nowMs;
      escalatedMessage = HINDI_WARNINGS.repeatedSuspicious;
    }

    return {
      shown: true,
      warningCount: this.totalWarnings,
      entry,
      escalatedMessage,
    };
  }

  public getTotalWarnings(): number {
    return this.totalWarnings;
  }

  public getHistory(): ProctoringWarningEntry[] {
    return [...this.history];
  }
}

export class ProctoringEventBatcher {
  private queue: ProctoringEvent[] = [];
  private sentIds = new Set<string>();
  private storageKey: string;
  private flushTimer: number | null = null;
  private flushing = false;
  private sender: (events: ProctoringEvent[]) => Promise<boolean>;

  constructor(
    attemptId: string,
    sender: (events: ProctoringEvent[]) => Promise<boolean>,
    flushIntervalMs = DEFAULT_PROCTORING_CONFIG.batchFlushIntervalMs
  ) {
    this.storageKey = `net_jrf_proctoring_queue_${attemptId}`;
    this.sender = sender;
    this.restoreFromStorage();
    if (typeof window !== 'undefined' && flushIntervalMs > 0) {
      this.flushTimer = window.setInterval(() => {
        void this.flush();
      }, flushIntervalMs);
    }
  }

  private restoreFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as ProctoringEvent[];
        if (Array.isArray(parsed)) {
          for (const ev of parsed) {
            const cid = ev.clientEventId || ev.id;
            if (!this.sentIds.has(cid)) {
              this.queue.push(ev);
            }
          }
        }
      }
    } catch {
      // Ignore corrupt local queue
    }
  }

  private persistQueue() {
    if (typeof localStorage === 'undefined') return;
    try {
      if (this.queue.length === 0) {
        localStorage.removeItem(this.storageKey);
      } else {
        localStorage.setItem(this.storageKey, JSON.stringify(this.queue.slice(-200)));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public enqueue(event: ProctoringEvent) {
    const cid = event.clientEventId || event.id;
    if (this.sentIds.has(cid)) return;
    const existingIdx = this.queue.findIndex((e) => (e.clientEventId || e.id) === cid);
    if (existingIdx >= 0) {
      this.queue[existingIdx] = event;
    } else {
      this.queue.push(event);
    }
    this.persistQueue();
  }

  public async flush(): Promise<void> {
    if (this.flushing || this.queue.length === 0) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.flushing = true;
    const batch = [...this.queue];
    try {
      const ok = await this.sender(batch);
      if (ok) {
        for (const ev of batch) {
          this.sentIds.add(ev.clientEventId || ev.id);
        }
        const batchIds = new Set(batch.map((e) => e.clientEventId || e.id));
        this.queue = this.queue.filter((e) => !batchIds.has(e.clientEventId || e.id));
        this.persistQueue();
      }
    } finally {
      this.flushing = false;
    }
  }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public dispose() {
    if (this.flushTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }
}

export function computeRiskLevel(events: ProctoringEvent[]): RiskLevel {
  const suspicious = events.filter((e) =>
    [
      'visibility_hidden',
      'tab_switch',
      'browser_background',
      'window_blur',
      'fullscreen_exit',
      'camera_lost',
      'no_face',
      'face_left_frame',
      'face_repeatedly_missing',
      'multiple_faces',
      'head_pose_change',
      'possible_phone_detected',
      'audio_activity',
      'duplicate_session_detected',
    ].includes(e.eventType)
  );
  const hasMultipleFaces = events.some((e) => e.eventType === 'multiple_faces');
  const hasPhone = events.some((e) => e.eventType === 'possible_phone_detected');
  const hasRepeatedMissing = events.some((e) => e.eventType === 'face_repeatedly_missing');
  if (hasMultipleFaces || hasPhone || hasRepeatedMissing || suspicious.length >= 5) {
    return 'High Suspicion';
  }
  if (suspicious.length >= 2) return 'Needs Review';
  return 'Normal';
}

export function summarizeProctoringEvents(events: ProctoringEvent[]) {
  const count = (types: ProctoringEventType[]) =>
    events.filter((e) => types.includes(e.eventType)).length;

  const totalBackgroundDurationSeconds = events
    .filter((e) =>
      ['visibility_hidden', 'tab_switch', 'browser_background', 'window_blur'].includes(e.eventType)
    )
    .reduce((sum, e) => sum + Math.max(0, e.durationSeconds || 0), 0);

  const totalWarnings = events.filter((e) => e.warningShown).length;

  return {
    totalEvents: events.length,
    tabSwitches: count(['tab_switch']),
    backgroundEvents: count(['visibility_hidden', 'browser_background']),
    inactivityEvents: count(['visibility_hidden', 'browser_background', 'window_blur']),
    windowFocusLosses: count(['window_blur']),
    fullscreenExits: count(['fullscreen_exit']),
    cameraInterruptions: count(['camera_lost', 'camera_permission_denied']),
    faceEvents: count(['no_face', 'face_left_frame', 'face_repeatedly_missing', 'multiple_faces']),
    faceMissingWarnings: count(['no_face', 'face_left_frame', 'face_repeatedly_missing']),
    multipleFaceWarnings: count(['multiple_faces']),
    headPoseEvents: count(['head_pose_change']),
    phoneEvents: count(['possible_phone_detected']),
    audioEvents: count(['audio_activity']),
    networkEvents: count(['network_offline', 'network_restored']),
    duplicateSessions: count(['duplicate_session_detected']),
    totalWarnings,
    totalBackgroundDurationSeconds,
  };
}

export interface QuestionProctoringBreakdownItem {
  questionNumber: number;
  questionId: string | null;
  totalEvents: number;
  tabSwitches: number;
  backgroundEvents: number;
  windowFocusLosses: number;
  fullscreenExits: number;
  faceMissing: number;
  multipleFaces: number;
  headPoseChanges: number;
  possiblePhone: number;
  cameraInterruptions: number;
  totalHiddenDurationSeconds: number;
  warningsShown: number;
}

export interface AdminProctoringIntegrityReport {
  summary: ReturnType<typeof summarizeProctoringEvents>;
  questionBreakdown: QuestionProctoringBreakdownItem[];
  timeline: Array<{
    id: string;
    timestamp: string;
    eventType: ProctoringEventType;
    labelHi: string;
    questionNumber: number | null;
    durationSeconds: number | null;
    warningShown: boolean;
    detectionConfidence: number | null;
  }>;
  analytics: {
    eventsPerQuestion: Array<{ question: string; events: number; durationSeconds: number }>;
    eventsOverTime: Array<{ minute: string; events: number }>;
    repeatedPatterns: string[];
    warningFrequency: number;
    backgroundDurationSeconds: number;
    unusualQuestions: number[];
  };
  interpretation: AdminInterpretationCategory;
  interpretationNote: string;
}

export function buildAdminIntegrityReport(
  events: ProctoringEvent[],
  examStartedAt?: string
): AdminProctoringIntegrityReport {
  const summary = summarizeProctoringEvents(events);
  const sorted = [...events].sort(
    (a, b) =>
      new Date(a.eventTimestamp || a.createdAt).getTime() -
      new Date(b.eventTimestamp || b.createdAt).getTime()
  );

  // Question-wise aggregation (preserving original questionNumber at event start)
  const qMap = new Map<number, QuestionProctoringBreakdownItem>();
  for (const ev of sorted) {
    const qNum = typeof ev.questionNumber === 'number' ? ev.questionNumber : 0;
    const item = qMap.get(qNum) || {
      questionNumber: qNum,
      questionId: ev.currentQuestionId ?? null,
      totalEvents: 0,
      tabSwitches: 0,
      backgroundEvents: 0,
      windowFocusLosses: 0,
      fullscreenExits: 0,
      faceMissing: 0,
      multipleFaces: 0,
      headPoseChanges: 0,
      possiblePhone: 0,
      cameraInterruptions: 0,
      totalHiddenDurationSeconds: 0,
      warningsShown: 0,
    };
    item.totalEvents += 1;
    if (ev.warningShown) item.warningsShown += 1;
    if (ev.eventType === 'tab_switch') item.tabSwitches += 1;
    if (ev.eventType === 'visibility_hidden' || ev.eventType === 'browser_background') {
      item.backgroundEvents += 1;
    }
    if (ev.eventType === 'window_blur') item.windowFocusLosses += 1;
    if (ev.eventType === 'fullscreen_exit') item.fullscreenExits += 1;
    if (
      ev.eventType === 'no_face' ||
      ev.eventType === 'face_left_frame' ||
      ev.eventType === 'face_repeatedly_missing'
    ) {
      item.faceMissing += 1;
    }
    if (ev.eventType === 'multiple_faces') item.multipleFaces += 1;
    if (ev.eventType === 'head_pose_change') item.headPoseChanges += 1;
    if (ev.eventType === 'possible_phone_detected') item.possiblePhone += 1;
    if (ev.eventType === 'camera_lost' || ev.eventType === 'camera_permission_denied') {
      item.cameraInterruptions += 1;
    }
    if (
      ['visibility_hidden', 'tab_switch', 'browser_background', 'window_blur', 'no_face', 'face_left_frame'].includes(
        ev.eventType
      )
    ) {
      item.totalHiddenDurationSeconds += Math.max(0, ev.durationSeconds || 0);
    }
    qMap.set(qNum, item);
  }

  const questionBreakdown = Array.from(qMap.values()).sort(
    (a, b) => a.questionNumber - b.questionNumber
  );

  const timeline = sorted.map((ev) => ({
    id: ev.id,
    timestamp: ev.eventTimestamp || ev.createdAt,
    eventType: ev.eventType,
    labelHi: EVENT_TYPE_LABELS_HI[ev.eventType] || ev.eventType,
    questionNumber: ev.questionNumber ?? null,
    durationSeconds: ev.durationSeconds ?? null,
    warningShown: Boolean(ev.warningShown),
    detectionConfidence: ev.detectionConfidence ?? null,
  }));

  const eventsPerQuestion = questionBreakdown
    .filter((q) => q.questionNumber > 0)
    .map((q) => ({
      question: `Q${String(q.questionNumber).padStart(2, '0')}`,
      events: q.totalEvents,
      durationSeconds: q.totalHiddenDurationSeconds,
    }));

  const startMs = examStartedAt
    ? new Date(examStartedAt).getTime()
    : sorted[0]
    ? new Date(sorted[0].eventTimestamp || sorted[0].createdAt).getTime()
    : Date.now();
  const minuteBuckets = new Map<number, number>();
  for (const ev of sorted) {
    const t = new Date(ev.eventTimestamp || ev.createdAt).getTime();
    const min = Math.max(0, Math.floor((t - startMs) / 60_000));
    minuteBuckets.set(min, (minuteBuckets.get(min) || 0) + 1);
  }
  const eventsOverTime = Array.from(minuteBuckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([m, count]) => ({ minute: `${m}m`, events: count }));

  const repeatedPatterns: string[] = [];
  if (summary.tabSwitches >= 2) {
    repeatedPatterns.push(`Repeated tab switches observed (${summary.tabSwitches} times)`);
  }
  if (summary.faceMissingWarnings >= 2) {
    repeatedPatterns.push(`Repeated face-missing events observed (${summary.faceMissingWarnings} times)`);
  }
  if (summary.multipleFaceWarnings >= 1) {
    repeatedPatterns.push(`Multiple faces detected in frame (${summary.multipleFaceWarnings} times)`);
  }
  if (summary.fullscreenExits >= 2) {
    repeatedPatterns.push(`Repeated fullscreen exits (${summary.fullscreenExits} times)`);
  }
  if (summary.phoneEvents >= 1) {
    repeatedPatterns.push(`Possible mobile phone object signal (${summary.phoneEvents} times)`);
  }
  if (summary.duplicateSessions >= 1) {
    repeatedPatterns.push(`Duplicate exam session tab detected (${summary.duplicateSessions} times)`);
  }

  const unusualQuestions = questionBreakdown
    .filter((q) => q.questionNumber > 0 && (q.totalEvents >= 2 || q.multipleFaces > 0 || q.possiblePhone > 0))
    .map((q) => q.questionNumber);

  const significantCount =
    summary.tabSwitches +
    summary.backgroundEvents +
    summary.windowFocusLosses +
    summary.fullscreenExits +
    summary.faceMissingWarnings +
    summary.multipleFaceWarnings +
    summary.phoneEvents +
    summary.headPoseEvents +
    summary.duplicateSessions;

  let interpretation: AdminInterpretationCategory = 'No unusual activity recorded.';
  let interpretationNote =
    'Recorded browser and optional on-device signals stayed within normal exam expectations.';

  if (
    summary.multipleFaceWarnings > 0 ||
    summary.phoneEvents > 0 ||
    significantCount >= 5 ||
    summary.totalBackgroundDurationSeconds >= 45
  ) {
    interpretation = 'Repeated unusual activity — manual review suggested.';
    interpretationNote =
      'Multiple signals were recorded by browser/on-device detectors. These are technical observations for human review, not proof of misconduct.';
  } else if (significantCount >= 1) {
    interpretation = 'Some unusual activity recorded.';
    interpretationNote =
      'Isolated browser focus, fullscreen, or camera-presence signals were recorded (could reflect accidental notifications or brief distractions).';
  }

  return {
    summary,
    questionBreakdown,
    timeline,
    analytics: {
      eventsPerQuestion,
      eventsOverTime,
      repeatedPatterns,
      warningFrequency: summary.totalWarnings,
      backgroundDurationSeconds: summary.totalBackgroundDurationSeconds,
      unusualQuestions,
    },
    interpretation,
    interpretationNote,
  };
}

export function buildStudentProctoringSummary(events: ProctoringEvent[]) {
  const s = summarizeProctoringEvents(events);
  return {
    warningCount: s.totalWarnings,
    tabAndWindowInterruptions: s.tabSwitches + s.backgroundEvents + s.windowFocusLosses,
    fullscreenExits: s.fullscreenExits,
    cameraNotices: s.faceEvents + s.cameraInterruptions,
    backgroundDurationSeconds: s.totalBackgroundDurationSeconds,
  };
}

function getSnapshot(callbacks: ProctoringCallbacks): QuestionSnapshot {
  return (
    callbacks.getQuestionSnapshot?.() ?? {
      examId: callbacks.getExamId?.(),
      questionId: null,
      questionNumber: null,
    }
  );
}

export function attachBrowserActivityListeners(
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): () => void {
  const cfg = { ...DEFAULT_PROCTORING_CONFIG, ...(callbacks.config || {}) };
  const warnings = new ProctoringWarningTracker(
    cfg.warningCooldownMs,
    cfg.repeatedActivityWarningThreshold
  );

  // Active episodes preserve the EXACT question snapshot at event start
  let hiddenEpisode: {
    event: ProctoringEvent;
    startedAtMs: number;
  } | null = null;
  let blurEpisode: {
    event: ProctoringEvent;
    startedAtMs: number;
  } | null = null;
  let lastHiddenAtMs = 0;

  const emitWithWarning = (
    eventType: ProctoringEventType,
    warnCategory: string,
    warnMsg: string | null,
    snap: QuestionSnapshot,
    details?: Record<string, unknown>
  ): ProctoringEvent => {
    let warningShown = false;
    let warningCount = warnings.getTotalWarnings();
    let warningEntry: ProctoringWarningEntry | undefined;

    if (warnMsg) {
      const res = warnings.tryWarn(warnCategory, eventType, warnMsg, snap.questionNumber);
      warningShown = res.shown;
      warningCount = res.warningCount;
      warningEntry = res.entry;
      if (res.shown) {
        callbacks.onWarning(warnMsg, warningEntry);
        if (res.escalatedMessage) {
          callbacks.onWarning(res.escalatedMessage);
        }
      }
    }

    const evt = createProctoringEvent(attemptId, studentId, eventType, details, {
      examId: snap.examId,
      currentQuestionId: snap.questionId,
      questionNumber: snap.questionNumber,
      warningShown,
      warningCount,
    });
    callbacks.onEvent(evt);
    return evt;
  };

  const closeEpisode = (
    episode: { event: ProctoringEvent; startedAtMs: number } | null
  ) => {
    if (!episode) return;
    const endedAt = new Date().toISOString();
    const durationSeconds = Math.max(0, Math.round((Date.now() - episode.startedAtMs) / 1000));
    const updated: ProctoringEvent = {
      ...episode.event,
      endedAt,
      durationSeconds,
    };
    if (callbacks.onEventUpdated) {
      callbacks.onEventUpdated(updated);
    } else {
      callbacks.onEvent(updated);
    }
  };

  const handleVisibility = () => {
    const snap = getSnapshot(callbacks);
    if (document.hidden) {
      lastHiddenAtMs = Date.now();
      const evt = emitWithWarning(
        'tab_switch',
        'tab_or_background',
        HINDI_WARNINGS.tabSwitch,
        snap,
        { visibilityState: document.visibilityState }
      );
      hiddenEpisode = { event: evt, startedAtMs: lastHiddenAtMs };
    } else if (hiddenEpisode) {
      closeEpisode(hiddenEpisode);
      hiddenEpisode = null;
      callbacks.onEvent(
        createProctoringEvent(attemptId, studentId, 'page_restored', undefined, {
          examId: snap.examId,
          currentQuestionId: snap.questionId,
          questionNumber: snap.questionNumber,
        })
      );
    }
  };

  const handleBlur = () => {
    const now = Date.now();
    // Debounce blur if visibilitychange just fired within 350ms
    if (now - lastHiddenAtMs < 350) return;
    if (blurEpisode) return;
    const snap = getSnapshot(callbacks);
    const evt = emitWithWarning(
      'window_blur',
      'window_blur',
      HINDI_WARNINGS.windowBlur,
      snap
    );
    blurEpisode = { event: evt, startedAtMs: now };
  };

  const handleFocus = () => {
    const snap = getSnapshot(callbacks);
    if (blurEpisode) {
      closeEpisode(blurEpisode);
      blurEpisode = null;
    }
    if (hiddenEpisode && !document.hidden) {
      closeEpisode(hiddenEpisode);
      hiddenEpisode = null;
    }
    callbacks.onEvent(
      createProctoringEvent(attemptId, studentId, 'window_focus', undefined, {
        examId: snap.examId,
        currentQuestionId: snap.questionId,
        questionNumber: snap.questionNumber,
      })
    );
  };

  const handleFullscreen = () => {
    const snap = getSnapshot(callbacks);
    if (!document.fullscreenElement) {
      emitWithWarning(
        'fullscreen_exit',
        'fullscreen_exit',
        HINDI_WARNINGS.fullscreenExit,
        snap
      );
    } else {
      callbacks.onEvent(
        createProctoringEvent(attemptId, studentId, 'fullscreen_enter', undefined, {
          examId: snap.examId,
          currentQuestionId: snap.questionId,
          questionNumber: snap.questionNumber,
        })
      );
    }
  };

  const handleOffline = () => {
    const snap = getSnapshot(callbacks);
    emitWithWarning(
      'network_offline',
      'network_offline',
      HINDI_WARNINGS.networkOffline,
      snap
    );
  };

  const handleOnline = () => {
    const snap = getSnapshot(callbacks);
    callbacks.onEvent(
      createProctoringEvent(attemptId, studentId, 'network_restored', undefined, {
        examId: snap.examId,
        currentQuestionId: snap.questionId,
        questionNumber: snap.questionNumber,
      })
    );
  };

  const handlePageHide = () => {
    const snap = getSnapshot(callbacks);
    if (hiddenEpisode) {
      closeEpisode(hiddenEpisode);
      hiddenEpisode = null;
    }
    if (blurEpisode) {
      closeEpisode(blurEpisode);
      blurEpisode = null;
    }
    callbacks.onEvent(
      createProctoringEvent(attemptId, studentId, 'page_navigation', undefined, {
        examId: snap.examId,
        currentQuestionId: snap.questionId,
        questionNumber: snap.questionNumber,
      })
    );
  };

  // Detect duplicate exam session in another tab via BroadcastChannel
  const tabId = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(`net_jrf_exam_${attemptId}`);
      channel.postMessage({ type: 'ping', tabId });
      channel.onmessage = (msg) => {
        if (msg.data?.tabId && msg.data.tabId !== tabId) {
          const snap = getSnapshot(callbacks);
          if (msg.data.type === 'ping') {
            channel?.postMessage({ type: 'pong', tabId });
          }
          emitWithWarning(
            'duplicate_session_detected',
            'duplicate_session',
            HINDI_WARNINGS.duplicateSession,
            snap,
            { otherTabId: msg.data.tabId }
          );
        }
      };
    } catch {
      channel = null;
    }
  }

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('focus', handleFocus);
  document.addEventListener('fullscreenchange', handleFullscreen);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    if (hiddenEpisode) closeEpisode(hiddenEpisode);
    if (blurEpisode) closeEpisode(blurEpisode);
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('fullscreenchange', handleFullscreen);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('pagehide', handlePageHide);
    channel?.close();
  };
}

export async function startOnDeviceFaceMonitor(
  videoEl: HTMLVideoElement,
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): Promise<() => void> {
  const cfg = { ...DEFAULT_PROCTORING_CONFIG, ...(callbacks.config || {}) };
  const warnings = new ProctoringWarningTracker(
    cfg.warningCooldownMs,
    cfg.repeatedActivityWarningThreshold
  );

  let stream: MediaStream | null = null;
  let faceTimer: number | null = null;
  let phoneTimer: number | null = null;
  let stopped = false;
  let hadFaceBefore = false;
  let consecutiveNoFace = 0;
  let consecutiveHeadTurn = 0;
  let missingTimestamps: number[] = [];
  let noFaceEpisode: { event: ProctoringEvent; startedAtMs: number } | null = null;

  type FaceDetectionResult = {
    detections: Array<{
      categories?: Array<{ score?: number }>;
      keypoints?: Array<{ x: number; y: number }>;
      boundingBox?: { originX: number; originY: number; width: number; height: number };
    }>;
  };
  type FaceDetectorHandle = {
    detectForVideo: (v: HTMLVideoElement, ts: number) => FaceDetectionResult;
    close?: () => void;
  };
  type ObjectDetectorHandle = {
    detectForVideo: (
      v: HTMLVideoElement,
      ts: number
    ) => { detections: Array<{ categories?: Array<{ categoryName?: string; score?: number }> }> };
    close?: () => void;
  };
  let faceDetector: FaceDetectorHandle | null = null;
  let objectDetector: ObjectDetectorHandle | null = null;

  const closeNoFaceEpisode = () => {
    if (!noFaceEpisode) return;
    const endedAt = new Date().toISOString();
    const durationSeconds = Math.max(0, Math.round((Date.now() - noFaceEpisode.startedAtMs) / 1000));
    const updated: ProctoringEvent = {
      ...noFaceEpisode.event,
      endedAt,
      durationSeconds,
    };
    if (callbacks.onEventUpdated) {
      callbacks.onEventUpdated(updated);
    } else {
      callbacks.onEvent(updated);
    }
    noFaceEpisode = null;
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 320, height: 240 },
      audio: false,
    });
    if (stopped) {
      stream.getTracks().forEach((t) => t.stop());
      return () => {};
    }
    videoEl.srcObject = stream;
    await videoEl.play();

    // Handle track ended (camera unplugged/disabled mid-exam)
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        if (stopped) return;
        const snap = getSnapshot(callbacks);
        const w = warnings.tryWarn('camera_lost', 'camera_lost', HINDI_WARNINGS.cameraLost, snap.questionNumber);
        if (w.shown) callbacks.onWarning(HINDI_WARNINGS.cameraLost, w.entry);
        callbacks.onEvent(
          createProctoringEvent(attemptId, studentId, 'camera_lost', undefined, {
            examId: snap.examId,
            currentQuestionId: snap.questionId,
            questionNumber: snap.questionNumber,
            warningShown: w.shown,
            warningCount: w.warningCount,
          })
        );
      };
    }

    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      faceDetector = (await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        },
        minDetectionConfidence: cfg.faceConfidenceThreshold,
        runningMode: 'VIDEO',
      })) as unknown as FaceDetectorHandle;

      if (cfg.enablePhoneDetection && vision.ObjectDetector) {
        try {
          objectDetector = (await vision.ObjectDetector.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite',
            },
            categoryAllowlist: ['cell phone'],
            scoreThreshold: cfg.phoneConfidenceThreshold,
            runningMode: 'VIDEO',
          })) as unknown as ObjectDetectorHandle;
        } catch {
          objectDetector = null;
        }
      }
    } catch {
      faceDetector = null;
      objectDetector = null;
    }

    faceTimer = window.setInterval(() => {
      if (stopped || !stream) return;
      const snap = getSnapshot(callbacks);
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') {
        const w = warnings.tryWarn('camera_lost', 'camera_lost', HINDI_WARNINGS.cameraLost, snap.questionNumber);
        if (w.shown) callbacks.onWarning(HINDI_WARNINGS.cameraLost, w.entry);
        callbacks.onEvent(
          createProctoringEvent(attemptId, studentId, 'camera_lost', undefined, {
            examId: snap.examId,
            currentQuestionId: snap.questionId,
            questionNumber: snap.questionNumber,
            warningShown: w.shown,
            warningCount: w.warningCount,
          })
        );
        return;
      }

      if (faceDetector && videoEl.readyState >= 2) {
        const res = faceDetector.detectForVideo(videoEl, performance.now());
        const validDetections = (res.detections || []).filter(
          (d) => (d.categories?.[0]?.score ?? 1) >= cfg.faceConfidenceThreshold
        );
        const count = validDetections.length;

        if (count === 0) {
          consecutiveNoFace += 1;
          consecutiveHeadTurn = 0;
          if (consecutiveNoFace >= cfg.consecutiveFramesForNoFace && !noFaceEpisode) {
            const nowMs = Date.now();
            missingTimestamps = missingTimestamps.filter(
              (t) => nowMs - t <= cfg.repeatedMissingWindowMs
            );
            missingTimestamps.push(nowMs);

            const evtType: ProctoringEventType = hadFaceBefore ? 'face_left_frame' : 'no_face';
            const w = warnings.tryWarn('no_face', evtType, HINDI_WARNINGS.noFace, snap.questionNumber);
            if (w.shown) callbacks.onWarning(HINDI_WARNINGS.noFace, w.entry);

            const evt = createProctoringEvent(
              attemptId,
              studentId,
              evtType,
              { consecutiveChecks: consecutiveNoFace },
              {
                examId: snap.examId,
                currentQuestionId: snap.questionId,
                questionNumber: snap.questionNumber,
                warningShown: w.shown,
                warningCount: w.warningCount,
              }
            );
            noFaceEpisode = { event: evt, startedAtMs: nowMs };
            callbacks.onEvent(evt);

            if (missingTimestamps.length >= cfg.repeatedMissingThreshold) {
              missingTimestamps = [];
              const rw = warnings.tryWarn(
                'face_repeatedly_missing',
                'face_repeatedly_missing',
                HINDI_WARNINGS.repeatedSuspicious,
                snap.questionNumber
              );
              if (rw.shown) callbacks.onWarning(HINDI_WARNINGS.repeatedSuspicious, rw.entry);
              callbacks.onEvent(
                createProctoringEvent(
                  attemptId,
                  studentId,
                  'face_repeatedly_missing',
                  { windowSeconds: Math.round(cfg.repeatedMissingWindowMs / 1000) },
                  {
                    examId: snap.examId,
                    currentQuestionId: snap.questionId,
                    questionNumber: snap.questionNumber,
                    warningShown: rw.shown,
                    warningCount: rw.warningCount,
                  }
                )
              );
            }
          }
        } else if (count > 1) {
          hadFaceBefore = true;
          consecutiveNoFace = 0;
          closeNoFaceEpisode();
          const maxScore = Math.max(...validDetections.map((d) => d.categories?.[0]?.score ?? 0.75));
          const w = warnings.tryWarn(
            'multiple_faces',
            'multiple_faces',
            HINDI_WARNINGS.multipleFaces,
            snap.questionNumber
          );
          if (w.shown) callbacks.onWarning(HINDI_WARNINGS.multipleFaces, w.entry);
          callbacks.onEvent(
            createProctoringEvent(
              attemptId,
              studentId,
              'multiple_faces',
              { faceCount: count },
              {
                examId: snap.examId,
                currentQuestionId: snap.questionId,
                questionNumber: snap.questionNumber,
                warningShown: w.shown,
                warningCount: w.warningCount,
                detectionConfidence: Number(maxScore.toFixed(3)),
              }
            )
          );
        } else {
          hadFaceBefore = true;
          consecutiveNoFace = 0;
          closeNoFaceEpisode();

          // Coarse head-direction check using BlazeFace 6 keypoints (rightEye[0], leftEye[1], noseTip[2])
          const face = validDetections[0];
          const kps = face.keypoints;
          if (kps && kps.length >= 3) {
            const eyeMidX = (kps[0].x + kps[1].x) / 2;
            const eyeDist = Math.max(0.02, Math.abs(kps[1].x - kps[0].x));
            const yawRatio = Math.abs(kps[2].x - eyeMidX) / eyeDist;
            if (yawRatio > cfg.headYawRatioThreshold) {
              consecutiveHeadTurn += 1;
              if (consecutiveHeadTurn >= cfg.headPoseConsecutiveThreshold) {
                consecutiveHeadTurn = 0;
                const conf = face.categories?.[0]?.score ?? 0.7;
                const w = warnings.tryWarn(
                  'head_pose_change',
                  'head_pose_change',
                  HINDI_WARNINGS.headPoseChange,
                  snap.questionNumber
                );
                if (w.shown) callbacks.onWarning(HINDI_WARNINGS.headPoseChange, w.entry);
                callbacks.onEvent(
                  createProctoringEvent(
                    attemptId,
                    studentId,
                    'head_pose_change',
                    { yawRatio: Number(yawRatio.toFixed(3)), note: 'Coarse 6-point facial landmark geometry' },
                    {
                      examId: snap.examId,
                      currentQuestionId: snap.questionId,
                      questionNumber: snap.questionNumber,
                      warningShown: w.shown,
                      warningCount: w.warningCount,
                      detectionConfidence: Number(conf.toFixed(3)),
                    }
                  )
                );
              }
            } else {
              consecutiveHeadTurn = 0;
            }
          }
        }
      }
    }, cfg.faceCheckIntervalMs);

    if (objectDetector) {
      phoneTimer = window.setInterval(() => {
        if (stopped || !objectDetector || videoEl.readyState < 2) return;
        const snap = getSnapshot(callbacks);
        const res = objectDetector.detectForVideo(videoEl, performance.now());
        const phone = (res.detections || []).find((d) =>
          d.categories?.some(
            (c) =>
              c.categoryName === 'cell phone' &&
              (c.score ?? 0) >= cfg.phoneConfidenceThreshold
          )
        );
        if (phone) {
          const score = phone.categories?.[0]?.score ?? cfg.phoneConfidenceThreshold;
          const w = warnings.tryWarn(
            'possible_phone_detected',
            'possible_phone_detected',
            HINDI_WARNINGS.possiblePhone,
            snap.questionNumber
          );
          if (w.shown) callbacks.onWarning(HINDI_WARNINGS.possiblePhone, w.entry);
          callbacks.onEvent(
            createProctoringEvent(
              attemptId,
              studentId,
              'possible_phone_detected',
              { label: 'cell phone' },
              {
                examId: snap.examId,
                currentQuestionId: snap.questionId,
                questionNumber: snap.questionNumber,
                warningShown: w.shown,
                warningCount: w.warningCount,
                detectionConfidence: Number(score.toFixed(3)),
              }
            )
          );
        }
      }, cfg.phoneCheckIntervalMs);
    }
  } catch (err) {
    const snap = getSnapshot(callbacks);
    const errName = err instanceof Error ? err.name : '';
    const isPermissionDenied =
      errName === 'NotAllowedError' || errName === 'PermissionDeniedError';
    const evtType: ProctoringEventType = isPermissionDenied
      ? 'camera_permission_denied'
      : 'camera_lost';
    const msg = isPermissionDenied ? HINDI_WARNINGS.cameraDenied : HINDI_WARNINGS.cameraLost;
    const w = warnings.tryWarn(evtType, evtType, msg, snap.questionNumber);
    if (w.shown) callbacks.onWarning(msg, w.entry);
    callbacks.onEvent(
      createProctoringEvent(
        attemptId,
        studentId,
        evtType,
        { errorName: errName || 'unknown' },
        {
          examId: snap.examId,
          currentQuestionId: snap.questionId,
          questionNumber: snap.questionNumber,
          warningShown: w.shown,
          warningCount: w.warningCount,
        }
      )
    );
  }

  return () => {
    stopped = true;
    closeNoFaceEpisode();
    if (faceTimer !== null) window.clearInterval(faceTimer);
    if (phoneTimer !== null) window.clearInterval(phoneTimer);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    videoEl.srcObject = null;
    try {
      faceDetector?.close?.();
      objectDetector?.close?.();
    } catch {
      // Ignore detector close errors
    }
  };
}

export async function startOnDeviceAudioMonitor(
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): Promise<() => void> {
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let timer: number | null = null;
  let stopped = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    let lastAlertAt = 0;

    timer = window.setInterval(() => {
      if (stopped) return;
      analyser.getByteTimeDomainData(dataArray);
      let sumSquares = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const norm = (dataArray[i] - 128) / 128;
        sumSquares += norm * norm;
      }
      const rms = Math.sqrt(sumSquares / dataArray.length);
      const now = Date.now();
      if (rms > 0.12 && now - lastAlertAt > 15000) {
        lastAlertAt = now;
        const snap = getSnapshot(callbacks);
        callbacks.onEvent(
          createProctoringEvent(
            attemptId,
            studentId,
            'audio_activity',
            { note: 'Possible ambient audio activity detected on-device (not speech recognition)' },
            {
              examId: snap.examId,
              currentQuestionId: snap.questionId,
              questionNumber: snap.questionNumber,
              warningShown: true,
            }
          )
        );
        callbacks.onWarning(
          '⚠️ आसपास ध्वनि गतिविधि दर्ज की गई है। कृपया शांत वातावरण में परीक्षा दें।'
        );
      }
    }, 2000);
  } catch {
    const snap = getSnapshot(callbacks);
    callbacks.onEvent(
      createProctoringEvent(attemptId, studentId, 'mic_unavailable', undefined, {
        examId: snap.examId,
        currentQuestionId: snap.questionId,
        questionNumber: snap.questionNumber,
      })
    );
  }

  return () => {
    stopped = true;
    if (timer !== null) window.clearInterval(timer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (audioCtx) void audioCtx.close().catch(() => {});
  };
}
