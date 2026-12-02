import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { MonitorSmartphone, Plus, ShieldCheck, ShieldOff, Wifi } from 'lucide-react';
import { PageTitle } from '../../components/HrLayout';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useDevices, useInvalidate } from '../../hooks/useData';

const DEVICE_KEY = 'pontolivre:deviceId';

export function DevicesPage() {
  const { data: devices = [], isLoading } = useDevices();
  const adapter = useAdapter();
  const invalidate = useInvalidate();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState('');

  const currentDeviceId = (() => {
    try {
      return localStorage.getItem(DEVICE_KEY) ?? '';
    } catch {
      return '';
    }
  })();

  const registerThisDevice = async () => {
    setError('');
    try {
      const device = await adapter.devices.create({
        name: name || `Quiosque ${window.location.hostname}`,
        location: location || 'Recepção',
      });
      localStorage.setItem(DEVICE_KEY, device.id);
      await invalidate.devices();
      setOpen(false);
      setName('');
      setLocation('');
      push({
        title: 'Aparelho autorizado',
        description: `Código ${device.pairingCode}. Abra o modo quiosque neste navegador.`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível cadastrar.');
    }
  };

  return (
    <>
      <PageTitle
        title="Quiosques autorizados"
        description="Somente aparelhos cadastrados aqui podem carregar vetores faciais."
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              <Plus size={16} /> Cadastrar aparelho
            </Button>
            <Link to="/quiosque" className="btn btn-primary" target="_blank">
              Abrir modo quiosque
            </Link>
          </>
        }
      />

      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="card card-flat">
          <span className="stat-label">Aparelhos</span>
          <p className="stat-value">{devices.length}</p>
          <span className="tiny subtle">{devices.filter((device) => device.authorized).length} ativos</span>
        </div>
        <div className="card card-flat">
          <span className="stat-label">Este navegador</span>
          <p className="small" style={{ marginTop: 8, fontWeight: 600 }}>
            {devices.find((device) => device.id === currentDeviceId)?.name ?? 'Não autorizado'}
          </p>
          <span className="tiny subtle">{window.location.hostname}</span>
        </div>
        <div className="card card-flat">
          <span className="stat-label">Proteção</span>
          <p className="small" style={{ marginTop: 8 }}>
            Vetores só são legíveis por sessão do RH em aparelho ativo.
          </p>
        </div>
      </div>

      {isLoading ? (
        <Skeleton height={240} />
      ) : devices.length === 0 ? (
        <EmptyState
          icon={<MonitorSmartphone size={24} />}
          title="Nenhum quiosque"
          description="Cadastre o computador ou tablet que ficará na entrada."
          action={<Button onClick={() => setOpen(true)}><Plus size={16} /> Cadastrar aparelho</Button>}
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Aparelho</th>
                <th>Local</th>
                <th>Código</th>
                <th>Último acesso</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((device) => (
                <tr key={device.id}>
                  <td>
                    <div className="row" style={{ gap: 9 }}>
                      <MonitorSmartphone size={16} aria-hidden="true" />
                      <div>
                        <div className="cell-main">{device.name}</div>
                        {device.id === currentDeviceId && <div className="cell-sub">este aparelho</div>}
                      </div>
                    </div>
                  </td>
                  <td>{device.location}</td>
                  <td className="mono">{device.pairingCode}</td>
                  <td className="small">
                    {device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleString('pt-BR') : '—'}
                  </td>
                  <td>
                    <Badge variant={device.authorized ? 'solid' : 'muted'}>
                      {device.authorized ? <ShieldCheck size={12} /> : <ShieldOff size={12} />}
                      {device.authorized ? 'Autorizado' : 'Revogado'}
                    </Badge>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          localStorage.setItem(DEVICE_KEY, device.id);
                          push({ title: 'Este navegador agora é este quiosque' });
                        }}
                      >
                        <Wifi size={14} /> Usar aqui
                      </Button>
                      <Button
                        size="sm"
                        variant={device.authorized ? 'ghost' : 'primary'}
                        onClick={async () => {
                          await adapter.devices.setAuthorized(device.id, !device.authorized);
                          await invalidate.devices();
                          push({
                            title: device.authorized ? 'Dispositivo revogado' : 'Dispositivo autorizado',
                          });
                        }}
                      >
                        {device.authorized ? 'Revogar' : 'Autorizar'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="tiny subtle" style={{ marginTop: 12 }}>
        A revogação impedirá novas leituras de biometria neste navegador assim que a sessão for atualizada.
        Para defesa em profundidade, desative também o usuário do RH que ficava logado no aparelho.
      </p>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Cadastrar quiosque"
        description="O aparelho ficará autorizado a carregar vetores faciais enquanto estiver com sessão do RH."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void registerThisDevice()}>Autorizar este aparelho</Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Nome do aparelho" htmlFor="device-name">
            <Input
              id="device-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Tablet da recepção"
            />
          </Field>
          <Field label="Local" htmlFor="device-location">
            <Input
              id="device-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Entrada principal"
            />
          </Field>
          {error && <p className="small" role="alert">{error}</p>}
          <p className="tiny subtle">
            Identificador deste navegador: <span className="mono">{currentDeviceId || 'ainda não definido'}</span>
          </p>
        </div>
      </Modal>
    </>
  );
}
