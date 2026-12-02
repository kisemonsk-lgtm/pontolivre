import { useEffect, useState } from 'react';
import type { Employee } from '@pontolivre/shared';
import { employeeSchema } from '@pontolivre/shared';
import {
  Button,
  Field,
  Input,
  Modal,
  NativeSelect,
  useToast,
} from '../../components/ui';
import { useCreateEmployee, useSchedules, useUpdateEmployee } from '../../hooks/useData';
import { formatCPF, formatPhone } from '../../lib/utils';

export interface EmployeeFormValues {
  name: string;
  registration: string;
  email: string;
  phone: string;
  cpf: string;
  department: string;
  position: string;
  admissionDate: string;
  status: 'active' | 'inactive' | 'vacation';
  scheduleId: string;
  notes: string;
}

const empty: EmployeeFormValues = {
  name: '',
  registration: '',
  email: '',
  phone: '',
  cpf: '',
  department: '',
  position: '',
  admissionDate: new Date().toISOString().slice(0, 10),
  status: 'active',
  scheduleId: '',
  notes: '',
};

export function EmployeeFormModal({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee;
}) {
  const { data: schedules = [] } = useSchedules();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const { push } = useToast();
  const [values, setValues] = useState<EmployeeFormValues>(empty);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (employee) {
      setValues({
        name: employee.name,
        registration: employee.registration,
        email: employee.email ?? '',
        phone: employee.phone ?? '',
        cpf: employee.cpf ?? '',
        department: employee.department,
        position: employee.position,
        admissionDate: employee.admissionDate,
        status: employee.status,
        scheduleId: employee.scheduleId,
        notes: employee.notes ?? '',
      });
    } else {
      setValues({ ...empty, scheduleId: schedules[0]?.id ?? '' });
    }
    setError('');
  }, [open, employee, schedules]);

  const set = <K extends keyof EmployeeFormValues>(key: K, value: EmployeeFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setError('');
    const parsed = employeeSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
      return;
    }
    try {
      if (employee) {
        await update.mutateAsync({ id: employee.id, input: parsed.data });
        push({ title: 'Cadastro atualizado', description: 'As alterações foram registradas em auditoria.' });
      } else {
        await create.mutateAsync(parsed.data);
        push({ title: 'Funcionário cadastrado', description: 'A projeção pública já está disponível no ponto.' });
      }
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.');
    }
  };

  const busy = create.isPending || update.isPending;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={employee ? 'Editar funcionário' : 'Novo funcionário'}
      description={
        employee
          ? 'Alterações ficam registradas com autor e justificativa.'
          : 'Depois de salvar, a pessoa já aparece na tela de ponto.'
      }
      wide
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={busy}>
            {busy ? 'Salvando…' : 'Salvar'}
          </Button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Nome completo" htmlFor="employee-name" className="span-2">
          <Input
            id="employee-name"
            value={values.name}
            onChange={(event) => set('name', event.target.value)}
            placeholder="Ex.: Maria Oliveira Santos"
          />
        </Field>
        <Field label="Matrícula" htmlFor="employee-registration">
          <Input
            id="employee-registration"
            value={values.registration}
            onChange={(event) => set('registration', event.target.value)}
            placeholder="PL-1042"
          />
        </Field>
        <Field label="CPF" htmlFor="employee-cpf" hint="Opcional. Usado apenas em relatórios internos.">
          <Input
            id="employee-cpf"
            value={values.cpf}
            onChange={(event) => set('cpf', formatCPF(event.target.value))}
            placeholder="000.000.000-00"
            inputMode="numeric"
          />
        </Field>
        <Field label="E-mail" htmlFor="employee-email">
          <Input
            id="employee-email"
            type="email"
            value={values.email}
            onChange={(event) => set('email', event.target.value)}
          />
        </Field>
        <Field label="Telefone" htmlFor="employee-phone">
          <Input
            id="employee-phone"
            value={values.phone}
            onChange={(event) => set('phone', formatPhone(event.target.value))}
            placeholder="(11) 99999-0000"
          />
        </Field>
        <Field label="Departamento" htmlFor="employee-department">
          <Input
            id="employee-department"
            value={values.department}
            onChange={(event) => set('department', event.target.value)}
            placeholder="Operações"
            list="departments"
          />
          <datalist id="departments">
            <option value="Operações" />
            <option value="Comercial" />
            <option value="Financeiro" />
            <option value="Tecnologia" />
            <option value="Atendimento" />
            <option value="Administrativo" />
            <option value="Recursos Humanos" />
          </datalist>
        </Field>
        <Field label="Cargo" htmlFor="employee-position">
          <Input
            id="employee-position"
            value={values.position}
            onChange={(event) => set('position', event.target.value)}
            placeholder="Analista de logística"
          />
        </Field>
        <Field label="Admissão" htmlFor="employee-admission">
          <Input
            id="employee-admission"
            type="date"
            value={values.admissionDate}
            onChange={(event) => set('admissionDate', event.target.value)}
          />
        </Field>
        <Field label="Jornada" htmlFor="employee-schedule">
          <NativeSelect
            id="employee-schedule"
            value={values.scheduleId}
            onChange={(event) => set('scheduleId', event.target.value)}
          >
            <option value="">Selecione…</option>
            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Situação" htmlFor="employee-status">
          <NativeSelect
            id="employee-status"
            value={values.status}
            onChange={(event) => set('status', event.target.value as EmployeeFormValues['status'])}
          >
            <option value="active">Ativo</option>
            <option value="vacation">Em férias</option>
            <option value="inactive">Desligado</option>
          </NativeSelect>
        </Field>
        <Field label="Observações" htmlFor="employee-notes" className="span-2">
          <Input
            id="employee-notes"
            value={values.notes}
            onChange={(event) => set('notes', event.target.value)}
            placeholder="Informações internas (opcional)"
          />
        </Field>
      </div>
      {error && (
        <p className="small" role="alert" style={{ marginTop: 12, fontWeight: 550 }}>
          {error}
        </p>
      )}
    </Modal>
  );
}
