# Sprints e metas — proposta de produto e contrato

Status: **implementado** (D-153). Banco em `drizzle/migrations/0004_sprints_goals.sql`; API em `functions/api/planning.ts`, `sprints*`, `sprint-tasks.ts` e `goals*`. No modo demonstração o estado continua só em memória.

## Definições acordadas com a responsável pelo produto (17/12/2026)

- **Sprints da área**: um sprint por vez para a área inteira, reunindo tarefas de qualquer projeto ou sem projeto.
- **Duração padrão de 2 semanas** (14 dias); datas editáveis.
- **Permissões**: Admin e Manager criam e editam sprints e metas; a pessoa responsável também atualiza o progresso da própria meta; os demais perfis apenas visualizam.
- **Metas** medidas por **número-alvo**, **tarefas vinculadas** e **resultados-chave (OKR)**.
- **Período das metas**: **trimestre** (Q1–Q4) ou **datas livres**.
- Tipos de meta: **da área** (gerais, não dependem de um projeto), **de projeto** e **de pessoa ou cargo**.


## API implementada

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/planning` | Retrato completo: `sprints`, `taskSprints` (`taskId, sprintId, carriedFrom`) e `goals` (com `keyResults` e `checkIns`). Respeita projetos restritos. |
| POST | `/api/sprints` | Cria sprint planejado `{ name, goal?, startDate, endDate }`. |
| PATCH | `/api/sprints/:id` | Edita `{ name?, goal?, startDate?, endDate? }`; `{ action: "start" }` inicia (409 se já houver ativo). Sprint encerrado não muda. |
| POST | `/api/sprints/:id/close` | `{ carryTo: "next" \| "backlog" }`; grava o resumo e, com `next`, compartilha as pendências com o próximo planejado (cria "Sprint N+1" de 14 dias se não houver). |
| PUT | `/api/sprint-tasks` | `{ taskIds, sprintId \| null }`: coloca as tarefas no sprint aberto (saindo do aberto anterior) ou no backlog. |
| POST | `/api/goals` | Cria meta (formato `Goal` sem `id`, `checkIns`, `createdBy`, `createdAt`). |
| PATCH | `/api/goals/:id` | Substitui os dados; resultados-chave com o mesmo `id` mantêm o histórico. |
| DELETE | `/api/goals/:id` | Exclui a meta e o histórico. |
| POST | `/api/goals/:id/check-ins` | `{ keyResultId, value, note? }` (só resultados numéricos). |
| PUT | `/api/goals/:id/key-result-tasks` | `{ keyResultId, taskIds }`. |

Permissões: Admin e Manager planejam; check-in também pela pessoa responsável (exceto Viewer); todos leem.


## Sprints

### Regras

1. No máximo **um sprint ativo** por workspace. Estados: `planned` → `active` → `closed`.
2. Uma tarefa **pode não ter sprint** (backlog) e pertence a **no máximo um sprint aberto** (planejado ou ativo) por vez.
3. Ao **encerrar**, as tarefas não concluídas **continuam registradas no sprint encerrado** e podem ser **compartilhadas com o próximo** sprint planejado (criado automaticamente com 14 dias se não houver), ou ficar sem sprint aberto (backlog). Assim o histórico de cada sprint mostra tudo o que passou por ele, e a tarefa mostra todos os sprints em que esteve. O status das tarefas não muda.
4. O encerramento grava um resumo imutável: total, concluídas, levadas adiante e data.
5. Burndown por número de tarefas restantes por dia, usando `completed_at` das tarefas.
6. Criar, editar, iniciar, encerrar e planejar: **Admin e Manager**. Demais perfis apenas visualizam (confirmado em 17/12/2026).

### Contrato sugerido

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/sprints` | Lista sprints (`id, name, goal, startDate, endDate, state, closedSummary`). |
| POST | `/api/sprints` | Cria sprint planejado `{ name, goal?, startDate, endDate }`. |
| PATCH | `/api/sprints/:id` | Edita `{ name?, goal?, startDate?, endDate? }`; `{ action: "start" }` inicia (409 se já houver ativo). |
| POST | `/api/sprints/:id/close` | `{ carryTo: "next" \| "backlog" }`; retorna o resumo e o sprint de destino. |
| PUT | `/api/sprints/:id/tasks` | `{ add?: string[], remove?: string[] }` (só sprints abertos) move tarefas para o sprint, tirando-as do sprint aberto anterior, ou de volta ao backlog; vínculos com sprints encerrados não mudam. |

