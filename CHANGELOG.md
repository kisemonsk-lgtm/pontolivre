# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [SemVer](https://semver.org/lang/pt-BR/).

## [1.0.0] — 2026-12-13

### Adicionado

- Aba pública do funcionário com batida por nome e reconhecimento facial opcional.
- Carimbo de horário do servidor e regra `at == request.time`.
- Espelho de ponto somente leitura, comprovante com QR Code e solicitações com anexo.
- Área do RH com painel, funcionários, importação CSV/XLSX, jornadas, feriados e dispositivos.
- Ajuste e cancelamento de batidas com justificativa e auditoria imutável.
- Aprovação de solicitações, espelho mensal com selo SHA-256, CSV e PDF.
- Relatórios de horas, banco de horas, absenteísmo e custos.
- Usuários com papéis, unidades, LGPD, consentimento e backup AES-GCM.
- PWA com service worker, ícones, aviso offline e cache persistente.
- Design system claro/escuro, WCAG AA, Storybook e capturas.
- Firebase Auth/Firestore no plano Spark, regras, índices e 13 testes de segurança.
- Testes: 11 de cálculo, 5 do adaptador demo e 10 E2E com axe.
- CI, CodeQL, Dependabot, deploy do demo no GitHub Pages e release.

### Limitações conhecidas

- Multiempresa por projeto; PIN e limite de frequência dependem de Functions.
- Anexos limitados a 700 KB; selo não é carimbo de tempo externo.
- Deploy no Firebase Hosting requer login/projeto real.
