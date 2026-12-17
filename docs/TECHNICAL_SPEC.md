# Especificação técnica — Gerenciador de Projetos

Status: arquitetura-base aprovada; especificação inicial em consolidação.  
Fonte de verdade: este repositório.  
Restrição não negociável: custo recorrente de R$ 0, sem ativar recursos pagos sem autorização explícita.

## 1. Objetivo técnico

Construir uma aplicação web responsiva para três pessoas inicialmente, com modelo de dados relacional, permissões rigorosas, tarefas compartilhadas entre projetos sem duplicação e evolução possível sem reescrever o núcleo.

## 2. Stack aprovada

- Frontend: React + Vite + TypeScript.
- Hospedagem: Cloudflare Pages, inicialmente em subdomínio gratuito `*.pages.dev`.
- API server-side: Cloudflare Pages Functions (runtime Workers), sujeita a prova de conceito e validação das cotas gratuitas.
- Banco: Neon PostgreSQL, plano Free.
- Autenticação preferencial: Neon Managed Better Auth, sujeita à validação de cadastro/convite, login, sessão, recuperação, logout e verificação de token na API.
- Acesso a dados: Drizzle ORM e driver serverless do Neon na camada server-side; migrations SQL/Drizzle versionadas no GitHub.
- Validação de entrada: Zod ou alternativa equivalente.
- Estilização: Tailwind CSS e componentes acessíveis.
- Código, migrations e documentação: GitHub.
- Idioma inicial: pt-BR.
- Restrição: R$ 0 recorrentes; não ativar plano pago ou recurso com cobrança sem aprovação explícita.

## 3. Justificativa da escolha do Neon

Neon foi escolhido como provedor PostgreSQL por combinar banco relacional gerenciado, branches copy-on-write, compute que escala a zero e cotas gratuitas adequadas ao porte inicial de três pessoas. O branching permite validar alterações de schema e dados em ambientes isolados antes de aplicar no banco principal.

A referência oficial consultada em dezembro de 2026 indica no Free: 100 CU-hours por projeto/mês, 1 GB Postgres por projeto, 5 GB de transferência pública por projeto/mês, 10 branches por projeto, até 60.000 MAU em Managed Better Auth, 6 horas de histórico de restauração e uma snapshot manual. O compute escala a zero após cinco minutos sem atividade. Ao atingir cotas, o compute pode ser suspenso até o próximo período ou upgrade; o plano Free não deve gerar cobrança automática. Revalidar limites antes do lançamento.

Neon foi preferido ao Supabase nesta revisão por oferecer maior cota inicial de Postgres, branching útil para desenvolvimento assistido por IA e não pausar o projeto por inatividade: o compute escala a zero e retoma na próxima consulta. A escolha tem um custo arquitetural: a SPA precisa de API server-side própria para não expor credenciais nem confiar autorização ao cliente.

Não habilitar Neon Data API por padrão. A documentação recomenda Functions ou handlers existentes para APIs genéricas; Data API é principalmente uma via de compatibilidade para aplicações PostgREST/Supabase já existentes.

## 4. Limites gratuitos e continuidade

### Neon Free — limites relevantes
- 100 CU-hours de compute por projeto/mês.
- 1 GB de armazenamento Postgres por projeto (até 20 GB totais na conta).
- 5 GB de transferência pública por projeto/mês, compartilhados entre produtos do projeto.
- Até 10 branches por projeto.
- Até 60.000 MAU no Neon Managed Better Auth.
- Compute escala a zero após 5 minutos sem atividade.
- Histórico de restauração instantânea de 6 horas e uma snapshot manual.
- Sem backups agendados automáticos equivalentes a um plano pago; manter exportação externa.

### Cloudflare Pages / Functions
- Usar Pages para servir a SPA e Pages Functions somente para endpoints necessários.
- Validar limites vigentes do plano Free de builds e requisições Workers/Functions antes do deploy.
- Não introduzir Durable Objects, Workers pagos ou outros serviços cobrados sem aprovação.

### Medidas obrigatórias
- Monitorar compute, armazenamento, transferência, branches e requisições.
- Implementar exportação periódica do Postgres e testar restauração em branch isolada.
- Manter migrations versionadas no GitHub.
- Evitar anexos no MVP; links externos continuam sendo a solução aprovada.
- Não fazer upgrade automaticamente. Se a cota não atender, otimizar, reduzir escopo, migrar para outra opção gratuita ou pedir autorização expressa.

Os limites e políticas dos fornecedores mudam; revalidar antes do deploy e periodicamente.

## 5. Arquitetura lógica

```text
Browser
  └── React + Vite + TypeScript (Cloudflare Pages)
        ├── Neon Managed Better Auth client (sessão/login; se aprovado após POC)
        └── Cloudflare Pages Functions (API server-side)
              ├── valida JWT/sessão e origem da requisição
              ├── aplica autorização por usuário, workspace e projeto
              ├── valida payloads e regras de domínio
              └── Neon serverless driver / Drizzle
                    └── Neon PostgreSQL
                          ├── tabelas do produto
                          ├── neon_auth (gerenciada pelo Neon Auth)
                          └── auditoria e dados operacionais

GitHub
  └── código, migrations, documentação e CI
```

