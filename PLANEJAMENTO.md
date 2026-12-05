# PLANEJAMENTO — Projeto CRM (Responde uAI)

> Documento de referência do projeto. Atualizar a cada fase concluída.
> Última atualização: 2026-05-23

---

## Visão geral

CRM multi-tenant, multi-vertical (agência, clínica odontológica, clínica de estética).
Operação em dois mercados: **Brasil** (produto completo) e **Europa** (modelo lean de automação).

### Roadmap macro (BR)
```
1º  Fundação (Fase 0)        → blindagem multi-tenant
2º  CRM da AGÊNCIA 100%       → provar um vertical ponta a ponta
3º  Módulo CLÍNICA            → multi-tenant + IA clínica + clínicas-modelo
```

---

## Onde estamos (RETOMAR POR AQUI) — 2026-05-24
- **Fases 0 (fundação/RLS), 1 (Agência 100%) e 2 (portão multi-tenant): TODAS concluídas.** Detalhes no Diário de bordo (fim do arquivo).
- **No ar:** edge functions `mavie-chat` v9, `extract-lead`, `bant-daily-summary`; workflow n8n `ATTO - Mavie CRM` (ID `LXSbJkuL4PDyUZ1E`) publicado — resolve tenant pelo dispositivo, ignora grupo/`from_me`, converte LID, buffer 15s, responde (Mavie), envia, captura/atualiza lead (BANT) e tem resumo diário (cron 11:03 UTC).
- **Dados de teste do `responde-uai` zerados** (chats/mensagens/leads/resumos) para teste do zero. Config/produtos/usuários mantidos.
- **PRÓXIMO:** testar o fluxo do zero no WhatsApp → depois **Fase 3 (Módulo Clínica + clínicas-modelo como cockpit)**.
- **Backlog ativo (ver seções abaixo):** tags inflando na `extract-lead`; "textão" da Mavie; filtrar `status@broadcast` no n8n; resiliência Gemini 503; inbox em tempo real; **drift `mavie-chat` repo (tools on) × deployado (v9 simples)**.

## Princípios de arquitetura (travados)

- **Tenant e Vertical = DADO, não CÓDIGO.** Onboarding = inserir config; nunca fork/clone por cliente. Região = alvo de deploy.
- **Uma camada de tools, dois papéis de IA** com permissões diferentes:
  - IA Atendimento (`mavie-chat`) = subconjunto seguro (qualifica, cria lead, agenda).
  - IA Interna (gestão) = conjunto completo (propostas, disparo, analytics).
- **Isolamento por design:** capacidade nova = função separada e isolada; nunca mexer invasivamente no cérebro compartilhado (`mavie-chat`).
- **Sender único e plugável** (AvisaAPI hoje → Meta depois = troca num ponto só).
- **Lógica concentrada em edge functions; n8n fino** (só transporte de WhatsApp).
- **Aprovação humana + consentimento + auditoria** em disparo/proposta. Toda escrita de IA em `audit_logs`.

---

## Status atual

### ✅ Fase 0 — Fundação multi-tenant (concluída para a fase agência)
Migrations aplicadas:
- **Item 1:** isolamento de `tags`, `sla_configs`, `task_templates` (policies "tenant_isolation" eram `true` = vazavam leitura e escrita).
- **Item 2:** isolamento de `bank_accounts`, `revenue_categories`, `expense_categories`, `ticket_categories` (vazavam leitura).
- **Item 3:** `pipeline_stages` isolada + `tenant_id` (backfill `responde-uai`).
- **Item 4:** removidos `produtos` (tabela legada PT) + função `buscar_produtos`.

Padrão de policy adotado: `service_role` (código) = total · leitura = tenant · **escrita = só admin** (`is_tenant_admin()`).
Decisão: **sem limite fixo de admins** (usar papéis + limite por plano no futuro).

---

## Plano de ação por fase

### FASE 1 — Agência 100% operacional (FOCO ATUAL)
| # | Passo | Depende de |
|---|---|---|
| 1.1 | Auditoria do vertical agência (código + banco) → punch list | — |
| 1.2 | Corrigir o operacional core (Inbox, Propostas, Financeiro, Relatórios) | 1.1 |
| 1.3 | IA cria/atualiza lead (BANT) + tags — função isolada que lê a conversa | Fase 0 |
| 1.4 | IA interna: resumo BANT diário (cron, leitura) + ações de funil | 1.3 |

**DoD:** lead chega no WhatsApp → vira lead com BANT/tags → funil → proposta → fechamento, tudo medível, sem buraco.

### FASE 2 — Portão multi-tenant (habilita 2º tenant)
| # | Passo | Por quê |
|---|---|---|
| 2.1 | Item 5 — tirar default `'responde-uai'`, derivar de `get_my_tenant_id()`/explícito (NOT NULL) | esquecer tenant_id estoura alto, não vaza |
| 2.2 | n8n tenant-agnóstico — resolver tenant pelo WhatsApp; token/prompt/tenant dinâmicos | sem isso, 2º tenant não tem IA |
| 2.3 | Fechar RLS clínico — `procedure_prices`, `treatment_plan_items`, `odontogram` (via pai) | dado de paciente isolado |
| 2.4 | Framework de vertical — registro `módulo → {menus, entidades, etapas, tools IA, prompt}`; remover `if isClinic` espalhados | adicionar vertical = config |
| 2.5 | Onboarding config-driven (novo tenant = config + seed por vertical) | escala sem código |

### FASE 3 — Módulo Clínica + clínicas-modelo
| # | Passo |
|---|---|
| 3.1 | IA clínica — prompt + tools por vertical (agenda consulta/paciente) |
| 3.2 | Reconciliar `products` × `procedures` (modelo de extensão) — ativar catálogo clínico |
| 3.3 | Onboard das 2 clínicas-modelo como cockpit (gestão); depois ligar WhatsApp/IA |
| 3.4 | Contrato LGPD de tratamento (dado de saúde sensível) — *humano* |

