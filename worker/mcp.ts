/*
 * D-160: servidor MCP remoto (Streamable HTTP, respostas JSON) para o conector do Claude.
 * Cada chamada de ferramenta roda pelas mesmas rotas da API (functions/api) em nome de quem
 * autorizou a conexão: o Claude nunca tem mais acesso do que a própria pessoa.
 */
import "../functions/api/_shared/db";
import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { actAs } from "../functions/api/_shared/auth";
import type { Scope } from "../functions/api/_shared/claude";
import { sha256 } from "../functions/api/_shared/security";
import type { AuthenticatedMember } from "../functions/api/_shared/types";
import { CORS_HEADERS } from "./oauth";
import { handleApi, type WorkerEnv } from "./router";
import { ROUTES } from "./routes";

export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "valor-gerenciador", title: "Valor Internacional · Gerenciador de projetos", version: "1.0.0" };
const INSTRUCTIONS = "Gerenciador de projetos da Valor Internacional. Você age em nome da pessoa que conectou a conta, com as mesmas permissões dela. " +
  "Use list_projects e list_members para descobrir ids antes de criar ou atribuir tarefas. Datas no formato AAAA-MM-DD. " +
  "Status: Backlog, To plan, To do, Doing, Waiting, To Review, Done e Discarded (descartada, sem apagar). Prioridades: Urgent, High, Medium, Low, None.";

export const STATUSES = ["Backlog", "To plan", "To do", "Doing", "Waiting", "To Review", "Done", "Discarded"] as const;
const PRIORITIES = ["Urgent", "High", "Medium", "Low", "None"] as const;
const COMMENT_FOOTER = "\n\n— enviado pelo Claude";

export interface McpCaller {
  member: AuthenticatedMember;
  connectionId: string;
  scopes: Scope[];
  confirmDestructive: boolean;
}

class ToolError extends Error {}

/* ---------- Ferramentas ---------- */

const uuid = { type: "string", format: "uuid" } as const;
const date = { type: "string", description: "Data AAAA-MM-DD", pattern: "^\\d{4}-\\d{2}-\\d{2}$" } as const;
const taskFields = {
  description: { type: ["string", "null"], description: "Descrição em Markdown." },
  status: { type: "string", enum: STATUSES },
  priority: { type: "string", enum: PRIORITIES },
  start_date: { ...date, type: ["string", "null"] },
  due_date: { ...date, type: ["string", "null"], description: "Prazo (AAAA-MM-DD)." },
  project_ids: { type: "array", items: uuid, maxItems: 20, description: "Ids dos projetos (substitui a lista atual)." },
  assignee_ids: { type: "array", items: uuid, maxItems: 3, description: "Ids dos responsáveis, até 3 (substitui a lista atual)." },
  parent_task_id: { ...uuid, type: ["string", "null"], description: "Id da tarefa mãe, para criar/mover como subtarefa." }
};

interface ToolDef {
  name: string;
  title: string;
  description: string;
  scope: Scope;
  inputSchema: Record<string, unknown>;
  run(args: Record<string, unknown>, ctx: ToolContext): Promise<unknown>;
}
interface ToolContext {
  caller: McpCaller;
  api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>>;
}

const dateSchema = z.string().date();
const taskInputSchema = z.object({
  title: z.string().trim().min(1).max(240),
  description: z.string().max(20_000).nullable().optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  start_date: dateSchema.nullable().optional(),
  due_date: dateSchema.nullable().optional(),
  project_ids: z.array(z.string().uuid()).max(20).optional(),
  assignee_ids: z.array(z.string().uuid()).max(3).optional(),
  parent_task_id: z.string().uuid().nullable().optional()
});
type TaskInput = z.infer<typeof taskInputSchema>;

function toApiTask(input: Partial<TaskInput>) {
  const out: Record<string, unknown> = {};
  const map: [keyof TaskInput, string][] = [["title", "title"], ["description", "description"], ["status", "status"], ["priority", "priority"],
    ["start_date", "startDate"], ["due_date", "dueDate"], ["project_ids", "projectIds"], ["assignee_ids", "assigneeIds"], ["parent_task_id", "parentTaskId"]];
  for (const [from, to] of map) if (input[from] !== undefined) out[to] = input[from];
  return out;
}

function parse<T>(schema: z.ZodType<T>, args: unknown): T {
  const result = schema.safeParse(args ?? {});
  if (!result.success) {
    const issues = result.error.issues.map(i => `${i.path.join(".") || "argumentos"}: ${i.message}`).join("; ");
    throw new ToolError(`Argumentos inválidos — ${issues}`);
  }
  return result.data;
}

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

interface ApiTask {
  id: string; title: string; status: string; priority: string; start_date: string | null; due_date: string | null;
  completed_at: string | null; parent_task_id: string | null; parent_title: string | null; subtask_total: number; subtask_done: number;
  blocked_by_count: number; description: string | null;
  projects: { id: string; name: string }[]; assignees: { id: string; displayName: string }[];
}