`TaskSummary` passaria a incluir `sprint_ids: string[]` (todos os sprints da tarefa, em ordem; no máximo um aberto), ou a listagem de sprints traz `taskIds`.

Tabelas sugeridas: `sprints (id, workspace_id, name, goal, start_date, end_date, state, closed_summary jsonb, created_by, created_at)` e `task_sprints (task_id, sprint_id, added_at, carried_from_sprint_id)` — relação N:N, já que a tarefa levada adiante fica nos dois sprints — a definir pelo responsável pelo banco.

## Metas

### Regras

1. Uma meta tem **1 a 5 resultados-chave**; o progresso da meta é a **média** deles.
2. Resultado-chave **número-alvo**: `start`, `target`, `current`, `unit`. Progresso = `(current − start) / (target − start)`, limitado a 0–100%. Alvo menor que o inicial = meta de redução (ex.: tempo de resposta).
3. Resultado-chave **tarefas vinculadas**: progresso = tarefas concluídas ÷ vinculadas (automático).
4. **Saúde** comparando o progresso com o ritmo linear esperado para hoje: *no ritmo* até 10 p.p. abaixo; *em risco* até 25 p.p.; *atrasada* além disso; *concluída* em 100%; *não iniciada* antes do início do período.
5. **Responsável**: uma pessoa (membro) **ou** um cargo (texto, ex.: "Coordenação de parcerias"). Obrigatório para metas de pessoa ou cargo; opcional nas demais.
6. Atualizações (check-ins) guardam valor, comentário, autor e data, formando o histórico.
7. Criar, editar e excluir: **Admin e Manager**. Atualizar progresso: Admin, Manager ou a pessoa responsável. Os demais apenas visualizam (confirmado em 17/12/2026).
8. Metas de projeto restrito devem respeitar a mesma visibilidade do projeto.

### Contrato sugerido

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/goals?from=YYYY-MM-DD&to=YYYY-MM-DD` | Metas que se sobrepõem ao intervalo. |
| GET | `/api/goals/:id` | Meta com resultados-chave e check-ins. |
| POST | `/api/goals` | `{ title, description?, kind: "area"\|"project"\|"individual", projectId?, owner?: { kind: "person", memberId } \| { kind: "role", role }, period: { kind: "quarter", year, quarter } \| { kind: "custom", startDate, endDate }, keyResults: [...] }` |
| PATCH | `/api/goals/:id` | Edição parcial dos mesmos campos. |
| DELETE | `/api/goals/:id` | Exclui a meta e o histórico (tarefas não são afetadas). |
| POST | `/api/goals/:id/key-results/:krId/check-ins` | `{ value, note? }` atualiza o valor atual. |
| PUT | `/api/goals/:id/key-results/:krId/tasks` | `{ taskIds: string[] }` vincula tarefas. |

## Onde aparece na interface

- Menu lateral: **Sprints** e **Metas**.
- **Sprints**: sprint ativo com objetivo, indicadores e burndown; abas *Tarefas do sprint* (Board/List/Calendar/Workload), *Planejamento* (backlog → sprints por arraste ou seleção) e *Histórico*.
- **Metas**: filtro por trimestre ou todos os períodos e por tipo (área, projetos, pessoas e cargos, minhas); resumo de saúde; painel lateral da meta com resultados-chave, vínculo de tarefas e histórico.
- **Detalhe da tarefa**: campos *Sprint* e *Metas* vinculadas.
- **Projeto → Visão geral**: seção *Metas do projeto*.

## Em aberto

- Pontos de esforço (story points) no burndown — hoje o burndown conta tarefas.
- Cargos como cadastro próprio (hoje texto livre), possivelmente ligados aos departamentos previstos em Team.
- Widget de sprint e metas no Dashboard.
