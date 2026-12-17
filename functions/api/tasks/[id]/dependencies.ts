import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }
const inputSchema = z.object({ dependsOnTaskIds: z.array(z.string().uuid()).max(100) });

async function getEditableTask(databaseUrl: string, taskId: string, member: { id: string; workspace_id: string; role: string }) {
  const sql = neon(databaseUrl);
  const rows = await sql`
    SELECT t.id, t.created_by,
      EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.member_id = ${member.id}) AS is_assignee,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${taskId}::uuid AND t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
    LIMIT 1
  `;
  const task = rows[0] as { id: string; created_by: string; is_assignee: boolean; can_view: boolean } | undefined;
  if (!task || !task.can_view) return { response: Response.json({ error: "Tarefa não encontrada." }, { status: 404 }) };
  const canEdit = member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.created_by === member.id || task.is_assignee);
  if (!canEdit) return { response: Response.json({ error: "Permissão insuficiente." }, { status: 403 }) };
  return { task };
}

export const onRequestGet = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const access = await getEditableTask(env.DATABASE_URL, params.id, member);
  if (access.response) {
    // A readable task is sufficient for a read-only dependency listing.
    if (access.response.status !== 403) return access.response;
    const visible = await sql`
      SELECT t.id FROM tasks t WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id}
        AND t.deleted_at IS NULL AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = t.id AND p.is_restricted = true
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
        )`;
    if (!visible.length) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  }
  const dependencies = await sql`
    SELECT t.id, t.title, t.status, t.due_date,
      CASE WHEN t.status = 'Done' THEN true ELSE false END AS is_satisfied
    FROM task_dependencies d JOIN tasks t ON t.id = d.depends_on_task_id
    WHERE d.task_id = ${params.id}::uuid AND t.deleted_at IS NULL
      -- Não revela tarefas de projetos restritos que esta pessoa não pode ver.
      AND NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      )
    ORDER BY t.due_date NULLS LAST, t.title
  `;
  return Response.json({ dependencies }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPut = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success || new Set(parsed.data.dependsOnTaskIds).size !== parsed.data.dependsOnTaskIds.length || parsed.data.dependsOnTaskIds.includes(params.id)) {
    return Response.json({ error: "Lista de dependências inválida." }, { status: 400 });
  }
  const sql = neon(env.DATABASE_URL);
  const access = await getEditableTask(env.DATABASE_URL, params.id, member);
  if (access.response) return access.response;
  const ids = parsed.data.dependsOnTaskIds;
  if (ids.length) {
    const valid = await sql`
      SELECT t.id FROM tasks t
      WHERE t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
        AND t.id = ANY(${ids}::uuid[])
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = t.id AND p.is_restricted = true
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
        )`;
    if (valid.length !== ids.length) return Response.json({ error: "Uma ou mais tarefas não estão disponíveis." }, { status: 403 });
    const cycle = await sql`
      WITH RECURSIVE reachable(id) AS (
        SELECT depends_on_task_id FROM task_dependencies WHERE task_id = ANY(${ids}::uuid[])
        UNION
        SELECT d.depends_on_task_id FROM task_dependencies d JOIN reachable r ON d.task_id = r.id
      )
      SELECT id FROM reachable WHERE id = ${params.id}::uuid LIMIT 1
    `;
    if (cycle.length) return Response.json({ error: "Essa relação criaria um ciclo de dependências." }, { status: 409 });
  }
  const queries = [
    sql`DELETE FROM task_dependencies WHERE task_id = ${params.id}::uuid`,
    ...ids.map(id => sql`INSERT INTO task_dependencies (task_id, depends_on_task_id, created_by)
      VALUES (${params.id}::uuid, ${id}::uuid, ${member.id}::uuid)`),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.dependencies_updated', 'task', ${params.id}::uuid,
        jsonb_build_object('dependencyCount', ${ids.length}::int))`
  ];
  await sql.transaction(queries);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};
