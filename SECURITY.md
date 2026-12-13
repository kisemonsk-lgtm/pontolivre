# Política de segurança

## Versões suportadas

Apenas a versão mais recente publicada recebe correções.

## Como reportar

Não publique detalhes de vulnerabilidade em issues. Envie um relato privado ao mantenedor pelo GitHub (Security → Report a vulnerability) com:

- descrição e impacto;
- passos de reprodução;
- versão/commit afetado;
- sugestão de correção, se houver.

Você receberá uma confirmação assim que possível. Pedimos que aguarde a correção antes de divulgar publicamente.

## Escopo

- Regras do Firestore (`firestore.rules`) e testes associados.
- Autenticação e autorização do RH.
- Exposição de dados pessoais na tela pública.
- Criptografia dos vetores faciais.
- XSS, injeção e vazamento de anexos.
- Dependências com vulnerabilidades exploráveis.

## Fora de escopo

- Ataques físicos ao dispositivo do quiosque.
- Administradores do projeto Firebase (eles controlam a infraestrutura).
- Engenharia social contra o RH.
- Limitações já documentadas do plano gratuito.

## Boas práticas no deploy

- Conclua o bootstrap imediatamente e depois bloqueie novas gravações em `settings/bootstrap`.
- Ative App Check com reCAPTCHA v3.
- Restrinja o provedor de e-mail/senha e use senhas fortes.
- Revise os papéis em `users/{uid}`.
- Faça backups criptografados periódicos.
- Monitore o uso do Firestore para não ultrapassar a cota gratuita.
