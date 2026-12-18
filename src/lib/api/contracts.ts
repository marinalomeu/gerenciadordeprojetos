/** HTTP contracts for the currently implemented Pages Functions.
 * Keep these types aligned with functions/api. Do not treat them as proof that
 * the remote database has been provisioned or that the endpoints are live.
 */

export type MemberRole = "Admin" | "Manager" | "Collaborator" | "Viewer";
export type TaskStatus =
  | "Backlog"
  | "To plan"
  | "To do"
  | "Doing"
  | "Waiting"
  | "To Review"
  | "Done"
  /** Descartada, mas não apagada (D-158). */
  | "Discarded";
export type TaskPriority = "Urgent" | "High" | "Medium" | "Low" | "None";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  role: MemberRole;
  timezone: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: SessionUser;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  isRestricted: boolean;
  canViewContent: boolean;
  createdAt: string;
  archivedAt: string | null;
}

export interface ProjectDetail {
  id: string;
  name: string;
  description: string | null;
  isRestricted: boolean;
  createdBy: string;
  createdAt: string;
  archivedAt: string | null;
  isMember: boolean;
  canViewContent: true;
}

export interface RestrictedProjectDetail {
  id: string;
  name: string;
  isRestricted: true;
  canViewContent: false;
}

export interface ProjectMember {
  id: string;
  displayName: string;
  email: string;
}

export interface ProjectPermissions {
  canManage: boolean;
  canDelete: boolean;
}

export interface ProjectDetailResponse {
  project: ProjectDetail | RestrictedProjectDetail;
  members?: ProjectMember[];
  permissions?: ProjectPermissions;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string | null;
  isRestricted?: boolean;
  memberIds?: string[];
  archived?: boolean;
}

export interface ProjectDeletedResponse {
  deleted: true;
  /** Tarefas exclusivas de um projeto restrito enviadas à lixeira (D-154). */
  trashedTasks?: number;
}

export interface CreateProjectInput {
  name: string;
  description?: string | null;
  isRestricted?: boolean;
  memberIds?: string[];
}

export interface ProjectListResponse {
  projects: ProjectSummary[];
}

export interface TaskProjectRef {
  id: string;
  name: string;
}

export interface TaskAssigneeRef {
  id: string;
  displayName: string;
}

/** The current GET /api/tasks response uses database-style snake_case keys. */
export interface TaskSummary {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  projects: TaskProjectRef[];
  assignees: TaskAssigneeRef[];
  /** Subtarefas são tarefas completas; só a relação com a tarefa mãe muda (D-157). */
  parent_task_id: string | null;
  /** Título da tarefa mãe, quando ela está visível para quem consulta. */
  parent_title: string | null;
  subtask_total: number;
  subtask_done: number;
  dependency_total: number;
  /** Dependências ainda não concluídas. */
  blocked_by_count: number;
}

export interface SubtaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  assignees: TaskAssigneeRef[];
  blocked_by_count: number;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  startDate?: string | null;
  dueDate?: string | null;
  projectIds?: string[];
  assigneeIds?: string[];
  /** Torna a tarefa subtarefa de outra; null desvincula. */
  parentTaskId?: string | null;
}

export type UpdateTaskInput = Partial<CreateTaskInput>;

export type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "custom";
export interface TaskRecurrence {
  id: string;
  series_id: string;
  frequency: RecurrenceFrequency;
  interval_count: number;
  weekdays: number[] | null;
  ends_at: string | null;
  next_occurrence: string | null;
  is_active: boolean;
  occurrence_date: string;
  sequence: number;
}
export interface SetTaskRecurrenceInput {
  scope?: "next" | "all_future";
  frequency?: RecurrenceFrequency;
  intervalCount?: number;
  weekdays?: number[] | null;
  endsAt?: string | null;
  nextOccurrence: string;
}

export interface TaskDependency {
  id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  is_satisfied: boolean;
}

