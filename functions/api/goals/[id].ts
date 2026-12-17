import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "../_shared/auth";
import { goalInput, keyResultStatements, normalizeGoal } from "../_shared/goals";
import { canPlan, jsonError, noStore, readJson, UUID } from "../_shared/planning";
import type { AppEnv, AuthenticatedMember } from "../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }

/** Meta visível para a pessoa (metas de projeto restrito só para quem participa). */
export async function findGoal(sql: NeonQueryFunction<false, false>, member: AuthenticatedMember, id: string) {
  if (!UUID.test(id)) return null;
  const rows = await sql`
    SELECT g.id, g.owner_member_id AS "ownerMemberId" FROM goals g LEFT JOIN projects p ON p.id = g.project_id
    WHERE g.id = ${id}::uuid AND g.workspace_id = ${member.workspace_id}::uuid
      AND (p.id IS NULL OR NOT p.is_restricted
        OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))` as { id: string; ownerMemberId: string | null }[];
  return rows[0] ?? null;
}

/** Substitui os dados da meta (mesmo formato do POST). Resultados-chave mantidos pelo id preservam o histórico. */
export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager editam metas.", 403);
  const sql = neon(env.DATABASE_URL);
  if (!(await findGoal(sql, member, params.id))) return jsonError("Meta não encontrada.", 404);
  const parsed = goalInput.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados da meta inválidos.", 400, parsed.error.flatten());
  const goal = await normalizeGoal(sql, member, parsed.data);
  if (typeof goal === "string") return jsonError(goal, 400);
  const existing = await sql`SELECT id FROM goal_key_results WHERE goal_id = ${params.id}::uuid`;
  await sql.transaction([
    sql`UPDATE goals SET title = ${goal.input.title}, description = ${goal.input.description || null}::text, kind = ${goal.input.kind},
          project_id = ${goal.projectId}::uuid, owner_member_id = ${goal.ownerMemberId}::uuid, owner_role = ${goal.ownerRole}::text,
          period_kind = ${goal.periodKind}, period_year = ${goal.year}::int, period_quarter = ${goal.quarter}::int,
          start_date = ${goal.startDate}::date, end_date = ${goal.endDate}::date, updated_at = now()
        WHERE id = ${params.id}::uuid`,
    ...keyResultStatements(sql, params.id, goal, new Set(existing.map(r => r.id as string))),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'goal.updated', 'goal', ${params.id}::uuid, '{}'::jsonb)`
  ]);
  return Response.json({ updated: true }, { headers: noStore });
};

/** Exclui a meta com resultados-chave e histórico; as tarefas não são afetadas. */
export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager excluem metas.", 403);
  const sql = neon(env.DATABASE_URL);
  if (!(await findGoal(sql, member, params.id))) return jsonError("Meta não encontrada.", 404);
  await sql.transaction([
    sql`DELETE FROM goals WHERE id = ${params.id}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'goal.deleted', 'goal', ${params.id}::uuid, '{}'::jsonb)`
  ]);
  return Response.json({ deleted: true }, { headers: noStore });
};
