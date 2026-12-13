# Firebase e deploy

O PontoLivre foi desenhado para o **plano Spark (gratuito)**: Auth, Firestore e Hosting. Não usa Storage, Functions ou serviços pagos.

## 1. Criar o projeto

1. Acesse <https://console.firebase.google.com> e crie um projeto.
2. Ative **Authentication → E-mail/senha**.
3. Crie o **Firestore Database** na região `southamerica-east1` (São Paulo).
4. Em **Configurações do projeto → Seus apps**, adicione um app Web e copie as chaves.

## 2. Configurar o ambiente

```bash
cp .env.example .env
```

Preencha:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=seu-projeto
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_USE_EMULATORS=false
```

`.env` é ignorado pelo Git. Nunca coloque service account no frontend.

## 3. Emuladores locais

Requisitos: Java 21 e Firebase CLI (`npm i -g firebase-tools`).

```bash
pnpm emulators
# Auth: http://127.0.0.1:9099
# Firestore: 127.0.0.1:8081
# UI: http://127.0.0.1:4000
```

A porta 8081 foi escolhida para evitar conflito com a 8080, usada por outros serviços. O app conecta automaticamente aos emuladores quando `VITE_USE_EMULATORS` não é `false`.

### Testar as regras

```bash
pnpm test:rules
```

O comando sobe o emulador do Firestore, executa `firebase/rules.test.ts` e derruba tudo. São 13 casos cobrindo leitura pública, dados pessoais, batidas, quiosque, solicitações, bootstrap, usuários, auditoria e selos.

## 4. Publicar regras e índices

```bash
firebase login
firebase use --add          # selecione seu projeto e dê o alias "default"
firebase deploy --only firestore:rules,firestore:indexes
```

O arquivo `.firebaserc` versionado aponta para `demo-pontolivre`; troque pelo ID real **sem commitar credenciais**.

## 5. Primeiro acesso

1. Rode o app apontando para o projeto real.
2. Abra `/rh/login`. Como ainda não existe administrador, a tela de configuração inicial aparece.
3. Crie a primeira conta.
4. Confirme em `users/{uid}` que o papel é `admin` e `active: true`.

### Endurecer o bootstrap

Depois do primeiro acesso, altere `settings/bootstrap` para impedir novas criações. A regra atual permite apenas uma criação quando o documento ainda não existe. Uma opção extra é definir manualmente:

```js
// Console do Firestore
settings/bootstrap = { completed: true, locked: true, ... }
```

E ajustar `firestore.rules` para exigir `locked != true` em qualquer criação futura. Como o documento já existe, novas tentativas já falham; o campo `locked` serve como sinal operacional.

## 6. Hosting

```bash
pnpm build
firebase deploy --only hosting
```

`firebase.json` publica `apps/web/dist`, reescreve rotas SPA para `index.html` e adiciona cabeçalhos de segurança. O plano gratuito é suficiente para o demo e para pequenas empresas.

## 7. App Check (recomendado)

1. Ative App Check com reCAPTCHA v3.
2. Preencha `VITE_RECAPTCHA_SITE_KEY`.
3. Registre o domínio de produção.
4. Ative a aplicação obrigatória no console.

O código já inicializa o app sem App Check para não quebrar o modo demo; a ativação é feita no console e no build de produção quando a chave existe.

## 8. GitHub Pages (demo)

O workflow `.github/workflows/deploy-pages.yml` compila com `--mode demo` e publica `apps/web/dist-demo` no Pages. O `base` do Vite é `/pontolivre/` nesse modo, e um `404.html` é gerado para o roteamento SPA.

Para usar outro nome de repositório, ajuste `base` em `vite.config.ts` e o caminho no workflow.

## Limites do plano gratuito

| Recurso         | Plano Spark   | Impacto no PontoLivre                              |
| --------------- | ------------- | -------------------------------------------------- |
| Cloud Functions | não           | PIN e limite de frequência ficam no cliente        |
| Storage         | não           | anexos viram data URL (limite de 700 KB)           |
| Custom Claims   | via Admin SDK | papéis ficam em `users/{uid}` protegido por regras |
| App Check       | sim           | recomendado para produção                          |
| Firestore       | cota diária   | monitore leituras/escritas; o app usa cache        |

Se a empresa crescer, o próximo passo é mover regras críticas para Functions e usar Storage para anexos, mantendo o mesmo domínio compartilhado.
