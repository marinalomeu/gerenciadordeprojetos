-- Harden custom-field definitions and values. The core tables were introduced in 0001.
ALTER TABLE custom_field_definitions
  ADD CONSTRAINT custom_field_name_check CHECK (length(trim(name)) BETWEEN 1 AND 100),
  ADD CONSTRAINT custom_field_type_check CHECK (field_type IN ('short_text','long_text','number','date','select','checkbox','url','currency')),
  ADD CONSTRAINT custom_field_scope_workspace_fk FOREIGN KEY (project_id, workspace_id)
    REFERENCES projects(id, workspace_id) DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE projects ADD CONSTRAINT projects_id_workspace_uq UNIQUE (id, workspace_id);

CREATE INDEX custom_field_definitions_workspace_active_idx
  ON custom_field_definitions(workspace_id, archived_at, project_id);
CREATE INDEX task_custom_values_field_idx ON task_custom_values(field_id);
