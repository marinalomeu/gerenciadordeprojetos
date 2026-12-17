import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "./_shared/auth";
import { jsonError, noStore } from "./_shared/planning";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

/**
 * Retrato do planejamento: sprints, vínculos tarefa ↔ sprint e metas com resultados-chave e check-ins.
 * Tarefas e metas de projetos restritos só aparecem para quem participa do projeto.
 */
export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  const sql = neon(env.DATABASE_URL);
  const ws = member.workspace_id;
  const me = member.id;
  const [sprints, links, goals] = await sql.transaction([
    sql`
      SELECT id, name, goal, start_date AS "startDate", end_date AS "endDate", state, closed_summary AS "closedSummary"
      FROM sprints WHERE workspace_id = ${ws}::uuid
      ORDER BY start_date, created_at`,
    sql`
      SELECT ts.task_id AS "taskId", ts.sprint_id AS "sprintId", ts.carried_from_sprint_id AS "carriedFrom"
      FROM task_sprints ts
      JOIN tasks t ON t.id = ts.task_id
      WHERE t.workspace_id = ${ws}::uuid AND t.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = t.id AND p.is_restricted
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${me}::uuid))`,
    sql`
      SELECT g.id, g.title, g.description, g.kind, g.project_id AS "projectId",
        CASE WHEN g.owner_member_id IS NOT NULL THEN json_build_object('kind', 'person', 'memberId', g.owner_member_id)
             WHEN g.owner_role IS NOT NULL THEN json_build_object('kind', 'role', 'role', g.owner_role)
             ELSE NULL END AS owner,
        CASE WHEN g.period_kind = 'quarter' THEN json_build_object('kind', 'quarter', 'year', g.period_year, 'quarter', g.period_quarter)
             ELSE json_build_object('kind', 'custom', 'startDate', g.start_date, 'endDate', g.end_date) END AS period,
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', kr.id, 'title', kr.title, 'type', kr.type,
            'start', kr.start_value::float8, 'target', kr.target_value::float8, 'current', kr.current_value::float8, 'unit', kr.unit,
            'taskIds', COALESCE((
              SELECT json_agg(krt.task_id) FROM goal_key_result_tasks krt
              JOIN tasks t ON t.id = krt.task_id
              WHERE krt.key_result_id = kr.id AND t.deleted_at IS NULL
                AND NOT EXISTS (
                  SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
                  WHERE tp.task_id = t.id AND p.is_restricted
                    AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${me}::uuid))
            ), '[]'::json)
          ) ORDER BY kr.position)
          FROM goal_key_results kr WHERE kr.goal_id = g.id
        ), '[]'::json) AS "keyResults",
        COALESCE((
          SELECT json_agg(json_build_object(
            'id', c.id, 'keyResultId', c.key_result_id, 'value', c.value::float8, 'note', c.note,
            'authorId', c.author_id, 'createdAt', c.created_at) ORDER BY c.created_at)
          FROM goal_check_ins c JOIN goal_key_results kr ON kr.id = c.key_result_id
          WHERE kr.goal_id = g.id
        ), '[]'::json) AS "checkIns",
        g.created_by AS "createdBy", g.created_at AS "createdAt"
      FROM goals g
      LEFT JOIN projects p ON p.id = g.project_id
      WHERE g.workspace_id = ${ws}::uuid
        AND (p.id IS NULL OR NOT p.is_restricted
          OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${me}::uuid))
      ORDER BY g.start_date, g.created_at`
  ]);
  return Response.json({ sprints, taskSprints: links, goals }, { headers: noStore });
};
