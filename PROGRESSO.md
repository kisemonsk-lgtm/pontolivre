# Progresso

Atualizado em 2026-12-13.

## Etapa 1 — Ambiente, repositório e CI

- [x] Monorepo pnpm, TypeScript estrito, ESLint, Prettier, Husky, commitlint.
- [x] Node/pnpm/Firebase CLI/Java instalados e documentados.
- [x] `.env.example`, `.gitignore`, scripts raiz.
- [x] CI, CodeQL, Dependabot e deploy Pages (workflows criados).

## Etapa 2 — Design system e Storybook

- [x] Tokens claro/escuro, tipografia Inter local, componentes e páginas.
- [x] Tema sistema por padrão e preferência salva.
- [x] Vermelho `#D32F2F` restrito a botões primários.
- [x] Contraste corrigido para WCAG AA.
- [x] Storybook 9 + addon-a11y com stories de Button, campos, selos e estado vazio.
- [x] Capturas 01–09 em `docs/screenshots`.

## Etapa 3 — Dados e segurança

- [x] `DataAdapter`, `FirebaseAdapter`, `LocalAdapter` com IndexedDB e seed realista.
- [x] Regras do Firestore, índices, bootstrap e papéis.
- [x] 13 testes de regras no emulador.
- [x] Carimbos do servidor em batidas, solicitações, auditoria e selos.
- [x] Backup AES-GCM.

## Etapa 4 — Cálculo, selo e comprovante

- [x] Motor de jornada com turnos noturnos, 12x36, flexível, feriados e tolerância.
- [x] Dias futuros e dia corrente proporcional.
- [x] 11 testes incluindo fast-check.
- [x] Selo mensal SHA-256 encadeado e verificação no espelho.
- [x] Comprovante com QR Code e link público.

## Etapa 5 — Face e quiosque

- [x] Modelos Human locais e inferência no navegador.
- [x] Vetores AES-GCM, worker de comparação, liveness e limiar/margem.
- [x] Quiosque com login do RH + dispositivo autorizado + tela cheia/wake lock.
- [x] Cadastro e exclusão de biometria com consentimento.

## Etapa 6 — Funcionário e i18n

- [x] Ponto por nome/face, busca, comprovante e recibo recente.
- [x] Espelho somente leitura, navegação por mês, impressão.
- [x] Solicitações com anexo e acompanhamento.
- [x] pt-BR/en-US, temas, layout responsivo.

## Etapa 7 — Operações do RH

- [x] Painel, funcionários, importação CSV/XLSX, detalhe e biometria.
- [x] Jornadas, feriados, dispositivos, usuários e configurações.
- [x] Ajuste/cancelamento com justificativa e auditoria.
- [x] Aprovação/recusa individual e em lote.

## Etapa 8 — Espelho, relatórios e análise

- [x] Espelho mensal com totais, selo, CSV e PDF.
- [x] Relatórios de horas, banco, absenteísmo e custos.
- [x] Gráficos e filtros.
- [x] Auditoria paginada.

## Etapa 9 — PWA, offline, LGPD e backup

- [x] Manifest, ícones, service worker e instalação.
- [x] Banner offline e cache persistente do Firestore.
- [x] Central LGPD, consentimento, retenção e exclusão biométrica.
- [x] Backup/restauração criptografados.
- [ ] Multiempresa real (documentado como um projeto por empresa).

## Etapa 10 — Qualidade, documentação e release

- [x] Lint, typecheck, testes unitários, regras e E2E.
- [x] Storybook build.
- [x] README, licença, contribuição, segurança, arquitetura, Firebase e LGPD.
- [x] AGENTS/DECISOES/PENDENCIAS/PROGRESSO.
- [ ] Repositório público, Pages e release (em execução).
- [ ] RESULTADO.md e envio do link (em execução).