Princípios:
- O navegador nunca recebe `DATABASE_URL`, senha Postgres ou credenciais privilegiadas.
- Não realizar consultas de domínio diretamente do browser ao Postgres.
- Toda operação passa pela API server-side, que autentica e autoriza cada ação.
- Um JWT válido identifica o usuário, mas não concede acesso automático a qualquer registro.
- Aplicar menor privilégio à role de banco usada pela aplicação; separar credenciais de migração e runtime.
- Considerar PostgreSQL RLS como defesa em profundidade para tabelas críticas, além da autorização da API. A estratégia final de claims/contexto de sessão será definida e testada na POC.
- Não habilitar Neon Data API por padrão.
- Estado local do frontend é apenas apresentação/cache; o banco é a fonte canônica.

## 6. Domínios do modelo relacional

O modelo físico será detalhado em migrations, mas deverá contemplar estes domínios:

### Organização e identidade
- profiles: extensão do usuário autenticado.
- teams/departments: equipes e departamentos.
- team_memberships: relação usuário-equipe, incluindo subequipes quando aplicável.
- workspace_settings: fuso padrão e configurações gerais.
- user_preferences: fuso individual, calendário, notificações e preferências de interface.

### Projetos e acesso
- projects: metadados, criador e configurações.
- project_members: associação de membros a projetos.
- project_access: regras de projetos restritos, sem confundir visibilidade da existência com permissão de abrir conteúdo.
- roles / permissions / user_permission_overrides: perfis-base e permissões personalizáveis globais por usuário.

### Tarefas
- tasks: entidade canônica; pode existir sem projeto.
- task_projects: relação N:N entre tarefas e projetos; uma tarefa compartilhada permanece um único registro.
- task_assignees: até três responsáveis.
- task_status_history: histórico de transições.
- task_comments: comentários e menções.
- task_links: links externos.
- task_subtasks: subtarefas com ciclo de vida próprio, sem subníveis.
- task_checklist_items: itens marcáveis da descrição, com progresso calculado.
- task_dependencies: relações predecessora/sucessora soft-blocking.
- task_labels / labels: etiquetas e associação N:N.
- task_custom_field_values: valores de campos personalizados.
- task_time_estimates / time_entries / active_timers: estimativas, registros e cronômetros.
- task_recurrence_series: configuração da série e geração de ocorrências.
- task_deletion_records ou campos de soft delete: lixeira de 60 dias e restauração.

### Configuração e produtividade
- custom_fields: definição global ou por projeto, tipo, validação, obrigatoriedade, valor padrão e arquivamento.
- saved_views: filtros e visualizações privadas por usuário.
- notification_preferences / notifications: preferências e central de notificações.
- audit_events: trilha de alterações, inclusive ações de integrações IA.
- ai_integrations / ai_permissions: identidade, autorização, escopos, revogação e política de confirmação.

A definição exata de colunas, índices, constraints, chaves estrangeiras e políticas RLS será documentada antes da primeira migration.

## 7. Regras de integridade essenciais

- task_projects é N:N; nunca duplicar a tarefa para cada projeto.
- Tarefas sem projeto são válidas.
- No máximo três responsáveis por tarefa.
- Subtarefas não podem ter subtarefas.
- Status da tarefa principal não é calculado pelas subtarefas.
- Dependências são soft-blocking: alertam, não impedem mudança manual.
- Datas/horários são armazenados de forma consistente (instantes em UTC quando houver horário); datas sem horário devem permanecer como datas civis, sem conversão que altere o dia.
- Conclusão registra timestamp; reabertura preserva histórico.
- Exclusão é lógica por 60 dias; exclusão definitiva segue permissões específicas.
- Recorrência cria nova ocorrência sem sobrescrever a ocorrência concluída.
- Cronômetros devem impedir duplicidade para o mesmo usuário e tarefa, mas permitir timers em tarefas diferentes.

## 8. Segurança e autorização

### Autenticação
- Neon Managed Better Auth é a opção preferencial, condicionada à prova de conceito.
- Cadastro/convites devem ser controlados por administradores; desativação de usuário deve bloquear novos acessos e invalidar/revogar sessões conforme as capacidades suportadas.
- Pages Functions valida JWT emitido pelo Neon Auth (JWKS/issuer) em toda requisição protegida.
- Perfis e permissões do produto ficam em tabelas próprias controladas, não em metadata editável pelo usuário.
- O token de autenticação não substitui a autorização de acesso a projetos e tarefas.

