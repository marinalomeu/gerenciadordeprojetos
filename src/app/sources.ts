import { api } from "../lib/api/client";
import type { ProjectSummary, TaskSummary } from "../lib/api/contracts";
import type { DemoOnlyExtras } from "./extras";

/** Métodos do cliente HTTP oficial consumidos pela interface. */
type ApiMethods = Pick<typeof api,
  | "getProject" | "createTask" | "updateTask" | "moveTaskToTrash" | "getTask"
  | "createProject" | "updateProject" | "deleteProject"
  | "listTrash" | "restoreTask" | "permanentlyDeleteTask"
  | "createSubtask" | "updateSubtask" | "deleteSubtask"
  | "createComment" | "updateComment" | "deleteComment"
  | "createExternalLink" | "deleteExternalLink"
  | "listTags" | "createTag" | "setTaskTags"
  | "createTimeEntry" | "stopTimer" | "deleteTimeEntry"
  | "listCustomFields" | "createCustomField" | "updateCustomField" | "deleteCustomField"
  | "getTaskCustomFields" | "setTaskCustomFieldValues"
  | "getTaskRecurrence" | "setTaskRecurrence" | "cancelTaskRecurrence"
  | "listTaskDependencies" | "setTaskDependencies"
  | "listMembers" | "createMember" | "updateMember" | "changePassword">;

/**
 * Origem de dados da interface. "api" usa exclusivamente o cliente HTTP oficial
 * (src/lib/api/client.ts); "demo" é uma prévia em memória, claramente sinalizada,
 * que implementa a mesma interface e não persiste nada.
 */
export interface WorkspaceSource extends ApiMethods {
  mode: "api" | "demo";
  listTasks(): Promise<TaskSummary[]>;
  listProjects(includeArchived?: boolean): Promise<ProjectSummary[]>;
  /** Recursos ainda sem endpoint (histórico, estimativa). Só no modo demo. */
  demoExtras?: DemoOnlyExtras;
}

function ensure<T>(value: T | null | undefined, what: string): T {
  if (value == null) throw new Error(`Resposta inesperada do servidor (${what}).`);
  return value;
}

export const apiSource: WorkspaceSource = {
  ...api,
  mode: "api",
  listTasks: async () => ensure((await api.listTasks())?.tasks, "tarefas"),
  listProjects: async (includeArchived = false) => ensure((await api.listProjects(includeArchived))?.projects, "projetos")
};