export type CustomFieldType = "short_text" | "long_text" | "number" | "date" | "select" | "checkbox" | "url" | "currency";
export interface CustomFieldDefinition {
  id: string; projectId: string | null; name: string; fieldType: CustomFieldType;
  isRequired: boolean; options: string[] | null; archivedAt: string | null; createdBy: string; createdAt: string;
}
export interface CreateCustomFieldInput {
  name: string; fieldType: CustomFieldType; projectId?: string | null;
  isRequired?: boolean; options?: string[] | null;
}
export interface UpdateCustomFieldInput {
  name?: string; isRequired?: boolean; options?: string[] | null; archived?: boolean;
}
export interface TaskCustomFieldValue {
  fieldId: string; name: string; fieldType: CustomFieldType; isRequired: boolean;
  options: string[] | null; projectId: string | null; value: string | number | boolean | null;
}

export interface TaskDetailResponse {
  task: TaskSummary & { created_by: string; is_assignee: boolean; can_view: boolean };
  subtasks: SubtaskSummary[];
  parent: { id: string; title: string; status: TaskStatus } | null;
  comments: Array<{ id: string; body: string; authorId: string; authorName: string; createdAt: string; editedAt: string | null }>;
  tags: Array<{ id: string; name: string; color: string }>;
  externalLinks: Array<{ id: string; url: string; label: string | null; createdBy: string; createdAt: string }>;
  timeEntries: Array<{ id: string; memberId: string; memberName: string; startedAt: string; endedAt: string | null; durationSeconds: number | null; description: string | null }>;
  permissions: { canEdit: boolean; canDelete: boolean };
}

export interface TrashListResponse {
  tasks: Array<TaskSummary & { createdBy: string; deleted_at: string; trashed_subtasks?: number }>;
}

export interface RestoredResponse { restored: true }
export interface PermanentDeleteResponse { deleted: true }

export interface WorkspaceTag {
  id: string; name: string; color: string; createdBy: string; createdAt: string;
}
export type CreateTimeEntryInput =
  | { mode: "timer"; description?: string | null }
  | { mode: "manual"; startedAt: string; endedAt: string; durationSeconds?: number; description?: string | null; memberId?: string };
export interface TimeEntryCreatedResponse { id: string; created: true; started?: true }
export interface TaskListResponse {
  tasks: TaskSummary[];
  /** Próxima página (do mais novo para o mais antigo); null quando acabou. */
  nextCursor?: string | null;
}

export interface CreatedResponse {
  id: string;
  created: true;
}

export interface UpdatedResponse {
  updated: true;
}

export interface DeletedResponse {
  deleted: true;
  retentionDays: 60;
}

export interface OkResponse {
  ok: true;
}

export interface ApiErrorBody {
  error?: string;
  details?: unknown;
}

export interface WorkspaceMember {
  id: string;
  displayName: string;
  role: MemberRole;
  /** Visível para Admin/Manager e para a própria pessoa. */
  email: string | null;
  /** false só aparece para Admin (contas desativadas). */
  isActive: boolean;
  createdAt: string;
}
export interface CreateMemberInput { email: string; displayName: string; password: string; role: MemberRole }
/** PATCH /api/members/:id (Admin). `password` define uma senha provisória. */
export interface UpdateMemberInput { displayName?: string; role?: MemberRole; isActive?: boolean; password?: string }
export interface ChangePasswordInput { currentPassword: string; newPassword: string }

/* ---------- D-160: conexão individual com Claude (MCP + OAuth) ---------- */
export type ClaudeScope = "read" | "write" | "delete";
/** GET /api/claude/authorize?<parâmetros OAuth>: descreve o pedido de conexão para a tela de consentimento. */
export interface ClaudeAuthorizationRequest {
  clientName: string;
  redirectHost: string;
  requestedScopes: ClaudeScope[];
  /** Escopos que o papel da pessoa permite (Viewer: só leitura). */
  allowedScopes: ClaudeScope[];
  existing: { scopes: ClaudeScope[]; confirmDestructive: boolean } | null;
}
/** POST /api/claude/authorize: aprova ou recusa; a resposta traz o endereço de volta ao Claude. */
export interface ClaudeAuthorizationDecision {
  query: string;
  decision: "approve" | "deny";
  scopes: ClaudeScope[];
  confirmDestructive: boolean;
}
export interface ClaudeConnection {
  id: string;
  clientName: string;
  scopes: ClaudeScope[];
  confirmDestructive: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}
export interface UpdateClaudeConnectionInput { scopes?: ClaudeScope[]; confirmDestructive?: boolean }
