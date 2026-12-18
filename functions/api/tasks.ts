import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import { startParentQuery, validateParent } from "./_shared/subtasks";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }
/** Tamanho máximo de cada página de GET /api/tasks. */
const PAGE_SIZE = 500;
const taskInput = z.object({
  title: z.string().trim().min(1).max(240),
  description: z.string().max(20_000).optional().nullable(),
  status: z.enum(["Backlog", "To plan", "To do", "Doing", "Waiting", "To Review", "Done", "Discarded"]).default("Backlog"),
  priority: z.enum(["Urgent", "High", "Medium", "Low", "None"]).default("None"),
  startDate: z.string().date().optional().nullable(),
  dueDate: z.string().date().optional().nullable(),
  projectIds: z.array(z.string().uuid()).max(20).default([]),
  assigneeIds: z.array(z.string().uuid()).max(3).default([]),
  parentTaskId: z.string().uuid().nullable().optional()
});

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  // Paginação por cursor (created_at exato + id), do mais novo para o mais antigo.
  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || PAGE_SIZE, 1), PAGE_SIZE);
  const cursor = url.searchParams.get("cursor");
  let cursorTs: string | null = null;
  let cursorId: string | null = null;
  if (cursor) {
    const sep = cursor.lastIndexOf("|");
    cursorTs = cursor.slice(0, sep);
    cursorId = cursor.slice(sep + 1);
    if (sep < 1 || !/^[0-9a-f-]{36}$/i.test(cursorId) || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?([+-]\d{2}(:?\d{2})?|Z)?$/.test(cursorTs)) {
      return Response.json({ error: "Cursor inválido." }, { status: 400 });
    }
  }
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT t.created_at::text AS _cursor_ts, t.id, t.title, t.description, t.status, t.priority, t.start_date, t.due_date,
      t.completed_at, t.created_at, t.updated_at, t.parent_task_id,
      -- D-157: título da mãe só se ela estiver visível para quem consulta.
      (SELECT pt.title FROM tasks pt WHERE pt.id = t.parent_task_id AND pt.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = pt.id AND p.is_restricted = true
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
        )) AS parent_title,
      (SELECT count(*)::int FROM tasks c WHERE c.parent_task_id = t.id AND c.deleted_at IS NULL AND c.status <> 'Discarded') AS subtask_total,
      (SELECT count(*)::int FROM tasks c WHERE c.parent_task_id = t.id AND c.deleted_at IS NULL AND c.status = 'Done') AS subtask_done,
      (SELECT count(*)::int FROM task_dependencies d JOIN tasks dt ON dt.id = d.depends_on_task_id
        WHERE d.task_id = t.id AND dt.deleted_at IS NULL) AS dependency_total,
      (SELECT count(*)::int FROM task_dependencies d JOIN tasks dt ON dt.id = d.depends_on_task_id
        WHERE d.task_id = t.id AND dt.deleted_at IS NULL AND dt.status NOT IN ('Done', 'Discarded')) AS blocked_by_count,
      COALESCE((SELECT json_agg(json_build_object('id', p.id, 'name', p.name))
        FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id), '[]'::json) AS projects,
      COALESCE((SELECT json_agg(json_build_object('id', m.id, 'displayName', m.display_name))
        FROM task_assignees ta JOIN members m ON m.id = ta.member_id
        WHERE ta.task_id = t.id), '[]'::json) AS assignees
    FROM tasks t
    WHERE t.workspace_id = ${member.workspace_id}
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM task_projects tp
        JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
          )
      )
      AND (${cursorTs}::timestamptz IS NULL OR (t.created_at, t.id) < (${cursorTs}::timestamptz, ${cursorId}::uuid))
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT ${limit + 1}::int
  `;
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor = rows.length > limit && last ? `${last._cursor_ts}|${last.id}` : null;
  const tasks = page.map(({ _cursor_ts: _omit, ...task }) => task);
  return Response.json({ tasks, nextCursor }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (member.role === "Viewer") return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = taskInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados da tarefa inválidos.", details: parsed.error.flatten() }, { status: 400 });

  const input = parsed.data;
  if (input.startDate && input.dueDate && input.startDate > input.dueDate) return Response.json({ error: "A data de início não pode ser posterior ao prazo." }, { status: 400 });
  if (new Set(input.assigneeIds).size !== input.assigneeIds.length || new Set(input.projectIds).size !== input.projectIds.length) {
    return Response.json({ error: "Responsáveis ou projetos repetidos." }, { status: 400 });
  }
  const sql = neon(env.DATABASE_URL);
  if (input.parentTaskId) {
    const invalid = await validateParent(sql, member, input.parentTaskId);
    if (invalid) return invalid;
  }
  if (input.assigneeIds.length) {
    const valid = await sql`SELECT id FROM members WHERE workspace_id = ${member.workspace_id} AND is_active = true AND id = ANY(${input.assigneeIds}::uuid[])`;
    if (valid.length !== input.assigneeIds.length) return Response.json({ error: "Um ou mais responsáveis são inválidos." }, { status: 400 });
  }
  if (input.projectIds.length) {
    const valid = await sql`
      SELECT p.id FROM projects p
      WHERE p.workspace_id = ${member.workspace_id} AND p.archived_at IS NULL
        AND p.id = ANY(${input.projectIds}::uuid[])
        AND (p.is_restricted = false OR EXISTS (
          SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
        ))
    `;
    if (valid.length !== input.projectIds.length) return Response.json({ error: "Um ou mais projetos não estão disponíveis." }, { status: 403 });
  }

  const taskId = crypto.randomUUID();
  const queries = [
    sql`INSERT INTO tasks (id, workspace_id, title, description, status, priority, start_date, due_date, created_by, parent_task_id)
      VALUES (${taskId}::uuid, ${member.workspace_id}::uuid, ${input.title}, ${input.description ?? null},
      ${input.status}, ${input.priority}, ${input.startDate ?? null}, ${input.dueDate ?? null}, ${member.id}::uuid, ${input.parentTaskId ?? null}::uuid)
      RETURNING id`,
    ...input.projectIds.map(projectId => sql`INSERT INTO task_projects (task_id, project_id) VALUES (${taskId}::uuid, ${projectId}::uuid)`),
    ...input.assigneeIds.map(memberId => sql`INSERT INTO task_assignees (task_id, member_id) VALUES (${taskId}::uuid, ${memberId}::uuid)`),
    sql`UPDATE tasks SET completed_at = now() WHERE id = ${taskId}::uuid AND ${input.status === "Done"}`,
    sql`INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
      VALUES (${taskId}::uuid, ${member.id}::uuid, NULL, ${input.status})`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.created', 'task', ${taskId}::uuid)`,
    ...(input.parentTaskId ? [startParentQuery(sql, taskId, member.id)] : [])
  ];
  await sql.transaction(queries);
  return Response.json({ id: taskId, created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
};
