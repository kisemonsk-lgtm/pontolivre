import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

const EMPLOYEE = {
  name: 'Ana Souza',
  registration: 'PL-1001',
  department: 'Atendimento',
  position: 'Atendente',
  admissionDate: '2024-01-02',
  status: 'active',
  scheduleId: 's1',
};

async function seedBase(): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'publicEmployees', 'e1'), {
      name: 'Ana Souza',
      registration: 'PL-1001',
      status: 'active',
      scheduleId: 's1',
    });
    await setDoc(doc(db, 'employees', 'e1'), EMPLOYEE);
    await setDoc(doc(db, 'schedules', 's1'), {
      name: 'Comercial',
      kind: '5x2',
      weekdays: [1, 2, 3, 4, 5],
      segments: [
        { start: '08:00', end: '12:00' },
        { start: '13:00', end: '17:00' },
      ],
      toleranceMinutes: 5,
      active: true,
    });
    await setDoc(doc(db, 'holidays', 'h1'), { date: '2026-01-01', name: 'Confraternização' });
    await setDoc(doc(db, 'settings', 'main'), {
      companyName: 'PontoLivre Demo',
      faceThreshold: 0.62,
    });
    await setDoc(doc(db, 'users', 'admin'), {
      name: 'Admin',
      email: 'admin@demo.test',
      role: 'admin',
      active: true,
      createdAt: Date.now(),
    });
    await setDoc(doc(db, 'users', 'assistant'), {
      name: 'Assistente',
      email: 'assistente@demo.test',
      role: 'assistant',
      active: true,
      createdAt: Date.now(),
    });
    await setDoc(doc(db, 'users', 'inactive'), {
      name: 'Inativo',
      email: 'inativo@demo.test',
      role: 'assistant',
      active: false,
      createdAt: Date.now(),
    });
    await setDoc(doc(db, 'devices', 'dev-ok'), {
      name: 'Recepção',
      location: 'Hall',
      pairingCode: '123456',
      authorized: true,
      createdAt: Date.now(),
    });
    await setDoc(doc(db, 'devices', 'dev-off'), {
      name: 'Sala',
      location: 'Sala 2',
      pairingCode: '654321',
      authorized: false,
      createdAt: Date.now(),
    });
    await setDoc(doc(db, 'punches', 'p1'), {
      employeeId: 'e1',
      at: Timestamp.fromMillis(Date.now() - 3_600_000),
      method: 'name',
      origin: 'employee',
      status: 'valid',
      hash: '',
      createdAt: Timestamp.fromMillis(Date.now() - 3_600_000),
    });
    await setDoc(doc(db, 'requests', 'req1'), {
      employeeId: 'e1',
      kind: 'forgot',
      date: '2026-11-30',
      reason: 'Esqueci de registrar a saída do expediente.',
      status: 'pending',
      createdAt: Timestamp.fromMillis(Date.now() - 7_200_000),
    });
    await setDoc(doc(db, 'faceTemplates', 'e1'), {
      iv: 'abc',
      data: 'def',
      version: 1,
      dims: 128,
      updatedAt: Date.now(),
    });
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-pontolivre',
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8081,
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seedBase();
});

describe('leitura pública e proteção de dados pessoais', () => {
  it('permite ler a projeção pública, jornadas, feriados e configurações', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'publicEmployees', 'e1')));
    await assertSucceeds(getDoc(doc(anon, 'schedules', 's1')));
    await assertSucceeds(getDoc(doc(anon, 'holidays', 'h1')));
    await assertSucceeds(getDoc(doc(anon, 'settings', 'main')));
  });

  it('bloqueia dados pessoais e biometria para visitantes', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anon, 'employees', 'e1')));
    await assertFails(getDoc(doc(anon, 'users', 'admin')));
    await assertFails(getDoc(doc(anon, 'faceTemplates', 'e1')));
    await assertFails(getDoc(doc(anon, 'faceKeys', 'main')));
    await assertFails(getDoc(doc(anon, 'devices', 'dev-ok')));
    await assertFails(getDoc(doc(anon, 'audit', 'a1')));
  });

  it('aceita RH ativo e recusa conta inativa', async () => {
    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertSucceeds(getDoc(doc(assistant, 'employees', 'e1')));
    await assertSucceeds(getDoc(doc(assistant, 'faceTemplates', 'e1')));

    const inactive = env
      .authenticatedContext('inactive', { email: 'inativo@demo.test' })
      .firestore();
    await assertFails(getDoc(doc(inactive, 'employees', 'e1')));
  });
});

