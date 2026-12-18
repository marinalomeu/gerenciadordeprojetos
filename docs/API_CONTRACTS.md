# Contratos HTTP — API atual

**Estado:** contratos iniciais tipados; alinhados às Pages Functions existentes em 17/12/2026.  
**Importante:** isso documenta o código versionado, não confirma operação remota. Neon não foi provisionado, as migrations não foram aplicadas e não há deploy.

## Convenções

- Base URL: mesma origem da aplicação; endpoints começam em `/api`.
- Formato: JSON UTF-8.
- Sessão: cookie HttpOnly emitido pelo servidor. O cliente não lê nem armazena token.
- Requisições autenticadas usam `credentials: "same-origin"` e `cache: "no-store"`.
- Erros usam `{ "error": "mensagem" }`; algumas validações podem incluir `details`.
- `401`: sessão ausente/inválida; `403`: usuário autenticado sem permissão; `404`: recurso inexistente ou deliberadamente ocultado; `503`: dependência ainda indisponível.
- Não conectar o browser diretamente ao Neon. Não incluir secrets no frontend.
- Tipos TypeScript: `src/lib/api/contracts.ts`. Cliente HTTP: `src/lib/api/client.ts`.

## Endpoints implementados

| Método | Endpoint | Autenticação | Estado |
|---|---|---|---|
| POST | `/api/auth/login` | Não | Implementado |
| GET | `/api/auth/me` | Sim | Implementado |
| POST | `/api/auth/logout` | Cookie opcional para revogação | Implementado |
| GET | `/api/projects` | Sim | Implementado |
| POST | `/api/projects` | Admin/Manager | Implementado |
| GET | `/api/tasks` | Sim | Implementado |
| GET | `/api/tasks/:id` | Sim, respeita projeto restrito | Implementado |
| GET | `/api/trash` | Sim, respeita projeto restrito | Implementado |
| PATCH | `/api/trash/:id` | Criador, Manager ou Admin | Implementado (restauração) |
| DELETE | `/api/trash/:id` | Criador, Manager ou Admin | Implementado (exclusão definitiva) |
| POST | `/api/tasks/:id/comments` | Membro com acesso à tarefa | Implementado |
| PATCH/DELETE | `/api/tasks/:id/comments/:commentId` | Autor, Manager ou Admin | Implementado |
| POST | `/api/tasks/:id/links` | Criador, responsável, Manager ou Admin | Implementado |
| DELETE | `/api/tasks/:id/links/:linkId` | Criador, responsável, Manager ou Admin | Implementado |
| GET/POST | `/api/tags` | Membro ativo; Viewer somente leitura | Implementado |
| PATCH/DELETE | `/api/tags/:id` | Membro ativo; Viewer somente leitura | Implementado |
| PUT | `/api/tasks/:id/tags` | Criador, responsável, Manager ou Admin | Implementado |
| POST | `/api/tasks/:id/time-entries` | Criador, responsável, Manager ou Admin | Implementado |
| PATCH/DELETE | `/api/tasks/:id/time-entries/:entryId` | Autor do registro, criador da tarefa, Manager ou Admin | Implementado |
| POST | `/api/tasks` | Sim, exceto Viewer | Implementado |
| PATCH | `/api/tasks/:id` | Criador, responsável, Manager ou Admin | Implementado |
| DELETE | `/api/tasks/:id` | Criador, Manager ou Admin | Implementado (envia à lixeira) |\n| GET/PUT | `/api/tasks/:id/dependencies` | Leitura: membro com acesso; escrita: criador, responsável, Manager ou Admin | Implementado (bloqueio visual, sem bloquear conclusão) |
| GET/PUT/DELETE | `/api/tasks/:id/recurrence` | Leitura: membro com acesso; escrita: criador, responsável, Manager ou Admin | Implementado no código; requer migration 0002 |\n| GET/POST | `/api/custom-fields` | Membro ativo; criação: Admin/Manager | Implementado; requer migration 0003 |\n| PATCH/DELETE | `/api/custom-fields/:id` | Admin/Manager | Implementado; requer migration 0003 |\n| GET/PUT | `/api/tasks/:id/custom-fields` | Leitura: membro com acesso; escrita: criador, responsável, Manager ou Admin | Implementado; requer migration 0003 |
| POST | `/api/admin/bootstrap` | Segredo de bootstrap, uso único | Implementado; não habilitar ainda |
| GET | `/api/health` | Não | Implementado |

## Formatos principais

### Sessão

`POST /api/auth/login`

```json
{ "email": "pessoa@empresa.com", "password": "senha" }
```

Resposta 200:

```json
{
  "user": {
    "id": "uuid",
    "email": "pessoa@empresa.com",
    "displayName": "Nome",
    "role": "Admin",
    "timezone": "America/Sao_Paulo"
  }
}
```

`GET /api/auth/me` retorna o mesmo objeto `{ "user": ... }`.  
`POST /api/auth/logout` retorna `{ "ok": true }` e limpa o cookie.

### Projetos

`GET /api/projects` retorna `{ "projects": [...] }`. Cada item contém `id`, `name`, `description`, `isRestricted`, `canViewContent`, `createdAt` e `archivedAt`. Admins/Managers podem usar `?includeArchived=true` para listar também projetos arquivados e restaurá-los via PATCH. Em projetos restritos sem acesso, a descrição é `null` e `canViewContent` é `false`.

`POST /api/projects` recebe:

```json
{
  "name": "Projeto",
  "description": "Descrição opcional",
  "isRestricted": false,
  "memberIds": ["uuid"]
}
```

O criador é incluído automaticamente. O total máximo é três membros, contando o criador. Resposta 201: `{ "id": "uuid", "created": true }`.

### Tarefas

`GET /api/tasks` retorna `{ "tasks": [...], "nextCursor": string | null }`, do mais novo para o mais antigo, em páginas de até 500 tarefas (`?limit=` menor é aceito). Para a próxima página, envie `?cursor=<nextCursor>`; `null` indica o fim. O frontend percorre todas as páginas. Cada tarefa contém:

- `id`, `title`, `description`, `status`, `priority`;
- `start_date`, `due_date`, `completed_at`, `created_at`, `updated_at`;
- `projects: [{ id, name }]`;
- `assignees: [{ id, displayName }]`.

**Atenção:** os nomes de campos principais da tarefa no GET ainda usam snake_case por refletirem a consulta SQL. Os relacionamentos são retornados em arrays separados no detalhe. Não converter silenciosamente no frontend; uma futura normalização deve ser coordenada e refletida nos contratos.

`POST /api/tasks` recebe:

```json
{
  "title": "Preparar análise",
  "description": null,
  "status": "Backlog",
  "priority": "Medium",
  "startDate": null,
  "dueDate": null,
  "projectIds": [],
  "assigneeIds": []
}
```

`PATCH /api/tasks/:id` aceita os mesmos campos parcialmente. Arrays `projectIds` e `assigneeIds`, quando enviados, substituem as associações atuais. Resposta 200: `{ "updated": true }`.

`GET /api/tasks/:id` retorna `task`, `parent` (`{ id, title, status }` ou null), `subtasks` (tarefas filhas visíveis: `id, title, status, priority, start_date, due_date, completed_at, created_at, assignees, blocked_by_count`), `comments`, `tags`, `externalLinks`, `timeEntries` e permissões contextuais. O endpoint oculta tarefas associadas a projetos restritos sem acesso.

`DELETE /api/tasks/:id` marca `deleted_at`; não exclui definitivamente. Resposta 200: `{ "deleted": true, "retentionDays": 60 }`.

### Campos personalizados\n\n`GET /api/custom-fields` lista os campos ativos do workspace; `projectId` inclui os campos globais e os específicos daquele projeto. Admin/Manager podem solicitar `includeArchived=true`. `POST` cria definições globais (`projectId: null`) ou vinculadas a projeto, com `name`, `fieldType`, `isRequired` e `options` (obrigatório para `select`). Tipos: `short_text`, `long_text`, `number`, `date`, `select`, `checkbox`, `url` e `currency`.\n\n`PATCH /api/custom-fields/:id` altera nome, obrigatoriedade e opções; `archived: true/false` arquiva/restaura sem apagar valores históricos. `DELETE` exclui permanentemente a definição e os valores vinculados. Apenas Admin/Manager gerenciam definições.\n\n`GET /api/tasks/:id/custom-fields` retorna os campos globais e os campos dos projetos associados à tarefa, com valores atuais. `PUT` recebe `{ values: { "field-uuid": valor } }` e atualiza somente os IDs enviados; `null` ou string vazia remove um valor não obrigatório. Campos obrigatórios precisam estar preenchidos antes de salvar. Valores são validados conforme o tipo; URLs aceitam apenas HTTP/HTTPS. A alteração exige permissão de edição da tarefa.\n\n### Dependências entre tarefas\n\n`GET /api/tasks/:id/dependencies` retorna `{ dependencies: [...] }`, com título, status, vencimento e `is_satisfied` (verdadeiro quando a tarefa predecessora está Done). `PUT` recebe `{ dependsOnTaskIds: [uuid] }` e substitui a lista inteira. O servidor valida workspace, acesso a projetos restritos, duplicatas, autorreferência e ciclos; relações são soft-blocking e não impedem alteração manual de status ou conclusão. A escrita exige permissão de edição da tarefa.\n\n### Recorrência

