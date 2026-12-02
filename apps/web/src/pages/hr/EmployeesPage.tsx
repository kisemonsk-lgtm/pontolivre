import { useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Download, FileSpreadsheet, Plus, Search, Upload, Users } from 'lucide-react';
import type { Employee } from '@pontolivre/shared';
import { PageTitle } from '../../components/HrLayout';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Modal,
  SearchInput,
  Skeleton,
  StatusBadge,
  useSort,
  useToast,
} from '../../components/ui';
import { useAdapter } from '../../auth/AuthProvider';
import { useEmployees, useInvalidate, useSchedules } from '../../hooks/useData';
import { EmployeeFormModal } from './EmployeeForm';

const statusLabels: Record<string, string> = {
  active: 'Ativo',
  vacation: 'Férias',
  inactive: 'Desligado',
};

interface PreviewRow {
  name: string;
  registration: string;
  department: string;
  position: string;
  admissionDate: string;
  scheduleId: string;
  error?: string;
}

export function EmployeesPage() {
  const { data: employees = [], isLoading } = useEmployees();
  const { data: schedules = [] } = useSchedules();
  const invalidate = useInvalidate();
  const adapter = useAdapter();
  const { push } = useToast();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [status, setStatus] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const sort = useSort<'name' | 'registration' | 'department'>('name');

  const departments = useMemo(
    () => [...new Set(employees.map((employee) => employee.department))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [employees],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = employees.filter((employee) => {
      if (department && employee.department !== department) return false;
      if (status && employee.status !== status) return false;
      if (!term) return true;
      return (
        employee.name.toLowerCase().includes(term) ||
        employee.registration.toLowerCase().includes(term) ||
        employee.position.toLowerCase().includes(term)
      );
    });
    const direction = sort.direction === 'asc' ? 1 : -1;
    return list.sort((a, b) => a[sort.key].localeCompare(b[sort.key], 'pt-BR') * direction);
  }, [employees, search, department, status, sort]);

  const scheduleName = (id: string) => schedules.find((schedule) => schedule.id === id)?.name ?? '—';

  const parseFile = async (file: File) => {
    setImportError('');
    try {
      const buffer = await file.arrayBuffer();
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ''];
      if (!sheet) throw new Error('Planilha vazia.');
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      const mapped: PreviewRow[] = rows.map((row, index) => {
        const get = (...keys: string[]) => {
          for (const key of keys) {
            const found = Object.keys(row).find((candidate) => candidate.trim().toLowerCase() === key);
            if (found) return String(row[found] ?? '').trim();
          }
          return '';
        };
        const name = get('nome', 'name', 'funcionario');
        const registration = get('matricula', 'matrícula', 'registration');
        const departmentValue = get('departamento', 'department', 'setor');
        const position = get('cargo', 'position', 'funcao');
        const admissionDate = normalizeDate(get('admissao', 'admissão', 'admissiondate', 'dataadmissao'));
        const scheduleLabel = get('jornada', 'schedule', 'escala');
        const schedule =
          schedules.find((item) => item.name.toLowerCase() === scheduleLabel.toLowerCase()) ??
          schedules.find((item) => item.kind === scheduleLabel) ??
          schedules[0];
        let error = '';
        if (!name) error = 'Nome ausente';
        else if (!registration) error = 'Matrícula ausente';
        else if (employees.some((employee) => employee.registration === registration)) error = 'Matrícula duplicada';
        else if (!schedule) error = 'Nenhuma jornada cadastrada';
        return {
          name,
          registration,
          department: departmentValue || 'Geral',
          position: position || 'Não informado',
          admissionDate: admissionDate || new Date().toISOString().slice(0, 10),
          scheduleId: schedule?.id ?? '',
          error: error || undefined,
        };
      });
      setPreview(mapped);
      if (mapped.length === 0) setImportError('Nenhuma linha encontrada. Verifique o cabeçalho.');
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : 'Falha ao ler o arquivo.');
    }
  };

  const runImport = async () => {
    const valid = preview.filter((row) => !row.error);
    if (valid.length === 0) {
      setImportError('Corrija as linhas com erro antes de importar.');
      return;
    }
    setImporting(true);
    try {
      for (const row of valid) {
        await adapter.employees.create({
          name: row.name,
          registration: row.registration,
          department: row.department,
          position: row.position,
          admissionDate: row.admissionDate,
          scheduleId: row.scheduleId,
          status: 'active',
        });
      }
      await invalidate.employees();
      push({ title: `${valid.length} funcionários importados`, description: 'Cada cadastro gerou um registro de auditoria.' });
      setImportOpen(false);
      setPreview([]);
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : 'Falha na importação.');
    } finally {
      setImporting(false);
    }
  };

  const exportCsv = () => {
    const header = 'nome,matricula,departamento,cargo,admissao,situacao,jornada';
    const lines = employees.map((employee) =>
      [
        employee.name,
        employee.registration,
        employee.department,
        employee.position,
        employee.admissionDate,
        statusLabels[employee.status],
        scheduleName(employee.scheduleId),
      ]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(','),
    );
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'funcionarios.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageTitle
        title="Funcionários"
        description="Cadastro, jornada e situação de cada pessoa da equipe."
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={employees.length === 0}>
              <Download size={16} /> CSV
            </Button>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload size={16} /> Importar
            </Button>
            <Button onClick={() => setFormOpen(true)}>
              <Plus size={16} /> Novo funcionário
            </Button>
          </>
        }
      />

      <div className="row wrap" style={{ marginBottom: 'var(--space-4)', gap: 12 }}>
        <SearchInput
          label="Buscar funcionários"
          placeholder="Buscar por nome, matrícula ou cargo"
          value={search}
          onChange={setSearch}
          className="grow"
        />
        <select
          className="select"
          style={{ width: 200 }}
          aria-label="Filtrar por departamento"
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
        >
          <option value="">Todos os departamentos</option>
          {departments.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          className="select"
          style={{ width: 160 }}
          aria-label="Filtrar por situação"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Todas as situações</option>
          <option value="active">Ativos</option>
          <option value="vacation">Em férias</option>
          <option value="inactive">Desligados</option>
        </select>
      </div>

      {isLoading ? (
        <div className="stack">
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users size={24} />}
          title={employees.length === 0 ? 'Nenhum funcionário cadastrado' : 'Nada encontrado'}
          description={
            employees.length === 0
              ? 'Cadastre a primeira pessoa ou importe uma planilha CSV/XLSX.'
              : 'Ajuste a busca ou os filtros.'
          }
          action={
            employees.length === 0 ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus size={16} /> Cadastrar funcionário
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">
                  <button type="button" onClick={() => sort.toggle('name')}>
                    Funcionário <SortIcon active={sort.key === 'name'} direction={sort.direction} />
                  </button>
                </th>
                <th scope="col">
                  <button type="button" onClick={() => sort.toggle('registration')}>
                    Matrícula <SortIcon active={sort.key === 'registration'} direction={sort.direction} />
                  </button>
                </th>
                <th scope="col">
                  <button type="button" onClick={() => sort.toggle('department')}>
                    Departamento <SortIcon active={sort.key === 'department'} direction={sort.direction} />
                  </button>
                </th>
                <th scope="col">Jornada</th>
                <th scope="col">Situação</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <div className="row" style={{ gap: 10 }}>
                      <Avatar name={employee.name} src={employee.photo} size="sm" />
                      <div>
                        <div className="cell-main">{employee.name}</div>
                        <div className="cell-sub">{employee.position}</div>
                      </div>
                    </div>
                  </td>
                  <td className="mono">{employee.registration}</td>
                  <td>{employee.department}</td>
                  <td className="small">{scheduleName(employee.scheduleId)}</td>
                  <td>
                    <StatusBadge status={employee.status} labels={statusLabels} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Link
                      to="/rh/funcionarios/$employeeId"
                      params={{ employeeId: employee.id }}
                      className="btn btn-ghost btn-sm"
                    >
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="tiny subtle" style={{ marginTop: 12 }}>
        {filtered.length} de {employees.length} funcionários · Ativos aparecem na tela pública de ponto.
      </p>

      <EmployeeFormModal open={formOpen} onOpenChange={setFormOpen} />

      <Modal
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Importar funcionários"
        description="Aceita CSV ou XLSX com colunas nome, matricula, departamento, cargo, admissao e jornada."
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void runImport()} disabled={importing || preview.filter((row) => !row.error).length === 0}>
              {importing ? 'Importando…' : `Importar ${preview.filter((row) => !row.error).length}`}
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Arquivo" htmlFor="import-file" hint="Baixe o modelo exportando o CSV atual e preencha as linhas.">
            <input
              id="import-file"
              className="input"
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void parseFile(file);
              }}
            />
          </Field>

          {importError && <p className="small" role="alert">{importError}</p>}

          {preview.length > 0 && (
            <div className="table-wrap" style={{ maxHeight: 320 }}>
              <table className="table table-compact">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Matrícula</th>
                    <th>Departamento</th>
                    <th>Admissão</th>
                    <th>Validação</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.slice(0, 30).map((row, index) => (
                    <tr key={`${row.registration}-${index}`}>
                      <td>{row.name || '—'}</td>
                      <td className="mono">{row.registration || '—'}</td>
                      <td>{row.department}</td>
                      <td>{row.admissionDate.split('-').reverse().join('/')}</td>
                      <td>
                        {row.error ? (
                          <Badge variant="dashed">{row.error}</Badge>
                        ) : (
                          <Badge variant="solid">ok</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {preview.length > 30 && <p className="tiny subtle">Mostrando as primeiras 30 linhas.</p>}

          <div className="row small subtle" style={{ gap: 8 }}>
            <FileSpreadsheet size={15} /> A importação gera um registro de auditoria por funcionário.
          </div>
        </div>
      </Modal>
    </>
  );
}

function SortIcon({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) {
  if (!active) return <span aria-hidden="true">↕</span>;
  return <span aria-hidden="true">{direction === 'asc' ? '↑' : '↓'}</span>;
}

function normalizeDate(value: string): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const brazilian = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (brazilian) {
    return `${brazilian[3]}-${brazilian[2]!.padStart(2, '0')}-${brazilian[1]!.padStart(2, '0')}`;
  }
  const serial = Number(value);
  if (Number.isFinite(serial) && serial > 30000) {
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return date.toISOString().slice(0, 10);
  }
  return '';
}

export function useEmployeeActions() {
  const adapter = useAdapter();
  return adapter.employees;
}

export type { Employee };