---

## TRILHA EU — automação lean (paralela)
| # | Passo | Observação |
|---|---|---|
| E.1 | Template único de automação (1 blueprint n8n, instanciar por cliente) | evita sprawl |
| E.2 | DPA/contrato padrão | *humano* — sócio espanhol + counsel local |
| E.3 | Onboard salões/estética (só agendamento + WhatsApp; sem dado de saúde) | cliente é dono do dado |
| E.4 | Padronizar pro CRM completo quando houver recorrência | futuro |

Contexto EU: DB hoje em `sa-east-1` (São Paulo). UE = GDPR + residência de dados → modelo lean não leva o CRM completo no início. Disparo só com consentimento.

---

## Transversais
- **Sender único** (`send-message`) — antes de Disparo / migração Meta.
- **Módulo Disparo** — segmento por tag → campanha → envio. Só com opt-in + aprovação humana + sender pronto.
- **`audit_logs`** em toda escrita de IA — desde a Fase 1.

## Pendências humanas (não-código)
- DPA/contratos: clínicas BR (LGPD saúde) + clientes EU.
- LLM GDPR-compliant se/quando a UE usar IA pesada.

---

## products × procedures (decisão)
- `products` = catálogo único canônico (usado pelo código). Produto e serviço distinguidos por `type`; rótulo por vertical via `moduleProductConfig.ts`.
- `procedures` (+ `procedure_prices`, `treatment_plan_items`) = módulo clínico **dormente** (sessões, convênio, plano de tratamento).
- Regra: vendável/agendável → `products`. Procedimento clínico → `procedures` (quando o módulo clínico ativar).
- Fusão real (modelo de extensão: `products` base + `procedure_details` 1:1) só na Fase 3.

---

## Riscos mapeados (do pivô multi-vertical)
- **R1** n8n hardcoded em `responde-uai` (TENANT_ID, token, webhook) → Fase 2.2
- **R2** defaults `'responde-uai'` em ~60 tabelas → Fase 2.1
- **R3** isolamento RLS → Fase 0 (núcleo) + 2.3 (clínico)
- **R4** `if isClinic` espalhado na UI → Fase 2.4
- **R5** IA não-ciente do vertical no nível de tool → Fase 3.1
- **R6** chave tenant (`subdomain` vs `tenant_id`) → verificar na Fase 2
- **R7** drift de schema (colunas duplicadas em `leads`) → Fase 1.1 (auditoria)

---

## ADRs (decisões de arquitetura)

### ADR-001 — Configuração de vertical: incremental, não plataforma (2026-05-24)
- **Contexto:** sistema multi-vertical (agência, clínicas) com forks por módulo espalhados (`isClinic ? ...`). Opções: (a) plataforma de config "pra tudo" (estilo metadata da Salesforce) vs (b) consolidação incremental.
- **Decisão:** **incremental.** Criado `src/config/moduleConfig.ts` como **seam canônico do vertical**, começando pela terminologia (Cliente/Paciente, rota). Telas genuinamente diferentes (`ClinicDashboard`×`AgencyDashboard`, `ClinicAgenda`×`Agenda`) seguem **explícitas via routers**. Catálogo em `moduleProductConfig.ts`.
- **Por quê:** estágio "provar o modelo" (2 verticais + UE lean). Abstração prematura custa mais que duplicação (Sandi Metz / AHA). Salesforce/Shopify construíram a plataforma de metadado **incrementalmente**, não em big-bang. Investir na plataforma só com estratégia + recursos pra muitos verticais.
- **Gatilho de promoção:** reavaliar migrar mais traços (menus, etapas de funil) pro registro — ou construir uma plataforma de config — **quando: (1) entrar o 3º vertical, OU (2) a UE virar produto recorrente.** Decisão por evidência, não aposta.
- **Regra:** `moduleConfig` é só **dado declarativo** (não vira 2ª linguagem). Comportamento fica no código. Crescer pela Regra de Três.
- **Feito (v1):** `moduleConfig.ts` + `useModuleConfig()`; refatorados `FinancialDashboard`, `GoalsTab`, `FinancialAlerts` (terminologia).

## Backlog de correções (UX/produto)
- **Mavie envia "textão"** — respostas muito longas num único balão de WhatsApp. Pouco natural. Corrigir com: (a) prompt mais conciso e/ou (b) quebrar a resposta em mensagens menores antes de enviar. O workflow `ATTO - Mavie` já faz isso (Parser Chain → SPLIT → Loop com `DIGITANDO`/Wait); replicar no `ATTO - Mavie CRM`. Prioridade: média. _(reportado 2026-05-24)_

## Diário de bordo

> Atualizado por mim (Claude) ao fim das sessões + por job automático diário (~20:51) a partir do git.
> Mudanças de banco (migrations via MCP) não aparecem no git → registradas manualmente aqui.

### 2026-10-06
- **Integração Mavie (SDR da Atto) com o CRM:** contrato em `INTEGRACAO_MAVIE_ATTO.md` (chat da Mavie). Decisões fechadas: número da Atto `553131912315` (fixo, sem 9º dígito); funil Novo, Qualificando, Proposta, Coleta de dados, Contrato enviado, Ganho, Perdido; status em inglês no banco com tradução na API; trava humana de 6h ao enviar, sem prazo ao desativar a IA.
- **Banco (migrations, não estão no git):**
  - `whatsapp_devices`: criado o device da Atto (553131912315) com o token único; device do `responde-uai` desativado (sem número, token inválido); `UNIQUE(api_token)`. `tenant_config`: Atto com número novo e `ai_mode=off`; `responde-uai` sem número.
  - Endurecimento: `tenant_id` NOT NULL em 12 tabelas (leads, customers, deals, invoices, contracts, products, chats, chat_messages, tasks, audit_logs, api_keys, whatsapp_devices); `UNIQUE(tenant_id, message_id)` em `chat_messages`; função `normalize_phone_br` (fixo nunca recebe o 9); `UNIQUE` de telefone normalizado em `leads` (não apagados) e índice em `customers`; `audit_logs` só leitura para usuários.
  - Limpeza (autorizada): 5 deals da Atto e 5 itens apagados; convite pendente da Lorrany removido do tenant Oddom e recriado no tenant da Atto. Backups `_backup_*_20261006` (fechados para a API) aguardam validação para serem apagados.
