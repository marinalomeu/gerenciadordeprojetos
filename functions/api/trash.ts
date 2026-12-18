import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "./_shared/auth";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT t.id, t.title, t.description, t.status, t.priority,
      t.start_date, t.due_date, t.completed_at, t.created_at, t.updated_at, t.deleted_at,
      t.created_by AS "createdBy", t.parent_task_id,
      (SELECT count(*)::int FROM tasks c WHERE c.parent_task_id = t.id AND c.deleted_at = t.deleted_at) AS trashed_subtasks,
      COALESCE((SELECT json_agg(json_build_object('id', p.id, 'name', p.name))
        FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id), '[]'::json) AS projects,
      COALESCE((SELECT json_agg(json_build_object('id', m.id, 'displayName', m.display_name))
        FROM task_assignees ta JOIN members m ON m.id = ta.member_id
        WHERE ta.task_id = t.id), '[]'::json) AS assignees
    FROM tasks t
    WHERE t.workspace_id = ${member.workspace_id}
      AND t.deleted_at IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (
            SELECT 1 FROM project_members pm
            WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
          )
      )
      -- D-154: tarefas de projeto restrito excluído só para quem participava dele.
      AND (NOT EXISTS (SELECT 1 FROM task_private_access a WHERE a.task_id = t.id)
        OR EXISTS (SELECT 1 FROM task_private_access a WHERE a.task_id = t.id AND a.member_id = ${member.id}::uuid))
      -- D-157: subtarefas que foram para a lixeira junto com a mãe voltam com ela; não aparecem soltas.
      AND NOT EXISTS (SELECT 1 FROM tasks pt WHERE pt.id = t.parent_task_id AND pt.deleted_at = t.deleted_at)
    ORDER BY t.deleted_at DESC
    LIMIT 500
  `;
  return Response.json({ tasks: rows }, { headers: { "Cache-Control": "no-store" } });
};
