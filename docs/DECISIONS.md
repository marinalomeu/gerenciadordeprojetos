# Registro de decisões — Gerenciador de Projetos e Tarefas

Este arquivo registra decisões explicitamente confirmadas. Propostas e dúvidas ficam no briefing como questões em aberto.

| ID | Decisão | Estado |
|---|---|---|
| D-001 | ClickUp é a principal referência de produto e experiência. | Confirmada |
| D-002 | Notion é apenas referência para documentação contextual pequena; não haverá wiki nem armazenamento documental independente. | Confirmada |
| D-003 | O sistema atende inicialmente uma equipe com dois projetos e tarefas cotidianas. | Confirmada |
| D-004 | Uma tarefa pode existir sem vínculo com projeto. | Confirmada |
| D-005 | Uma tarefa pode estar associada a vários projetos. | Confirmada |
| D-006 | Tarefa compartilhada é um único registro; todos os seus dados são únicos e sincronizados entre projetos. | Confirmada |
| D-007 | Status padrão, nesta ordem: Backlog, To plan, To do, Doing, Waiting, To Review, Done. | Confirmada |
| D-008 | Start date e Due date são campos independentes e opcionais. | Confirmada |
| D-009 | Prioridades padrão: Urgent, High, Medium, Low e None. | Confirmada |
| D-010 | Deve existir All Tasks com todas as tarefas, inclusive tarefas sem projeto. | Confirmada |
| D-011 | All Tasks deve permitir filtros por datas, responsável, projeto, status, pontualidade e prioridade, além de busca e ordenação. | Confirmada |
| D-012 | São previstas List, Board, Calendar e Workload Views. | Diretriz definida; escopo por validar |
| D-013 | A plataforma será web responsiva, com estilo minimalista e profissional. | Diretriz inicial |
| D-014 | Perfis considerados: Administrador, Gestores/Líderes, Colaboradores e Visualizadores. | Proposta, permissões pendentes |
| D-015 | Uma tarefa pode ter até três responsáveis simultaneamente (de zero a três). | Confirmada |
| D-016 | Subtarefas são completas e possuem título, descrição, até três responsáveis, status, prioridade, datas, comentários e histórico próprios. | Confirmada |
| D-017 | A hierarquia é limitada a um nível: subtarefas não podem conter subtarefas. Descrições de tarefas e subtarefas podem conter checklists com itens marcáveis. | Confirmada |
| D-018 | O status da tarefa principal é manual e independente dos status das subtarefas. O sistema exibe o progresso agregado das subtarefas, mas não altera automaticamente o status principal. | Confirmada |

## Regras invariáveis de domínio

- Uma tarefa pode ter zero, um ou vários projetos.
- Relação tarefa–projeto é muitos-para-muitos.
- Nunca duplicar uma tarefa para representá-la em mais de um projeto.
- Status, prioridade, datas, descrição, responsáveis (até três), comentários, subtarefas e histórico pertencem à tarefa, não ao vínculo com o projeto.
- Subtarefas têm campos e acompanhamento próprios: título, descrição, até três responsáveis, status, prioridade, datas, comentários e histórico.
- O limite de até três responsáveis também se aplica individualmente a cada subtarefa.
- A hierarquia de subtarefas tem apenas um nível; não há subtarefas aninhadas.
- Descrições de tarefas principais e subtarefas podem conter checklists marcáveis; checklist não cria uma nova tarefa nem altera automaticamente o status.
- O status da tarefa principal é controlado manualmente e não muda automaticamente com base nas subtarefas.
- A interface pode exibir o progresso agregado das subtarefas (ex.: 3 de 5 concluídas), sem sincronização automática do status principal.
- Start date e Due date são opcionais e independentes.
- Nenhuma data de entrega significa No deadline, não atraso.
- Os sete status e cinco prioridades listados acima são os valores padrão aprovados.

## Como registrar novas decisões

Adicionar uma linha com identificador sequencial, descrição objetiva e estado (Confirmada, Proposta ou Rejeitada). Para decisões que alterem o comportamento do produto, atualizar também `docs/PRODUCT_BRIEF.md`.