- **n8n:** workflow `ATTO - Mavie CRM` despublicado (webhook público com fallback de tenant/token e `service_role` em texto no nó CONFIG; obsoleto sem o número do Responde Uai). Versão `6b535aaf-d9e5-40d5-8f43-b17dac39903c` para restaurar.
- **Código:** NFS-e inativa por `NFSE_ENABLED=false` (`src/config/features.ts`); aviso de telefone duplicado ao criar/importar lead.
- **API da Mavie (`mavie-atto-api` v2, edge function):** auth HMAC própria (`verify_jwt=false`), 6 rotas de leitura + `escrita/mensagem` (as outras de escrita respondem 501). Banco (fora do git): tabelas `integration_keys/rate/idempotency`, funções `integration_*` (security definer, só `service_role`), crons de limpeza, estado humano/mavie em `chats` (`attendant_state`, `human_since`, `human_until`), tenants de teste `atto-teste` e `atto-teste-b` com chaves de teste. Triggers legados (`set_chat_device_id`, `set_message_tenant_id`, `set_tenant_id_from_profile`) recriados com nomes qualificados por causa do `search_path` vazio. Suíte de 67 testes passou. Contrato em `INTEGRACAO_MAVIE_ATTO.md` v0.7.
- **API da Mavie, fase 2 (v3):** rotas de escrita `lead`, `evento`, `etapa`, `tarefa`, `converter-lead` e `cliente` ativas (funções `integration_escrita_*`, helpers `integration_stage_*`, `integration_doc_kind`, `integration_email_ok`). Eventos viram atividades `mavie_evento`; mudança de etapa grava `stage_history`; `ganho` exige evento `contrato_assinado`. Suítes do sandbox: 67 (fase 1) e 52 (fase 2) passando. Funil da Atto criado em `pipeline_stages` (7 etapas com slug, tenant `atto-digitale`; não havia leads a migrar).
- **Webhook `mavie-humano` + Inbox pelo servidor:** edge function `crm-inbox` (ações send, state, test, dispatch); tabelas `integration_webhooks` (URL e segredo no Vault) e `integration_outbox` (fila com reenvio exponencial, cron `crm-webhook-dispatch` a cada minuto, segredo do cron no Vault); RPCs `crm_chat_state`, `crm_outbox_claim/done`, `crm_integration_enabled`. Inbox: envio via servidor (pausa a Mavie e só envia com o 2xx do n8n), card Ativar/Desativar IA na lateral da conversa (só em tenant com a integração), token do device write-only no formulário. Testado no sandbox (sucesso, 500, timeout, supersede, retry). Pendente: confirmar envio no Inbox em produção e então bloquear leitura de `whatsapp_devices.api_token` pelo navegador; configurar URL/segredo do `atto-digitale` (`crm_webhook_set`).
- **Funções antigas desligadas:** `swift-action` (cópia antiga da mavie-chat, lia qualquer chat por id sem checar tenant), `mavie-chat` e `extract-lead` redeployadas como stub 410 (o MCP não exclui função; excluir pelo painel quando quiser); `crm-webhook-stub` idem. Código de `mavie-chat` e `extract-lead` removido do repo (histórico no git). A página `MavieChat.tsx` (só super admin) passa a dar erro até ser removida. `bant-daily-summary` e o cron continuam.
- **Uso da `service_role` (logs da API, 24 h):** só edge functions do próprio Supabase usam chave secreta; nenhum n8n chamou a API do CRM. A chave antiga só ficou gravada no nó CONFIG do workflow `ATTO - Mavie CRM` (despublicado). Rotação: criar chaves novas (publishable/secret) no painel, trocar no Vercel e nas funções, desativar as legadas; rotacionar o JWT secret legado derrubaria anon e sessões.
- **Chaves e cron (07/10):** site passou a ler `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` do ambiente (Vercel), `.env` saiu do git (`.env.example` no lugar), chaves legadas (`anon` e `service_role`) desativadas no painel; API da Mavie e edge functions seguem funcionando (chave secreta nova). Rotação do token do AvisaAPI dispensada por decisão do Jader (sem tela de troca; custo de reconectar o número). Cron `bant-daily-summary` desagendado e função virou stub 410 (resumo diário da IA interna saiu do produto; dados antigos ficam em `ai_daily_summaries`; para voltar, recriar o cron e a função). Aviso de Disk IO do Supabase: cron `crm-webhook-dispatch` passou a 2 min e só chama a função se houver evento pendente; limpeza diária de `cron.job_run_details`.
- **Webhook `mavie-humano` ligado na Atto (07/10):** segredo no Vault com o nome `crm_webhook_atto-digitale` (o CRM acha por nome; `integration_webhooks.secret_id` virou opcional), URL `https://hooks-atto.attodigitale.com/webhook/mavie-humano`, Key ID `crm`. Teste assinado com telefone fictício (humano e depois mavie): os dois eventos foram aceitos com 2xx. A partir daqui o Inbox da Atto só envia depois do 2xx do n8n e o botão Ativar/Desativar IA aparece. Para desligar: `update integration_webhooks set active=false where tenant_id='atto-digitale'`.
- **Token do AvisaAPI no Vault (07/10):** o gatilho `trg_whatsapp_devices_token_to_vault` leva todo token gravado em `whatsapp_devices.api_token` para o Vault (`avisa_token_<device_id>`), deixa só o marcador `vault:<id>` na coluna e guarda o hash em `api_token_hash` (mantém um token, um dono). O navegador e o anon perderam o SELECT da coluna; a escrita continua (formulário do device). Leitura pelo servidor via `crm_device_token(tenant, device)`. Envio do Inbox testado em produção (mensagem chegou no WhatsApp), conversa de teste `Jader (teste)` no tenant da Atto, Inbox visível em tenant com a integração ligada. Quem precisar do token em texto (n8n antigo) não o encontra mais na tabela.
- **BANT estruturado (08/10):** `escrita/lead` aceita `bant.orcamento_valor`, `prazo_nivel`, `autoridade_nivel`, `necessidade_nivel`; faixas de orçamento por tenant em `bant_budget_bands` (Atto: 4.000 / 2.000 / 900, verba mensal), `integration_bant_apply` recalcula score BANT (pesos da tela), qualificado (>= 60) e temperatura (hot >= 75, warm >= 40). Selo de status do lead agora conhece todos os status e mostra a etapa; ficha aberta atualiza a cada 5 s. Inbox: polling 2 s na conversa aberta, 5 s na lista; auditoria da API após a resposta.
- **Limpeza (08/10):** página `MavieChat.tsx`, rota `/mavie` e item de menu removidos (a função `mavie-chat` já era stub). Funções-stub no Supabase (`swift-action`, `mavie-chat`, `extract-lead`, `bant-daily-summary`, `crm-webhook-stub`) a excluir pelo painel pelo Jader (o MCP e a CLI sem login não excluem). Conversa `Jader (teste)` e leads de teste da Atto, e o sandbox `atto-teste`/`atto-teste-b`, ficam até o Jader avisar.
- **Funções do banco fechadas (10/10):** das 51 funções SECURITY DEFINER abertas ao anônimo sobraram 7 (convite e apoio das regras de acesso); as demais só `service_role`. Achados graves corrigidos: `get_totp_secret_for_login` devolvia segredo de 2FA de qualquer usuário (agora só o próprio), `disable_totp_2fa`, `enable_totp_2fa`, `save_backup_codes`, `reset_failed_login`, `increment_failed_login` e as funções `query_*`/`*_from_ai` estavam abertas. Todas as funções do `public` agora têm `search_path` fixo. Teste: 67 + 52 verificações da API passam. Rollback: reconceder EXECUTE a `anon`/`authenticated` por função. Conta e tenant `ulisses-teste` excluídos a pedido do Jader. Limpeza do tenant da Atto (conversa, lead e tarefa de teste do Jader). Caixa de confirmação Sim/Não (`useConfirm`) ao excluir lead, remover etapa do funil e cancelar convite. Pendência conhecida: `src/pages/admin/AdminUsers.tsx` importa `useAdminUsers`, que não existe em `useSuperAdmin.ts` (página do painel master quebrada, não é nova).
- **Catálogo e carteira da Atto (10/10):** 35 serviços do ATTO_MASTER (Parte 4) cadastrados no tenant `atto-digitale`; os 6 antigos desativados. Carteira atual (valores praticados, propostas ganhas com linhas de serviço, MRR R$ 4.118): Fran R$ 300 (dia 10), Kenia/BKSoares R$ 450 + R$ 600 (dia 01), NJ R$ 460 (dia 15), Oddom R$ 561 (dia 01) e R$ 797 + R$ 450 (dia 28), Sonho Meu/Augusto R$ 500 (dia 25). Datas de início: Oddom 22/04/2025, Sonho Meu 06/11/2024, Fran/Kenia/NJ 15/05/2023 (aproximada, entre abril e junho de 2023, a confirmar). Dados dos clientes vieram das telas da NFS-e. Divergência anotada: telefone da NJ no CRM (38 9962-7663) difere do da NFS-e ((38) 9996-2766).
- **FALHA CRÍTICA CORRIGIDA (10/10): autopromoção em `profiles`.** A regra "Users can update own profile" não limitava colunas: qualquer usuário logado podia pôr `is_super_admin=true`, trocar `role`/`tenant_id` e ver todas as empresas (inserir perfil de convite com `is_super_admin` também). Provado em transação desfeita, sem sinal de abuso (só 1 super admin existe). Correção: gatilho `trg_profiles_guard` (`profiles_guard()`): chamadas diretas do site só mudam super admin/empresa se forem super admin; cargo só super admin ou administrador da empresa (e nunca o próprio); estado da conta, convite e bloqueio de login só super admin ou administrador da empresa. Funções internas e `service_role` passam livre (`current_user` fora de authenticated/anon). Contra-teste como agente: bloqueado; editar nome/telefone próprio continua funcionando. Varredura de isolamento entre empresas (leitura e escrita) sem outros achados. Painel master: `useAdminUsers` criado, com confirmação ao mexer em super admin e ao desativar. `config.toml` organizado (funções publicadas separadas das antigas não publicadas).
- **Revisão de usabilidade (10/10, navegador do app logado na Atto):** datas sem hora deslocadas em um dia (`parseDateOnly` em `src/lib/date-utils.ts`), Dashboard contava todas as propostas como abertas, LTV zerado e menu sem função em Clientes, KPIs em 2 colunas no celular, cabeçalho fixo com só o conteúdo rolando (`AppLayout` com altura da janela), filtro de status dos leads com os status reais do funil, barra de filtros responsiva. 6 serviços antigos inativos da Atto apagados (35 serviços, 7 categorias). Dashboard: cartões Faturamento mensal (mensalidades dos clientes ativos) e No funil (propostas abertas + valor estimado dos leads em andamento); gráfico virou Funil de leads (quantidade por etapa).
- **Ganho cria o cliente (12/10):** `useEnsureCustomer` (src/hooks) centraliza: ao mover proposta para Ganho (kanban, lista ou ficha) ou lead para etapa de ganho, se já há cliente ligado (por proposta, lead, CPF/CNPJ ou e-mail) só vincula (e soma a mensalidade nova); se os dados estão completos cria sozinho; se falta nome, contato, e-mail válido ou telefone abre `CompleteCustomerDialog` (cancelar não registra o ganho). Substitui o `DealWonModal` (que criava cliente com e-mail e telefone falsos e levava ao Financeiro oculto). Validação de CPF/CNPJ em `src/lib/documents.ts`. Propostas CleanTime (DL-2026-0007, R$ 800 setup + R$ 1.588,90/mês) e BioLift Opção A (DL-2026-0008, US$ 1.797 + US$ 97/mês convertidos a R$ 4,9918, preço de lançamento mantido) cadastradas em Negociação.
- **Pendências de segurança:** rotacionar token AvisaAPI e `service_role` (estavam em texto no n8n e no `PROJETO_MASTER_CRM.md`); token do device ainda legível pelo navegador até o envio do Inbox ir para o servidor; 51 funções SECURITY DEFINER executáveis por anon/authenticated; remover `swift-action`, `mavie-chat`, `extract-lead` e pausar o cron `bant-daily-summary` se a IA interna acabou.

