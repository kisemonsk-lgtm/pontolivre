import { useEffect, useState } from 'react';
import { Plus, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { HrRole, HrUser } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  NativeSelect,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useAuth } from '../../auth/AuthProvider';
import { useInvalidate } from '../../hooks/useData';
import { loginSchema } from '@pontolivre/shared';

export function UsersPage() {
  const adapter = useAdapter();
  const { user } = useAuth();
  const invalidate = useInvalidate();
  const { push } = useToast();
  const [users, setUsers] = useState<HrUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<HrRole>('assistant');
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const load = async () => {
    try {
      setUsers(await adapter.users.list());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter]);

  const create = async () => {
    setError('');
    const parsed = loginSchema.safeParse({ email, password });
    if (name.trim().length < 3) {
      setError('Informe o nome completo.');
      return;
    }
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os dados.');
      return;
    }
    try {
      await adapter.users.create({ name, email, password, role });
      await load();
      await invalidate.audit();
      setOpen(false);
      setName('');
      setEmail('');
      setPassword('');
      push({ title: 'Usuário criado', description: 'O acesso já pode ser usado na tela de login.' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível criar.');
    }
  };

  return (
    <>
      <PageTitle
        title="Usuários do RH"
        description="Papéis definidos em documento protegido por regras. Administradores gerenciam acessos."
        actions={
          isAdmin ? (
            <Button onClick={() => setOpen(true)}>
              <UserPlus size={16} /> Novo usuário
            </Button>
          ) : (
            <Badge variant="muted"><ShieldCheck size={12} /> somente leitura</Badge>
          )
        }
      />

      {loading ? (
        <Skeleton height={260} />
      ) : users.length === 0 ? (
        <EmptyState icon={<Users size={24} />} title="Nenhum usuário" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Pessoa</th>
                <th>E-mail</th>
                <th>Papel</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item.uid}>
                  <td>
                    <div className="row" style={{ gap: 9 }}>
                      <Avatar name={item.name} size="sm" />
                      <div>
                        <div className="cell-main">{item.name}</div>
                        {item.uid === user?.uid && <div className="cell-sub">você</div>}
                      </div>
                    </div>
                  </td>
                  <td className="small">{item.email}</td>
                  <td>
                    <NativeSelect
                      aria-label={`Papel de ${item.name}`}
                      value={item.role}
                      disabled={!isAdmin || item.uid === user?.uid}
                      onChange={async (event) => {
                        await adapter.users.updateRole(item.uid, event.target.value as HrRole);
                        await load();
                        push({ title: 'Papel atualizado' });
                      }}
                      style={{ maxWidth: 160 }}
                    >
                      <option value="admin">Administrador</option>
                      <option value="assistant">Assistente</option>
                    </NativeSelect>
                  </td>
                  <td>
                    <Badge variant={item.active ? 'solid' : 'muted'}>{item.active ? 'Ativo' : 'Inativo'}</Badge>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!isAdmin || item.uid === user?.uid || !item.active}
                      onClick={async () => {
                        if (!window.confirm(`Desativar o acesso de ${item.name}?`)) return;
                        await adapter.users.deactivate(item.uid);
                        await load();
                        push({ title: 'Acesso desativado' });
                      }}
                    >
                      Desativar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="tiny subtle" style={{ marginTop: 12 }}>
        O plano gratuito do Firebase não permite definir custom claims por Functions. Por isso o papel fica em
        <span className="mono"> users/&#123;uid&#125;</span>, com leitura restrita e escrita apenas por administradores.
        A sessão é revalidada a cada login.
      </p>

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Novo usuário do RH"
        description="A conta é criada no Firebase Authentication e recebe acesso conforme o papel."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void create()}>
              <Plus size={16} /> Criar usuário
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Nome" htmlFor="user-name">
            <Input id="user-name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="E-mail" htmlFor="user-email">
            <Input id="user-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <div className="grid-2">
            <Field label="Senha temporária" htmlFor="user-password" hint="Mínimo de 8 caracteres.">
              <Input
                id="user-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field label="Papel" htmlFor="user-role">
              <NativeSelect id="user-role" value={role} onChange={(event) => setRole(event.target.value as HrRole)}>
                <option value="assistant">Assistente</option>
                <option value="admin">Administrador</option>
              </NativeSelect>
            </Field>
          </div>
          {error && <p className="small" role="alert">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
