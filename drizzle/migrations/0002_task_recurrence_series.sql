-- Task recurrence series and generated occurrence tracking.
ALTER TABLE task_recurrence_rules
  ADD COLUMN series_id uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN anchor_day smallint NOT NULL DEFAULT 1,
  ADD COLUMN anchor_is_month_end boolean NOT NULL DEFAULT false,
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

UPDATE task_recurrence_rules r SET
  anchor_day = EXTRACT(DAY FROM COALESCE(t.due_date, t.start_date, r.created_at::date))::smallint,
  anchor_is_month_end = COALESCE(t.due_date, t.start_date, r.created_at::date) =
    (date_trunc('month', COALESCE(t.due_date, t.start_date, r.created_at::date)::timestamp) + interval '1 month - 1 day')::date
FROM tasks t WHERE t.id = r.task_id;

ALTER TABLE task_recurrence_rules ADD CONSTRAINT task_recurrence_anchor_day_check CHECK (anchor_day BETWEEN 1 AND 31);

CREATE UNIQUE INDEX task_recurrence_rules_task_uq ON task_recurrence_rules(task_id);
CREATE UNIQUE INDEX task_recurrence_rules_series_uq ON task_recurrence_rules(series_id);
CREATE INDEX task_recurrence_rules_active_idx ON task_recurrence_rules(is_active, next_occurrence)
  WHERE is_active = true;

CREATE TABLE task_recurrence_occurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES task_recurrence_rules(id) ON DELETE CASCADE,
  task_id uuid NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE CASCADE,
  occurrence_date date NOT NULL,
  sequence integer NOT NULL CHECK (sequence > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT task_recurrence_occurrences_rule_sequence_uq UNIQUE (rule_id, sequence),
  CONSTRAINT task_recurrence_occurrences_rule_date_uq UNIQUE (rule_id, occurrence_date)
);

CREATE INDEX task_recurrence_occurrences_rule_idx
  ON task_recurrence_occurrences(rule_id, sequence);

INSERT INTO task_recurrence_occurrences (rule_id, task_id, occurrence_date, sequence)
SELECT r.id, r.task_id,
  COALESCE(t.due_date, t.start_date, r.created_at::date),
  1
FROM task_recurrence_rules r
JOIN tasks t ON t.id = r.task_id
ON CONFLICT DO NOTHING;