`GET /api/tasks/:id/recurrence` retorna `{ recurrence: null }` quando a tarefa não pertence a uma série, ou a regra e os dados da ocorrência atual.

`PUT /api/tasks/:id/recurrence` cria ou atualiza a série. Para criar ou alterar toda a programação, envie `scope: "all_future"`, `frequency` (`daily`, `weekly`, `monthly` ou `custom`), `intervalCount`, `nextOccurrence`, e opcionalmente `weekdays` (0=domingo a 6=sábado) e `endsAt`. `custom` representa um intervalo fixo em dias. Para alterar somente a data da próxima ocorrência, envie `scope: "next"` e `nextOccurrence`. A próxima data deve ser posterior à ocorrência atual e não ultrapassar `endsAt`.

Ao concluir uma ocorrência, a API cria a próxima tarefa dentro da mesma transação da alteração de status. A nova tarefa herda título, descrição, prioridade, responsáveis, projetos, tags e checklist (subtarefas reiniciadas); as datas são deslocadas pelo intervalo entre ocorrências e o status inicial é `To do`. Comentários, links externos e registros de tempo não são copiados. A série avança uma ocorrência por vez, evitando pré-criar tarefas futuras.

`DELETE /api/tasks/:id/recurrence` cancela a série e impede novas ocorrências; não exclui tarefas já criadas nem a ocorrência atual. Enviar uma ocorrência individual à lixeira não cancela a série: a API pula essa ocorrência e cria a próxima. Excluir uma tarefa individual continua sendo uma ação separada.

### Subtarefas, comentários e links externos

Subtarefas são tarefas comuns com `parent_task_id` (D-157), em uma única camada. `POST /api/tasks` e `PATCH /api/tasks/:id` aceitam `parentTaskId` (uuid ou null para desvincular). Recusas: 400 se a tarefa for a própria mãe, se a mãe já for subtarefa ou se a tarefa tiver subtarefas; 404 se a mãe não existir, estiver na lixeira ou em projeto restrito sem acesso. `GET /api/tasks` inclui em cada tarefa `parent_task_id`, `parent_title`, `subtask_total`, `subtask_done`, `dependency_total` e `blocked_by_count`. Enviar a mãe para a lixeira envia as subtarefas junto; `GET /api/trash` lista só a mãe, com `trashed_subtasks`; restaurar ou excluir definitivamente a mãe vale para elas também. As rotas antigas `/api/tasks/:id/subtasks` foram removidas. Regras automáticas (D-158), aplicadas na mesma transação: subtarefa criada, alterada ou vinculada em Doing, Waiting, To Review ou Done leva a mãe em Backlog, To plan ou To do para Doing; mãe alterada para Done conclui as subtarefas que não estão em Done nem em Discarded. Cada mudança automática gera histórico de status. O status `Discarded` é aceito em todos os campos de status; dependências em Discarded contam como satisfeitas.

`POST /api/tasks/:id/comments` recebe `{ body }`; membros com acesso à tarefa podem comentar. Edição e remoção são exclusivas do autor, Manager ou Admin.

`POST /api/tasks/:id/links` recebe `{ url, label? }`; somente URLs HTTP/HTTPS são aceitas. Exclusão exige permissão de edição da tarefa.

### Tags e registros de tempo

`GET /api/tags` lista tags do workspace. `POST /api/tags` cria uma tag com `name` e `color`; `PATCH /api/tags/:id` altera nome/cor; `DELETE` remove a tag e suas associações. Viewer tem acesso somente de leitura.

`PUT /api/tasks/:id/tags` recebe `{ tagIds: [...] }` e substitui as tags associadas à tarefa, exigindo permissão de edição da tarefa.

`POST /api/tasks/:id/time-entries` recebe `mode: "timer"` para iniciar cronômetro ou `mode: "manual"` com `startedAt`, `endedAt` e, opcionalmente, `durationSeconds`, `description` e `memberId`. Somente Admin/Manager podem lançar em nome de outra pessoa. A restrição única do banco impede dois cronômetros simultâneos da mesma pessoa para a mesma tarefa.

`PATCH /api/tasks/:id/time-entries/:entryId` com `{ action: "stop" }` encerra cronômetro; sem action, permite ajustar descrição/duração de registro encerrado. DELETE remove o registro conforme permissão. Registros de tempo são exibidos no detalhe da tarefa.

### Lixeira

