import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import {
  createDemoStore,
  createTask,
  demoActors,
  listTasks,
  updateTaskStatus,
  type TaskStatus
} from "./domain";

const store = createDemoStore();
const DEMO_ACTOR_ID = "user-a";

function createServer(actorId: string) {
  const actor = demoActors[actorId];
  const server = new McpServer({
    name: "gerenciador-projetos-poc",
    version: "0.1.0"
  });

  if (!actor) {
    server.registerTool(
      "access_status",
      { description: "Informa que a identidade de demonstração não está configurada." },
      async () => ({
        content: [{ type: "text", text: "Acesso negado: identidade de demonstração inválida." }],
        isError: true
      })
    );
    return server;
  }

  server.registerTool(
    "list_my_tasks",
    {
      description: "Lista somente as tarefas do workspace associado à identidade de demonstração configurada no servidor.",
      inputSchema: z.object({})
    },
    async () => ({
      content: [{ type: "text", text: JSON.stringify(listTasks(store, actor), null, 2) }]
    })
  );

  server.registerTool(
    "create_task",
    {
      description: "Cria uma tarefa independente no workspace da identidade configurada no servidor.",
      inputSchema: { title: z.string().trim().min(1).max(160) }
    },
    async ({ title }) => ({
      content: [{ type: "text", text: JSON.stringify(createTask(store, actor, title), null, 2) }]
    })
  );

  server.registerTool(
    "update_task_status",
    {
      description: "Altera o status de uma tarefa que pertence ao workspace da identidade configurada.",
      inputSchema: {
        taskId: z.string().min(1),
        status: z.enum(["Backlog", "To do", "Doing", "Waiting", "To Review", "Done"])
      }
    },
    async ({ taskId, status }) => {
      try {
        const updated = updateTaskStatus(store, actor, taskId, status as TaskStatus);
        return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
      } catch (error) {
        return {
          content: [{ type: "text", text: error instanceof Error ? error.message : "Falha ao atualizar tarefa." }],
          isError: true
        };
      }
    }
  );

  return server;
}

const handler = createMcpHandler(() => createServer(DEMO_ACTOR_ID));

export default {
  fetch(request: Request, env: Record<string, unknown>, ctx: ExecutionContext) {
    return handler(request, env, ctx);
  }
};