### 2026-09-01
- **O que mudou:** Sem atividade de dev entre 24/05 e hoje (job automático de diário também parou de rodar nesse período). Retomado com uma sessão grande:
  - **Pivô de produto — "CRM puro":** ocultados do menu Financeiro, Mavie IA, Inbox e Integrações (código/rotas mantidos, só saíram da navegação). Sidebar "Produtos" virou "Serviços"; categorias fixas de serviço (Marketing Digital/Automação/Consultorias/Add-ons) viraram campo livre por tenant, com sugestão do que já foi cadastrado.
  - **Leads:** novo seletor Pessoa Jurídica/Pessoa Física (troca CNPJ↔Nome Completo) + campo "Origem do cliente" (Tráfego Pago/Orgânico/Prospecção Ativa/Indicação/Outro), gravado em `how_found_us` (coluna já existia, sem uso). Migration `person_type` em `leads` (default `pj`).
  - **Dashboard:** removidos MRR, "Resumo da Mavie IA" e "Receita Mensal" (financeiro/IA fora da fase atual); removido "Tickets abertos" (página órfã, sem entrada no menu). "Leads por Origem" agora usa `how_found_us` em vez do `source` técnico.
  - **Primeiro tenant de teste criado:** `ulisses-teste` (agency, isolado), usuário `ulisseslopes1993@gmail.com` — acesso manual via SQL direto (signup + `accept_invite`), não pelo fluxo padrão de convite por e-mail.
  - **🔴 Achado e corrigido em produção (crítico):** 12 views (`patient_summary`, `customer_360_view`, `financial_summary_view`, `whatsapp_devices_safe` etc.) eram `SECURITY DEFINER` com grant de leitura pro papel `anon` — qualquer pessoa sem login lia dado de todos os tenants (CPF de paciente real da Oddom incluso). Corrigido com `security_invoker=on` + revoke de `anon`; testado e confirmado fechado. Também travadas 2 funções de limpeza (`cleanup_old_messages_balanced`, `cleanup_chat_webhook_logs`) que `anon` podia disparar pra apagar dado de todos os tenants.
  - **Pendência de segurança, não urgente:** 51 funções RPC ainda chamáveis por `anon`/`authenticated` (maioria inofensiva, tenant-scoped) e 66 funções sem `search_path` fixo — merece varredura dedicada depois, não bloqueia lançamento.