### Autorização e RLS
- Toda rota da API deve autenticar a sessão e aplicar autorização granular por operação.
- A autorização considera usuário, perfil/permissões globais, projeto, restrição de acesso e papel na tarefa.
- Nunca confiar em user metadata ou dados enviados pelo cliente para conceder permissões.
- Avaliar RLS como defesa em profundidade nas tabelas críticas; definir contexto seguro de usuário no Postgres sem permitir spoofing pelo cliente.
- Validar autorização nas relações associadas, não apenas na tabela principal.
- Testar acesso permitido e negado para Admin, Manager, Collaborator e Viewer, incluindo projetos restritos.

### Segredos
- Nunca colocar service_role, tokens de integração ou segredos no bundle do frontend.
- Segredos ficam em variáveis de ambiente/segredos de funções server-side.
- Chaves de IA são fornecidas/configuradas de forma segura; não armazenar em texto aberto.

## 9. Auditoria

Registrar ao menos:
- ator (usuário ou integração IA);
- ação;
- entidade e identificador;
- timestamp;
- campos alterados ou resumo antes/depois, evitando dados sensíveis desnecessários;
- origem da ação;
- resultado quando relevante.

Usuários comuns não podem editar ou apagar a auditoria. Consulta respeita permissões.

## 10. Notificações e tempo real

- A central de notificações é persistida no Neon Postgres.
- A interface poderá atualizar por polling eficiente ou mecanismo realtime somente após validar uma opção gratuita; Neon Realtime está em beta e não será presumido como requisito.
- Preferências individuais determinam quais eventos são exibidos.
- Evitar notificações duplicadas por evento/tarefa/destinatário.
- Push web 24h e 1h antes do vencimento depende de mecanismo de agendamento e envio compatível com custo zero; validar Pages/Workers cron ou alternativa gratuita antes de prometer funcionamento.
- Resumos programados exigem mecanismo agendado. Escolher somente após validar cotas e limites.

## 11. Integrações IA

- Cada integração possui identidade e autorização revogável.
- O escopo nunca excede as permissões do usuário autorizador.
- Ações são registradas em audit_events.
- Exclusões exigem confirmação humana como padrão inicial.
- A camada de integração não recebe service_role irrestrita para uso geral; operações devem validar escopo e permissões no servidor.
- Protocolo/API de integração será especificado após validar a forma de conexão desejada e os limites gratuitos.

## 12. Frontend e experiência

- Navegação inspirada em ClickUp e Notion, sem reprodução literal.
- Identidade: fundo off-white; azul escuro empoeirado para navegação e detalhes; cores semânticas independentes para status, prioridade, tags e alertas.
- Logo VALOR INTERNACIONAL branca no canto superior esquerdo, sobre área azul escuro, preservando transparência e proporção.
- Componentes acessíveis, estados de carregamento/vazio/erro e feedback claro.
- Desktop prioritário; responsividade funcional para celular.
- Separar componentes de domínio, páginas, serviços de dados, validações e tipos.

## 13. Estratégia de qualidade

- TypeScript strict.
- Validar entradas no cliente e novamente no servidor/banco.
- Testes unitários para regras puras (prazo, recorrência, permissões, progresso).
- Testes de integração para operações de dados e RLS.
- Testes end-to-end para autenticação, criação/edição de tarefas, compartilhamento entre projetos, filtros, recorrência e lixeira.
- Testes negativos de segurança: usuário sem acesso não pode ler nem alterar projeto/tarefa restrita.
- Migrations revisadas e testadas antes de aplicar no ambiente compartilhado.

## 14. Decisões ainda necessárias antes da implementação

1. Provar integração Cloudflare Pages Functions + Neon driver + Neon Managed Better Auth.
2. Fechar matriz de permissões e testes da API/RLS.
3. Definir processo de convite e primeiro administrador.
4. Definir push web e resumos programados em cotas gratuitas.
5. Definir autenticação e protocolo das integrações IA.
6. Definir backup/exportação externa, periodicidade, armazenamento e teste de restauração.
7. Fechar nomes/contextos dos projetos iniciais, se usados em seed/demonstração.
8. Confirmar protótipos e critérios de aceite.
9. Revalidar preços, cotas e termos antes de publicar.

Nenhum recurso será implementado nem serviço provisionado até aprovação explícita do usuário.

## 15. Modelo relacional proposto — primeira versão

Esta seção transforma os domínios conceituais em uma proposta implementável. Os nomes são sugestões técnicas; constraints e migrations deverão ser revisadas na prova de conceito antes de tocar o banco principal.

### Convenções
- Chaves primárias UUID geradas no banco.
- Timestamps em `timestamptz` armazenados em UTC; datas sem horário em `date`.
- Tabelas operacionais com `created_at`, `updated_at` e, quando aplicável, `created_by`.
- Exclusão lógica somente nas entidades em que a regra de negócio prevê lixeira ou arquivamento.
- FKs explícitas e índices para FKs, filtros e ordenações frequentes.
- Valores de status/prioridade controlados por tabelas de referência ou enums versionados por migration; evitar strings livres.

