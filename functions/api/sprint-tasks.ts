import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import { canPlan, jsonError, noStore, readJson } from "./_shared/planning";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

const input = z.object({
  taskIds: z.array(z.string().uuid()).min(1).max(200),
  /** Sprint aberto de destino; null devolve as tarefas ao backlog. */
  sprintId: z.string().uuid().nullable()
}).strict();

/** Coloca tarefas em um sprint aberto (saindo do sprint aberto anterior) ou no backlog. Sprints encerrados não mudam. */
export const onRequestPut = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager planejam sprints.", 403);
  const parsed = input.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados inválidos.", 400, parsed.error.flatten());
  const { sprintId } = parsed.data;
  const taskIds = [...new Set(parsed.data.taskIds)];
  const sql = neon(env.DATABASE_URL);
  const ws = member.workspace_id;
  const visible = await sql`
    SELECT t.id FROM tasks t
    WHERE t.workspace_id = ${ws}::uuid AND t.deleted_at IS NULL AND t.id = ANY(${taskIds}::uuid[])
      AND NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`;
  if (visible.length !== taskIds.length) return jsonError("Uma ou mais tarefas não estão disponíveis.", 404);
  if (sprintId) {
    const target = await sql`SELECT state FROM sprints WHERE id = ${sprintId}::uuid AND workspace_id = ${ws}::uuid`;
    if (!target.length) return jsonError("Sprint não encontrado.", 404);
    if (target[0].state === "closed") return jsonError("Não é possível adicionar tarefas a um sprint encerrado.", 409);
  }
  await sql.transaction([
    sql`DELETE FROM task_sprints ts USING sprints s
        WHERE s.id = ts.sprint_id AND s.workspace_id = ${ws}::uuid AND s.state <> 'closed'
          AND ts.task_id = ANY(${taskIds}::uuid[])
          AND (${sprintId}::uuid IS NULL OR ts.sprint_id <> ${sprintId}::uuid)`,
    ...(sprintId ? [sql`
      INSERT INTO task_sprints (task_id, sprint_id)
      SELECT unnest(${taskIds}::uuid[]), ${sprintId}::uuid
      ON CONFLICT DO NOTHING`] : [])
  ]);
  return Response.json({ updated: true }, { headers: noStore });
};