- **Por quê:** primeiro cliente possível se aproximando; simplificar o produto pro essencial de CRM e fechar o buraco de segurança antes de qualquer onboarding real.
- **Áreas/arquivos:** `AppSidebar.tsx`, `moduleProductConfig.ts`, `NewProductDialog.tsx`, `ProductSelectorDialog.tsx`, `Products.tsx`, `NewLeadDialog.tsx`, `Dashboard.tsx`, `AppHeader.tsx`, `useProducts.ts`; banco (migration `person_type`, views/funções de segurança — não estão no git).

### 2026-05-24
- **O que mudou (commit `3a38bb4`):** Fase 1.2 fechada.
  - G1 Relatórios: religado à página real `Reports`; removidos os dados mock (receita, crescimento %, MRR, CAC) — reais onde há fonte, zero honesto onde não há.
  - G3 Tarefas: criado `TaskDetailsSheet` (detalhe + checklist + status + excluir).
  - G2 Configurações: removidas abas "Em breve" (Equipe redundante c/ Usuários; Notificações sem motor).
  - G4 Fiscal: senha do certificado não é mais retornada ao navegador (write-only).
- **Por quê:** tornar a agência operacional e honesta (nada de "operacional falso"), conforme diretriz de vitrine.
- **Decisões registradas:**
  - **G4 camada 2** (criptografia at-rest da senha) → **gated**: fazer junto com a ativação da NFS-e (precisa do assinador + chave no Vault).
  - **Relatórios Salvos** (criar/rodar/duplicar/editar/agendar) → **feature dedicada futura**, não micro-fix. Hoje só favoritar/deletar funcionam.
  - `Integracoes.tsx` (/google-calendar) vs `Integrations.tsx` (/configuracoes/integracoes) → **não é drift**; páginas distintas, nomes confusos. Renome opcional, baixa prioridade.