### Identidade e workspace
- `workspaces`: nome, timezone, configurações e criador. Mesmo com um workspace inicial, manter a entidade para isolamento futuro.
- `workspace_members`: workspace, auth_user_id, estado (invited/active/disabled), joined_at.
- `profiles`: auth_user_id, nome de exibição, avatar opcional, timezone individual e preferências.
- `departments`: workspace, nome, parent_department_id opcional, creator.
- `department_members`: department_id e workspace_member_id; permite múltiplos departamentos por pessoa.
- `roles`, `permissions`, `role_permissions`, `member_permission_overrides`: perfis-base e permissões globais personalizáveis.
- `workspace_settings`: configurações gerais separadas de preferências individuais.

### Projetos
- `projects`: workspace, nome, descrição, status/arquivamento, creator, datas opcionais e configuração de acesso.
- `project_members`: project_id, workspace_member_id e metadados de participação.
- `project_access_members`: allowlist de membros para projetos restritos.
- Exclusão de projeto deve ser lógica/arquivamento primeiro; exclusão definitiva somente por Admin e após validação de vínculos e política de retenção.

### Tarefas
- `tasks`: workspace, title, description, status_id, priority_id, start_date, start_at, due_date, due_at, completed_at, creator_id, deleted_at, deleted_by, recurrence_series_id, parent_task_id (somente para subtarefas).
- `task_projects`: task_id + project_id, unique composto.
- `task_assignees`: task_id + member_id, unique composto; validar máximo de três responsáveis por transação.
- `task_statuses` e `task_priorities`: catálogo e ordenação.
- `task_status_history`: status anterior/novo, ator e timestamp.
- `task_comments`: corpo, autor, timestamps e soft delete quando aplicável.
- `task_comment_mentions`: comentário e membro mencionado.
- `task_links`: URL, título opcional, criador.
- `task_subtasks`: task_id pai e campos próprios; alternativamente reutilizar `tasks` com `parent_task_id`, desde que constraint/trigger impeça terceiro nível. Preferir entidade única de tarefa para reusar comentários, responsáveis, histórico e datas.
- `task_checklist_items`: task_id, texto, posição, concluído, concluído_por e concluído_em.
- `task_dependencies`: predecessor_task_id, successor_task_id, tipo soft-blocking; unique composto e constraint contra auto-dependência.
- `labels` e `task_labels`: etiquetas por workspace e associação N:N.
- `custom_field_definitions` e `custom_field_values`: definições globais ou por projeto; valores tipados e validação no servidor.
- `task_templates` e `task_template_items`: modelos globais e elementos selecionáveis para duplicação.
- `saved_views`: proprietário, nome, filtros JSON validados, visualização e ordenação; sempre privadas no MVP.

### Recorrência, tempo e lixeira
- `recurrence_series`: regra (frequência, intervalo, dias selecionados), timezone, estratégia de geração, próxima ocorrência e estado.
- `recurrence_occurrences`: série, task_id, data prevista, estado e chave idempotente para impedir duplicação.
- `time_estimates`: tarefa, membro, duração estimada e unidade normalizada.
- `time_entries`: tarefa, membro responsável, autor do lançamento, início/fim ou duração, data de trabalho, descrição e origem (timer/manual).
- `active_timers`: membro, tarefa, started_at, paused_at e estado; índice único parcial para impedir mais de um timer ativo por membro+tarefa.
- `task_deletion_events`: tarefa, autor, deleted_at, restore_until e dados mínimos de auditoria; tarefa fica restaurável por 60 dias.
- Timer deve ser calculado no servidor com instantes UTC; não confiar em duração enviada pelo navegador sem validação.

### Notificações, auditoria e IA
- `notifications`: destinatário, tipo, entidade, payload mínimo, created_at, read_at e chave de deduplicação.
- `notification_preferences`: membro, evento, projeto opcional, canais habilitados e horários.
- `audit_events`: workspace, actor_type, actor_id, action, entity_type/id, timestamp, request_id e diff estruturado minimizado.
- `ai_integrations`: identidade da integração, proprietário, status, created_at e revoked_at.
- `ai_integration_scopes`: permissões concedidas, confirmação destrutiva e limites de escopo.
- Segredos/tokens de integração nunca devem ser persistidos em texto puro; armazenar somente hash quando for segredo verificável, ou usar secret store compatível e gratuito após validação.

### Constraints e índices prioritários
- Índices compostos para tarefas por workspace/status/due_date e workspace/created_at.
- Índices em task_assignees(member_id, task_id), task_projects(project_id, task_id), task_labels(label_id, task_id), notifications(member_id, read_at, created_at).
- Unique em task_projects, task_assignees, task_labels, task_dependencies e recurrence_occurrences(idempotency_key).
- Constraint/validação transacional para máximo de três responsáveis.
- Constraint para impedir subtarefa de subtarefa; se usar `parent_task_id`, validar também no servidor e, se necessário, trigger.
- Constraint contra dependência circular deve ser verificada por lógica transacional; não basta impedir apenas auto-referência.
- Consultas de All Tasks devem sempre filtrar por workspace e autorização antes de paginação/ordenação.

