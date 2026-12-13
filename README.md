# PontoLivre

[![CI](https://github.com/kisemonsk-lgtm/pontolivre/actions/workflows/ci.yml/badge.svg)](https://github.com/kisemonsk-lgtm/pontolivre/actions/workflows/ci.yml)
[![Demo](https://img.shields.io/badge/demo-GitHub%20Pages-1f1f1f)](https://kisemonsk-lgtm.github.io/pontolivre/)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-1f1f1f.svg)](LICENSE)

Sistema gratuito de **controle de ponto e RH**, feito para pequenas e médias empresas brasileiras. Funciona no navegador, instala como PWA e pode rodar com Firebase no plano gratuito ou em modo demonstração com dados fictícios no próprio navegador.

**Demonstração:** <https://kisemonsk-lgtm.github.io/pontolivre/>

> A demonstração usa IndexedDB: os dados ficam apenas no seu navegador e podem ser apagados a qualquer momento.

## Capturas

| Funcionário                                                       | Painel do RH                                       |
| ----------------------------------------------------------------- | -------------------------------------------------- |
| ![Tela do funcionário](docs/screenshots/01-funcionario-claro.png) | ![Painel do RH](docs/screenshots/04-dashboard.png) |

| Espelho de ponto                                     | Relatórios (tema escuro)                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Espelho de ponto](docs/screenshots/06-espelho.png) | ![Relatórios no tema escuro](docs/screenshots/08-relatorios-escuro.png) |

## O que está pronto

### Aba FUNCIONÁRIO — sem login

- Registro de ponto por **nome** ou **reconhecimento facial opcional**, com prova de vivacidade.
- Horário sempre definido pelo servidor no modo Firebase (`request.time`), nunca pelo relógio do dispositivo.
- Comprovante com QR Code, hash de encadeamento e link público de conferência.
- Espelho de ponto **somente leitura**, com jornada prevista, dias futuros, feriados e banco de horas.
- Solicitações de ajuste, atestado, férias e esquecimento de batida, com anexo de até 700 KB.
- Interface em português e inglês, temas claro/escuro/sistema, tipografia Inter local.
- Tela de quiosque com tela cheia, wake lock e proteção contra acesso facial sem autorização do RH.

### Aba RH — com login

- Painel com presentes, horas do dia, pendências, gráfico por hora e últimas batidas.
- CRUD de funcionários, importação CSV/XLSX, jornadas, feriados e dispositivos.
- Ajuste e cancelamento de batidas com **justificativa obrigatória** e trilha de auditoria imutável.
- Aprovação/recusa de solicitações, individual ou em lote.
- Espelho mensal com totais, exportação CSV/PDF e **selo de integridade por hash encadeado**.
- Relatórios e análise: horas, banco de horas, absenteísmo, custos estimados e gráficos.
- Usuários do RH com papéis `admin`, `analyst` e `assistant` (documento protegido `users/{uid}`).
- Configurações da empresa, backup criptografado (AES-GCM) e exportação/importação.
- Central de privacidade LGPD: consentimento, retenção, exclusão de biometria e informações ao titular.
- Auditoria de todas as operações sensíveis.

### Transversal

- Design system próprio com tokens, componentes, Storybook e contraste verificado (WCAG AA).
- **Vermelho `#D32F2F` somente em botões primários**; todo o restante é neutro.
- PWA com service worker, ícones, instalação e aviso de modo offline.
- Firebase Auth + Firestore em `southamerica-east1`, sem Storage/Functions pagos.
- Regras de segurança com testes automatizados no emulador (13 casos).
- Testes de cálculo com Vitest/fast-check (11 casos), testes do adaptador local (5) e E2E Playwright com axe (10).
- CI, CodeQL, Dependabot e deploy automático do demo no GitHub Pages.

## Stack

- **pnpm monorepo** + TypeScript estrito
- **React 19 + Vite 7** em `apps/web`
- **Domínio compartilhado** em `packages/shared` (tipos, cálculo, Zod, hash)
- **Firebase 12**: Auth, Firestore, Hosting (plano Spark)
- **IndexedDB** para a demo e cache local
- **Recharts**, **jsPDF**, **xlsx**, **Radix UI**, **lucide-react**
- **Vitest**, **Playwright**, **axe-core**, **Storybook 9**

## Começando

Requisitos: Node.js 20.19+, pnpm 12+, Java 21 (apenas para o emulador do Firestore).

```bash
pnpm install
pnpm dev:demo       # http://localhost:5173
```

### Contas da demonstração

| Papel          | E-mail                       | Senha      |
| -------------- | ---------------------------- | ---------- |
| Administradora | `rh@pontolivre.demo`         | `demo1234` |
| Assistente     | `assistente@pontolivre.demo` | `demo1234` |

O modo demo semeia automaticamente 8 funcionários, jornadas, feriados e batidas realistas do mês anterior e do mês corrente.

### Firebase local

```bash
cp .env.example .env       # preencha as chaves do console do Firebase
pnpm dev                   # emuladores + Vite
```

Os emuladores usam as portas `9099` (Auth) e `8081` (Firestore). A porta 8081 evita conflito com serviços comuns na 8080. Veja [docs/FIREBASE.md](docs/FIREBASE.md).

## Scripts

```bash
pnpm lint                 # ESLint (TypeScript, React, a11y)
pnpm --filter @pontolivre/shared test
pnpm --filter @pontolivre/web test
pnpm test:rules           # regras no emulador (Java 21)
pnpm test:e2e             # Playwright + axe
pnpm build:demo           # build para GitHub Pages
pnpm storybook            # design system em http://localhost:6006
```

## Estrutura

```text
apps/web/                 aplicação React
  src/components/         design system, shell, espelho, quiosque
  src/data/               adaptadores Firebase e IndexedDB
  src/face/               reconhecimento facial, worker, AES-GCM
  src/pages/              telas do funcionário e do RH
  public/models/          modelos Human locais (~10,7 MB)
packages/shared/          tipos, cálculo de jornada, schemas Zod, hash
firebase/                 testes das regras do Firestore
e2e/                      testes Playwright e acessibilidade
docs/                     arquitetura, Firebase, segurança/LGPD e capturas
scripts/                  smoke test e captura de telas
```

## Segurança e privacidade

- Batidas públicas só podem ser criadas com `at == request.time`; o cliente não escolhe o horário.
- Dados pessoais (CPF, e-mail, telefone, biometria) ficam fora da coleção pública usada pelo espelho.
- Vetores faciais são cifrados com AES-GCM; a chave fica em `faceKeys/main`, acessível apenas ao RH.
- Ajustes exigem justificativa com no mínimo 10 caracteres e geram auditoria.
- O selo mensal é um encadeamento SHA-256 que **detecta** alterações posteriores, mas não impede um administrador do projeto de reescrever o histórico. Para não repúdio forte seria necessário um serviço externo de carimbo de tempo.
- O plano gratuito do Firebase não permite Cloud Functions; por isso a validação de PIN e limites de frequência são aplicados no cliente e documentados como limitação.

Leia [docs/SEGURANCA.md](docs/SEGURANCA.md) e [docs/LGPD.md](docs/LGPD.md).

## Limitações conhecidas

- **Multiempresa**: cada projeto Firebase hospeda uma empresa. Para várias empresas, use projetos/hostings separados com as mesmas regras. O isolamento por `companyId` em um único projeto exigiria Functions/claims e não foi incluído no plano gratuito.
- **Firebase Hosting**: o deploy está pronto, mas depende de `firebase login` e de um projeto real; a demo pública usa GitHub Pages.
- **Offline**: o Firestore mantém fila local e o app avisa quando está sem conexão. O horário oficial continua sendo o do servidor no momento da sincronização; batidas muito atrasadas devem ser revisadas no RH.
- **Reconhecimento facial**: os modelos rodam no dispositivo; precisão depende de iluminação e câmera. Não substitui um ponto jurídico ou relógio homologado.

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Firebase e deploy](docs/FIREBASE.md)
- [Segurança](docs/SEGURANCA.md)
- [LGPD e privacidade](docs/LGPD.md)
- [Decisões](DECISOES.md) · [Pendências](PENDENCIAS.md) · [Progresso](PROGRESSO.md)

## Licença

MIT © 2026 PontoLivre. Veja [LICENSE](LICENSE).