export const TOOLS: ToolDef[] = [
  {
    name: "list_projects", title: "Listar projetos", scope: "read",
    description: "Lista os projetos que a pessoa conectada pode ver (id, nome, situação).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async run(_args, { api }) { return api("GET", "/api/projects"); }
  },
  {
    name: "list_members", title: "Listar pessoas", scope: "read",
    description: "Lista as pessoas do workspace (id, nome, papel). Use os ids para atribuir responsáveis.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    async run(_args, { api, caller }) {
      const data = await api("GET", "/api/members") as { members: Record<string, unknown>[] };
      return { you: { id: caller.member.id, displayName: caller.member.display_name, role: caller.member.role }, members: data.members };
    }
  },
  {
    name: "list_tasks", title: "Buscar tarefas", scope: "read",
    description: "Busca tarefas com filtros. Por padrão omite as concluídas (Done) e descartadas (Discarded). " +
      "Use assignee_id=\"me\" para as tarefas da própria pessoa.",
    inputSchema: {
      type: "object", additionalProperties: false,
      properties: {
        search: { type: "string", description: "Trecho do título (ignora acentos e maiúsculas)." },
        status: { type: "array", items: { type: "string", enum: STATUSES }, description: "Somente estes status." },
        project_id: uuid,
        assignee_id: { type: "string", description: "Id de uma pessoa ou \"me\"." },
        due_before: { ...date, description: "Prazo até esta data (inclusive)." },
        include_closed: { type: "boolean", description: "Incluir Done e Discarded (padrão: false)." },
        limit: { type: "integer", minimum: 1, maximum: 200, description: "Máximo de resultados (padrão 50)." }
      }
    },
    async run(args, { api, caller }) {
      const f = parse(z.object({
        search: z.string().max(200).optional(), status: z.array(z.enum(STATUSES)).max(8).optional(), project_id: z.string().uuid().optional(),
        assignee_id: z.string().max(40).optional(), due_before: dateSchema.optional(), include_closed: z.boolean().optional(),
        limit: z.number().int().min(1).max(200).optional()
      }).strict(), args);
      const all: ApiTask[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < 6; page++) {
        const data = await api("GET", `/api/tasks${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`) as { tasks: ApiTask[]; nextCursor: string | null };
        all.push(...data.tasks);
        cursor = data.nextCursor;
        if (!cursor) break;
      }
      const assignee = f.assignee_id === "me" ? caller.member.id : f.assignee_id;
      const search = f.search ? normalize(f.search) : null;
      const matches = all.filter(t =>
        (f.status ? f.status.includes(t.status as typeof STATUSES[number]) : f.include_closed || (t.status !== "Done" && t.status !== "Discarded")) &&
        (!f.project_id || t.projects.some(p => p.id === f.project_id)) &&
        (!assignee || t.assignees.some(a => a.id === assignee)) &&
        (!f.due_before || (t.due_date !== null && t.due_date.slice(0, 10) <= f.due_before)) &&
        (!search || normalize(t.title).includes(search)));
      const limit = f.limit ?? 50;
      return {
        total: matches.length,
        returned: Math.min(limit, matches.length),
        tasks: matches.slice(0, limit).map(t => ({
          id: t.id, title: t.title, status: t.status, priority: t.priority,
          start_date: t.start_date?.slice(0, 10) ?? null, due_date: t.due_date?.slice(0, 10) ?? null,
          projects: t.projects.map(p => p.name), assignees: t.assignees.map(a => a.displayName),
          ...(t.parent_task_id ? { parent: { id: t.parent_task_id, title: t.parent_title } } : {}),
          ...(t.subtask_total ? { subtasks: `${t.subtask_done}/${t.subtask_total}` } : {}),
          ...(t.blocked_by_count ? { blocked_by: t.blocked_by_count } : {})
        }))
      };
    }
  },
  {
    name: "get_task", title: "Ver tarefa", scope: "read",
    description: "Detalhes de uma tarefa: descrição, projetos, responsáveis, tarefa mãe, subtarefas, comentários, tags, links e registros de tempo.",
    inputSchema: { type: "object", additionalProperties: false, required: ["task_id"], properties: { task_id: uuid } },
    async run(args, { api }) {
      const { task_id } = parse(z.object({ task_id: z.string().uuid() }).strict(), args);
      return api("GET", `/api/tasks/${task_id}`);
    }
  },
  {
    name: "create_task", title: "Criar tarefa", scope: "write",
    description: "Cria uma tarefa (status padrão Backlog, prioridade padrão None). Informe parent_task_id para criar como subtarefa.",
    inputSchema: { type: "object", additionalProperties: false, required: ["title"], properties: { title: { type: "string", maxLength: 240 }, ...taskFields } },
    async run(args, { api }) {
      const input = parse(taskInputSchema.strict(), args);
      const created = await api("POST", "/api/tasks", toApiTask(input));
      return { created: true, id: created.id };
    }
  },
  {
    name: "update_task", title: "Atualizar tarefa", scope: "write",
    description: "Altera campos de uma tarefa: título, descrição, status, prioridade, datas, projetos, responsáveis ou tarefa mãe. Envie só o que muda.",
    inputSchema: { type: "object", additionalProperties: false, required: ["task_id"], properties: { task_id: uuid, title: { type: "string", maxLength: 240 }, ...taskFields } },
    async run(args, { api }) {
      const { task_id, ...rest } = parse(taskInputSchema.partial().extend({ task_id: z.string().uuid() }).strict(), args);
      const body = toApiTask(rest);
      if (!Object.keys(body).length) throw new ToolError("Nada para alterar.");
      await api("PATCH", `/api/tasks/${task_id}`, body);
      return { updated: true, id: task_id };
    }
  },
  {
    name: "add_comment", title: "Comentar tarefa", scope: "write",
    description: "Adiciona um comentário (Markdown) a uma tarefa. O comentário aparece como da pessoa conectada, com a marca \"enviado pelo Claude\".",
    inputSchema: { type: "object", additionalProperties: false, required: ["task_id", "text"], properties: { task_id: uuid, text: { type: "string", maxLength: 9000 } } },
    async run(args, { api }) {
      const { task_id, text } = parse(z.object({ task_id: z.string().uuid(), text: z.string().trim().min(1).max(9000) }).strict(), args);
      const created = await api("POST", `/api/tasks/${task_id}/comments`, { body: text + COMMENT_FOOTER });
      return { created: true, id: created.id };
    }
  },
  {
    name: "move_task_to_trash", title: "Mover tarefa para a lixeira", scope: "delete",
    description: "Move uma tarefa (e as subtarefas dela) para a lixeira; ela pode ser restaurada no app por 60 dias. " +
      "Antes, pergunte à pessoa e só envie confirmed=true depois que ela confirmar explicitamente nesta conversa.",
    inputSchema: { type: "object", additionalProperties: false, required: ["task_id"], properties: { task_id: uuid, confirmed: { type: "boolean", description: "true somente após confirmação explícita da pessoa." } } },
    async run(args, { api, caller }) {
      const { task_id, confirmed } = parse(z.object({ task_id: z.string().uuid(), confirmed: z.boolean().optional() }).strict(), args);
      if (caller.confirmDestructive && confirmed !== true) {
        throw new ToolError("Esta conexão exige confirmação para ações destrutivas. Pergunte à pessoa se pode mover a tarefa para a lixeira e chame de novo com confirmed=true depois do sim.");
      }
      await api("DELETE", `/api/tasks/${task_id}`);
      return { trashed: true, id: task_id };
    }
  }
];