- **Fase 1.3 — IA cadastra/atualiza lead (CONCLUÍDA):**
  - Nova edge function **`extract-lead`** (isolada; `mavie-chat` intocada) — lê a conversa, faz upsert do lead por `chat_id` (merge, nunca apaga com null), BANT **progressivo** (score recalculado), tags sugeridas pela IA, auditoria (`Mavie IA`). Deploy v1 + testada (criou lead real `a9eb990d`).
  - n8n: nó **`EXTRAIR_LEAD`** após `ENVIAR_WHATSAPP` (fire-and-forget). Workflow `ATTO - Mavie CRM` publicado (versão `4ccab499`).
  - **Pendência:** roda só no caminho `ai_mode=auto`; capturar lead no caminho operador é melhoria futura. Custo: +1 chamada LLM por rajada.
  - **Mudança de n8n NÃO está no git** (registro manual aqui).
- **Fase 1.4 — IA interna: resumo BANT diário (CONCLUÍDA):**
  - Tabela `ai_daily_summaries` (RLS: leitura por tenant, escrita service_role). _(migration — não está no git)_
  - Edge function **`bant-daily-summary`**: lê leads, calcula funil (por etapa, qualificados, quente/morno/frio, parados >7d), IA gera resumo + ações, grava por tenant/dia. Deploy v1 + testada (resumo real gerado).
  - **pg_cron** `bant-daily-summary` diário às **11:03 UTC (08:03 BRT)** chamando a função. _(migration — não está no git)_
  - Card **"Resumo da Mavie IA"** no Dashboard da agência (`Dashboard.tsx`).
  - Decisão: aprovado A+A (card + pg_cron). WhatsApp pro gestor = incremento futuro.
- **Fase 2 — portão multi-tenant (início):**
  - **2.3 RLS clínico → VERIFICADO (sem migration):** `odontogram`, `procedure_prices`, `treatment_plan_items` já estavam isolados por subquery na tabela-pai (patients/procedures/treatment_plans + `get_my_tenant_id()`). Dado de paciente protegido.
  - **`role_permissions` isolado:** `rp_select`/`rp_write` escopados pela tabela `roles` (leitura inclui cargos globais `tenant_id IS NULL`; escrita só do próprio tenant + `is_tenant_admin()`). _(migration — não está no git)_
  - **2.1 (default `responde-uai`, 60 colunas) → ADIADO e ACOPLADO ao 2.2.** Trocar o default agora quebraria o `SALVAR_MENSAGEM` do n8n (insere em `chat_messages` sem `tenant_id`, depende do default). Será feito junto de tornar o n8n tenant-agnóstico (setar `tenant_id` explícito). É o próximo passo do portão multi-tenant.
  - **2.2 n8n tenant-agnóstico → FEITO** (versão ativa `3b586302`): nós `RESOLVE_DEVICE` (lookup em `whatsapp_devices` por `api_token = body.token` do webhook) + `TENANT` (tenant_id/api_token resolvidos, fallback `responde-uai`). `CRIAR_CHAT`/`SALVAR_MENSAGEM` setam `tenant_id`; `Converte_LID`/`ENVIAR_WHATSAPP` usam o token do tenant. _(n8n não está no git)_
  - **2.1 ainda pendente:** falta confirmar que TODO insert `service_role` nas 60 tabelas seta `tenant_id` (ex.: o insert da resposta do assistente em `chat_messages` feito pela `mavie-chat`) antes de virar os defaults. Verificar antes de aplicar.
  - **Backlog:** o webhook traz `SenderAlt` (número real, ex. `553194770836@s.whatsapp.net`) mesmo em `@lid` → poderia substituir a chamada `Converte_LID`. Otimização futura.
  - **Filtro `from_me` → FEITO** (versão ativa `6b535aaf`): `GRUPO1` agora ignora `is_group` **OU** `from_me`. Sem isso, mensagens enviadas pela IA/negócio viravam chat-fantasma + resposta-a-si-mesmo. Descoberto pela execução 755 (processava o nº do negócio `553196402610`).
  - **Limpeza:** removidos 2 chats-fantasma do "Jader" (nº do negócio `553196402610` e LID `154734887473310`); mantido o real `b33019fa` (553194770836, 61 msgs).
  - **Backlog (n8n):** filtrar também `status@broadcast` (status do WhatsApp viram chat). Resiliência no Gemini 503 (retry). Inbox em tempo real (salvar antes do buffer de 15s). Limpar fantasmas antigos restantes (Renan/Santiago/Cliente com número `@lid`, chat `status@broadcast`).
  - **Fase 2.1 → FEITO (portão multi-tenant COMPLETO):**
    - `mavie-chat` v9: passou a gravar `tenant_id` na **coluna** de `chat_messages` (antes só no `metadata`, dependia do default).
    - Virados os **60 defaults** `tenant_id` de `'responde-uai'` → `get_my_tenant_id()` (loop). Confirmado: 0 com `'responde-uai'`, 69 com `get_my_tenant_id()`. _(migration — não está no git)_
    - Efeito: autenticado que esquecer tenant_id pega o próprio tenant; `service_role` que esquecer **estoura alto** (não vaza). Pipeline ativo todo (n8n + edge functions) seta explícito.
    - **Fase 2 fechada:** 2.1 ✅ · 2.2 ✅ · 2.3 ✅ · 2.4 ✅ · role_permissions ✅. Sistema pronto, em isolamento, pra entrar o 2º tenant (clínicas-modelo).
    - **⚠️ RISCO/DRIFT descoberto:** o `supabase/functions/mavie-chat/index.ts` do **repo** é uma versão DIFERENTE da **deployada**. Repo = tools ATIVAS (insere em `leads/appointments/tasks/escalation_logs`); deployado (v9) = simples (tools off). **Não fazer `supabase functions deploy mavie-chat` do repo sem reconciliar** — mudaria o comportamento do cérebro compartilhado E os inserts da versão do repo precisam setar `tenant_id` (agora obrigatório). Reconciliar deliberadamente: decidir a fonte de verdade + garantir `tenant_id` nos inserts.

