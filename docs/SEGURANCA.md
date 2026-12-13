# Segurança

## Modelo de ameaças

| Ativo             | Ameaça                                     | Mitigação                                                                                 |
| ----------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Horário da batida | funcionário adultera o relógio do aparelho | `at == request.time` nas regras; `serverTimestamp()` no adaptador                         |
| Dados pessoais    | leitura pública indevida                   | projeção `publicEmployees` sem CPF/e-mail/telefone; regras negam `employees` a visitantes |
| Biometria         | vazamento de vetores faciais               | AES-GCM; chave e templates só para RH autenticado                                         |
| Quiosque          | uso em dispositivo não autorizado          | login do RH + dispositivo em `devices` com `authorized: true`                             |
| Ajustes           | edição sem rastro                          | justificativa ≥ 10 caracteres, auditoria imutável, selo mensal                            |
| Sessão do RH      | conta desativada continua acessando        | `isHr()` exige `active == true` em cada operação                                          |
| Escalonamento     | assistente cria administrador              | criação/alteração de usuários exige `isAdmin()`                                           |
| Anexos            | arquivo enorme derruba o documento         | limite de 700 KB no cliente e 950 000 caracteres na regra                                 |

## Regras do Firestore

O arquivo `firestore.rules` aplica:

- leitura pública apenas de `publicEmployees`, `schedules`, `holidays`, `settings/main`, `punches`, `receipts` e leitura individual de `requests`;
- escrita pública de batidas/comprovantes/solicitações com campos fechados e carimbo do servidor;
- RH identificado por `users/{uid}.active == true` e papel em `admin|analyst|assistant`;
- administração de usuários apenas por `admin`;
- biometria, dispositivos, auditoria e selos apenas para RH;
- negação padrão em qualquer outra coleção.

A leitura pública de batidas é necessária para o espelho sem login. Isso significa que alguém com acesso à rede pode **ler** batidas de qualquer funcionário, embora não possa alterá-las. Para reducir exposição, o espelho mostra apenas os dados mínimos e não há listagem de nomes sensíveis além da projeção pública. Se isso não for aceitável, mova o espelho para autenticação por matrícula/PIN com Functions.

## Horário oficial

No Firebase, a batida usa `serverTimestamp()` e a regra exige `request.resource.data.at == request.time`. Não é possível gravar uma batida com horário escolhido pelo cliente. Ajustes posteriores exigem RH e justificativa.

No modo demo (IndexedDB), o horário é o do dispositivo por definição; a tela deixa claro que é demonstração.

## Biometria

- O vetor é extraído no navegador; nenhuma foto é enviada.
- O vetor é cifrado com AES-GCM antes de ir para o Firestore.
- A chave fica em `faceKeys/main`; no plano gratuito ela é legível pelo RH autenticado. Isso protege contra leitura casual do banco, não contra um administrador do projeto.
- A exclusão em `faceTemplates/{employeeId}` remove o vetor; a auditoria registra a operação.
- O quiosque exige login e dispositivo autorizado; sem isso, o reconhecimento facial é bloqueado e resta o modo nome.

## Auditoria e selo

Toda operação sensível grava `audit/{id}` com ator, ação, entidade, justificativa, antes/depois e `at == request.time`. As regras impedem update/delete na auditoria.

O selo mensal encadeia SHA-256 sobre as batidas. Ele **detecta** alteração posterior, mas não impede que o administrador do projeto reescreva a cadeia. Para não repúdio forte, use um TSA externo ou registro público.

## Limitações aceitas

- Sem Functions: não há rate limiting confiável por IP/dispositivo, nem validação de PIN no servidor.
- Chave biométrica no Firestore: adequada para PMEs, mas não é HSM/KMS.
- Firestore offline: o horário sincronizado pode diferir do momento da batida; o RH deve revisar pendências.
- Link de comprovante é público por ID aleatório; não use dados pessoais na URL.

## Checklist de produção

- [ ] Projeto Firebase dedicado e Firestore em `southamerica-east1`.
- [ ] Bootstrap concluído e bloqueado.
- [ ] App Check com reCAPTCHA v3 ativo.
- [ ] E-mail/senha habilitado; senhas fortes; 2FA para o e-mail do administrador.
- [ ] Regras e índices publicados.
- [ ] Backup criptografado testado.
- [ ] Política de retenção definida com o jurídico.
- [ ] Termos de uso e aviso de privacidade publicados.
- [ ] Revisão periódica de `users/{uid}` e `devices`.
- [ ] Alerta de cota do Firestore configurado.
