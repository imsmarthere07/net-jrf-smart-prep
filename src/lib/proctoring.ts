import { ProctoringEvent, ProctoringEventType, RiskLevel } from '../types';

export interface ProctoringCallbacks {
  onEvent: (event: ProctoringEvent) => void;
  onWarning: (message: string) => void;
}

export const PROCTORING_LIMITATIONS_TEXT_HI =
  'महत्वपूर्ण तकनीकी एवं नैतिक सीमाएँ: मोबाइल या डेस्कटॉप वेब ब्राउज़र ऑपरेटिंग सिस्टम के बाहर के ऐप स्विच को पूर्णतः नहीं देख सकता। यह प्रणाली कोई भी वीडियो या ऑडियो गुप्त रूप से रिकॉर्ड या अपलोड नहीं करती है। कैमरा और ऑडियो गतिविधि विश्लेषण केवल आपके डिवाइस पर (On-device) होता है। निगरानी डेटा केवल परीक्षा अखंडता समीक्षा के लिए 30 दिनों तक सुरक्षित रखा जाता है और कभी भी स्वतः अंक नहीं काटता।';

export const PROCTORING_CONSENT_TEXT_EN =
  'Transparent Monitoring Policy: Browser visibility, window focus/blur, tab-switch, fullscreen-exit, connectivity, and optional on-device camera face-presence / microphone audio-activity signals are logged for authorized administrator review (retained 30 days). No continuous video or audio is recorded or uploaded, and monitoring signals never automatically deduct marks.';

export function createProctoringEvent(
  attemptId: string,
  studentId: string,
  eventType: ProctoringEventType,
  details?: Record<string, unknown>
): ProctoringEvent {
  return {
    id: `proc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    attemptId,
    studentId,
    eventType,
    details,
    createdAt: new Date().toISOString(),
  };
}

export function computeRiskLevel(events: ProctoringEvent[]): RiskLevel {
  const suspicious = events.filter((e) =>
    [
      'visibility_hidden',
      'tab_switch',
      'window_blur',
      'fullscreen_exit',
      'camera_lost',
      'no_face',
      'face_left_frame',
      'multiple_faces',
      'audio_activity',
    ].includes(e.eventType)
  );
  const hasMultipleFaces = events.some((e) => e.eventType === 'multiple_faces');
  if (hasMultipleFaces || suspicious.length >= 5) return 'High Suspicion';
  if (suspicious.length >= 2) return 'Needs Review';
  return 'Normal';
}

export function summarizeProctoringEvents(events: ProctoringEvent[]) {
  const count = (types: ProctoringEventType[]) =>
    events.filter((e) => types.includes(e.eventType)).length;
  return {
    tabSwitches: count(['tab_switch']),
    inactivityEvents: count(['visibility_hidden', 'window_blur']),
    fullscreenExits: count(['fullscreen_exit']),
    cameraInterruptions: count(['camera_lost']),
    faceEvents: count(['no_face', 'face_left_frame', 'multiple_faces']),
    audioEvents: count(['audio_activity']),
    networkEvents: count(['network_offline', 'network_restored']),
  };
}

export function attachBrowserActivityListeners(
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): () => void {
  let wasInactive = false;

  const handleVisibility = () => {
    if (document.hidden) {
      wasInactive = true;
      callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'visibility_hidden'));
    } else if (wasInactive) {
      wasInactive = false;
      callbacks.onWarning(
        'Warning: Your exam window became inactive. This activity has been recorded. Please remain on the exam screen.'
      );
    }
  };

  const handleBlur = () => {
    wasInactive = true;
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'window_blur'));
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'tab_switch'));
  };

  const handleFocus = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'window_focus'));
    if (wasInactive) {
      wasInactive = false;
      callbacks.onWarning(
        'Warning: Your exam window became inactive. This activity has been recorded. Please remain on the exam screen.'
      );
    }
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'fullscreen_exit'));
      callbacks.onWarning(
        'Your exam activity has been flagged for review (fullscreen exited). Please follow the exam rules.'
      );
    }
  };

  const handleOffline = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'network_offline'));
    callbacks.onWarning('Network connection interrupted. Your answers are being saved locally.');
  };

  const handleOnline = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'network_restored'));
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  window.addEventListener('focus', handleFocus);
  document.addEventListener('fullscreenchange', handleFullscreen);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('fullscreenchange', handleFullscreen);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('online', handleOnline);
  };
}

export async function startOnDeviceFaceMonitor(
  videoEl: HTMLVideoElement,
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): Promise<() => void> {
  let stream: MediaStream | null = null;
  let timer: number | null = null;
  let stopped = false;
  let hadFaceBefore = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 320, height: 240 },
      audio: false,
    });
    videoEl.srcObject = stream;
    await videoEl.play();

    let detector: { detectForVideo: (v: HTMLVideoElement, ts: number) => { detections: unknown[] } } | null = null;
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
      );
      detector = await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
        },
        runningMode: 'VIDEO',
      });
    } catch {
      detector = null;
    }

    timer = window.setInterval(() => {
      if (stopped || !stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') {
        callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'camera_lost'));
        callbacks.onWarning('Camera stream interrupted. This event has been recorded for review.');
        return;
      }
      if (detector && videoEl.readyState >= 2) {
        const res = detector.detectForVideo(videoEl, performance.now());
        const count = res.detections?.length ?? 0;
        if (count === 0) {
          callbacks.onEvent(
            createProctoringEvent(attemptId, studentId, hadFaceBefore ? 'face_left_frame' : 'no_face')
          );
        } else if (count > 1) {
          hadFaceBefore = true;
          callbacks.onEvent(
            createProctoringEvent(attemptId, studentId, 'multiple_faces', { faceCount: count })
          );
          callbacks.onWarning(
            'Your exam activity has been flagged for review (multiple faces detected). Please follow the exam rules.'
          );
        } else {
          hadFaceBefore = true;
        }
      }
    }, 5000);
  } catch {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'camera_lost'));
  }

  return () => {
    stopped = true;
    if (timer !== null) window.clearInterval(timer);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      // Detect sustained possible audio activity without recording or speech recognition
      if (rms > 0.12 && now - lastAlertAt > 15000) {
        lastAlertAt = now;
        callbacks.onEvent(
          createProctoringEvent(attemptId, studentId, 'audio_activity', {
            note: 'Possible ambient audio activity detected on-device (not speech recognition)',
          })
        );
        callbacks.onWarning(
          'Possible audio activity detected. Your exam activity has been flagged for review.'
        );
      }
    }, 2000);
  } catch {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'mic_unavailable'));
  }

  return () => {
    stopped = true;
    if (timer !== null) window.clearInterval(timer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (audioCtx) void audioCtx.close().catch(() => {});
  };
}
