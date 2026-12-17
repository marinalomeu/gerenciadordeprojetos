export type TaskStatus = "Backlog" | "To do" | "Doing" | "Waiting" | "To Review" | "Done";

export interface DemoTask {
  id: string;
  workspaceId: string;
  title: string;
  status: TaskStatus;
  projectIds: string[];
  createdBy: string;
  updatedAt: string;
}

export interface Actor {
  id: string;
  workspaceId: string;
}

export interface AuditEvent {
  actorId: string;
  action: string;
  entityId: string;
  result: "success" | "denied";
  at: string;
}

export interface DemoStore {
  tasks: DemoTask[];
  audit: AuditEvent[];
  nextId: number;
}

export const demoActors: Record<string, Actor> = {
  "user-a": { id: "user-a", workspaceId: "workspace-a" },
  "user-b": { id: "user-b", workspaceId: "workspace-b" }
};

export function createDemoStore(): DemoStore {
  return {
    nextId: 3,
    tasks: [
      {
        id: "task-a1",
        workspaceId: "workspace-a",
        title: "Preparar relatório semanal",
        status: "Doing",
        projectIds: ["project-a1"],
        createdBy: "user-a",
        updatedAt: "2026-12-17T09:00:00.000Z"
      },
      {
        id: "task-b1",
        workspaceId: "workspace-b",
        title: "Revisar apresentação comercial",
        status: "To do",
        projectIds: ["project-b1"],
        createdBy: "user-b",
        updatedAt: "2026-12-17T09:05:00.000Z"
      }
    ],
    audit: []
  };
}

function record(store: DemoStore, actor: Actor, action: string, entityId: string, result: AuditEvent["result"]) {
  store.audit.push({
    actorId: actor.id,
    action,
    entityId,
    result,
    at: new Date().toISOString()
  });
}

export function listTasks(store: DemoStore, actor: Actor) {
  return store.tasks.filter(task => task.workspaceId === actor.workspaceId);
}

export function createTask(store: DemoStore, actor: Actor, title: string) {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("O título da tarefa é obrigatório.");
  if (cleanTitle.length > 160) throw new Error("O título deve ter no máximo 160 caracteres.");

  const task: DemoTask = {
    id: `task-${store.nextId++}`,
    workspaceId: actor.workspaceId,
    title: cleanTitle,
    status: "Backlog",
    projectIds: [],
    createdBy: actor.id,
    updatedAt: new Date().toISOString()
  };
  store.tasks.push(task);
  record(store, actor, "task.create", task.id, "success");
  return task;
}

export function updateTaskStatus(store: DemoStore, actor: Actor, taskId: string, status: TaskStatus) {
  const task = store.tasks.find(item => item.id === taskId && item.workspaceId === actor.workspaceId);
  if (!task) {
    record(store, actor, "task.status.update", taskId, "denied");
    throw new Error("Tarefa não encontrada ou sem permissão de acesso.");
  }
  task.status = status;
  task.updatedAt = new Date().toISOString();
  record(store, actor, "task.status.update", task.id, "success");
  return task;
}