## 16. API e organização do código — proposta

### Estrutura sugerida
```text
src/
  app/                 # rotas, layouts e providers
  features/
    auth/
    dashboard/
    projects/
    tasks/
    calendar/
    workload/
    notifications/
    team/
    settings/
  components/          # componentes visuais compartilhados
  lib/                 # cliente HTTP, schemas, utilitários
  styles/
functions/
  api/
    auth/
    projects/
    tasks/
    comments/
    time/
    notifications/
    team/
    settings/
  _shared/             # auth middleware, authorization, db, errors
drizzle/
  migrations/
  schema/
tests/
  unit/
  integration/
  e2e/
```

### Regras para endpoints
- API versionada sob `/api/v1`.
- Endpoints REST orientados a recursos; operações compostas críticas executadas em transações.
- Paginação por cursor para listas grandes; limites máximos de page size.
- Zod valida params, query e body na entrada.
- Resposta de erro padronizada sem stack trace ou dados internos.
- Idempotency key para geração de ocorrência recorrente, notificações e operações que possam ser repetidas.
- Rate limiting básico por usuário/IP se houver mecanismo gratuito adequado; não adicionar Redis pago ou dependência externa sem aprovação.

Grupos mínimos:
- `/auth/*`: callbacks/integração necessários ao provedor de identidade.
- `/workspaces/*`, `/members/*`, `/departments/*`.
- `/projects/*`, `/projects/:id/members`.
- `/tasks/*`, `/tasks/:id/projects`, `/tasks/:id/assignees`, `/tasks/:id/subtasks`, `/tasks/:id/dependencies`, `/tasks/:id/comments`, `/tasks/:id/time-entries`.
- `/views/*`, `/calendar/*`, `/workload/*`, `/dashboard/*`.
- `/notifications/*`, `/preferences/*`.
- `/admin/*`, `/integrations/ai/*`, `/audit/*`.

## 17. Ambientes, migrations e branches

- GitHub `main` é a fonte de verdade; mudanças entram por commits pequenos e revisáveis.
- Neon production/default branch contém somente dados reais.
- Branch de desenvolvimento isolada para migrations e testes; branches efêmeras por feature quando necessário, respeitando o limite gratuito.
- Nunca usar dados pessoais reais em branches de teste; usar seed sintético.
- Drizzle migrations versionadas no repositório; aplicar primeiro na branch de desenvolvimento, executar testes e revisar diff antes de promover para produção.
- Credenciais de runtime e migration separadas; credencial de migration não entra no frontend nem em logs.
- Arquivos `.env*`, exceto `.env.example` sem valores, e configuração local do Neon devem estar no `.gitignore`.
- Deploy de frontend e API só após CI verde; rollback de código e restauração de banco são procedimentos separados.
- Não manter branches de Neon indefinidamente: apagar branches temporárias após validação.

## 18. Segurança: fluxo de cada requisição

1. Browser envia requisição HTTPS à Pages Function com sessão/token.
2. Middleware valida assinatura, issuer, audience, expiração e revogação conforme o mecanismo suportado pelo Neon Managed Better Auth.
3. Resolve o membro ativo e workspace; rejeita usuário desativado ou sem membership.
4. Carrega permissões globais e verifica acesso ao projeto/tarefa relacionado.
5. Valida payload e regras de domínio.
6. Executa operação usando credencial server-side de menor privilégio e transação quando necessário.
7. Registra audit_event para operações relevantes.
8. Retorna somente campos que o usuário pode visualizar.

A prova de conceito deve confirmar a forma oficial de validar sessão/token do Neon Auth em Cloudflare Pages Functions. Não presumir que um JWT do cliente pode ser validado apenas por decodificação; verificar assinatura e claims, ou usar o método server-side oficial do provedor.

## 19. Critérios mínimos para prova de conceito

A prova de conceito técnica, antes do MVP completo, deve demonstrar:
- Login, logout e persistência de sessão.
- Pages Function autenticada conectando ao Neon via driver serverless/Drizzle.
- Segredo do banco ausente do bundle do navegador.
- Leitura e escrita simples em tabela de teste.
- Endpoint negando requisição sem sessão válida.
- Endpoint negando membro sem acesso a workspace/projeto.
- Migration aplicada em branch de desenvolvimento e descartada sem afetar produção.
- Build e deploy em subdomínio gratuito Cloudflare.
- Teste de exportação e restauração do banco em branch isolada.
- Verificação do custo/uso dos planos Free sem habilitar billing ou upgrade.

A POC não deve conter dados reais da equipe nem habilitar serviços opcionais (Realtime, Object Storage, AI Gateway, Neon Functions) sem necessidade comprovada.

