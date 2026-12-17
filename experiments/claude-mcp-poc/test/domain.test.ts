import { describe, expect, it } from "vitest";
import {
  createDemoStore,
  createTask,
  demoActors,
  listTasks,
  updateTaskStatus
} from "../src/domain";

describe("isolamento por workspace na POC MCP", () => {
  it("lista somente tarefas do workspace do ator", () => {
    const store = createDemoStore();
    expect(listTasks(store, demoActors["user-a"]).map(task => task.id)).toEqual(["task-a1"]);
    expect(listTasks(store, demoActors["user-b"]).map(task => task.id)).toEqual(["task-b1"]);
  });

  it("impede que um ator altere tarefa de outro workspace", () => {
    const store = createDemoStore();
    expect(() => updateTaskStatus(store, demoActors["user-a"], "task-b1", "Done"))
      .toThrow("Tarefa não encontrada ou sem permissão de acesso.");
    expect(store.tasks.find(task => task.id === "task-b1")?.status).toBe("To do");
    expect(store.audit.at(-1)?.result).toBe("denied");
  });

  it("cria tarefa no workspace do ator sem aceitar workspace no payload", () => {
    const store = createDemoStore();
    const task = createTask(store, demoActors["user-b"], "Nova tarefa");
    expect(task.workspaceId).toBe("workspace-b");
    expect(task.createdBy).toBe("user-b");
  });

  it("registra ações bem-sucedidas na auditoria", () => {
    const store = createDemoStore();
    const task = createTask(store, demoActors["user-a"], "Tarefa auditada");
    expect(store.audit).toHaveLength(1);
    expect(store.audit[0]).toMatchObject({
      actorId: "user-a",
      action: "task.create",
      entityId: task.id,
      result: "success"
    });
  });
});
