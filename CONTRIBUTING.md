# Contribuindo

Obrigado pelo interesse no PontoLivre. O projeto prioriza simplicidade, privacidade e funcionamento no plano gratuito do Firebase.

## Fluxo

1. Abra uma issue descrevendo o problema ou a proposta.
2. Crie um fork e uma branch curta (`feat/espelho-por-filial`).
3. Instale com `pnpm install`.
4. Faça mudanças pequenas e focadas.
5. Rode antes de abrir o PR:

```bash
pnpm lint
pnpm --filter @pontolivre/shared test
pnpm --filter @pontolivre/web test
pnpm --filter @pontolivre/web exec tsc -b
pnpm build:demo
```

Para mexer em regras do Firestore:

```bash
pnpm test:rules
```

Para UI ou fluxos completos:

```bash
pnpm test:e2e
```

## Commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/pt-br/): `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`.

## Código

- TypeScript estrito, sem `any` novo sem justificativa.
- Componentes acessíveis: navegação por teclado, rótulos e contraste WCAG AA.
- O vermelho `#D32F2F` é reservado a botões primários; use a escala neutra para o resto.
- Nunca commite chaves, `.env`, service accounts ou dados reais de trabalhadores.
- Mudanças de comportamento de cálculo precisam de teste em `packages/shared`.
- Mudanças de escrita no Firestore precisam de caso correspondente em `firebase/rules.test.ts`.

## Segurança

Não abra issues públicas para vulnerabilidades. Siga [SECURITY.md](SECURITY.md).