### 2026-05-23
- **O que mudou:**
  - Fase 0 — blindagem multi-tenant (4 migrations aplicadas no banco):
    - Isolado `tags`, `sla_configs`, `task_templates` (policies "tenant_isolation" eram `true`).
    - Isolado `bank_accounts`, `revenue/expense/ticket_categories` (vazavam leitura).
    - Isolado `pipeline_stages` (+ `tenant_id`, backfill `responde-uai`).
    - Removido `produtos` (tabela legada PT) + função `buscar_produtos`.
  - Criado este `PLANEJAMENTO.md`.
  - Feita auditoria do vertical agência (punch list — ver Fase 1).
  - Agendado job diário de resumo (`resumo-diario-crm`).
- **Por quê:**
  - As policies/tabelas vazavam dados entre tenants — bloqueador de lançamento multi-tenant (e crítico antes de entrar dado de paciente das clínicas-modelo).
  - Padronizar a base limpa antes de replicar/escalar (e antes da trilha EU).
- **Áreas/arquivos:** banco (RLS/policies), `PLANEJAMENTO.md`, scheduled-tasks.
- **Achados da auditoria (Agência):** `Relatorios` (/relatorios) é stub; `Reports.tsx` pronto mas não roteado; abas "Em breve" em Configurações; Tarefas sem modal de detalhe; senha de certificado fiscal sem criptografia; páginas duplicadas (`Relatorios`/`Reports`, `Integracoes`/`Integrations`).

- **Vários contatos por empresa e acesso por papel (12/10):** tabela `contacts` (lead/cliente; nome, cargo, setor, telefone, e-mail, nota, papel decisor/influenciador/usuário/barreira, principal), seguem o lead ao virar cliente; telefone de contato resolve a mesma empresa na API da Mavie. Rota `POST /v1/escrita/contato` (upsert, só decisor concede papel decisor/principal) e `leitura/cliente` devolve a lista. Faturas, contrato e valores de propostas só para decisor (filtro no SQL, `integration_papel`); demais recebem status geral e `encaminhar_equipe`. UI: bloco "Outros contatos" nas fichas de lead e cliente (`ContactsSection`). CleanTime: Saulo (principal) + Luciano (decisor). Testes de sandbox 39/39 e 20/20.

