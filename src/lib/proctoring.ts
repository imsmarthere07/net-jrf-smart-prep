import { ProctoringEvent, ProctoringEventType } from '../types';

export interface ProctoringCallbacks {
  onEvent: (event: ProctoringEvent) => void;
  onWarning: (message: string) => void;
}

export const PROCTORING_LIMITATIONS_TEXT_HI =
  'महत्वपूर्ण तकनीकी एवं नैतिक सीमाएँ: एक मोबाइल या डेस्कटॉप वेब ब्राउज़र ऑपरेटिंग सिस्टम के बाहर के ऐप स्विच या स्क्रीन के बाहर की गतिविधियों को पूर्णतः नहीं देख सकता। यह प्रणाली किसी भी वीडियो को गुप्त रूप से रिकॉर्ड नहीं करती है। कैमरा विश्लेषण केवल आपके डिवाइस पर (On-device) होता है और निगरानी घटनाएँ कभी भी आपके परीक्षा अंकों में स्वतः कटौती नहीं करती हैं।';

export const PROCTORING_CONSENT_TEXT_EN =
  'Ethical Monitoring Policy: Browser visibility, tab-switch, fullscreen-exit, connectivity, and optional on-device face-presence events are logged strictly for human review. No video is secretly recorded or uploaded, and monitoring events never automatically deduct marks.';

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

export function attachBrowserActivityListeners(
  attemptId: string,
  studentId: string,
  callbacks: ProctoringCallbacks
): () => void {
  const handleVisibility = () => {
    if (document.hidden) {
      callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'visibility_hidden'));
      callbacks.onWarning(
        'Please return to your examination screen and remain focused. Your screen activity has been recorded.'
      );
    }
  };

  const handleBlur = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'tab_switch'));
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'fullscreen_exit'));
    }
  };

  const handleOffline = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'network_offline'));
  };

  const handleOnline = () => {
    callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'network_restored'));
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  document.addEventListener('fullscreenchange', handleFullscreen);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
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

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 320, height: 240 },
      audio: false,
    });
    videoEl.srcObject = stream;
    await videoEl.play();

    // Load MediaPipe FaceDetector lazily on-device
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
      // Fallback: camera stream active without WASM model if offline
      detector = null;
    }

    timer = window.setInterval(() => {
      if (stopped || !stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') {
        callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'camera_lost'));
        return;
      }
      if (detector && videoEl.readyState >= 2) {
        const res = detector.detectForVideo(videoEl, performance.now());
        const count = res.detections?.length ?? 0;
        if (count === 0) {
          callbacks.onEvent(createProctoringEvent(attemptId, studentId, 'no_face'));
        } else if (count > 1) {
          callbacks.onEvent(
            createProctoringEvent(attemptId, studentId, 'multiple_faces', { faceCount: count })
          );
          callbacks.onWarning(
            'Multiple faces detected on camera. Please ensure you are taking the exam alone.'
          );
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
