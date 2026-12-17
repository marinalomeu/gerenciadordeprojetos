-- Sprints da área e metas (docs/SPRINTS_E_METAS.md, D-153).

CREATE TABLE sprints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  name varchar(120) NOT NULL CHECK (length(trim(name)) > 0),
  goal text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  state varchar(12) NOT NULL DEFAULT 'planned' CHECK (state IN ('planned','active','closed')),
  closed_summary jsonb,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sprints_dates_ck CHECK (end_date >= start_date)
);
CREATE INDEX sprints_workspace_idx ON sprints(workspace_id, start_date);
-- No máximo um sprint ativo por workspace.
CREATE UNIQUE INDEX sprints_one_active_uq ON sprints(workspace_id) WHERE state = 'active';

-- N:N: a tarefa levada adiante fica registrada no sprint encerrado e no seguinte.
CREATE TABLE task_sprints (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  sprint_id uuid NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
  carried_from_sprint_id uuid REFERENCES sprints(id) ON DELETE SET NULL,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, sprint_id)
);
CREATE INDEX task_sprints_sprint_idx ON task_sprints(sprint_id);

CREATE TABLE goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  title varchar(200) NOT NULL CHECK (length(trim(title)) > 0),
  description text,
  kind varchar(12) NOT NULL CHECK (kind IN ('area','project','individual')),
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  owner_member_id uuid REFERENCES members(id),
  owner_role varchar(120),
  period_kind varchar(8) NOT NULL CHECK (period_kind IN ('quarter','custom')),
  period_year int,
  period_quarter int CHECK (period_quarter BETWEEN 1 AND 4),
  start_date date NOT NULL,
  end_date date NOT NULL,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT goals_dates_ck CHECK (end_date >= start_date),
  CONSTRAINT goals_owner_ck CHECK (owner_member_id IS NULL OR owner_role IS NULL),
  CONSTRAINT goals_project_ck CHECK (kind <> 'project' OR project_id IS NOT NULL),
  CONSTRAINT goals_individual_ck CHECK (kind <> 'individual' OR owner_member_id IS NOT NULL OR owner_role IS NOT NULL),
  CONSTRAINT goals_quarter_ck CHECK (period_kind <> 'quarter' OR (period_year IS NOT NULL AND period_quarter IS NOT NULL))
);
CREATE INDEX goals_workspace_idx ON goals(workspace_id, start_date);

CREATE TABLE goal_key_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  title varchar(200) NOT NULL CHECK (length(trim(title)) > 0),
  type varchar(8) NOT NULL CHECK (type IN ('number','tasks')),
  start_value numeric NOT NULL DEFAULT 0,
  target_value numeric NOT NULL DEFAULT 100,
  current_value numeric NOT NULL DEFAULT 0,
  unit varchar(40)
);
CREATE INDEX goal_key_results_goal_idx ON goal_key_results(goal_id, position);

CREATE TABLE goal_key_result_tasks (
  key_result_id uuid NOT NULL REFERENCES goal_key_results(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (key_result_id, task_id)
);
CREATE INDEX goal_key_result_tasks_task_idx ON goal_key_result_tasks(task_id);

CREATE TABLE goal_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key_result_id uuid NOT NULL REFERENCES goal_key_results(id) ON DELETE CASCADE,
  value numeric NOT NULL,
  note text,
  author_id uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX goal_check_ins_kr_idx ON goal_check_ins(key_result_id, created_at);