- **Tarefas na Agenda (13/10):** a Agenda (`Agenda.tsx`) mostra as tarefas com data e as recorrentes abertas (diária, semanal, mensal) no calendário, no painel do dia e na lista (próximos 60 dias); clicar abre os detalhes da tarefa. As repetições são calculadas na tela (`lib/task-occurrences.ts`, checagem em `task-occurrences.check.ts`), não gravadas no banco; tarefa concluída não se repete. Corrigido também o kanban de tarefas vazio (faltava a FK `tasks_deal_id_fkey`).
- **Recorrência de tarefas (13/10):** gatilho `tasks_next_recurrence` no banco: ao concluir uma tarefa recorrente (diária, semanal ou mensal, por qualquer caminho: kanban, diálogo de resumo ou API), cria a próxima como "A fazer", com a próxima data futura (conta a partir da data da tarefa, nunca no passado; mensal de dia 31 cai no último dia do mês), checklist zerado e `parent_task_id` apontando para a anterior. Reabrir e concluir de novo não duplica. Testado em transação com rollback.
- **Áudio no Inbox (14/10):** sem player (a API não recebe arquivo). Mensagem `audio`/`ptt` com texto mostra o selo "Áudio transcrito" (`ChatMessage.tsx`); a Mavie manda a transcrição em `conteudo`. Player com arquivo no Storage fica para quando o volume justificar. Bug visto: resposta da Master Clínica chegou como `[texto]` (o fluxo n8n mandou o marcador).
- **Reações e mensagens interativas (14/10):** respostas que chegavam como `[texto]` no Inbox eram reação (emoji) e mensagem automática com botão; o fluxo n8n mandava o marcador. API v8 aceita `tipo: "reacao"` (grava `reactionMessage`, prévia "Reagiu com X"); fluxo Mavie ajustado e publicado; Inbox mostra "Reagiu com ❤️" e trata marcadores `[imagem]` etc. com texto claro; as duas linhas antigas foram corrigidas no banco.
- **CleanTime ganha e vira cliente (28/10):** DL-2026-0007 em Ganho, mensalidade R$ 1.473,00 (Atto Atende Básico R$ 384,10 conforme revisão de 23/10), implementação R$ 800 em 2 parcelas de R$ 400 (1ª paga com a 1ª mensalidade; 2ª com a de 23/11) registradas nas notas do cliente. Reaproveitado o cliente criado por engano a partir do lead do número do Jader (`e46ab4b2`), agora ligado ao lead do Saulo.
- **Ficha de lead sem telefone (28/10):** a ficha quebrava com lead sem telefone (BioLift, contatos nos EUA) por `lead.phone.replace` em valor nulo; Ligar, WhatsApp e Telefone só aparecem quando há telefone.
- **Agenda pela Mavie (04/11):** rotas `leitura/disponibilidade` e `escrita/agendamento` (API v9) sobre a tabela `appointments`, com janela seg a sex 08:00 a 19:00 imposta no banco (`agenda_config`: grade 30 min, antecedência 2 h, responsável Jader, link de vídeo pendente). Reserva com trava por agenda (sem horário duplo), duplicado devolve o existente, descrição em base64. Sandbox 45/45 mais teste de corrida (1 de 6). Agenda e formulário aceitam "Por telefone". Pendências: link de videochamada do Jader, sincronização com Google Agenda (funções não publicadas), aviso `agendamento_alterado` ao n8n (fase 2).
- **Aviso de agenda ao n8n (04/11, fase 2):** gatilho `appointments_notify_mavie` enfileira `agendamento_alterado` (remarcado ou cancelado) dos compromissos criados pela Mavie; vai pelo mesmo webhook HMAC do `mavie-humano`, com campo `tipo` (o evento de estado não tem). Fila ganhou `tipo` e `payload`; `crm_chat_state` só substitui avisos de estado; `crm-inbox` v4 monta o corpo. Gatilho à prova de falha (nunca trava a edição da Agenda). Desligado por padrão (`notificar_alteracoes`), ligar após o receptor do n8n tratar `tipo`. Testado em transação desfeita.
- **Serviços e contratos do cliente (03/12):** serviço criado na ficha do cliente gravava proposta EM ABERTO com valor R$ 0 e mensalidade R$ 0 (o `createDeal` forçava etapa/status e o gatilho `update_deal_totals` somava `total` nulo). Corrigido no banco: `deal_products_fill` preenche subtotal/total; `update_deal_totals` classifica pela nota ou pelo produto recorrente; `customer_mrr_sync` recalcula a mensalidade do cliente (soma dos serviços ganhos) em qualquer alteração; excluir serviço leva o contrato junto (`deal_delete_contract`); número de contrato por maior existente. Telas: todo serviço nasce com contrato (início, duração ou indeterminado, renovação, dia de vencimento; `lib/contracts.ts`, `ContractFields`), as duas abas usam o mesmo cadastro, Serviços mostra a vigência e tem Excluir, Contratos mostra duração e tem Excluir contrato, campo de desconto não reformata mais ao digitar (`PercentInput`). Contratos criados para os 8 serviços ganhos existentes (prazo indeterminado; CleanTime 6 meses, dia 23). TABLADO: duas cópias do mesmo serviço (DL-2026-0009 e 0010) continuam para o Jader excluir uma. Pendente fora do Atto: 2 propostas do tenant `responde-uai` com valor 0 pelo mesmo defeito antigo.
- **Varredura visual completa (04/12):** teste como usuário no navegador (tenant `responde-uai`, dados `ZZ TESTE` apagados ao fim). Achados e correções: (1) datas sem hora (`date`) lidas como UTC mostravam um dia a menos e marcavam "atrasado" no dia do vencimento (tarefas, faturas, contratos, Dashboard); novo `daysOverdue` e `parseDateOnly` em `lib/date-utils.ts`; (2) Financeiro lia o mês seguinte para trás (`new Date("2026-12-01")` caía em 30/11: cards em novembro, projeção pulando fevereiro), corrigido em Dashboard, Fluxo de Caixa e DRE; (3) filtros e métricas de tarefas usavam o "hoje" em UTC (virava amanhã depois das 21h); (4) Agenda e atividade de lead gravavam o horário digitado como UTC (10:00 virava 07:00): agora convertem; (5) botão "Agendar" do lead abria uma atividade que não aparece na Agenda; agora marca reunião de verdade já ligada ao lead (`appointments.lead_id`); (6) lead com proposta nova avança sozinho para a etapa "Proposta"; (7) ganhar lead ou proposta agora cria o contrato `CT-AAAA-NNNN` (antes `CTR-xxxxxx` sem prazo, ou nenhum) e atualiza Clientes/Contratos na hora (`useDeals.invalidate` cobre deals, customers e contracts); (8) produto do tipo "Mensal" sem a caixa "recorrente" ficava fora do MRR: o formulário marca junto e o produto de teste foi corrigido; (9) 2 propostas antigas do `responde-uai` recalculadas (valor R$ 1.542; antes R$ 0 no Dashboard). (10) Inbox no celular abria a ficha do contato sozinha por cima da conversa: agora só abre pelo botão; (11) títulos do cabeçalho "inbox", "agenda", "propostas" etc. apareciam em minúsculas: mapeados em `AppHeader`; (12) proposta ganha pelo modal de cliente deixava o lead na coluna antiga ("Prospecção" com status ganho): agora vai para a etapa de ganho (`useEnsureCustomer`). Pendências anotadas, sem correção: lead criado só aparece no kanban após recarregar (a cogitar); campo de telefone sem máscara; Agenda manual não checa conflito com reservas da Mavie. **Segunda rodada (04/12): leveza e pendências.** Carregamento: (a) perfil era buscado 2x na abertura + 1x em `useSuperAdmin`; agora 1 busca só (`AuthContext` expõe `isSuperAdmin`); (b) todas as telas viravam um pacote só: rotas em `React.lazy` (só Login/Dashboard/NotFound ficam no pacote inicial); (c) `getCurrentProfile` guardava nada e fazia `getUser` (rede) a cada gravação: agora usa a sessão local e guarda por usuário; (d) `useTenantModule` compartilha a busca em andamento; (e) `staleTime` padrão 30s (era 0, refazia tudo ao navegar); (f) Dashboard lia 5 tabelas em fila e `leads` 3x: agora tudo em paralelo, `leads` 1x; (g) diálogos Nova Tarefa/Proposta/Editar Proposta/Nova Fatura/Novo Chamado só montam abertos (antes cada tela carregava leads, clientes e propostas inteiros só por causa deles). Rolagem horizontal: kanban de Leads e de Tarefas viraram grade que quebra linha; `overflow-x` bloqueado em html/body, `main`, diálogos e gavetas. Pendências: lead novo entra no kanban na hora (cache otimista) e lead com etapa inexistente cai na 1ª coluna; tarefa com 'Lead/Cliente/Proposta' sem escolher o vínculo agora avisa em vez de salvar sem; telefone do lead com máscara (grava só dígitos); Agenda manual recusa horário que já tem agendamento (mesmo responsável); eixos de gráfico em R$ curto (`formatAxisBRL`).