## 20. Pendências e decisões que exigem validação

- Confirmar documentação e compatibilidade do Neon Managed Better Auth com o modelo de SPA + Cloudflare Pages Functions; se houver incompatibilidade, apresentar alternativa antes de implementar.
- Validar na POC a entrega segura dos convites por e-mail ou, se não houver opção gratuita viável, disponibilização controlada do link para compartilhamento pelo Admin.
- Definir agendamento de lembretes/resumos sem custo adicional; não prometer push agendado antes da POC.
- Definir protocolo de conexão de Claude/ChatGPT, escopos e armazenamento seguro de credenciais.
- Definir rotina de backup externo, destino gratuito, retenção e teste de restauração.
- Definir dados iniciais e nomes dos projetos para seed.
- Aprovar protótipos e critérios de aceite de UX.
- Revalidar cotas/termos e estimativa de uso dos planos gratuitos antes do deploy.

Nenhuma infraestrutura foi provisionada e nenhuma migration foi aplicada. A próxima ação técnica é a POC isolada, após aprovação explícita.

## 21. Autorização e matriz de permissões

### Princípios

- Os quatro perfis-base são Admin, Manager/Leader, Collaborator e Viewer.
- As permissões são configuráveis por perfil/papel, mas o MVP não terá exceções individuais por usuário.
- Permissões são globais por usuário e não variam entre projetos. O acesso a projetos restritos é uma regra contextual independente e deve ser verificado em toda operação.
- O backend é a autoridade final: ocultar controles na interface não substitui autorização server-side.
- Nenhum usuário pode conceder a si mesmo permissões ou conceder permissões que excedam sua própria autoridade.
- Remoção de membro revoga imediatamente o acesso ao recurso; desativação invalida sessões.
- O último administrador ativo não pode ser removido ou rebaixado sem que outro administrador seja definido.

### Capacidades padrão dos perfis

| Capacidade | Admin | Manager/Leader | Collaborator | Viewer |
|---|---|---|---|---|
| Visualizar projetos aos quais tem acesso | Sim | Sim | Sim | Sim |
| Criar projetos | Sim | Sim | Não | Não |
| Configurar projeto | Sim | Sim, conforme regra contextual | Não | Não |
| Gerenciar membros do projeto | Sim | Sim, conforme regra contextual | Não | Não |
| Convidar/cadastrar usuários na plataforma | Sim | Não | Não | Não |
| Criar tarefas | Sim | Sim | Sim | Não |
| Editar tarefas | Sim | Sim | Quando responsável ou criador | Não |
| Excluir/restaurar tarefas | Conforme regras contextuais | Conforme regras contextuais | Conforme autoria e permissões | Restaurar se puder visualizar |
| Excluir projeto | Sim | Não | Não | Não |
| Administrar departamentos/subequipes | Sim | Somente se autorizado por Admin | Não | Não |
| Exportar relatórios/dados | Conforme permissões | Conforme permissões | Conforme permissões | Não |
| Gerenciar permissões | Sim | Não | Não | Não |
| Configurar integrações de IA | Sim | Não | Não | Não |

### Regras contextuais e de domínio

- Criador do projeto, gestores e administradores podem configurar o projeto e gerenciar/convidar membros, respeitando o controle de acesso.
- Apenas administradores podem excluir projetos.
- Responsáveis, criadores da tarefa, gestores e administradores podem editar tarefas.
- Comentários podem ser editados/excluídos por seus autores, gestores e administradores.
- Quem pode editar uma tarefa também pode gerenciar seus links externos.
- Administradores, gestores e criador do projeto podem gerenciar campos personalizados, respeitadas as configurações aplicáveis.
- Criador do apontamento, gestores e administradores podem editar registros de tempo; gestores e administradores podem lançar tempo em nome de terceiros.
- Cada pessoa visualiza seus próprios dados de produtividade; gestores e administradores visualizam dados da equipe.
- Qualquer usuário com permissão para visualizar a tarefa pode restaurá-la da lixeira.
- A exclusão definitiva de tarefas cabe a administradores, gestores e criadores das respectivas tarefas.
- Todos os colaboradores podem criar e editar etiquetas, conforme decisão já registrada.

### Requisitos de implementação e testes

- Centralizar a avaliação de capabilities em serviço de autorização server-side, com testes unitários e de integração.
- Testar separadamente papel global, autoria/responsabilidade, autorização explícita para administrar departamentos e acesso ao projeto restrito.
- Garantir que endpoints de listagem, busca, exportação, comentários, apontamentos, administração e integrações filtrem os dados antes de retorná-los.
- Registrar ator, ação, entidade, instante e resultado das operações administrativas e alterações de permissão, minimizando dados sensíveis nos logs.
- Viewer não recebe endpoints de exportação nem ações de escrita; acesso de leitura continua limitado aos projetos/tarefas autorizados.
- Não implementar exceções individuais no MVP. Alterações futuras nessa política exigem nova decisão explícita.


