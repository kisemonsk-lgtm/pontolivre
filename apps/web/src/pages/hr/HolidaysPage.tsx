import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { holidaySchema } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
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
import { useCreateHoliday, useHolidays, useRemoveHoliday } from '../../hooks/useData';

const scopeLabels: Record<string, string> = {
  national: 'Nacional',
  state: 'Estadual',
  city: 'Municipal',
  company: 'Empresa',
};

export function HolidaysPage() {
  const { data: holidays = [], isLoading } = useHolidays();
  const create = useCreateHoliday();
  const remove = useRemoveHoliday();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'national' | 'state' | 'city' | 'company'>('national');
  const [error, setError] = useState('');

  const years = useMemo(
    () => [...new Set(holidays.map((holiday) => holiday.date.slice(0, 4)))].sort().reverse(),
    [holidays],
  );

  const filtered = holidays.filter((holiday) => holiday.date.startsWith(year));

  const submit = async () => {
    setError('');
    const parsed = holidaySchema.safeParse({ date, name, scope });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
      return;
    }
    try {
      await create.mutateAsync(parsed.data);
      push({ title: 'Feriado cadastrado', description: 'O motor de cálculo passa a considerar a data.' });
      setOpen(false);
      setName('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.');
    }
  };

  return (
    <>
      <PageTitle
        title="Feriados"
        description="Datas sem jornada prevista. Trabalho em feriado conta como hora extra."
        actions={
          <>
            <NativeSelect value={year} onChange={(event) => setYear(event.target.value)} aria-label="Ano" style={{ width: 120 }}>
              {(years.length > 0 ? years : [String(new Date().getFullYear())]).map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </NativeSelect>
            <Button onClick={() => setOpen(true)}>
              <Plus size={16} /> Novo feriado
            </Button>
          </>
        }
      />

      {isLoading ? (
        <Skeleton height={280} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={24} />}
          title="Nenhum feriado neste ano"
          description="Cadastre feriados nacionais, estaduais, municipais ou internos da empresa."
          action={<Button onClick={() => setOpen(true)}><Plus size={16} /> Cadastrar feriado</Button>}
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Nome</th>
                <th>Abrangência</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((holiday) => (
                <tr key={holiday.id}>
                  <td className="numeric">
                    {holiday.date.split('-').reverse().join('/')}{' '}
                    <span className="tiny subtle">
                      {new Date(`${holiday.date}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short' })}
                    </span>
                  </td>
                  <td className="cell-main">{holiday.name}</td>
                  <td><Badge variant="muted">{scopeLabels[holiday.scope] ?? holiday.scope}</Badge></td>
                  <td style={{ textAlign: 'right' }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        if (!window.confirm(`Remover o feriado “${holiday.name}”?`)) return;
                        await remove.mutateAsync(holiday.id);
                        push({ title: 'Feriado removido' });
                      }}
                      aria-label={`Remover ${holiday.name}`}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Novo feriado"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void submit()} disabled={create.isPending}>
              {create.isPending ? 'Salvando…' : 'Salvar'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Data" htmlFor="holiday-date">
            <Input id="holiday-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
          <Field label="Nome" htmlFor="holiday-name">
            <Input
              id="holiday-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Aniversário da cidade"
            />
          </Field>
          <Field label="Abrangência" htmlFor="holiday-scope">
            <NativeSelect
              id="holiday-scope"
              value={scope}
              onChange={(event) => setScope(event.target.value as typeof scope)}
            >
              {Object.entries(scopeLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </NativeSelect>
          </Field>
          {error && <p className="small" role="alert">{error}</p>}
        </div>
      </Modal>
    </>
  );
}
