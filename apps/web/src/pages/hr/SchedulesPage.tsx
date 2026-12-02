import { useEffect, useMemo, useState } from 'react';
import { Clock3, Plus, Trash2 } from 'lucide-react';
import type { Schedule, ScheduleKind } from '@pontolivre/shared';
import { scheduleSchema } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  NativeSelect,
  Skeleton,
  Switch,
  useToast,
} from '../../components/ui';
import { useSaveSchedule, useSchedules } from '../../hooks/useData';

const WEEKDAYS = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
];

const KIND_LABELS: Record<ScheduleKind, string> = {
  '5x2': '5x2 — segunda a sexta',
  '6x1': '6x1 — seis dias com uma folga',
  '12x36': '12x36 — plantão alternado',
  flexible: 'Flexível — banco de horas',
  custom: 'Personalizada',
};

const empty: Omit<Schedule, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '',
  kind: '5x2',
  weekdays: [1, 2, 3, 4, 5],
  segments: [
    { start: '08:00', end: '12:00' },
    { start: '13:00', end: '17:00' },
  ],
  toleranceMinutes: 5,
  nightShift: false,
  minIntervalSeconds: 60,
  active: true,
  anchorDate: undefined,
};

export function SchedulesPage() {
  const { data: schedules = [], isLoading } = useSchedules();
  const save = useSaveSchedule();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Schedule | null>(null);
  const [values, setValues] = useState(empty);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = editing;
      setValues(rest);
    } else {
      setValues({ ...empty, segments: empty.segments.map((segment) => ({ ...segment })) });
    }
    setError('');
  }, [open, editing]);

  const dailyMinutes = useMemo(
    () =>
      values.segments.reduce((total, segment) => {
        const [startH, startM] = segment.start.split(':').map(Number);
        const [endH, endM] = segment.end.split(':').map(Number);
        let minutes = (endH ?? 0) * 60 + (endM ?? 0) - ((startH ?? 0) * 60 + (startM ?? 0));
        if (minutes <= 0) minutes += 1440;
        return total + minutes;
      }, 0),
    [values.segments],
  );

  const submit = async () => {
    setError('');
    const parsed = scheduleSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
      return;
    }
    try {
      await save.mutateAsync({ id: editing?.id, input: parsed.data });
      push({ title: editing ? 'Jornada atualizada' : 'Jornada criada', description: 'A alteração foi registrada em auditoria.' });
      setOpen(false);
      setEditing(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.');
    }
  };

  return (
    <>
      <PageTitle
        title="Jornadas"
        description="Escalas, intervalos e tolerâncias usados no cálculo do ponto."
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus size={16} /> Nova jornada
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid-2">
          <Skeleton height={180} />
          <Skeleton height={180} />
        </div>
      ) : (
        <div className="grid-2">
          {schedules.map((schedule) => (
            <Card key={schedule.id}>
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <h2 className="card-title">{schedule.name}</h2>
                  <p className="card-subtitle">{KIND_LABELS[schedule.kind]}</p>
                </div>
                <Badge variant={schedule.active ? 'solid' : 'muted'}>{schedule.active ? 'Ativa' : 'Inativa'}</Badge>
              </div>
              <div className="schedule-segments">
                {schedule.segments.map((segment, index) => (
                  <span key={`${segment.start}-${index}`} className="schedule-segment">
                    {segment.start} <span>→</span> {segment.end}
                  </span>
                ))}
              </div>
              <div className="row wrap tiny subtle" style={{ gap: 12 }}>
                <span>{Math.floor(dailyMinutesOf(schedule) / 60)}h{String(dailyMinutesOf(schedule) % 60).padStart(2, '0')} por dia</span>
                <span>tolerância {schedule.toleranceMinutes} min</span>
                <span>intervalo mínimo {schedule.minIntervalSeconds}s</span>
                {schedule.nightShift && <span>adicional noturno</span>}
              </div>
              <div className="row" style={{ marginTop: 16 }}>
                <Button size="sm" variant="secondary" onClick={() => { setEditing(schedule); setOpen(true); }}>
                  Editar
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'Editar jornada' : 'Nova jornada'}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void submit()} disabled={save.isPending}>
              {save.isPending ? 'Salvando…' : 'Salvar jornada'}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="form-grid">
            <Field label="Nome da jornada" htmlFor="schedule-name">
              <Input
                id="schedule-name"
                value={values.name}
                onChange={(event) => setValues({ ...values, name: event.target.value })}
                placeholder="Comercial 5x2"
              />
            </Field>
            <Field label="Tipo" htmlFor="schedule-kind">
              <NativeSelect
                id="schedule-kind"
                value={values.kind}
                onChange={(event) => {
                  const kind = event.target.value as ScheduleKind;
                  setValues((current) => ({
                    ...current,
                    kind,
                    weekdays: kind === '12x36' ? [] : kind === '6x1' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5],
                    anchorDate: kind === '12x36' ? current.anchorDate ?? new Date().toISOString().slice(0, 10) : undefined,
                    segments: kind === '12x36' ? [{ start: '07:00', end: '19:00' }] : current.segments,
                  }));
                }}
              >
                {Object.entries(KIND_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>

          <Field label="Dias da semana" hint={values.kind === '12x36' ? 'O ciclo 12x36 usa a data de referência abaixo.' : undefined}>
            <div className="row wrap">
              {WEEKDAYS.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  className="chip"
                  aria-pressed={values.weekdays.includes(day.value)}
                  disabled={values.kind === '12x36'}
                  onClick={() =>
                    setValues((current) => ({
                      ...current,
                      weekdays: current.weekdays.includes(day.value)
                        ? current.weekdays.filter((value) => value !== day.value)
                        : [...current.weekdays, day.value],
                    }))
                  }
                >
                  {day.label}
                </button>
              ))}
            </div>
          </Field>

          {values.kind === '12x36' && (
            <Field label="Data de referência do ciclo" htmlFor="schedule-anchor" hint="Primeiro dia trabalhado do ciclo 12x36.">
              <Input
                id="schedule-anchor"
                type="date"
                value={values.anchorDate ?? ''}
                onChange={(event) => setValues({ ...values, anchorDate: event.target.value })}
              />
            </Field>
          )}

          <Field label="Períodos de trabalho" hint={`Total previsto: ${Math.floor(dailyMinutes / 60)}h${String(dailyMinutes % 60).padStart(2, '0')}`}>
            <div className="stack-sm">
              {values.segments.map((segment, index) => (
                <div key={index} className="row" style={{ gap: 8 }}>
                  <Input
                    type="time"
                    aria-label={`Início do período ${index + 1}`}
                    value={segment.start}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        segments: current.segments.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, start: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                  <span className="subtle">→</span>
                  <Input
                    type="time"
                    aria-label={`Fim do período ${index + 1}`}
                    value={segment.end}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        segments: current.segments.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, end: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setValues((current) => ({
                        ...current,
                        segments: current.segments.filter((_, itemIndex) => itemIndex !== index),
                      }))
                    }
                    aria-label="Remover período"
                    disabled={values.segments.length === 1}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setValues((current) => ({
                    ...current,
                    segments: [...current.segments, { start: '13:00', end: '17:00' }],
                  }))
                }
              >
                <Plus size={14} /> Adicionar período
              </Button>
            </div>
          </Field>

          <div className="form-grid">
            <Field label="Tolerância (minutos)" htmlFor="schedule-tolerance">
              <Input
                id="schedule-tolerance"
                type="number"
                min={0}
                max={120}
                value={values.toleranceMinutes}
                onChange={(event) => setValues({ ...values, toleranceMinutes: Number(event.target.value) })}
              />
            </Field>
            <Field label="Intervalo mínimo entre batidas (segundos)" htmlFor="schedule-interval">
              <Input
                id="schedule-interval"
                type="number"
                min={30}
                max={3600}
                value={values.minIntervalSeconds}
                onChange={(event) => setValues({ ...values, minIntervalSeconds: Number(event.target.value) })}
              />
            </Field>
          </div>

          <div className="row wrap" style={{ gap: 24 }}>
            <Switch
              id="schedule-night"
              checked={values.nightShift}
              onCheckedChange={(checked) => setValues({ ...values, nightShift: checked })}
              label="Envolve adicional noturno (22h às 5h)"
            />
            <Switch
              id="schedule-active"
              checked={values.active}
              onCheckedChange={(checked) => setValues({ ...values, active: checked })}
              label="Jornada ativa"
            />
          </div>

          {error && <p className="small" role="alert">{error}</p>}
          <div className="row tiny subtle" style={{ gap: 6 }}>
            <Clock3 size={13} /> O cálculo aplica a tolerância sobre o saldo diário e considera feriados.
          </div>
        </div>
      </Modal>
    </>
  );
}

function dailyMinutesOf(schedule: Schedule): number {
  return schedule.segments.reduce((total, segment) => {
    const [startH, startM] = segment.start.split(':').map(Number);
    const [endH, endM] = segment.end.split(':').map(Number);
    let minutes = (endH ?? 0) * 60 + (endM ?? 0) - ((startH ?? 0) * 60 + (startM ?? 0));
    if (minutes <= 0) minutes += 1440;
    return total + minutes;
  }, 0);
}
