import type {
  ApiErrorBody,
  CreateMemberInput,
  UpdateMemberInput,
  ChangePasswordInput,
  ClaudeAuthorizationDecision,
  ClaudeAuthorizationRequest,
  ClaudeConnection,
  UpdateClaudeConnectionInput,
  WorkspaceMember,
  CreateCustomFieldInput,
  CustomFieldDefinition,
  TaskCustomFieldValue,
  UpdateCustomFieldInput,
  CreateProjectInput,
  ProjectDeletedResponse,
  ProjectDetailResponse,
  UpdateProjectInput,
  CreateTaskInput,
  CreatedResponse,
  DeletedResponse,
  LoginInput,
  LoginResponse,
  OkResponse,
  ProjectListResponse,
  TaskListResponse,
  TaskDetailResponse,
  WorkspaceTag,
  CreateTimeEntryInput,
  TimeEntryCreatedResponse,
  TrashListResponse,
  RestoredResponse,
  PermanentDeleteResponse,
  UpdateTaskInput,
  TaskRecurrence,
  SetTaskRecurrenceInput,
  UpdatedResponse
} from "./contracts";
import type { Goal as PlanningGoal, Sprint as PlanningSprint } from "../../utils/planning";

type GoalPayload = Omit<PlanningGoal, "id" | "checkIns" | "createdBy" | "createdAt">;

/** GET /api/planning: sprints, vínculos tarefa ↔ sprint e metas (tipos em src/utils/planning.ts). */
export interface PlanningSnapshot {
  sprints: PlanningSprint[];
  taskSprints: { taskId: string; sprintId: string; carriedFrom: string | null }[];
  goals: PlanningGoal[];
}

export interface BootstrapInput {
  workspaceName: string;
  users: { email: string; displayName: string; password: string; role: "Admin" | "Manager" | "Collaborator" | "Viewer" }[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store"
  });

  const body = await response.json().catch(() => null) as ApiErrorBody | null;
  if (!response.ok) {
    throw new ApiError(
      body?.error ?? "Não foi possível concluir a solicitação.",
      response.status,
      body?.details
    );
  }
  return body as T;
}

