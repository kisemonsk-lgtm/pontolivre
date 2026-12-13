# Pendências

Atualizado em 2026-12-13.

## Bloqueios externos

- [ ] **Deploy no Firebase Hosting** não foi executado: requer `firebase login` e um projeto real. Tudo está configurado (`firebase.json`, regras, índices, build).
- [ ] **Envio do link por WhatsApp** depende da sessão do Opera estar aberta na conversa correta. O agente deve confirmar o destinatário antes de enviar.
- [ ] **Domínio próprio** não configurado; a demo usa GitHub Pages.

## Limitações de produto

- [ ] **Multiempresa dentro do mesmo projeto**: hoje é uma empresa por projeto Firebase. Para múltiplas empresas, usar projetos/hostings separados. Isolamento por `companyId` exigiria Functions/claims.
- [ ] **PIN**: toggle existe, mas a verificação é client-side. Enforcement real exige Cloud Functions.
- [ ] **Limite de frequência de batidas**: aplicado no cliente; não é confiável contra script malicioso sem Functions.
- [ ] **Anexos**: limite de 700 KB por causa do Firestore; sem Storage no plano gratuito.
- [ ] **Offline**: Firestore enfileira escritas, mas o horário oficial é o do servidor na sincronização. Batidas atrasadas devem ser revisadas.
- [ ] **Selo**: detecta alteração, não é carimbo de tempo externo/não repúdio.
- [ ] **Reconhecimento facial**: processamento na thread principal + matching no worker; precisão depende de câmera/iluminação.
- [ ] **Chave biométrica** em `faceKeys/main`: protege contra leitura casual, não contra administrador do projeto.
- [ ] **Leitura pública de batidas** é necessária para o espelho sem login; privacidade por obscuridade de IDs. Alternativa com matrícula+PIN exige Functions.
- [ ] **Retenção automática** não é executada sem Functions; procedimento manual documentado.
- [ ] **E-mail transacional** (convite/recuperação de senha) não configurado; o Firebase Auth envia recuperação padrão quando habilitado no console.

## Qualidade

- [x] Regras com 13 testes no emulador.
- [x] Cálculo com 11 testes (inclui fast-check).
- [x] Adaptador demo com 5 testes.
- [x] E2E com 10 testes (fluxos + axe).
- [x] Storybook com addon-a11y.
- [ ] Cobertura de código com limite mínimo no CI (não bloqueante nesta versão).
- [ ] Teste de carga/cota do Firestore.
- [ ] Teste em Safari/iOS real e leitor de tela (NVDA/VoiceOver).

## Operação

- [ ] Criar política de backup e testar restauração em produção.
- [ ] Configurar alerta de cota e orçamento zero no Google Cloud.
- [ ] Ativar App Check no console.
- [ ] Revisar termos de uso e aviso de privacidade com jurídico.
- [ ] Definir DPO/encarregado e canal de titulares.
- [ ] Agendar revisão periódica de usuários e dispositivos.

## Publicação

- [ ] Repositório público e GitHub Pages (em execução).
- [ ] Release `v1.0.0` com notas.
- [ ] Link enviado por WhatsApp (em execução).
