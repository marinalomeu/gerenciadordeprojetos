import { describe, expect, it } from "vitest";
import worker from "../src/index";

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id?: number | string;
  result?: {
    tools?: Array<{ name: string }>;
    content?: Array<{ type: string; text?: string }>;
    isError?: boolean;
  };
  error?: { code: number; message: string };
};

async function sendRpc(
  id: number,
  method: string,
  params: Record<string, unknown> = {},
  initialized = true
): Promise<JsonRpcResponse> {
  const headers = new Headers({
    "content-type": "application/json",
    origin: "http://localhost:8787",
    accept: "application/json, text/event-stream"
  });

  if (initialized) headers.set("MCP-Protocol-Version", "2025-03-26");

  const response = await worker.fetch(
    new Request("http://localhost:8787/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params })
    }),
    {},
    {} as ExecutionContext
  );

  expect(response.status).toBe(200);

  const body = await response.text();
  if (response.headers.get("content-type")?.includes("text/event-stream")) {
    const data = body
      .split("\n")
      .filter(line => line.startsWith("data:"))
      .map(line => line.slice(5).trim())
      .find(Boolean);

    if (!data) throw new Error("Resposta MCP SSE sem evento data.");
    return JSON.parse(data) as JsonRpcResponse;
  }

  return JSON.parse(body) as JsonRpcResponse;
}

describe("integração HTTP do servidor MCP", () => {
  it("negocia o protocolo e expõe as ferramentas esperadas", async () => {
    const initialized = await sendRpc(
      1,
      "initialize",
      {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "vitest-integration", version: "1.0.0" }
      },
      false
    );

    expect(initialized.error).toBeUndefined();
    expect(initialized.result).toBeDefined();

    const listed = await sendRpc(2, "tools/list");
    expect(listed.error).toBeUndefined();
    expect(listed.result?.tools?.map(tool => tool.name)).toEqual(
      expect.arrayContaining(["list_my_tasks", "create_task", "update_task_status"])
    );
  });

  it("executa listagem, criação e atualização por chamadas MCP", async () => {
    const listed = await sendRpc(3, "tools/call", {
      name: "list_my_tasks",
      arguments: {}
    });
    expect(listed.error).toBeUndefined();
    expect(listed.result?.isError).not.toBe(true);
    expect(listed.result?.content?.[0]?.text).toContain("Preparar relatório semanal");

    const uniqueTitle = `Tarefa integração MCP ${Date.now()}`;
    const created = await sendRpc(4, "tools/call", {
      name: "create_task",
      arguments: { title: uniqueTitle }
    });
    expect(created.error).toBeUndefined();
    expect(created.result?.isError).not.toBe(true);
    const createdText = created.result?.content?.[0]?.text ?? "";
    const createdTask = JSON.parse(createdText) as { id: string; title: string };
    expect(createdTask.title).toBe(uniqueTitle);

    const updated = await sendRpc(5, "tools/call", {
      name: "update_task_status",
      arguments: { taskId: createdTask.id, status: "Done" }
    });
    expect(updated.error).toBeUndefined();
    expect(updated.result?.isError).not.toBe(true);
    expect(updated.result?.content?.[0]?.text).toContain('"status": "Done"');
  });

  it("recusa atualizar uma tarefa de outro workspace", async () => {
    const denied = await sendRpc(6, "tools/call", {
      name: "update_task_status",
      arguments: { taskId: "task-b1", status: "Done" }
    });

    expect(denied.error).toBeUndefined();
    expect(denied.result?.isError).toBe(true);
    expect(denied.result?.content?.[0]?.text).toContain(
      "Tarefa não encontrada ou sem permissão de acesso."
    );
  });
});