export const api = {
  login(input: LoginInput) {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  /** D-161: número de revisão dos dados, usado pela atualização automática. */
  getRevision() {
    return request<{ revision: string }>("/api/changes");
  },

  me() {
    return request<LoginResponse>("/api/auth/me");
  },

  listMembers() {
    return request<{ members: WorkspaceMember[]; maxMembers: number }>("/api/members");
  },

  createMember(input: CreateMemberInput) {
    return request<{ id: string; created: boolean }>("/api/members", { method: "POST", body: JSON.stringify(input) });
  },

  updateMember(id: string, input: UpdateMemberInput) {
    return request<UpdatedResponse>(`/api/members/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  /* D-160: conexão com Claude. Chamadas diretas (não passam pela prévia demonstrativa). */
  getClaudeAuthorization(query: string) {
    return request<ClaudeAuthorizationRequest>(`/api/claude/authorize?${query}`);
  },

  decideClaudeAuthorization(input: ClaudeAuthorizationDecision) {
    return request<{ redirectUrl: string }>("/api/claude/authorize", { method: "POST", body: JSON.stringify(input) });
  },

  listClaudeConnections() {
    return request<{ connections: ClaudeConnection[] }>("/api/claude/connections");
  },

  updateClaudeConnection(id: string, input: UpdateClaudeConnectionInput) {
    return request<UpdatedResponse>(`/api/claude/connections/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  revokeClaudeConnection(id: string) {
    return request<{ revoked: true }>(`/api/claude/connections/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  changePassword(input: ChangePasswordInput) {
    return request<UpdatedResponse>("/api/auth/password", { method: "POST", body: JSON.stringify(input) });
  },

  getPlanning() {
    return request<PlanningSnapshot>("/api/planning");
  },

  createSprint(input: { name: string; goal: string | null; startDate: string; endDate: string }) {
    return request<{ id: string }>("/api/sprints", { method: "POST", body: JSON.stringify(input) });
  },

  updateSprint(id: string, input: { name?: string; goal?: string | null; startDate?: string; endDate?: string; action?: "start" }) {
    return request<UpdatedResponse>(`/api/sprints/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  closeSprint(id: string, carryTo: "next" | "backlog") {
    return request<{ closed: true; nextSprint: { id: string; name: string } | null; summary: { total: number; done: number; carriedOver: number } }>(
      `/api/sprints/${encodeURIComponent(id)}/close`, { method: "POST", body: JSON.stringify({ carryTo }) });
  },

  setSprintTasks(taskIds: string[], sprintId: string | null) {
    return request<UpdatedResponse>("/api/sprint-tasks", { method: "PUT", body: JSON.stringify({ taskIds, sprintId }) });
  },

  createGoal(input: GoalPayload) {
    return request<{ id: string }>("/api/goals", { method: "POST", body: JSON.stringify(input) });
  },

  updateGoal(id: string, input: GoalPayload) {
    return request<UpdatedResponse>(`/api/goals/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  deleteGoal(id: string) {
    return request<{ deleted: true }>(`/api/goals/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  goalCheckIn(goalId: string, input: { keyResultId: string; value: number; note: string | null }) {
    return request<{ id: string }>(`/api/goals/${encodeURIComponent(goalId)}/check-ins`, { method: "POST", body: JSON.stringify(input) });
  },

  setKeyResultTasks(goalId: string, keyResultId: string, taskIds: string[]) {
    return request<UpdatedResponse>(`/api/goals/${encodeURIComponent(goalId)}/key-result-tasks`, { method: "PUT", body: JSON.stringify({ keyResultId, taskIds }) });
  },

  /** Configuração inicial (uso único): cria o workspace e de uma a três contas. */
  bootstrapWorkspace(secret: string, input: BootstrapInput) {
    return request<{ created: boolean; accountsCreated: number }>("/api/admin/bootstrap", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      body: JSON.stringify(input)
    });
  },

  logout() {
    return request<OkResponse>("/api/auth/logout", { method: "POST" });
  },

  listProjects(includeArchived = false) {
    const query = includeArchived ? "?includeArchived=true" : "";
    return request<ProjectListResponse>(`/api/projects${query}`);
  },

  createProject(input: CreateProjectInput) {
    return request<CreatedResponse>("/api/projects", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  getProject(id: string) {
    return request<ProjectDetailResponse>(`/api/projects/${encodeURIComponent(id)}`);
  },

  updateProject(id: string, input: UpdateProjectInput) {
    return request<UpdatedResponse>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },

  deleteProject(id: string) {
    return request<ProjectDeletedResponse>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  },

  listCustomFields(projectId?: string, includeArchived = false) {
    const query = new URLSearchParams();
    if (projectId) query.set("projectId", projectId);
    if (includeArchived) query.set("includeArchived", "true");
    const suffix = query.size ? `?${query.toString()}` : "";
    return request<{ fields: CustomFieldDefinition[] }>(`/api/custom-fields${suffix}`);
  },

  createCustomField(input: CreateCustomFieldInput) {
    return request<CreatedResponse>("/api/custom-fields", { method: "POST", body: JSON.stringify(input) });
  },

  updateCustomField(id: string, input: UpdateCustomFieldInput) {
    return request<UpdatedResponse>(`/api/custom-fields/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  deleteCustomField(id: string) {
    return request<{ deleted: true }>(`/api/custom-fields/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  getTaskCustomFields(taskId: string) {
    return request<{ fields: TaskCustomFieldValue[] }>(`/api/tasks/${encodeURIComponent(taskId)}/custom-fields`);
  },

  setTaskCustomFieldValues(taskId: string, values: Record<string, string | number | boolean | null>) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/custom-fields`, { method: "PUT", body: JSON.stringify({ values }) });
  },

  listTasks(cursor?: string | null) {
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return request<TaskListResponse>(`/api/tasks${query}`);
  },

  getTask(id: string) {
    return request<TaskDetailResponse>(`/api/tasks/${encodeURIComponent(id)}`);
  },

  listTrash() {
    return request<TrashListResponse>("/api/trash");
  },

  restoreTask(id: string) {
    return request<RestoredResponse>(`/api/trash/${encodeURIComponent(id)}`, { method: "PATCH" });
  },

  permanentlyDeleteTask(id: string) {
    return request<PermanentDeleteResponse>(`/api/trash/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  createComment(taskId: string, body: string) {
    return request<CreatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/comments`, {
      method: "POST", body: JSON.stringify({ body })
    });
  },

  updateComment(taskId: string, commentId: string, body: string) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`, {
      method: "PATCH", body: JSON.stringify({ body })
    });
  },

  deleteComment(taskId: string, commentId: string) {
    return request<{ deleted: true }>(`/api/tasks/${encodeURIComponent(taskId)}/comments/${encodeURIComponent(commentId)}`, { method: "DELETE" });
  },

  createExternalLink(taskId: string, input: { url: string; label?: string | null }) {
    return request<CreatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/links`, {
      method: "POST", body: JSON.stringify(input)
    });
  },

  deleteExternalLink(taskId: string, linkId: string) {
    return request<{ deleted: true }>(`/api/tasks/${encodeURIComponent(taskId)}/links/${encodeURIComponent(linkId)}`, { method: "DELETE" });
  },

  listTags() {
    return request<{ tags: WorkspaceTag[] }>("/api/tags");
  },

  createTag(input: { name: string; color?: string }) {
    return request<CreatedResponse>("/api/tags", { method: "POST", body: JSON.stringify(input) });
  },

  updateTag(id: string, input: { name?: string; color?: string }) {
    return request<UpdatedResponse>(`/api/tags/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  deleteTag(id: string) {
    return request<{ deleted: true }>(`/api/tags/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  setTaskTags(taskId: string, tagIds: string[]) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/tags`, { method: "PUT", body: JSON.stringify({ tagIds }) });
  },

  createTimeEntry(taskId: string, input: CreateTimeEntryInput) {
    return request<TimeEntryCreatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/time-entries`, { method: "POST", body: JSON.stringify(input) });
  },

  stopTimer(taskId: string, entryId: string, description?: string) {
    return request<{ stopped: true }>(`/api/tasks/${encodeURIComponent(taskId)}/time-entries/${encodeURIComponent(entryId)}`, { method: "PATCH", body: JSON.stringify({ action: "stop", description }) });
  },

  updateTimeEntry(taskId: string, entryId: string, input: { description?: string | null; durationSeconds?: number }) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/time-entries/${encodeURIComponent(entryId)}`, { method: "PATCH", body: JSON.stringify(input) });
  },

  deleteTimeEntry(taskId: string, entryId: string) {
    return request<{ deleted: true }>(`/api/tasks/${encodeURIComponent(taskId)}/time-entries/${encodeURIComponent(entryId)}`, { method: "DELETE" });
  },

  createTask(input: CreateTaskInput) {
    return request<CreatedResponse>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(input)
    });
  },

  getTaskRecurrence(taskId: string) {
    return request<{ recurrence: TaskRecurrence | null }>("/api/tasks/" + encodeURIComponent(taskId) + "/recurrence");
  },

  setTaskRecurrence(taskId: string, input: SetTaskRecurrenceInput) {
    return request<CreatedResponse | UpdatedResponse>("/api/tasks/" + encodeURIComponent(taskId) + "/recurrence", {
      method: "PUT", body: JSON.stringify(input)
    });
  },

  cancelTaskRecurrence(taskId: string) {
    return request<{ deleted: true }>("/api/tasks/" + encodeURIComponent(taskId) + "/recurrence", { method: "DELETE" });
  },

  listTaskDependencies(taskId: string) {
    return request<{ dependencies: import("./contracts").TaskDependency[] }>(`/api/tasks/${encodeURIComponent(taskId)}/dependencies`);
  },

  setTaskDependencies(taskId: string, dependsOnTaskIds: string[]) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(taskId)}/dependencies`, {
      method: "PUT", body: JSON.stringify({ dependsOnTaskIds })
    });
  },

  updateTask(id: string, input: UpdateTaskInput) {
    return request<UpdatedResponse>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input)
    });
  },

  moveTaskToTrash(id: string) {
    return request<DeletedResponse>(`/api/tasks/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  }
};
