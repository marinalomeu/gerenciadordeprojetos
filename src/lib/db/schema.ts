import { type AnyPgColumn, pgTable, uuid, varchar, text, timestamp, date, boolean, uniqueIndex, index, integer, jsonb, smallint, primaryKey } from "drizzle-orm/pg-core";

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  timezone: varchar("timezone", { length: 80 }).notNull().default("America/Sao_Paulo"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const members = pgTable("members", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  email: varchar("email", { length: 254 }).notNull(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 24 }).notNull().default("Collaborator"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex("members_workspace_email_uq").on(table.workspaceId, table.email)]);

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description"),
  isRestricted: boolean("is_restricted").notNull().default(false),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  archivedAt: timestamp("archived_at", { withTimezone: true })
});

export const tasks = pgTable("tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  title: varchar("title", { length: 240 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 24 }).notNull().default("Backlog"),
  priority: varchar("priority", { length: 16 }).notNull().default("None"),
  startDate: date("start_date"),
  dueDate: date("due_date"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  // Subtarefa = tarefa completa com tarefa mãe (D-157); uma única camada.
  parentTaskId: uuid("parent_task_id").references((): AnyPgColumn => tasks.id, { onDelete: "set null" })
}, table => [index("tasks_parent_idx").on(table.parentTaskId)]);

export const taskProjects = pgTable("task_projects", {
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" })
}, table => [uniqueIndex("task_projects_pair_uq").on(table.taskId, table.projectId)]);

export const taskAssignees = pgTable("task_assignees", {
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id)
}, table => [uniqueIndex("task_assignees_pair_uq").on(table.taskId, table.memberId)]);

export const taskStatusHistory = pgTable("task_status_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  changedBy: uuid("changed_by").notNull().references(() => members.id),
  fromStatus: varchar("from_status", { length: 24 }),
  toStatus: varchar("to_status", { length: 24 }).notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow()
});

export const projectMembers = pgTable("project_members", {
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id, { onDelete: "cascade" }),
  addedBy: uuid("added_by").notNull().references(() => members.id),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow()
}, table => [primaryKey({ columns: [table.projectId, table.memberId] }), index("project_members_member_idx").on(table.memberId, table.projectId)]);

/** Legado: esvaziada pela migração 0006, mantida só para não perder o histórico do esquema. */
export const taskSubtasks = pgTable("task_subtasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 240 }).notNull(),
  isCompleted: boolean("is_completed").notNull().default(false),
  position: integer("position").notNull().default(0),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [index("task_subtasks_task_idx").on(table.taskId, table.position)]);

export const taskComments = pgTable("task_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => members.id),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  editedAt: timestamp("edited_at", { withTimezone: true })
}, table => [index("task_comments_task_idx").on(table.taskId, table.createdAt)]);

export const tags = pgTable("tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  name: varchar("name", { length: 60 }).notNull(),
  color: varchar("color", { length: 24 }).notNull().default("slate"),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex("tags_workspace_name_uq").on(table.workspaceId, table.name)]);

export const taskTags = pgTable("task_tags", {
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  tagId: uuid("tag_id").notNull().references(() => tags.id, { onDelete: "cascade" })
}, table => [primaryKey({ columns: [table.taskId, table.tagId] })]);

export const taskDependencies = pgTable("task_dependencies", {
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  dependsOnTaskId: uuid("depends_on_task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [primaryKey({ columns: [table.taskId, table.dependsOnTaskId] })]);

export const timeEntries = pgTable("time_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  memberId: uuid("member_id").notNull().references(() => members.id),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  durationSeconds: integer("duration_seconds"),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [index("time_entries_task_idx").on(table.taskId, table.startedAt), index("time_entries_member_idx").on(table.memberId, table.startedAt)]);

export const customFieldDefinitions = pgTable("custom_field_definitions", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  fieldType: varchar("field_type", { length: 24 }).notNull(),
  isRequired: boolean("is_required").notNull().default(false),
  options: jsonb("options"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [index("custom_fields_scope_idx").on(table.workspaceId, table.projectId), index("custom_field_definitions_workspace_active_idx").on(table.workspaceId, table.archivedAt, table.projectId)]);

export const taskCustomValues = pgTable("task_custom_values", {
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  fieldId: uuid("field_id").notNull().references(() => customFieldDefinitions.id, { onDelete: "cascade" }),
  value: jsonb("value"),
  updatedBy: uuid("updated_by").notNull().references(() => members.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
}, table => [primaryKey({ columns: [table.taskId, table.fieldId] }), index("task_custom_values_field_idx").on(table.fieldId)]);

export const taskRecurrenceRules = pgTable("task_recurrence_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  seriesId: uuid("series_id").notNull().defaultRandom(),
  anchorDay: smallint("anchor_day").notNull().default(1),
  anchorIsMonthEnd: boolean("anchor_is_month_end").notNull().default(false),
  frequency: varchar("frequency", { length: 16 }).notNull(),
  intervalCount: integer("interval_count").notNull().default(1),
  weekdays: smallint("weekdays").array(),
  endsAt: date("ends_at"),
  nextOccurrence: date("next_occurrence"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex("task_recurrence_rules_task_uq").on(table.taskId), uniqueIndex("task_recurrence_rules_series_uq").on(table.seriesId), index("task_recurrence_rules_active_idx").on(table.isActive, table.nextOccurrence)]);

export const taskRecurrenceOccurrences = pgTable("task_recurrence_occurrences", {
  id: uuid("id").defaultRandom().primaryKey(),
  ruleId: uuid("rule_id").notNull().references(() => taskRecurrenceRules.id, { onDelete: "cascade" }),
  taskId: uuid("task_id").notNull().unique().references(() => tasks.id, { onDelete: "cascade" }),
  occurrenceDate: date("occurrence_date").notNull(),
  sequence: integer("sequence").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [uniqueIndex("task_recurrence_occurrences_rule_sequence_uq").on(table.ruleId, table.sequence), uniqueIndex("task_recurrence_occurrences_rule_date_uq").on(table.ruleId, table.occurrenceDate), index("task_recurrence_occurrences_rule_idx").on(table.ruleId, table.sequence)]);

export const taskExternalLinks = pgTable("task_external_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  label: varchar("label", { length: 160 }),
  createdBy: uuid("created_by").notNull().references(() => members.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id),
  actorId: uuid("actor_id").references(() => members.id),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entity_type", { length: 40 }).notNull(),
  entityId: uuid("entity_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
}, table => [index("audit_logs_workspace_created_idx").on(table.workspaceId, table.createdAt)]);

export const loginAttempts = pgTable("login_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  emailHash: varchar("email_hash", { length: 64 }).notNull(),
  ipHash: varchar("ip_hash", { length: 64 }).notNull(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull().defaultNow()
}, table => [index("login_attempts_email_time_idx").on(table.emailHash, table.attemptedAt), index("login_attempts_ip_time_idx").on(table.ipHash, table.attemptedAt)]);

export const bootstrapState = pgTable("bootstrap_state", {
  id: boolean("id").primaryKey().default(true),
  completedAt: timestamp("completed_at", { withTimezone: true })
});
