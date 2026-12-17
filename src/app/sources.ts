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
  /** Percorre todas as páginas de GET /api/tasks (500 por página). */
  listTasks: async () => {
    const all: TaskSummary[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 40; page++) {
      const response = await api.listTasks(cursor);
      all.push(...ensure(response?.tasks, "tarefas"));
      cursor = response.nextCursor ?? null;
      if (!cursor) break;
    }
    return all;
  },
  listProjects: async (includeArchived = false) => ensure((await api.listProjects(includeArchived))?.projects, "projetos")
};
