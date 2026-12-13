# Arquitetura

## Visão geral

```text
┌──────────────────────────── apps/web (React 19 + Vite) ───────────────────────────┐
│  Funcionário (sem login)          RH (Firebase Auth)                              │
│  ├─ ponto por nome/face           ├─ painel, funcionários, jornadas               │
│  ├─ espelho público               ├─ solicitações, espelho, relatórios            │
│  ├─ solicitações                  ├─ auditoria, quiosques, usuários, LGPD         │
│  └─ comprovante/QR                └─ configurações e backup                       │
│                                                                                   │
│  DataAdapter ──────────────┬──────────────────────────────┐                       │
│  FirebaseAdapter           │ LocalAdapter (demo/PWA)      │                       │
└────────────────────────────┼──────────────────────────────┼───────────────────────┘
                             │                              │
                   Firebase Auth + Firestore          IndexedDB (idb)
                   (southamerica-east1)               semeado no navegador
                             │
                   Regras de segurança + índices
```

O pacote `packages/shared` não depende de React nem do Firebase. Ele contém tipos, schemas Zod, utilitários de tempo, cálculo de jornada e hash. Isso permite testar as regras de negócio isoladamente e reutilizá-las no futuro em um backend.

## Camada de dados

`apps/web/src/data/types.ts` define a interface `DataAdapter`. Duas implementações:

- `FirebaseAdapter`: Auth, Firestore com cache persistente, `serverTimestamp()` nas batidas, auditoria e selos.
- `LocalAdapter`: IndexedDB, senha com SHA-256 e salt, seed realista, usado no modo demo e nos testes.

Consultas ficam em `hooks/useData.ts` com TanStack Query. Escritas sensíveis passam por mutações que invalidam as queries afetadas.

## Modelo de dados (Firestore)

| Coleção                      | Acesso                                                 | Conteúdo                                               |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| `publicEmployees/{id}`       | leitura pública                                        | nome, matrícula, foto, situação, `scheduleId`          |
| `employees/{id}`             | RH                                                     | cadastro completo, consentimento, notas                |
| `punches/{id}`               | leitura pública; criação pública com regras; ajuste RH | batida, método, origem, status, justificativa          |
| `receipts/{id}`              | leitura pública                                        | comprovante enxuto da batida                           |
| `requests/{id}`              | leitura individual pública; listagem RH                | solicitações e anexo em data URL                       |
| `schedules`, `holidays`      | leitura pública                                        | jornadas e feriados                                    |
| `settings/main`              | leitura pública                                        | nome da empresa e parâmetros não sensíveis             |
| `settings/bootstrap`         | leitura pública; criação única                         | controle do primeiro administrador                     |
| `users/{uid}`                | próprio usuário/RH                                     | papel e situação (sem Custom Claims no plano gratuito) |
| `faceTemplates/{employeeId}` | RH                                                     | vetor cifrado AES-GCM                                  |
| `faceKeys/main`              | RH                                                     | chave simétrica da biometria                           |
| `devices/{id}`               | RH                                                     | quiosques e autorização                                |
| `audit/{id}`                 | RH                                                     | trilha imutável de operações                           |
| `seals/{id}`                 | RH                                                     | fechamento mensal com hash encadeado                   |

Índices compostos em `firestore.indexes.json` cobrem `punches(employeeId, at)` e `requests(employeeId, createdAt)`.

## Cálculo de ponto

`packages/shared/src/calc.ts`:

1. Ordena e pareia batidas; batida ímpar vira `missingPunches`.
2. Atribui cada intervalo ao dia em que começou (turnos noturnos não são divididos).
3. Calcula minutos noturnos e adicional noturno configurável.
4. Compara com a jornada do dia, respeitando feriados, fins de semana e tolerância.
5. Marca dias futuros (`isFuture`) sem déficit e o dia corrente (`isToday`) com jornada proporcional até agora.
6. Soma o mês e o banco de horas.

Casos de teste incluem turno noturno, 12x36, jornada flexível, feriado, tolerância, dias futuros e dia parcial, com `fast-check` para invariantes.

## Selo de integridade

No fechamento, as batidas do mês são ordenadas e concatenadas com o hash anterior:

```text
hash_n = SHA-256(hash_{n-1} + punchId + employeeId + at + status)
```

O selo é salvo em `seals` e pode ser verificado depois no espelho. Isso detecta edição ou remoção de batidas **posterior** ao fechamento. Não é um carimbo de tempo externo: um administrador do projeto ainda poderia reescrever tudo e recalcular a cadeia. Para não repúdio forte, integre um TSA ou registro público.

## Reconhecimento facial

1. Modelos Human ficam em `public/models` e são carregados sob demanda.
2. A câmera gera descritores no dispositivo; nenhuma imagem sai do navegador.
3. O RH cadastra o vetor com consentimento explícito.
4. O vetor é cifrado com AES-GCM usando chave de `faceKeys/main`.
5. O quiosque só descriptografa após login do RH + dispositivo autorizado.
6. A comparação roda em Web Worker; há prova de vivacidade por movimento de cabeça.
7. O match exige limiar e margem mínimos configuráveis.

O processamento na thread principal e a comparação no worker são uma simplificação documentada; o modelo em si roda em WASM/WebGL.

## PWA e offline

- `public/manifest.webmanifest` + ícones 192/512/maskable.
- `public/sw.js` faz cache do app shell e de assets, com estratégia network-first para navegação.
- Firestore com `persistentLocalCache` mantém leitura e fila de escrita offline.
- Um banner global avisa quando `navigator.onLine` é falso.

## Testes

| Camada           | Ferramenta                      | Onde                               |
| ---------------- | ------------------------------- | ---------------------------------- |
| Cálculo/domínio  | Vitest + fast-check             | `packages/shared/src/calc.test.ts` |
| Adaptador demo   | Vitest + jsdom + fake-indexeddb | `apps/web/src/data/local.test.ts`  |
| Regras Firestore | Emulator + rules-unit-testing   | `firebase/rules.test.ts`           |
| Fluxos e a11y    | Playwright + axe-core           | `e2e/`                             |
| Design system    | Storybook + addon-a11y          | `apps/web/src/**/*.stories.tsx`    |

## Decisões de design

- **Sem backend próprio**: reduz custo e superfície de ataque. O preço é não poder usar Admin SDK/Functions no plano gratuito.
- **Projeção pública separada**: a tela sem login nunca lê a coleção com CPF/e-mail/telefone.
- **Horário do servidor**: a regra `at == request.time` impede backdating pelo cliente.
- **Vermelho só em botão**: identidade visual neutra, com cor de ação reservada.
- **Tema do sistema por padrão**: preferência salva em `localStorage`.
