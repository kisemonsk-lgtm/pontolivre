import type { Human } from '@vladmandic/human';

export interface FaceDetection {
  descriptor: Float32Array;
  yaw: number;
  pitch: number;
  score: number;
  live: boolean;
  boxWidth: number;
  boxHeight: number;
}

interface HumanLike {
  load: () => Promise<void>;
  warmup: () => Promise<void>;
  detect: (input: HTMLVideoElement) => Promise<{ face?: Array<Record<string, unknown>> }>;
}

let enginePromise: Promise<HumanLike> | null = null;

export function faceEngineAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const secure = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  return Boolean(navigator.mediaDevices?.getUserMedia) && secure;
}

export async function loadFaceEngine(): Promise<HumanLike> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const module = await import('@vladmandic/human');
      const human = new module.Human({
        modelBasePath: `${import.meta.env.BASE_URL}models/`,
        backend: 'webgl',
        debug: false,
        async: false,
        cacheModels: true,
        face: {
          enabled: true,
          detector: {
            enabled: true,
            rotation: true,
            maxDetected: 2,
            minConfidence: 0.35,
            iouThreshold: 0.3,
          },
          mesh: { enabled: true },
          description: { enabled: true },
          iris: { enabled: false },
          emotion: { enabled: false },
          antispoof: { enabled: true },
          liveness: { enabled: true },
        },
        body: { enabled: false },
        hand: { enabled: false },
        object: { enabled: false },
        gesture: { enabled: false },
        segmentation: { enabled: false },
        filter: { enabled: true },
      } as ConstructorParameters<typeof Human>[0]) as unknown as HumanLike;
      await human.load();
      await human.warmup().catch(() => undefined);
      return human;
    })();
  }
  return enginePromise;
}

export async function detectFace(
  engine: HumanLike,
  video: HTMLVideoElement,
): Promise<FaceDetection | null> {
  if (video.readyState < 2 || video.videoWidth === 0) return null;
  const result = await engine.detect(video);
  const face = result.face?.[0];
  if (!face) return null;
  const embedding = face.embedding as Float32Array | number[] | undefined;
  if (!embedding || embedding.length === 0) return null;
  const rotation = face.rotation as { angle?: { yaw?: number; pitch?: number } } | undefined;
  const box = face.box as number[] | undefined;
  const boxWidth = box && box.length >= 4 ? (box[2] ?? 0) : 0;
  const boxHeight = box && box.length >= 4 ? (box[3] ?? 0) : 0;
  const liveValue = (face.live ?? face.real ?? true) as boolean;
  return {
    descriptor: Float32Array.from(embedding),
    yaw: rotation?.angle?.yaw ?? 0,
    pitch: rotation?.angle?.pitch ?? 0,
    score: Number(face.faceScore ?? face.score ?? 0),
    live: liveValue !== false,
    boxWidth,
    boxHeight,
  };
}

export async function startCamera(video: HTMLVideoElement): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: 'user',
      width: { ideal: 960 },
      height: { ideal: 720 },
    },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  return stream;
}

export function stopCamera(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}