## 22. Bootstrap inicial e gestão de convites

### Primeiro administrador

- Não haverá cadastro público nem endpoint aberto de criação de workspace/usuário.
- O primeiro Admin será criado por procedimento de bootstrap protegido, executável uma única vez.
- O segredo temporário de bootstrap fica exclusivamente em variável/secret server-side; nunca no bundle do frontend, repositório ou logs.
- O bootstrap verifica que ainda não existe Admin/instalação inicializada, cria o primeiro Admin e marca o procedimento como consumido de forma transacional e irreversível pelo fluxo normal da aplicação.
- Após a criação, desabilitar o bootstrap. Não permitir que o workspace fique sem Admin ativo: a última conta Admin não pode ser removida ou rebaixada antes da promoção de outra.

### Convite para a plataforma

1. Admin informa o e-mail e seleciona o perfil-base.
2. Backend gera token criptograficamente seguro, de uso único, armazena somente hash e associa ao e-mail, perfil, emissor e validade de sete dias.
3. O destinatário abre o link, confirma controle do e-mail por mecanismo de autenticação compatível e configura a conta.
4. Consumo do convite e criação/associação do membro devem ocorrer de forma transacional; convite expirado, revogado ou já consumido é rejeitado.
5. Admin pode revogar convites pendentes e consultar seu estado.

O canal de entrega do link (e-mail transacional ou disponibilização controlada para compartilhamento pelo Admin) será escolhido na POC, priorizando custo zero. Não contratar provedor nem ativar serviço pago sem aprovação expressa.

### Convite para projeto

- Criador do projeto, gestores e Admin podem adicionar usuários já cadastrados na plataforma, respeitando permissões e visibilidade do projeto.
- Adicionar membro a projeto não cria conta nem concede perfil global diferente.
- Remoção de membro deve revogar imediatamente o acesso ao projeto.

### Auditoria e testes obrigatórios

- Registrar emissor, destinatário, data de criação, expiração, consumo e revogação, sem registrar token em texto puro.
- Testar bootstrap concorrente (somente uma execução pode vencer), reuso de segredo, tentativa após inicialização, token inválido/expirado/revogado/consumido, e-mail diferente do destinatário, revogação e inclusão em projeto sem membership na plataforma.
- Testar que usuários sem papel Admin não conseguem criar convites para a plataforma.


## 23. Integração de IA — somente Claude

A decisão D-148 em `docs/DECISIONS.md` restringe o MVP exclusivamente ao Claude. ChatGPT não faz parte do escopo atual.

- Cada usuário conecta sua própria conta Claude; não haverá conta compartilhada da equipe nem credencial central custeada pela plataforma.
- A conexão terá identidade própria, autorização explícita, escopos concedidos, estado de conexão e mecanismo de desconexão/revogação pelo próprio usuário.
- A integração só poderá acessar projetos e tarefas que o usuário conectado pode acessar e executar operações permitidas simultaneamente pelas permissões do usuário e pelos escopos concedidos.
- Operações previstas, condicionadas aos escopos: consultar projetos/tarefas; criar e editar tarefas e subtarefas; alterar status/prioridade; comentar; e excluir quando autorizado.
- Registrar ator humano, integração utilizada, ação, entidade, instante e resultado em auditoria. Não registrar tokens, credenciais ou conteúdo sensível desnecessário.
- A confirmação humana para ações destrutivas será configurável por conexão; execução sem confirmação exige habilitação explícita.
- A plataforma não contratará nem pagará consumo de API da Anthropic. O desenho utilizará mecanismos e limites da conta/serviço Claude do próprio usuário, quando suportados. Não presumir que uma assinatura Claude inclui acesso programático ou MCP remoto.
- A POC validará o mecanismo oficial de conexão Claude, autenticação/autorização, ciclo de vida de credenciais, revogação, limites, compatibilidade com MCP remoto e custo zero.
- Credenciais ficam exclusivamente no servidor/armazenamento seguro compatível; nunca no bundle frontend, localStorage, logs ou repositório. A API valida autorização e escopo em cada chamada.

## 24. Notificações adiadas

Notificações, central interna, push, lembretes, resumos, preferências de notificação e respectivos agendadores ficam fora do escopo ativo. Não implementar nem reservar recursos de infraestrutura para esses itens até retomada explícita do discovery. Referências anteriores a notificações nesta especificação e no modelo de dados ficam suspensas e não autorizam implementação.


## 25.1. Resultado de validação de compatibilidade MCP — Claude (17/12/2026)

A documentação oficial da Anthropic confirma conectores personalizados por MCP remoto nos planos Free, Pro, Max, Ultra, Team e Enterprise. No Free, o usuário pode manter um conector personalizado. Cada usuário conecta e autentica sua própria conta; em Team/Enterprise, a organização pode precisar habilitar o conector antes da autenticação individual. O endpoint precisa ser público, HTTPS na porta 443, e acessível a partir da infraestrutura Anthropic.

