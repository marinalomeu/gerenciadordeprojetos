-- D-161: atualização automática da tela. Um contador único avança a cada alteração nos dados
-- de trabalho (tarefas, comentários, projetos, sprints, metas...). O app consulta só esse número
-- (GET /api/changes) e recarrega os dados quando ele muda. Sessões, auditoria, tentativas de login
-- e tokens do Claude ficam de fora para não gerar recargas à toa.

CREATE TABLE data_revision (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision bigint NOT NULL DEFAULT 0,
  changed_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO data_revision (id) VALUES (1);

CREATE FUNCTION bump_data_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE data_revision SET revision = revision + 1, changed_at = now() WHERE id = 1;
  RETURN NULL;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'workspaces', 'members', 'projects', 'project_members', 'tasks', 'task_projects', 'task_assignees',
    'task_comments', 'tags', 'task_tags', 'task_dependencies', 'time_entries', 'custom_field_definitions',
    'task_custom_values', 'task_recurrence_rules', 'task_external_links', 'task_private_access',
    'sprints', 'task_sprints', 'goals', 'goal_key_results', 'goal_key_result_tasks', 'goal_check_ins'
  ] LOOP
    EXECUTE format('CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH STATEMENT EXECUTE FUNCTION bump_data_revision()', t || '_bump_revision', t);
  END LOOP;
END;
$$;
