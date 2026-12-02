import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Camera, CameraOff, Lock, ScanFace, ShieldAlert } from 'lucide-react';
import type { PublicEmployee } from '@pontolivre/shared';
import { useAdapter, useAuth } from '../auth/AuthProvider';
import { useSettings } from '../hooks/useData';
import { IS_DEMO } from '../data';
import { Button, InfoNote } from '../components/ui';
import { decryptDescriptor } from './crypto';
import { detectFace, faceEngineAvailable, loadFaceEngine, startCamera, stopCamera } from './engine';
import type { MatchOutput } from './worker';
import { useI18n } from '../lib/i18n';

type Status = 'idle' | 'loading' | 'running' | 'error' | 'noTemplates' | 'locked' | 'insecure';
type Challenge = 'center' | 'turn' | 'back' | 'done';

const DEVICE_KEY = 'pontolivre:deviceId';

export function FacePunchTab({
  employees,
  onRecognized,
  autoStart = false,
}: {
  employees: PublicEmployee[];
  onRecognized: (employee: PublicEmployee) => void;
  autoStart?: boolean;
}) {
  const { t } = useI18n();
  const adapter = useAdapter();
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const engineRef = useRef<Awaited<ReturnType<typeof loadFaceEngine>> | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const challengeRef = useRef<Challenge>('center');
  const stableRef = useRef<{ id: string; count: number }>({ id: '', count: 0 });
  const templatesRef = useRef<Array<{ employeeId: string; descriptor: number[] }>>([]);
  const finishedRef = useRef(false);

  const [status, setStatus] = useState<Status>(IS_DEMO || adapter.mode === 'local' ? 'idle' : user ? 'idle' : 'locked');
  const [challenge, setChallenge] = useState<Challenge>('center');
  const [message, setMessage] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);

  const stop = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    stopCamera(streamRef.current);
    streamRef.current = null;
    workerRef.current?.terminate();
    workerRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => () => stop(), [stop]);

  const match = (descriptor: Float32Array, templates: Array<{ employeeId: string; descriptor: number[] }>) =>
    new Promise<MatchOutput>((resolve) => {
      const worker = workerRef.current;
      if (!worker) {
        resolve({ employeeId: null, score: 0, margin: 0 });
        return;
      }
      const handler = (event: MessageEvent<MatchOutput>) => {
        worker.removeEventListener('message', handler);
        resolve(event.data);
      };
      worker.addEventListener('message', handler);
      worker.postMessage({ descriptor: Array.from(descriptor), templates });
    });

  const loop = useCallback(async () => {
    if (finishedRef.current) return;
    const video = videoRef.current;
    const engine = engineRef.current;
    if (!video || !engine) return;
    if (busyRef.current) {
      timerRef.current = window.setTimeout(() => void loop(), 260);
      return;
    }
    busyRef.current = true;
    try {
      const detection = await detectFace(engine, video);
      if (detection) {
        const livenessEnabled = settings?.livenessEnabled ?? true;
        if (livenessEnabled) {
          const yaw = Math.abs(detection.yaw);
          if (challengeRef.current === 'center' && yaw < 8) {
            challengeRef.current = 'turn';
            setChallenge('turn');
          } else if (challengeRef.current === 'turn' && yaw > 16) {
            challengeRef.current = 'back';
            setChallenge('back');
          } else if (challengeRef.current === 'back' && yaw < 8) {
            challengeRef.current = 'done';
            setChallenge('done');
          }
        } else {
          challengeRef.current = 'done';
        }

        const descriptor = detection.descriptor;
        const templates = templatesRef.current;
        if (challengeRef.current === 'done' && templates.length > 0) {
          const result = await match(descriptor, templates);
          const threshold = settings?.faceThreshold ?? 0.62;
          const margin = settings?.faceMargin ?? 0.08;
          if (result.employeeId && result.score >= threshold && result.margin >= margin) {
            if (stableRef.current.id === result.employeeId) {
              stableRef.current.count += 1;
            } else {
              stableRef.current = { id: result.employeeId, count: 1 };
            }
            if (stableRef.current.count >= 2) {
              const employee = employees.find((item) => item.id === result.employeeId);
              if (employee) {
                finishedRef.current = true;
                stop();
                setMessage(`${t('clock.faceSuccess')} ${employee.name}`);
                onRecognized(employee);
                return;
              }
            }
          } else {
            stableRef.current = { id: '', count: 0 };
          }
        }
      }
    } catch {
      /* frame ignorado */
    } finally {
      busyRef.current = false;
      if (!finishedRef.current) {
        timerRef.current = window.setTimeout(() => void loop(), 320);
      }
    }
  }, [employees, onRecognized, settings, stop, t]);

  const checkDevice = async (): Promise<boolean> => {
    if (IS_DEMO || adapter.mode === 'local') return true;
    if (!user) return false;
    let deviceId = '';
    try {
      deviceId = localStorage.getItem(DEVICE_KEY) ?? '';
    } catch {
      return false;
    }
    if (!deviceId) return false;
    const devices = await adapter.devices.list();
    return devices.some((device) => device.id === deviceId && device.authorized);
  };

  const start = async () => {
    setMessage('');
    setProgress(0);
    stableRef.current = { id: '', count: 0 };
    finishedRef.current = false;
    challengeRef.current = settings?.livenessEnabled ? 'center' : 'done';
    setChallenge(challengeRef.current);

    if (!faceEngineAvailable()) {
      setStatus('insecure');
      return;
    }
    setStatus('loading');
    try {
      if (!(await checkDevice())) {
        setStatus('locked');
        return;
      }
      const templates = await adapter.faces.list();
      if (templates.length === 0) {
        setStatus('noTemplates');
        return;
      }
      setProgress(10);
      const key = await adapter.faces.getKey();
      const decrypted = await Promise.all(
        templates.map(async (template) => ({
          employeeId: template.employeeId,
          descriptor: Array.from(await decryptDescriptor(template, key)),
        })),
      );
      setProgress(30);

      const video = videoRef.current;
      if (!video) throw new Error('Câmera indisponível.');
      streamRef.current = await startCamera(video);
      setProgress(45);

      const engine = await loadFaceEngine();
      engineRef.current = engine;
      templatesRef.current = decrypted;
      setProgress(90);

      workerRef.current = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      setStatus('running');
      setProgress(100);
      void loop();
    } catch (cause) {
      stop();
      setStatus('error');
      setMessage(
        cause instanceof Error && cause.name === 'NotAllowedError'
          ? 'Permissão de câmera negada. Autorize o acesso nas configurações do navegador.'
          : 'Não foi possível iniciar o reconhecimento. Verifique a câmera e tente novamente.',
      );
    }
  };

  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStart && status === 'idle' && !autoStartedRef.current) {
      autoStartedRef.current = true;
      void start();
    }
    // start é estável o suficiente; o guarda evita reexecução.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, status]);

  if (status === 'locked') {
    return (      <div className="face-locked stack">
        <Lock size={28} aria-hidden="true" />
        <div>
          <strong>Reconhecimento facial restrito</strong>
          <p className="small muted">
            Os vetores faciais só podem ser lidos em um quiosque autorizado pelo RH. Entre com a conta do RH
            neste aparelho e autorize-o em <strong>Quiosques</strong>. Enquanto isso, use a aba Nome.
          </p>
        </div>
        <div className="row wrap">
          <Link to="/rh/login" className="btn btn-secondary">
            Entrar como RH
          </Link>
          <Link to="/rh/dispositivos" className="btn btn-ghost">
            Autorizar aparelho
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'insecure') {
    return (
      <div className="stack">
        <InfoNote>
          A câmera exige um contexto seguro (HTTPS) ou localhost. No Firebase Hosting o site já é HTTPS; em
          desenvolvimento, use <span className="mono">http://localhost:5173</span>.
        </InfoNote>
        <Button variant="secondary" onClick={() => void start()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="face-stage" data-state={status}>
        <video
          ref={videoRef}
          className="face-video"
          playsInline
          muted
          aria-label="Imagem da câmera para reconhecimento facial"
        />
        {status !== 'running' && (
          <div className="face-placeholder">
            {status === 'noTemplates' ? (
              <>
                <ScanFace size={30} aria-hidden="true" />
                <strong>Nenhum rosto cadastrado</strong>
                <p className="small muted">
                  O RH precisa cadastrar a biometria de um funcionário, com consentimento LGPD.
                </p>
              </>
            ) : status === 'error' ? (
              <>
                <CameraOff size={30} aria-hidden="true" />
                <strong>Não foi possível iniciar</strong>
                <p className="small muted">{message}</p>
              </>
            ) : status === 'loading' ? (
              <>
                <div className="skeleton" style={{ width: 48, height: 48, borderRadius: '50%' }} />
                <strong>Carregando modelo facial…</strong>
                <div className="face-progress" aria-hidden="true">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <p className="tiny subtle">Os modelos rodam localmente, sem enviar imagens.</p>
              </>
            ) : (
              <>
                <Camera size={30} aria-hidden="true" />
                <strong>{t('clock.face')}</strong>
                <p className="small muted">{t('clock.faceHint')}</p>
              </>
            )}
          </div>
        )}

        {status === 'running' && (
          <>
            <div className="face-frame" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="face-status" role="status">
              {challenge === 'turn' && 'Vire levemente o rosto para um lado'}
              {challenge === 'back' && 'Volte a olhar para a câmera'}
              {challenge === 'done' && (busy ? 'Reconhecendo…' : 'Mantenha o rosto enquadrado')}
              {challenge === 'center' && 'Olhe para a câmera'}
            </div>
            <div className="face-dots" aria-hidden="true">
              {(['center', 'turn', 'back', 'done'] as Challenge[]).map((step) => (
                <span key={step} data-on={challenge === step || (challenge === 'done' && step !== 'center')} />
              ))}
            </div>
          </>
        )}
      </div>

      {status === 'running' ? (
        <Button variant="secondary" onClick={() => stop()}>
          Parar câmera
        </Button>
      ) : (
        <Button onClick={() => void start()} disabled={status === 'loading'}>
          <ScanFace size={17} aria-hidden="true" />
          {status === 'noTemplates' || status === 'error' ? 'Tentar novamente' : t('clock.faceStart')}
        </Button>
      )}

      {!IS_DEMO && adapter.mode === 'firebase' && (
        <p className="tiny subtle row" style={{ gap: 6 }}>
          <ShieldAlert size={13} aria-hidden="true" />
          Imagens não saem deste aparelho. Apenas vetores criptografados são usados na comparação.
        </p>
      )}
    </div>
  );
}