const ANNOTATIONS: Record<Scope, Record<string, boolean>> = {
  read: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  write: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  delete: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }
};

/* ---------- Autenticação ---------- */

export async function authenticateBearer(request: Request, env: WorkerEnv): Promise<McpCaller | null> {
  const header = request.headers.get("Authorization") ?? "";
  const match = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(header);
  if (!match || !env.DATABASE_URL) return null;
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT c.id AS connection_id, c.scopes, c.confirm_destructive, c.last_used_at,
      m.id, m.workspace_id, m.email, m.display_name, m.role, w.timezone
    FROM ai_tokens t
    JOIN ai_connections c ON c.id = t.connection_id
    JOIN members m ON m.id = c.member_id
    JOIN workspaces w ON w.id = m.workspace_id
    WHERE t.token_hash = ${await sha256(match[1])} AND t.kind = 'access' AND t.revoked_at IS NULL AND t.expires_at > now()
      AND c.revoked_at IS NULL AND m.is_active = true
    LIMIT 1
  `;
  const row = rows[0] as (AuthenticatedMember & { connection_id: string; scopes: Scope[]; confirm_destructive: boolean; last_used_at: string | null }) | undefined;
  if (!row) return null;
  if (!row.last_used_at || Date.now() - new Date(row.last_used_at).getTime() > 60_000) {
    await sql`UPDATE ai_connections SET last_used_at = now() WHERE id = ${row.connection_id}::uuid`;
  }
  const { connection_id, scopes, confirm_destructive, last_used_at: _ignored, ...member } = row;
  return { member, connectionId: connection_id, scopes, confirmDestructive: confirm_destructive };
}

/* ---------- JSON-RPC ---------- */

interface RpcMessage { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> }

function rpcResult(id: RpcMessage["id"], result: unknown) { return { jsonrpc: "2.0", id, result }; }
function rpcError(id: RpcMessage["id"], code: number, message: string) { return { jsonrpc: "2.0", id: id ?? null, error: { code, message } }; }

async function callTool(name: string, args: Record<string, unknown>, caller: McpCaller, env: WorkerEnv, origin: string) {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) return null;
  const text = (value: unknown, isError = false) => ({ content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }], isError });
  if (!caller.scopes.includes(tool.scope)) {
    const label = tool.scope === "write" ? "criar e editar" : "mover para a lixeira";
    return text(`Esta conexão não tem permissão para ${label}. A pessoa pode liberar em Configurações → Conexão com Claude no app.`, true);
  }
  const api: ToolContext["api"] = async (method, path, body) => {
    const request = actAs(new Request(origin + path, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    }), caller.member);
    const response = await handleApi(ROUTES, request, env);
    const data = await response.json().catch(() => null) as Record<string, unknown> | null;
    if (!response.ok) throw new ToolError(typeof data?.error === "string" ? data.error : `Erro ${response.status}.`);
    return data ?? {};
  };
  let output: ReturnType<typeof text>;
  try {
    output = text(await tool.run(args, { caller, api }));
  } catch (error) {
    if (!(error instanceof ToolError)) console.error(`[mcp] ${name}`, error);
    output = text(error instanceof ToolError ? error.message : "Erro interno ao executar a ferramenta.", true);
  }
  if (tool.scope !== "read" && env.DATABASE_URL) {
    // Auditoria: toda ação de escrita feita pelo Claude fica registrada com a conexão usada.
    const taskId = typeof args.task_id === "string" && /^[0-9a-f-]{36}$/i.test(args.task_id) ? args.task_id : null;
    await neon(env.DATABASE_URL)`
      INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${caller.member.workspace_id}::uuid, ${caller.member.id}::uuid, 'ai.tool_call', 'ai_connection', ${caller.connectionId}::uuid,
        jsonb_build_object('via', 'claude', 'tool', ${name}::text, 'ok', ${!output.isError}::boolean, 'taskId', ${taskId}::text))
    `.catch(error => console.error("[mcp] audit", error));
  }
  return output;
}

async function handleMessage(message: RpcMessage, caller: McpCaller, env: WorkerEnv, origin: string): Promise<object | null> {
  if (!message || typeof message !== "object" || message.jsonrpc !== "2.0") return rpcError(null, -32600, "Requisição JSON-RPC inválida.");
  const isRequest = message.id !== undefined && message.id !== null && typeof message.method === "string";
  if (!isRequest) return null; // notificações e respostas não têm retorno
  const { id, method, params = {} } = message;
  switch (method) {
    case "initialize": {
      const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return rpcResult(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS
      });
    }
    case "ping": return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, {
        tools: TOOLS.map(t => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { title: t.title, ...ANNOTATIONS[t.scope] } }))
      });
    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      const args = params.arguments && typeof params.arguments === "object" ? params.arguments as Record<string, unknown> : {};
      const result = await callTool(name, args, caller, env, origin);
      return result ? rpcResult(id, result) : rpcError(id, -32602, `Ferramenta desconhecida: ${name}`);
    }
    case "resources/list": return rpcResult(id, { resources: [] });
    case "prompts/list": return rpcResult(id, { prompts: [] });
    default: return rpcError(id, -32601, `Método não suportado: ${method}`);
  }
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, headers });
}

/** POST /mcp: Streamable HTTP sem sessão (cada requisição traz o token). GET/DELETE não são usados. */
export async function handleMcp(request: Request, env: WorkerEnv): Promise<Response> {
  const origin = new URL(request.url).origin;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== "POST") return withCors(new Response(null, { status: 405, headers: { Allow: "POST" } }));
  if (!env.DATABASE_URL) return withCors(Response.json(rpcError(null, -32000, "Banco ainda não configurado."), { status: 503 }));
  const caller = await authenticateBearer(request, env);
  if (!caller) {
    return withCors(Response.json({ error: "invalid_token", error_description: "Conecte o Claude novamente." }, {
      status: 401,
      headers: { "WWW-Authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"` }
    }));
  }
  let payload: unknown;
  try { payload = await request.json(); } catch { return withCors(Response.json(rpcError(null, -32700, "JSON inválido."), { status: 400 })); }
  const batch = Array.isArray(payload);
  const messages = (batch ? payload : [payload]) as RpcMessage[];
  if (!messages.length || messages.length > 20) return withCors(Response.json(rpcError(null, -32600, "Lote vazio ou grande demais."), { status: 400 }));
  const replies: object[] = [];
  for (const message of messages) {
    const reply = await handleMessage(message, caller, env, origin);
    if (reply) replies.push(reply);
  }
  if (!replies.length) return withCors(new Response(null, { status: 202 }));
  return withCors(Response.json(batch ? replies : replies[0]));
}
