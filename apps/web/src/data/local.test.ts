import { beforeAll, describe, expect, it } from 'vitest';
import { computeMonth } from '@pontolivre/shared';
import { LocalAdapter } from '../data/local';

let adapter: LocalAdapter;

beforeAll(async () => {
  window.localStorage.clear();
  adapter = new LocalAdapter();
  await adapter.initialize();
});

describe('adaptador local (demo)', () => {
  it('semeia funcionários, jornadas e configurações', async () => {
    const employees = await adapter.publicEmployees.list();
    const schedules = await adapter.schedules.list();
    const settings = await adapter.settings.get();

    expect(employees.length).toBeGreaterThanOrEqual(8);
    expect(schedules.length).toBeGreaterThanOrEqual(5);
    expect(settings.companyName).toContain('PontoLivre');
    expect(employees.every((employee) => employee.id && employee.name)).toBe(true);
  });

  it('registra batida com carimbo local e gera comprovante', async () => {
    const before = Date.now();
    const punch = await adapter.punches.create({ employeeId: 'e1', method: 'name' });
    expect(punch.at).toBeGreaterThanOrEqual(before);
    expect(punch.status).toBe('valid');

    const receipt = await adapter.receipts.get(punch.id);
    expect(receipt?.employeeId).toBe('e1');
    expect(receipt?.employeeName).toBeTruthy();
  });

  it('autentica o RH e protege o acesso com senha', async () => {
    const user = await adapter.auth.signIn('rh@pontolivre.demo', 'demo1234');
    expect(user.role).toBe('admin');
    expect(await adapter.auth.getCurrentUser()).not.toBeNull();

    await expect(adapter.auth.signIn('rh@pontolivre.demo', 'senha-errada')).rejects.toThrow(
      'E-mail ou senha incorretos.',
    );
  });

  it('cria solicitação, decide e mantém trilha de auditoria', async () => {
    await adapter.auth.signIn('rh@pontolivre.demo', 'demo1234');
    const request = await adapter.requests.create({
      employeeId: 'e2',
      kind: 'forgot',
      date: '2026-12-01',
      reason: 'Esqueci de registrar a saída no fim do expediente.',
    });
    expect(request.status).toBe('pending');
    expect((await adapter.requests.get(request.id))?.status).toBe('pending');

    await adapter.requests.decide(request.id, { status: 'approved', note: 'Ajuste autorizado' });
    expect((await adapter.requests.get(request.id))?.status).toBe('approved');

    const audit = await adapter.audit.list(50);
    expect(
      audit.some((entry) => entry.action === 'request.approved' && entry.entityId === request.id),
    ).toBe(true);
  });

  it('calcula o espelho do mês corrente a partir das batidas semeadas', async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const punches = await adapter.punches.listByEmployee(
      'e1',
      new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
      new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).getTime(),
    );
    const schedule = (await adapter.schedules.list())[0]!;
    const summary = computeMonth({ employeeId: 'e1', month, punches, schedule });
    expect(summary.days).toHaveLength(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
    expect(summary.days.every((day) => day.employeeId === 'e1')).toBe(true);
  });
});
