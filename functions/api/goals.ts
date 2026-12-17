import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "./_shared/auth";
import { goalInput, keyResultStatements, normalizeGoal } from "./_shared/goals";
import { canPlan, jsonError, noStore, readJson } from "./_shared/planning";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

/** Cria uma meta com seus resultados-chave (Admin/Manager). A listagem vem de GET /api/planning. */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager criam metas.", 403);
  const parsed = goalInput.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados da meta inválidos.", 400, parsed.error.flatten());
  const sql = neon(env.DATABASE_URL);
  const goal = await normalizeGoal(sql, member, parsed.data);
  if (typeof goal === "string") return jsonError(goal, 400);
  const id = crypto.randomUUID();
  await sql.transaction([
    sql`INSERT INTO goals (id, workspace_id, title, description, kind, project_id, owner_member_id, owner_role, period_kind, period_year, period_quarter, start_date, end_date, created_by)
        VALUES (${id}::uuid, ${member.workspace_id}::uuid, ${goal.input.title}, ${goal.input.description || null}::text, ${goal.input.kind}, ${goal.projectId}::uuid,
          ${goal.ownerMemberId}::uuid, ${goal.ownerRole}::text, ${goal.periodKind}, ${goal.year}::int, ${goal.quarter}::int, ${goal.startDate}::date, ${goal.endDate}::date, ${member.id}::uuid)`,
    ...keyResultStatements(sql, id, goal, new Set()),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'goal.created', 'goal', ${id}::uuid, jsonb_build_object('title', ${goal.input.title}::text))`
  ]);
  return Response.json({ id }, { status: 201, headers: noStore });
};
