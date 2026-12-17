CREATE TABLE project_members (
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  added_by uuid NOT NULL REFERENCES members(id),
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, member_id)
);
CREATE INDEX project_members_member_idx ON project_members(member_id, project_id);

CREATE TABLE task_subtasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title varchar(240) NOT NULL CHECK (length(trim(title)) > 0),
  is_completed boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES members(id),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX task_subtasks_task_idx ON task_subtasks(task_id, position);

CREATE TABLE task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES members(id),
  body text NOT NULL CHECK (length(trim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  edited_at timestamptz
);
CREATE INDEX task_comments_task_idx ON task_comments(task_id, created_at);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  name varchar(60) NOT NULL,
  color varchar(24) NOT NULL DEFAULT 'slate',
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, name)
);
CREATE TABLE task_tags (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, tag_id)
);

CREATE TABLE task_dependencies (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, depends_on_task_id),
  CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES members(id),
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  duration_seconds integer CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX time_entries_task_idx ON time_entries(task_id, started_at DESC);
CREATE INDEX time_entries_member_idx ON time_entries(member_id, started_at DESC);
CREATE UNIQUE INDEX one_active_timer_per_member_task_idx ON time_entries(member_id, task_id) WHERE ended_at IS NULL;

CREATE TABLE custom_field_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  project_id uuid REFERENCES projects(id) ON DELETE CASCADE,
  name varchar(100) NOT NULL,
  field_type varchar(24) NOT NULL CHECK (field_type IN ('short_text','long_text','number','date','select','checkbox','url','currency')),
  is_required boolean NOT NULL DEFAULT false,
  options jsonb,
  archived_at timestamptz,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX custom_fields_scope_idx ON custom_field_definitions(workspace_id, project_id);

CREATE TABLE task_custom_values (
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES custom_field_definitions(id) ON DELETE CASCADE,
  value jsonb,
  updated_by uuid NOT NULL REFERENCES members(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, field_id)
);

CREATE TABLE task_recurrence_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  frequency varchar(16) NOT NULL CHECK (frequency IN ('daily','weekly','monthly','custom')),
  interval_count integer NOT NULL DEFAULT 1 CHECK (interval_count > 0),
  weekdays smallint[],
  ends_at date,
  next_occurrence date,
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE task_external_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  url text NOT NULL,
  label varchar(160),
  created_by uuid NOT NULL REFERENCES members(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id),
  actor_id uuid REFERENCES members(id),
  action varchar(100) NOT NULL,
  entity_type varchar(40) NOT NULL,
  entity_id uuid,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_workspace_created_idx ON audit_logs(workspace_id, created_at DESC);
CREATE INDEX audit_logs_actor_created_idx ON audit_logs(actor_id, created_at DESC);

CREATE TABLE login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_hash varchar(64) NOT NULL,
  ip_hash varchar(64) NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempts_email_time_idx ON login_attempts(email_hash, attempted_at DESC);
CREATE INDEX login_attempts_ip_time_idx ON login_attempts(ip_hash, attempted_at DESC);

-- Single-use bootstrap gate. The bootstrap endpoint claims this row and creates
-- the workspace and exactly three members in one transaction.
CREATE TABLE bootstrap_state (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  completed_at timestamptz
);
INSERT INTO bootstrap_state (id, completed_at) VALUES (true, NULL);
