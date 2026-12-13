# Decisões

Registro resumido das decisões de arquitetura (ADRs leves).

## ADR-001 — Monorepo pnpm com domínio compartilhado

**Contexto:** cálculo de jornada precisa ser usado pela UI, testes e futuros backends.
**Decisão:** `apps/web` + `packages/shared`, TypeScript estrito, Vite, Vitest.
**Consequência:** build simples e testes rápidos; sem backend próprio no plano gratuito.

## ADR-002 — Firebase Spark sem Functions/Storage

**Contexto:** requisito de custo zero.
**Decisão:** Auth + Firestore + Hosting. Anexos em data URL; regras no Firestore; papéis em `users/{uid}`.
**Consequência:** sem rate limiting confiável, sem Custom Claims e limite de 1 MiB por documento (anexo prático de 700 KB).

## ADR-003 — Dois adaptadores de dados

**Contexto:** demo pública precisa funcionar sem projeto Firebase e sem custo.
**Decisão:** `DataAdapter` com `FirebaseAdapter` e `LocalAdapter` (IndexedDB).
**Consequência:** demo rica e testável; pequenas diferenças de comportamento documentadas.

## ADR-004 — Horário do servidor obrigatório

**Contexto:** relógio do dispositivo é adulterável.
**Decisão:** `serverTimestamp()` + regra `at == request.time`.
**Consequência:** batida não pode ser retroagida pelo cliente; ajustes passam pelo RH com justificativa.

## ADR-005 — Projeção pública separada

**Contexto:** funcionário bate ponto sem login, mas dados pessoais não podem vazar.
**Decisão:** `publicEmployees` contém apenas nome, matrícula, foto, situação e `scheduleId`.
**Consequência:** espelho funciona sem autenticação; sincronização é feita na escrita do RH.

## ADR-006 — Biometria local, cifrada e opcional

**Contexto:** reconhecimento facial é conveniência, não obrigação.
**Decisão:** Human.js local, vetor cifrado AES-GCM, chave restrita ao RH, quiosque autorizado, alternativa por nome.
**Consequência:** nenhuma imagem sai do dispositivo; a chave no Firestore protege contra leitura casual, não contra administrador do projeto.

## ADR-007 — Selo mensal por hash encadeado

**Contexto:** detectar alterações posteriores sem backend.
**Decisão:** SHA-256 encadeado por batida, salvo em `seals` e verificável no espelho.
**Consequência:** detecção de edição, não não-repúdio forte. Documentado.

## ADR-008 — Tema e identidade

**Contexto:** pedido visual específico.
**Decisão:** escala neutra, vermelho `#D32F2F` só em botões primários, tema sistema por padrão, tokens CSS e Storybook.
**Consequência:** consistência e acessibilidade; contraste corrigido para AA (`--text-subtle: #6b645f`).

## ADR-009 — E2E com demo IndexedDB

**Contexto:** testes não devem depender de credenciais Firebase.
**Decisão:** Playwright sobe o modo demo; regras são testadas separadamente no emulador.
**Consequência:** suíte rápida e determinística; integração Firebase coberta por regras, não por E2E.

## ADR-010 — Multiempresa por projeto

**Contexto:** isolamento real exigiria Functions/claims ou um backend.
**Decisão:** uma empresa por projeto Firebase; regras iguais para todos os deploys.
**Consequência:** multiempresa não é selecionável dentro do mesmo app; documentado como limitação.

## ADR-011 — Anexo de 700 KB

**Contexto:** Firestore limita documentos a 1 MiB; data URL cresce ~33%.
**Decisão:** limite de 700 KB no cliente e 950 000 caracteres na regra.
**Consequência:** anexos pequenos funcionam sem Storage; arquivos maiores devem ser enviados por outro canal.

## ADR-012 — Porta 8081 no emulador

**Contexto:** a porta 8080 estava ocupada na máquina de desenvolvimento.
**Decisão:** Firestore em 8081 em `firebase.json`, no app e nos testes.
**Consequência:** evita conflito; documentado em README/FIREBASE.
