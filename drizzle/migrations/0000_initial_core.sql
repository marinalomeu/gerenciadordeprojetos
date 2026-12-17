CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  timezone varchar(80) NOT NULL DEFAULT 'America/Sao_Paulo',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  email varchar(254) NOT NULL,
  display_name varchar(120) NOT NULL,
  password_hash text NOT NULL,
  role varchar(24) NOT NULL DEFAULT 'Collaborator' CHECK (role IN ('Admin','Manager','Collaborator','Viewer')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT members_workspace_email_uq UNIQUE (workspace_id, email)
);
CREATE TABLE sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_member_id_idx ON sessions(member_id);
CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  name varchar(160) NOT NULL,
  description text,
  is_restricted boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz
);
CREATE INDEX projects_workspace_id_idx ON projects(workspace_id);
CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  title varchar(240) NOT NULL CHECK (length(trim(title)) > 0),
  description text,
  status varchar(24) NOT NULL DEFAULT 'Backlog' CHECK (status IN ('Backlog','To plan','To do','Doing','Waiting','To Review','Done')),
  priority varchar(16) NOT NULL DEFAULT 'None' CHECK (priority IN ('Urgent','High','Medium','Low','None')),
  start_date date,
  due_date date,
  completed_at timestamptz,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX tasks_workspace_status_due_idx ON tasks(workspace_id, status, due_date) WHERE deleted_at IS NULL;
CREATE INDEX tasks_workspace_created_idx ON tasks(workspace_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE TABLE task_projects (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, project_id)
);
CREATE INDEX task_projects_project_id_idx ON task_projects(project_id, task_id);
CREATE TABLE task_assignees (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id),
  PRIMARY KEY (task_id, member_id)
);
CREATE INDEX task_assignees_member_id_idx ON task_assignees(member_id, task_id);
CREATE TABLE task_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  changed_by uuid NOT NULL REFERENCES members(id),
  from_status varchar(24),
  to_status varchar(24) NOT NULL CHECK (to_status IN ('Backlog','To plan','To do','Doing','Waiting','To Review','Done')),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX task_status_history_task_idx ON task_status_history(task_id, changed_at DESC);