describe('batidas e comprovantes', () => {
  it('aceita batida anônima com horário do servidor e comprovante', async () => {
    const anon = env.unauthenticatedContext().firestore();
    const batch = writeBatch(anon);
    batch.set(doc(anon, 'punches', 'novo'), {
      employeeId: 'e1',
      at: serverTimestamp(),
      method: 'name',
      origin: 'employee',
      status: 'valid',
      deviceId: null,
      hash: '',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(anon, 'receipts', 'novo'), {
      employeeId: 'e1',
      employeeName: 'Ana Souza',
      at: serverTimestamp(),
      method: 'name',
      status: 'valid',
    });
    await assertSucceeds(batch.commit());
  });

  it('recusa horário informado pelo cliente', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(
      setDoc(doc(anon, 'punches', 'forjado'), {
        employeeId: 'e1',
        at: Timestamp.fromMillis(Date.now() - 86_400_000),
        method: 'name',
        origin: 'employee',
        status: 'valid',
        deviceId: null,
        hash: '',
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('exige dispositivo autorizado quando a batida vem do quiosque', async () => {
    const anon = env.unauthenticatedContext().firestore();
    const anonymousBatch = writeBatch(anon);
    anonymousBatch.set(doc(anon, 'punches', 'quiosque-anon'), {
      employeeId: 'e1',
      at: serverTimestamp(),
      method: 'face',
      origin: 'kiosk',
      status: 'valid',
      deviceId: 'dev-ok',
      hash: '',
      createdAt: serverTimestamp(),
    });
    await assertFails(anonymousBatch.commit());

    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    const validBatch = writeBatch(assistant);
    validBatch.set(doc(assistant, 'punches', 'quiosque-ok'), {
      employeeId: 'e1',
      at: serverTimestamp(),
      method: 'face',
      origin: 'kiosk',
      status: 'valid',
      deviceId: 'dev-ok',
      hash: '',
      createdAt: serverTimestamp(),
    });
    validBatch.set(doc(assistant, 'receipts', 'quiosque-ok'), {
      employeeId: 'e1',
      employeeName: 'Ana Souza',
      at: serverTimestamp(),
      method: 'face',
      status: 'valid',
    });
    await assertSucceeds(validBatch.commit());

    const invalidBatch = writeBatch(assistant);
    invalidBatch.set(doc(assistant, 'punches', 'quiosque-off'), {
      employeeId: 'e1',
      at: serverTimestamp(),
      method: 'face',
      origin: 'kiosk',
      status: 'valid',
      deviceId: 'dev-off',
      hash: '',
      createdAt: serverTimestamp(),
    });
    await assertFails(invalidBatch.commit());
  });

  it('permite ajuste de batida somente com justificativa e RH', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(
      updateDoc(doc(anon, 'punches', 'p1'), {
        at: Timestamp.now(),
        justification: 'Correção solicitada pelo funcionário',
        editedAt: serverTimestamp(),
      }),
    );

    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertSucceeds(
      updateDoc(doc(assistant, 'punches', 'p1'), {
        at: Timestamp.now(),
        justification: 'Correção solicitada pelo funcionário',
        editedAt: serverTimestamp(),
      }),
    );
  });
});

describe('solicitações', () => {
  it('aceita criação anônima apenas como pendente e com data do servidor', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(
      setDoc(doc(anon, 'requests', 'nova'), {
        employeeId: 'e1',
        kind: 'certificate',
        date: '2026-12-01',
        reason: 'Consulta médica no período da manhã.',
        status: 'pending',
        createdAt: serverTimestamp(),
      }),
    );

    await assertFails(
      setDoc(doc(anon, 'requests', 'aprovada'), {
        employeeId: 'e1',
        kind: 'certificate',
        date: '2026-12-01',
        reason: 'Tentativa de autoaprovação indevida.',
        status: 'approved',
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('expõe somente leitura individual ao público e listagem ao RH', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(anon, 'requests', 'req1')));
    await assertFails(getDocs(collection(anon, 'requests')));

    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertSucceeds(
      getDocs(query(collection(assistant, 'requests'), orderBy('createdAt', 'desc'))),
    );
  });

  it('deixa o RH decidir com carimbo do servidor', async () => {
    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertSucceeds(
      updateDoc(doc(assistant, 'requests', 'req1'), {
        status: 'approved',
        decidedAt: serverTimestamp(),
        decidedBy: 'assistant',
        decisionNote: 'Aprovado',
      }),
    );
  });
});

describe('administração do RH', () => {
  it('reserva a criação e a alteração de usuários para administradores', async () => {
    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertFails(
      setDoc(doc(assistant, 'users', 'novo'), {
        name: 'Novo',
        email: 'novo@demo.test',
        role: 'admin',
        active: true,
        createdAt: Date.now(),
      }),
    );

    const admin = env.authenticatedContext('admin', { email: 'admin@demo.test' }).firestore();
    await assertSucceeds(
      setDoc(doc(admin, 'users', 'novo'), {
        name: 'Novo',
        email: 'novo@demo.test',
        role: 'assistant',
        active: true,
        createdAt: Date.now(),
      }),
    );
    await assertSucceeds(updateDoc(doc(admin, 'users', 'novo'), { role: 'analyst' }));
  });

  it('permite o bootstrap único do primeiro administrador', async () => {
    const founder = env.authenticatedContext('founder', { email: 'founder@demo.test' }).firestore();
    const batch = writeBatch(founder);
    batch.set(doc(founder, 'users', 'founder'), {
      name: 'Fundador',
      email: 'founder@demo.test',
      role: 'admin',
      active: true,
      createdAt: Date.now(),
    });
    batch.set(doc(founder, 'settings', 'bootstrap'), {
      completed: true,
      createdBy: 'founder',
      createdAt: Date.now(),
    });
    batch.set(doc(founder, 'settings', 'main'), { companyName: 'Minha Empresa' }, { merge: true });
    await assertSucceeds(batch.commit());

    const invader = env.authenticatedContext('invader', { email: 'invader@demo.test' }).firestore();
    await assertFails(
      setDoc(doc(invader, 'users', 'invader'), {
        name: 'Invasor',
        email: 'invader@demo.test',
        role: 'admin',
        active: true,
        createdAt: Date.now(),
      }),
    );
    await assertFails(
      setDoc(doc(invader, 'settings', 'bootstrap'), {
        completed: true,
        createdBy: 'invader',
        createdAt: Date.now(),
      }),
    );
  });

  it('protege a auditoria e os selos mensais', async () => {
    const anon = env.unauthenticatedContext().firestore();
    await assertFails(
      setDoc(doc(anon, 'audit', 'a1'), {
        at: serverTimestamp(),
        actorUid: 'x',
        actorEmail: 'x@demo.test',
        action: 'test',
        entity: 'test',
        entityId: 'x',
        justification: 'teste',
      }),
    );

    const assistant = env
      .authenticatedContext('assistant', { email: 'assistente@demo.test' })
      .firestore();
    await assertSucceeds(
      setDoc(doc(assistant, 'audit', 'a1'), {
        at: serverTimestamp(),
        actorUid: 'assistant',
        actorEmail: 'assistente@demo.test',
        action: 'punch.adjust',
        entity: 'punches',
        entityId: 'p1',
        justification: 'Correção',
        before: null,
        after: null,
      }),
    );
    await assertSucceeds(
      setDoc(doc(assistant, 'seals', 's1'), {
        month: '2026-11',
        hash: 'abc',
        count: 10,
        createdAt: serverTimestamp(),
        createdBy: 'assistant',
      }),
    );
    await assertFails(
      setDoc(doc(assistant, 'seals', 's2'), {
        month: '2026-12',
        hash: 'abc',
        count: 10,
        createdAt: serverTimestamp(),
        createdBy: 'outro',
      }),
    );
  });
});
