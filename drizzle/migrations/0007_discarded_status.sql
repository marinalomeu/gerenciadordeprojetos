-- D-158: status "Discarded" (cinza, depois de Done) para tarefas descartadas mas não apagadas.
-- O nome ainda pode mudar; trocar exige só uma nova migração com UPDATE e estes CHECKs.
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check
  CHECK (status IN ('Backlog','To plan','To do','Doing','Waiting','To Review','Done','Discarded'));
ALTER TABLE task_status_history DROP CONSTRAINT IF EXISTS task_status_history_to_status_check;
ALTER TABLE task_status_history ADD CONSTRAINT task_status_history_to_status_check
  CHECK (to_status IN ('Backlog','To plan','To do','Doing','Waiting','To Review','Done','Discarded'));
