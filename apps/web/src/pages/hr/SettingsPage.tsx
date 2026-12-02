import { useEffect, useRef, useState } from 'react';
import { Cog, Download, Monitor, Moon, Sun, Upload } from 'lucide-react';
import type { CompanySettings } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Button,
  Card,
  Field,
  InfoNote,
  Input,
  Modal,
  NativeSelect,
  Skeleton,
  Switch,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useSettings, useSaveSettings } from '../../hooks/useData';
import { useTheme } from '../../theme/ThemeProvider';
import { useI18n } from '../../lib/i18n';
import { decryptBackup, encryptBackup } from '../../lib/backup';
import { downloadBlob } from '../../lib/export';

export function SettingsPage() {
  const { data: settings, isLoading } = useSettings();
  const save = useSaveSettings();
  const adapter = useAdapter();
  const { push } = useToast();
  const { preference, setPreference } = useTheme();
  const { language, setLanguage } = useI18n();
  const [values, setValues] = useState<CompanySettings | null>(null);
  const [backupOpen, setBackupOpen] = useState<'export' | 'import' | null>(null);
  const [password, setPassword] = useState('');
  const [backupError, setBackupError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (settings) setValues(settings);
  }, [settings]);

  if (isLoading || !values) return <Skeleton height={420} />;

  const update = <K extends keyof CompanySettings>(key: K, value: CompanySettings[K]) =>
    setValues((current) => (current ? { ...current, [key]: value } : current));

  const submit = async () => {
    await save.mutateAsync(values);
    push({ title: 'Configurações salvas', description: 'A alteração foi registrada em auditoria.' });
  };

  const exportBackup = async () => {
    setBackupError('');
    if (password.length < 8) {
      setBackupError('Use uma senha com pelo menos 8 caracteres.');
      return;
    }
    setBusy(true);
    try {
      const data = await adapter.exportAll();
      const blob = await encryptBackup(data, password);
      const name = `pontolivre-backup-${new Date().toISOString().slice(0, 10)}.json`;
      downloadBlob(name, await blob.text(), 'application/json');
      setBackupOpen(null);
      setPassword('');
      push({ title: 'Backup exportado', description: 'Arquivo criptografado com AES-GCM.' });
    } catch (cause) {
      setBackupError(cause instanceof Error ? cause.message : 'Falha ao exportar.');
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async () => {
    setBackupError('');
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setBackupError('Selecione o arquivo de backup.');
      return;
    }
    setBusy(true);
    try {
      const data = await decryptBackup(file, password);
      await adapter.importAll(data as Record<string, unknown>);
      setBackupOpen(null);
      setPassword('');
      push({ title: 'Backup restaurado', description: 'Recarregue a página para ver todos os dados.' });
    } catch (cause) {
      setBackupError(cause instanceof Error ? cause.message : 'Falha ao importar.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle
        title="Configurações"
        description="Identidade, regras de ponto, reconhecimento facial e backup."
        actions={<Button onClick={() => void submit()} disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar alterações'}</Button>}
      />

      <div className="grid-2">
        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Identidade</h2>
              <p className="card-subtitle">Nome exibido no sistema e nos comprovantes</p>
            </div>
          </div>
          <Field label="Nome da empresa" htmlFor="settings-company">
            <Input
              id="settings-company"
              value={values.companyName}
              onChange={(event) => update('companyName', event.target.value)}
            />
          </Field>
          <div style={{ height: 16 }} />
          <Field label="Fuso horário" htmlFor="settings-timezone" hint="O horário do servidor segue este fuso na leitura.">
            <NativeSelect
              id="settings-timezone"
              value={values.timezone}
              onChange={(event) => update('timezone', event.target.value)}
            >
              <option value="America/Sao_Paulo">America/Sao_Paulo</option>
              <option value="America/Manaus">America/Manaus</option>
              <option value="America/Belem">America/Belem</option>
              <option value="America/Recife">America/Recife</option>
            </NativeSelect>
          </Field>
        </Card>

        <Card>
          <div className="card-header">
            <div>
              <h2 className="card-title">Aparência</h2>
              <p className="card-subtitle">Preferência salva neste navegador</p>
            </div>
          </div>
          <div className="row wrap">
            {([
              ['system', 'Sistema', Monitor],
              ['light', 'Claro', Sun],
              ['dark', 'Escuro', Moon],
            ] as const).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed={preference === value}
                onClick={() => setPreference(value)}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
          <div style={{ height: 16 }} />
          <Field label="Idioma" htmlFor="settings-language">
            <NativeSelect
              id="settings-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as 'pt-BR' | 'en')}
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">English</option>
            </NativeSelect>
          </Field>
        </Card>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <Card>
          <h2 className="card-title" style={{ marginBottom: 16 }}>Biometria e quiosque</h2>
          <div className="stack">
            <div>
              <div className="row-between">
                <span className="small" style={{ fontWeight: 550 }}>Limiar de similaridade</span>
                <span className="mono small">{values.faceThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={0.9}
                step={0.01}
                value={values.faceThreshold}
                onChange={(event) => update('faceThreshold', Number(event.target.value))}
                aria-label="Limiar de similaridade facial"
                style={{ width: '100%', accentColor: 'var(--text)' }}
              />
              <p className="tiny subtle">Maior = mais rigoroso, menos falsos positivos e mais recusas.</p>
            </div>
            <div>
              <div className="row-between">
                <span className="small" style={{ fontWeight: 550 }}>Margem contra falso positivo</span>
                <span className="mono small">{values.faceMargin.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.25}
                step={0.01}
                value={values.faceMargin}
                onChange={(event) => update('faceMargin', Number(event.target.value))}
                aria-label="Margem de decisão"
                style={{ width: '100%', accentColor: 'var(--text)' }}
              />
              <p className="tiny subtle">Diferença mínima entre o melhor e o segundo candidato.</p>
            </div>
            <Switch
              id="settings-liveness"
              checked={values.livenessEnabled}
              onCheckedChange={(checked) => update('livenessEnabled', checked)}
              label="Exigir prova de vida (virar o rosto)"
            />
            <Switch
              id="settings-pin"
              checked={values.pinEnabled}
              onCheckedChange={(checked) => update('pinEnabled', checked)}
              label="PIN opcional na escolha por nome"
            />
            <p className="tiny subtle">
              O PIN é exibido como opção, mas a verificação segura exige servidor confiável (Functions, fora do
              plano gratuito). Veja DECISOES.md.
            </p>
          </div>
        </Card>

        <Card>
          <h2 className="card-title" style={{ marginBottom: 16 }}>Regras de ponto</h2>
          <div className="stack">
            <Field label="Intervalo mínimo entre batidas (segundos)" htmlFor="settings-interval">
              <Input
                id="settings-interval"
                type="number"
                min={30}
                max={3600}
                value={values.minIntervalSeconds}
                onChange={(event) => update('minIntervalSeconds', Number(event.target.value))}
              />
            </Field>
            <Field label="Dia de fechamento mensal" htmlFor="settings-closing">
              <Input
                id="settings-closing"
                type="number"
                min={1}
                max={28}
                value={values.monthlyClosingDay}
                onChange={(event) => update('monthlyClosingDay', Number(event.target.value))}
              />
            </Field>
            <Field label="Retenção de dados (meses)" htmlFor="settings-retention" hint="Aplicada à exportação e exclusão na Central LGPD.">
              <Input
                id="settings-retention"
                type="number"
                min={1}
                max={120}
                value={values.lgpdRetentionMonths}
                onChange={(event) => update('lgpdRetentionMonths', Number(event.target.value))}
              />
            </Field>
            <InfoNote>
              O fechamento cria um selo de integridade na tela Espelho. Reabrir o mês exige justificativa na
              auditoria.
            </InfoNote>
          </div>
        </Card>
      </div>

      <Card style={{ marginTop: 16 }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">Backup e restauração</h2>
            <p className="card-subtitle">Arquivo JSON criptografado com AES-GCM e PBKDF2</p>
          </div>
          <Cog size={18} className="subtle" aria-hidden="true" />
        </div>
        <div className="row wrap">
          <Button variant="secondary" onClick={() => { setBackupOpen('export'); setPassword(''); setBackupError(''); }}>
            <Download size={16} /> Exportar backup
          </Button>
          <Button variant="secondary" onClick={() => { setBackupOpen('import'); setPassword(''); setBackupError(''); }}>
            <Upload size={16} /> Restaurar backup
          </Button>
        </div>
        <p className="tiny subtle" style={{ marginTop: 12 }}>
          Guarde a senha do backup em local seguro: sem ela o arquivo não pode ser recuperado. Nenhuma chave é
          enviada a servidores.
        </p>
      </Card>

      {backupOpen && (
        <Modal
          open
          onOpenChange={() => setBackupOpen(null)}
          title={backupOpen === 'export' ? 'Exportar backup' : 'Restaurar backup'}
          description={
            backupOpen === 'export'
              ? 'Define uma senha para criptografar o arquivo.'
              : 'Selecione o arquivo e informe a senha usada na exportação.'
          }
          footer={
            <>
              <Button variant="secondary" onClick={() => setBackupOpen(null)}>Cancelar</Button>
              <Button onClick={() => void (backupOpen === 'export' ? exportBackup() : importBackup())} disabled={busy}>
                {busy ? 'Processando…' : backupOpen === 'export' ? 'Gerar arquivo' : 'Restaurar'}
              </Button>
            </>
          }
        >
          <div className="stack">
            {backupOpen === 'import' && (
              <Field label="Arquivo" htmlFor="backup-file">
                <input id="backup-file" ref={fileRef} type="file" accept="application/json,.json" className="input" />
              </Field>
            )}
            <Field label="Senha" htmlFor="backup-password" hint="Mínimo de 8 caracteres.">
              <Input
                id="backup-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            {backupError && <p className="small" role="alert">{backupError}</p>}
          </div>
        </Modal>
      )}
    </>
  );
}