`GET /api/trash` lista até 500 tarefas excluídas visíveis ao membro. `PATCH /api/trash/:id` restaura uma tarefa, limpando `deleted_at`. `DELETE /api/trash/:id` exclui definitivamente. Restauração e exclusão definitiva são permitidas ao criador, Manager ou Admin, respeitando a visibilidade de projetos restritos. Todas as ações são auditadas.

### Atualização automática (D-161)

`GET /api/changes` (autenticado) devolve `{ revision: "<número>" }`. O número muda sempre que algum dado de trabalho é alterado, por qualquer pessoa ou pelo Claude; a interface recarrega quando ele muda.

### Conexão com Claude (D-160)

Endereço do conector: `https://<domínio>/mcp`. O Claude descobre o resto sozinho.

- `GET /.well-known/oauth-protected-resource` e `GET /.well-known/oauth-authorization-server` publicam os metadados (RFC 9728 / RFC 8414).
- `POST /oauth/register`: registro dinâmico de cliente público (`token_endpoint_auth_method: none`). Só aceita `redirect_uris` https em claude.ai/claude.com (e subdomínios) ou http em localhost/127.0.0.1. Limite de 30 registros por hora; clientes nunca autorizados somem depois de 1 dia.
- `GET /oauth/authorize`: exige `response_type=code`, `client_id`, `redirect_uri` registrado e PKCE `S256`. Pedido válido redireciona para `/#/conectar-claude?<mesmos parâmetros>`; cliente ou retorno inválido mostra página de erro, outros erros voltam ao Claude.
- `GET /api/claude/authorize?<parâmetros>` (cookie de sessão): `{ clientName, redirectHost, requestedScopes, allowedScopes, existing }`.
- `POST /api/claude/authorize` `{ query, decision: "approve" | "deny", scopes, confirmDestructive }`: devolve `{ redirectUrl }` com `code` + `state` (válido por 5 minutos, uso único) ou `error=access_denied`. Reautorizar o mesmo cliente atualiza a conexão em vez de criar outra. Viewer só aprova `read`.
- `POST /oauth/token` (form ou JSON): `authorization_code` (com `code_verifier`) ou `refresh_token` (rotação: o usado deixa de valer). Resposta `{ access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope }`.
- `POST /mcp` com `Authorization: Bearer`: JSON-RPC `initialize`, `ping`, `tools/list`, `tools/call` (lote aceito; notificações → 202). Sem token válido: 401 com `WWW-Authenticate: Bearer resource_metadata="…"`.
- Ferramentas: `list_projects`, `list_members`, `list_tasks` (busca, status, projeto, responsável ou `me`, prazo até, incluir concluídas, limite), `get_task` (escopo `read`); `create_task`, `update_task`, `add_comment` (escopo `write`); `move_task_to_trash` (escopo `delete`, exige `confirmed: true` quando a conexão pede confirmação).
- `GET /api/claude/connections`: conexões ativas da própria pessoa. `PATCH /api/claude/connections/:id` `{ scopes?, confirmDestructive? }` (leitura sempre mantida). `DELETE` revoga a conexão e todos os tokens na hora.

## Limitações atuais conhecidas

- Projetos ainda não têm arquivamento/restauração; DELETE é definitivo e exclusivo de Admin.
- A lixeira não possui paginação nem filtro de data; lista até 500 tarefas visíveis.
- Listagem de tarefas ainda não oferece filtros, ordenação ou paginação por query string; retorna até 500 tarefas visíveis.
- Não existem ainda APIs para relatórios agregados de tempo. Campos personalizados dependem da migration 0003; recorrência depende da migration 0002.
- O endpoint de bootstrap exige exatamente três usuários e um segredo; não executar antes de migration aplicada e configuração segura de secrets.
- A API depende de `DATABASE_URL`; sem ela, endpoints de domínio não estarão operacionais.

## Diretriz para integração das telas

Claude pode desenhar e implementar telas em paralelo. Para telas cujo backend ainda não existe, usar componentes e estados visuais sem afirmar persistência real. Não criar endpoints alternativos no frontend nem duplicar regras de autorização. Integrar cada módulo somente quando o endpoint correspondente estiver implementado e seu contrato atualizado neste documento e em `contracts.ts`.

## Próximas expansões estruturais

1. Projetos: GET detalhe, PATCH metadados/restrição, gestão de membros, arquivamento e exclusão conforme papel.
2. Tarefas: GET detalhe, filtros/paginação e normalização consistente de DTOs.
3. Lixeira: listagem, restauração e expurgo após retenção, com autorização contextual.
4. Subtarefas, comentários, tags e links externos.
5. Registros de tempo, timer e relatórios.
6. Relatórios agregados de tempo e produtividade.
7. Testes de integração PostgreSQL e matriz de autorização completa.
