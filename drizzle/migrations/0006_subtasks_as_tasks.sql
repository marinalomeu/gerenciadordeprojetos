-- D-157: subtarefas passam a ser tarefas completas (nome, status, prioridade, datas, responsáveis,
-- projetos, dependências...). O que as diferencia é o vínculo com a tarefa mãe. Um nível só:
-- uma subtarefa não tem subtarefas próprias (garantido pela API).
ALTER TABLE tasks ADD COLUMN parent_task_id uuid REFERENCES tasks(id) ON DELETE SET NULL;
ALTER TABLE tasks ADD CONSTRAINT tasks_parent_not_self CHECK (parent_task_id IS NULL OR parent_task_id <> id);
CREATE INDEX tasks_parent_idx ON tasks(parent_task_id) WHERE parent_task_id IS NOT NULL;

-- Converte as subtarefas antigas (checklist simples) em tarefas filhas, com o mesmo id.
-- Herdam os projetos da tarefa mãe; ficam na lixeira junto com a mãe, se ela estiver lá.
INSERT INTO tasks (id, workspace_id, title, status, priority, completed_at, created_by, created_at, updated_at, deleted_at, parent_task_id)
SELECT s.id, p.workspace_id, s.title,
  CASE WHEN s.is_completed THEN 'Done' ELSE 'To do' END,
  'None', CASE WHEN s.is_completed THEN COALESCE(s.completed_at, now()) END,
  s.created_by, s.created_at + (s.position * interval '1 millisecond'), now(), p.deleted_at, s.task_id
FROM task_subtasks s
JOIN tasks p ON p.id = s.task_id
WHERE NOT EXISTS (SELECT 1 FROM tasks existing WHERE existing.id = s.id);

INSERT INTO task_projects (task_id, project_id)
SELECT s.id, tp.project_id
FROM task_subtasks s JOIN task_projects tp ON tp.task_id = s.task_id
ON CONFLICT DO NOTHING;

INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
SELECT s.id, s.created_by, NULL, CASE WHEN s.is_completed THEN 'Done' ELSE 'To do' END
FROM task_subtasks s;

-- A tabela antiga fica vazia (mantida por compatibilidade com versões em execução durante o deploy).
DELETE FROM task_subtasks;