### Arquitetura candidata

- Hospedar um endpoint MCP remoto em Cloudflare Workers, separado do frontend estático Pages, usando transporte Streamable HTTP.
- Usar Workers OAuth Provider v1 como base para OAuth 2.1; Claude oferece identidade OAuth publicada (CIMD) e registro dinâmico. O provider Cloudflare suporta CIMD e DCR, mas CIMD exige habilitação e a flag `global_fetch_strictly_public`.
- Preferir papéis separados de Authorization Server e Resource Server, ligados por Service Binding; o Authorization Server requer KV para persistência.
- A rota `/authorize` é código da aplicação: o provider OAuth não autentica a pessoa. Deve validar a sessão humana e apresentar consentimento. A integração da sessão Neon Managed Better Auth nesse fluxo é um gate técnico obrigatório.
- No desenvolvimento local, o provider aceita URLs HTTP em loopback; isso permite testar OAuth/MCP localmente com MCP Inspector, mas não substitui teste remoto. Claude conecta ao endpoint a partir da infraestrutura Anthropic, exigindo HTTPS público na porta 443, salvo túnel corporativo.
- Implementar autenticação OAuth por usuário e autorização server-side em cada chamada.
- Reutilizar as regras de domínio e autorização do backend Neon; não duplicar regras de permissão dentro de cada ferramenta.
- Cada token deve identificar o usuário humano e a conexão Claude; revogação da conexão deve invalidar o acesso subsequente.
- Não confiar em identidade informada pelo cliente MCP em parâmetros ou argumentos de ferramentas.
- Não usar credencial compartilhada entre usuários nem expor segredos no navegador.
- Cloudflare documenta servidor MCP remoto com OAuth via Workers. O plano Workers Free documenta 100.000 requisições/dia e 10 ms de CPU por requisição; a POC deve medir autenticação, validação de tokens, chamadas ao Neon e latência dentro desses limites.
- Compatibilidade final com Claude, inclusive OAuth/DCR, renovação de tokens, descoberta de ferramentas, operações de escrita e revogação, depende de teste real da POC.

### Critérios de aceite da POC MCP

1. Conectar uma conta individual Claude Free e executar leitura e escrita permitidas.
2. Confirmar que um segundo usuário não acessa tarefas/projetos do primeiro.
3. Revogar uma conexão e comprovar que chamadas subsequentes são recusadas.
4. Testar permissões de leitura, criação, edição, comentários e exclusão, incluindo confirmação humana conforme configuração.
5. Verificar que logs/auditoria não armazenam tokens nem conteúdo sensível desnecessário.
6. Testar transporte Streamable HTTP e OAuth a partir do ambiente remoto Claude.
7. Medir consumo de Workers Free e confirmar que nenhuma chamada à API de modelo da Anthropic é realizada pela plataforma.

O plano completo da POC, incluindo gates e etapas local/remota, está em [docs/CLAUDE_MCP_POC.md](CLAUDE_MCP_POC.md). ChatGPT não será incluído na POC nem no MVP. Sua eventual inclusão exigirá nova decisão explícita.


## Autenticação simplificada do MVP — D-149 (2026-12-17)

A autenticação do MVP não usará Neon Managed Better Auth, OAuth, convites, recuperação automatizada de senha nem cadastro público. Haverá exatamente três contas criadas manualmente pela administração, cada uma identificada por um e-mail autorizado e uma senha definida manualmente.

Requisitos mínimos:
- A lista de e-mails autorizados será mantida no banco, com estado ativo/inativo; somente Admin poderá alterar contas.
- O login exige correspondência de e-mail cadastrado/ativo e senha válida. E-mail desconhecido nunca recebe sessão.
- Senhas nunca serão persistidas em texto puro; armazenar hash com algoritmo apropriado para senhas (Argon2id ou scrypt, conforme suporte operacional).
- Sessões opacas, aleatórias, com expiração e revogação server-side; cookie Secure, HttpOnly e SameSite adequado. Não armazenar tokens de sessão em localStorage.
- Aplicar rate limit e atraso progressivo no login; resposta de erro genérica para não revelar se um e-mail existe.
- Toda API deve verificar a sessão e as permissões no servidor. Ocultar telas no frontend não é controle de acesso.
- Desativar conta deve invalidar suas sessões. Troca de senha deve revogar sessões anteriores.
- Não implementar cadastro, convite por e-mail, login social ou recuperação de senha no MVP. Alterações de conta/senha serão operações administrativas manuais e documentadas.

A baixa sensibilidade dos dados permite evitar fluxos de identidade complexos, mas não elimina a necessidade de proteger credenciais e impedir acesso anônimo. D-149 substitui o desenho anterior baseado em Neon Managed Better Auth para o MVP. Autorização por papéis, permissões e projetos restritos permanece em vigor.
