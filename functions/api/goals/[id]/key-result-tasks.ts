import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import { canPlan, jsonError, noStore, readJson, UUID } from "../../_shared/planning";
import type { AppEnv } from "../../_shared/types";
import { findGoal } from "../[id]";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const input = z.object({
  keyResultId: z.string().regex(UUID),
  taskIds: z.array(z.string().uuid()).max(200)
}).strict();

/** Define as tarefas vinculadas a um resultado-chave do tipo "tarefas" (Admin/Manager). */
export const onRequestPut = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager vinculam tarefas a metas.", 403);
  const sql = neon(env.DATABASE_URL);
  if (!(await findGoal(sql, member, params.id))) return jsonError("Meta não encontrada.", 404);
  const parsed = input.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados inválidos.", 400, parsed.error.flatten());
  const kr = await sql`SELECT type FROM goal_key_results WHERE id = ${parsed.data.keyResultId}::uuid AND goal_id = ${params.id}::uuid`;
  if (!kr.length) return jsonError("Resultado-chave não encontrado.", 404);
  if (kr[0].type !== "tasks") return jsonError("Este resultado-chave não usa tarefas vinculadas.", 400);
  const taskIds = [...new Set(parsed.data.taskIds)];
  if (taskIds.length) {
    const ok = await sql`
      SELECT t.id FROM tasks t WHERE t.workspace_id = ${member.workspace_id}::uuid AND t.deleted_at IS NULL AND t.id = ANY(${taskIds}::uuid[])
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = t.id AND p.is_restricted
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`;
    if (ok.length !== taskIds.length) return jsonError("Uma ou mais tarefas não estão disponíveis.", 404);
  }
  // Mantém vínculos com tarefas que esta pessoa não enxerga (projetos restritos), trocando só os visíveis.
  await sql.transaction([
    sql`DELETE FROM goal_key_result_tasks krt
        WHERE krt.key_result_id = ${parsed.data.keyResultId}::uuid
          AND NOT EXISTS (
            SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
            WHERE tp.task_id = krt.task_id AND p.is_restricted
              AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`,
    ...(taskIds.length ? [sql`INSERT INTO goal_key_result_tasks (key_result_id, task_id)
        SELECT ${parsed.data.keyResultId}::uuid, unnest(${taskIds}::uuid[]) ON CONFLICT DO NOTHING`] : [])
  ]);
  return Response.json({ updated: true }, { headers: noStore });
};
