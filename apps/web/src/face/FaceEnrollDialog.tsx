import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, ScanFace, ShieldCheck } from 'lucide-react';
import type { Employee } from '@pontolivre/shared';
import { useAdapter } from '../auth/AuthProvider';
import { Button, Checkbox, InfoNote, Modal, useToast } from '../components/ui';
import { averageDescriptors, encryptDescriptor } from './crypto';
import { detectFace, loadFaceEngine, startCamera, stopCamera } from './engine';

const STEPS = [
  { title: 'Olhe de frente', hint: 'Mantenha o rosto centralizado e os olhos abertos.' },
  { title: 'Vire levemente para a esquerda', hint: 'Sem exagerar — o rosto precisa continuar visível.' },
  { title: 'Vire levemente para a direita', hint: 'Última captura. Fique imóvel por um instante.' },
];

export function FaceEnrollDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
}) {
  const adapter = useAdapter();
  const { push } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const descriptorsRef = useRef<Float32Array[]>([]);

  const [consent, setConsent] = useState(false);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [faces, setFaces] = useState(0);
  const [quality, setQuality] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);

  const cleanup = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    stopCamera(streamRef.current);
    streamRef.current = null;
    busyRef.current = false;
  }, []);

  useEffect(() => {
    if (!open) {
      cleanup();
      setStarted(false);
      setStep(0);
      setConsent(false);
      setReady(false);
      setError('');
      descriptorsRef.current = [];
    }
  }, [open, cleanup]);

  useEffect(() => () => cleanup(), [cleanup]);

  const loop = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    if (busyRef.current) {
      timerRef.current = window.setTimeout(() => void loop(), 350);
      return;
    }
    busyRef.current = true;
    try {
      const engine = await loadFaceEngine();
      const detection = await detectFace(engine, video);
      setFaces(detection ? 1 : 0);
      if (!detection) {
        setQuality('Posicione o rosto na moldura.');
        setReady(false);
      } else if (detection.boxWidth < 120) {
        setQuality('Aproxime-se um pouco da câmera.');
        setReady(false);
      } else if (!detection.live && detection.score > 0) {
        setQuality('Não foi possível confirmar que é uma pessoa real.');
        setReady(false);
      } else {
        setQuality('Boa iluminação e nitidez.');
        setReady(true);
      }
    } catch {
      setQuality('Não foi possível analisar a imagem.');
      setReady(false);
    } finally {
      busyRef.current = false;
      timerRef.current = window.setTimeout(() => void loop(), 350);
    }
  }, []);

  const start = async () => {
    if (!consent) return;
    setStarted(true);
    setError('');
    try {
      const video = videoRef.current;
      if (!video) return;
      streamRef.current = await startCamera(video);
      void loop();
    } catch {
      setError('Não foi possível acessar a câmera. Verifique as permissões do navegador.');
      setStarted(false);
    }
  };

  const capture = async () => {
    const video = videoRef.current;
    setError('');
    if (!video) return;
    try {
      const engine = await loadFaceEngine();
      const detection = await detectFace(engine, video);
      if (!detection) {
        setError('Nenhum rosto detectado. Tente novamente.');
        return;
      }
      if (detection.boxWidth < 120) {
        setError('Aproxime-se da câmera.');
        return;
      }
      // Checagem simples de luz: média de luminância entre 45 e 225.
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 48;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, 48, 48);
        const pixels = context.getImageData(0, 0, 48, 48).data;
        let total = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          total += (pixels[index] ?? 0) * 0.299 + (pixels[index + 1] ?? 0) * 0.587 + (pixels[index + 2] ?? 0) * 0.114;
        }
        const average = total / (pixels.length / 4);
        if (average < 45) {
          setError('Ambiente muito escuro. Melhore a iluminação.');
          return;
        }
        if (average > 225) {
          setError('Luz muito forte. Evite contraluz.');
          return;
        }
      }
      descriptorsRef.current.push(detection.descriptor);
      if (descriptorsRef.current.length < STEPS.length) {
        setStep(descriptorsRef.current.length);
        return;
      }
      setSaving(true);
      const average = averageDescriptors(descriptorsRef.current);
      const key = await adapter.faces.getKey();
      const encrypted = await encryptDescriptor(average, key);
      await adapter.faces.save(employee.id, {
        iv: encrypted.iv,
        data: encrypted.data,
        version: 1,
        dims: average.length,
        updatedAt: Date.now(),
      });
      await adapter.employees.setConsent(employee.id, true);
      push({
        title: 'Biometria cadastrada',
        description: 'Vetor criptografado salvo. Nenhuma imagem foi armazenada.',
      });
      cleanup();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a biometria.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Cadastrar biometria facial"
      description={`${employee.name} · ${employee.registration}`}
      wide
    >
      {!started ? (
        <div className="stack">
          <InfoNote>
            Registramos três vetores matemáticos do rosto e salvamos apenas a média, criptografada com AES-GCM.
            A imagem da câmera nunca é enviada nem armazenada. O consentimento é registrado na auditoria e pode
            ser revogado a qualquer momento em LGPD.
          </InfoNote>
          <div className="stack-sm">
            <strong>Consentimento LGPD</strong>
            <Checkbox
              checked={consent}
              onCheckedChange={setConsent}
              label="O funcionário foi informado e autoriza o uso da biometria exclusivamente para registro de ponto, podendo revogar o consentimento a qualquer momento."
            />
          </div>
          {error && <p className="small" role="alert">{error}</p>}
          <div className="dialog-footer" style={{ marginTop: 0 }}>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void start()} disabled={!consent}>
              <Camera size={17} aria-hidden="true" /> Iniciar câmera
            </Button>
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="face-stage" data-state={faces ? 'ready' : 'search'}>
            <video ref={videoRef} className="face-video" playsInline muted aria-label="Câmera para cadastro facial" />
            <div className="face-frame" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="face-status" role="status">
              {quality || 'Iniciando câmera…'}
            </div>
          </div>

          <ol className="face-steps" aria-label="Etapas da captura">
            {STEPS.map((item, index) => (
              <li key={item.title} data-state={index < step ? 'done' : index === step ? 'current' : 'pending'}>
                <span className="face-step-index">{index < step ? <Check size={12} /> : index + 1}</span>
                <div>
                  <strong>{item.title}</strong>
                  <span className="tiny subtle">{item.hint}</span>
                </div>
              </li>
            ))}
          </ol>

          {error && (
            <p className="small row" role="alert" style={{ gap: 6 }}>
              <ShieldCheck size={15} aria-hidden="true" /> {error}
            </p>
          )}

          <div className="dialog-footer" style={{ marginTop: 0 }}>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void capture()} disabled={!ready || saving}>
              <ScanFace size={17} aria-hidden="true" />
              {saving ? 'Salvando…' : `Capturar ${step + 1} de ${STEPS.length}`}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
