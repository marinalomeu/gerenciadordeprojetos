import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }

async function getTrashTask(databaseUrl: string, id: string, workspaceId: string, memberId: string) {
  const sql = neon(databaseUrl);
  const rows = await sql`
    SELECT t.id, t.created_by AS "createdBy",
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${memberId})
      ) AND (
        NOT EXISTS (SELECT 1 FROM task_private_access a WHERE a.task_id = t.id)
        OR EXISTS (SELECT 1 FROM task_private_access a WHERE a.task_id = t.id AND a.member_id = ${memberId}::uuid)
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${id}::uuid AND t.workspace_id = ${workspaceId} AND t.deleted_at IS NOT NULL
    LIMIT 1
  `;
  return (rows as unknown as Array<{ id: string; createdBy: string; can_view: boolean }>)[0];
}

export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.id)) {
    return Response.json({ error: "Tarefa não encontrada na lixeira." }, { status: 404 });
  }
  const sql = neon(env.DATABASE_URL);
  const task = await getTrashTask(env.DATABASE_URL, params.id, member.workspace_id, member.id);
  if (!task || !task.can_view) return Response.json({ error: "Tarefa não encontrada na lixeira." }, { status: 404 });
  const authorized = member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.createdBy === member.id);
  if (!authorized) return Response.json({ error: "Permissão insuficiente." }, { status: 403 });

  await sql.transaction([
    // D-157: restaura junto as subtarefas que foram para a lixeira com a mãe.
    sql`UPDATE tasks c SET deleted_at = NULL, updated_at = now()
      FROM tasks p WHERE p.id = ${params.id}::uuid AND c.parent_task_id = p.id AND c.deleted_at = p.deleted_at`,
    // Se a mãe continua na lixeira, a subtarefa volta como tarefa independente.
    sql`UPDATE tasks SET deleted_at = NULL, updated_at = now(),
        parent_task_id = CASE WHEN EXISTS (SELECT 1 FROM tasks p WHERE p.id = tasks.parent_task_id AND p.deleted_at IS NOT NULL) THEN NULL ELSE parent_task_id END
      WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}`,
    // Restaurada, a tarefa volta a ser comum (sem projeto): quem restaura decide torná-la visível.
    sql`DELETE FROM task_private_access WHERE task_id = ${params.id}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.restored', 'task', ${params.id}::uuid)`
  ]);
  return Response.json({ restored: true }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.id)) {
    return Response.json({ error: "Tarefa não encontrada na lixeira." }, { status: 404 });
  }
  const sql = neon(env.DATABASE_URL);
  const task = await getTrashTask(env.DATABASE_URL, params.id, member.workspace_id, member.id);
  if (!task || !task.can_view) return Response.json({ error: "Tarefa não encontrada na lixeira." }, { status: 404 });
  const authorized = member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.createdBy === member.id);
  if (!authorized) return Response.json({ error: "Permissão insuficiente." }, { status: 403 });

  await sql.transaction([
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.permanently_deleted', 'task', ${params.id}::uuid,
        jsonb_build_object('retentionDays', 60, 'deletedAt', (SELECT deleted_at FROM tasks WHERE id = ${params.id}::uuid)))`,
    // D-157: subtarefas que estavam na lixeira junto com a mãe são excluídas com ela.
    sql`DELETE FROM tasks c USING tasks p WHERE p.id = ${params.id}::uuid AND c.parent_task_id = p.id AND c.deleted_at = p.deleted_at`,
    sql`DELETE FROM tasks WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id} AND deleted_at IS NOT NULL`
  ]);
  return Response.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
};
