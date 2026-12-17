-- D-154: tarefas de um projeto restrito excluído vão para a lixeira e continuam visíveis
-- só para quem participava do projeto (lista guardada no momento da exclusão).
CREATE TABLE task_private_access (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, member_id)
);
CREATE INDEX task_private_access_member_idx ON task_private_access(member_id);
