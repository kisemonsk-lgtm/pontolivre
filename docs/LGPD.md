# LGPD e privacidade

> Este documento é orientação técnica, não parecer jurídico. A empresa controladora deve validar bases legais, avisos e prazos com seu jurídico/DPO.

## Papéis

- **Controladora**: a empresa que contrata o PontoLivre e decide sobre os dados dos trabalhadores.
- **Operadora**: quem hospeda a infraestrutura (Google Firebase, no plano gratuito, e o provedor do GitHub Pages para o demo).
- **Titulares**: funcionários e candidatos cujos dados forem tratados.

## Dados tratados

| Dado                                 | Finalidade                      | Base legal sugerida                                              |
| ------------------------------------ | ------------------------------- | ---------------------------------------------------------------- |
| Nome, matrícula, cargo, departamento | identificação e gestão de ponto | execução de contrato / obrigação legal trabalhista               |
| Batidas e ajustes                    | registro de jornada             | obrigação legal (CLT/Portaria 671)                               |
| CPF, e-mail, telefone                | cadastro e contato              | execução de contrato                                             |
| Foto (opcional)                      | identificação no espelho        | consentimento                                                    |
| Vetor facial (opcional)              | reconhecimento no quiosque      | **consentimento específico** (dado biométrico sensível, art. 11) |
| Anexos de atestado                   | justificativa de ausência       | obrigação legal / exercício de direitos                          |
| Auditoria                            | segurança e prevenção a fraude  | legítimo interesse / obrigação legal                             |

## Princípios aplicados

- **Minimização**: a tela sem login lê apenas `publicEmployees` (nome, matrícula, foto, situação, jornada). CPF, e-mail e telefone ficam em `employees`, restrito ao RH.
- **Finalidade**: cada campo tem uma finalidade documentada; não há uso para marketing.
- **Transparência**: o funcionário vê o espelho, o comprovante e o aviso de privacidade.
- **Segurança**: Auth, regras, criptografia AES-GCM dos vetores, auditoria e backups cifrados.
- **Prestação de contas**: trilha de auditoria e selo mensal.

## Consentimento biométrico

O cadastro facial exige:

1. Informação clara de que é opcional.
2. Consentimento registrado em `employees/{id}.consent` com data e versão.
3. Alternativa sem biometria (ponto por nome).
4. Possibilidade de revogar em **LGPD → Excluir biometria**, que apaga `faceTemplates/{id}` e registra auditoria.

O consentimento deve ser coletado pela empresa em canal verificável. O app registra o estado, mas não substitui o processo jurídico de coleta.

## Retenção e eliminação

- Batidas e auditoria: conforme obrigação trabalhista (sugestão: 5 anos após o fim do contrato, validar com o jurídico).
- Vetores faciais: enquanto o consentimento estiver vigente; excluir imediatamente após revogação ou desligamento.
- Anexos de solicitação: pelo tempo necessário à análise; após isso, excluir o documento ou o campo `attachmentData`.
- Backups: definir ciclo (ex.: 12 meses) e eliminação segura.

O campo `lgpdRetentionMonths` em `settings/main` é um parâmetro operacional; o app não apaga dados automaticamente no plano gratuito (sem Functions). Crie um procedimento periódico no RH.

## Direitos do titular

O app oferece:

- acesso ao espelho e comprovantes;
- cópia dos dados via exportação do RH;
- correção de cadastro e batidas com justificativa;
- revogação de consentimento e exclusão de biometria;
- informações sobre retenção na página **LGPD**.

Solicitações formais devem ser respondidas pelo canal da empresa. O prazo legal é de 15 dias (art. 19), salvo hipóteses específicas.

## Compartilhamento e transferência internacional

O Firebase/Google Cloud pode processar dados fora do Brasil. Verifique o contrato e as cláusulas de transferência internacional do Google. O demo no GitHub Pages não deve conter dados reais.

## Incidentes

1. Contenha o acesso (revogar usuários/dispositivos, rotacionar chave se necessário).
2. Preserve logs e auditoria.
3. Avalie risco aos titulares.
4. Comunique a ANPD e os titulares quando houver risco relevante, nos prazos aplicáveis.
5. Registre o incidente e as medidas corretivas.

## Checklist para a empresa

- [ ] Aviso de privacidade publicado e acessível na tela do funcionário.
- [ ] Base legal e prazo de retenção definidos com o jurídico.
- [ ] Consentimento biométrico coletado de forma específica e destacada.
- [ ] Alternativa sem biometria disponível e comunicada.
- [ ] DPO/encarregado indicado e canal de contato divulgado.
- [ ] Procedimento de atendimento ao titular documentado.
- [ ] Backup e descarte testados.
- [ ] Revisão anual de acessos e fornecedores.
