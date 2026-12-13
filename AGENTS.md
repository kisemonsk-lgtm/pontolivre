# AGENTS.md

Instruções para agentes e pessoas que forem continuar o PontoLivre.

## Objetivo

Sistema gratuito de ponto e RH em português, com aba pública do funcionário e área restrita do RH, PWA, Firebase no plano Spark e demo estática no GitHub Pages.

## Comandos

```bash
pnpm install
pnpm dev:demo                 # demo em http://127.0.0.1:5173
pnpm dev                      # emuladores + Firebase
pnpm lint
pnpm --filter @pontolivre/shared test
pnpm --filter @pontolivre/web test
pnpm test:rules               # exige Java 21
pnpm test:e2e                 # Playwright; use BASE_URL se o dev server já estiver aberto
pnpm build:demo
pnpm storybook
```

Typecheck do web: `cd apps/web && pnpm exec tsc -b`.

## Ambiente desta máquina

- Node 26.x, pnpm 12.x, Firebase CLI 15.x.
- Java em `C:\tools\jdk-21.0.13.1+2` (adicione ao `PATH` antes de `pnpm test:rules`).
- Firestore emulator na porta **8081** porque a 8080 é usada por outro processo.
- O jar do emulador pode ser baixado manualmente para `%USERPROFILE%\.cache\firebase\emulators\` caso o CLI não consiga.
- `tasklist`/WMI podem estar indisponíveis; use `Get-Process` e `Stop-Process`.
- Não use `powercfg` sem restaurar as configurações ao final.

## Convenções

- TypeScript estrito. Evite `any`.
- Conventional Commits.
- Vermelho `#D32F2F` **apenas** em botões primários.
- Tema padrão = sistema; preferência em `localStorage` (`pontolivre:theme`).
- Textos de UI em pt-BR; i18n pt-BR/en-US em `lib/i18n.tsx`.
- Acessibilidade WCAG AA; rode `pnpm test:e2e` após mudanças visuais.
- Toda escrita no Firestore deve ter caso em `firebase/rules.test.ts`.
- Toda mudança de cálculo deve ter teste em `packages/shared/src/calc.test.ts`.

## Dados e segurança

- Nunca commitar `.env`, service accounts ou dados reais.
- A projeção pública é `publicEmployees`; não adicione CPF/e-mail/telefone/biometria nela.
- Batidas usam `serverTimestamp()` e a regra exige `at == request.time`.
- Ajustes exigem justificativa ≥ 10 caracteres e auditoria.
- A chave biométrica fica em `faceKeys/main` e é restrita ao RH.
- O selo é detecção de alteração, não prova de não repúdio.

## Estrutura de arquivos-chave

- `apps/web/src/data/types.ts` — contrato `DataAdapter`.
- `apps/web/src/data/firebase.ts` — implementação Firebase.
- `apps/web/src/data/local.ts` — demo/IndexedDB e seed.
- `packages/shared/src/calc.ts` — motor de cálculo.
- `firestore.rules` / `firestore.indexes.json` / `firebase/rules.test.ts`.
- `apps/web/src/styles/tokens.css` — identidade visual.
- `e2e/` — fluxos e axe.
- `docs/` — arquitetura, Firebase, segurança, LGPD e capturas.

## Definição de pronto

1. `pnpm lint` sem erros.
2. Typecheck do shared e do web.
3. Testes unitários e de regras passando.
4. E2E passando quando houver mudança de fluxo/visual.
5. Build demo e Storybook quando aplicável.
6. Documentação e `PROGRESSO.md`/`PENDENCIAS.md` atualizados.
7. Commit convencional e push.
