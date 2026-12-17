import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import { canPlan, jsonError, noStore, readJson, UUID } from "../_shared/planning";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const patchInput = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  goal: z.string().trim().max(500).nullable().optional(),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  action: z.literal("start").optional()
}).strict().refine(v => Object.keys(v).length > 0, "Nada para alterar.");

/** Edita o sprint ou o inicia ({ action: "start" }); só pode haver um sprint ativo. */
export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager planejam sprints.", 403);
  if (!UUID.test(params.id)) return jsonError("Sprint não encontrado.", 404);
  const parsed = patchInput.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados do sprint inválidos.", 400, parsed.error.flatten());
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`SELECT state, start_date AS "startDate", end_date AS "endDate" FROM sprints WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid`;
  const current = rows[0] as { state: string; startDate: string; endDate: string } | undefined;
  if (!current) return jsonError("Sprint não encontrado.", 404);
  if (current.state === "closed") return jsonError("Um sprint encerrado não pode ser alterado.", 409);
  const start = input.startDate ?? current.startDate;
  const end = input.endDate ?? current.endDate;
  if (start > end) return jsonError("O fim do sprint não pode ser anterior ao início.", 400);
  if (input.action === "start" && current.state !== "planned") return jsonError("Este sprint já está ativo.", 409);
  try {
    await sql.transaction([
      sql`UPDATE sprints SET
            name = COALESCE(${input.name ?? null}::text, name),
            goal = CASE WHEN ${input.goal !== undefined}::boolean THEN ${input.goal || null}::text ELSE goal END,
            start_date = ${start}::date, end_date = ${end}::date,
            state = CASE WHEN ${input.action === "start"}::boolean THEN 'active' ELSE state END,
            updated_at = now()
          WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid AND state <> 'closed'`,
      sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
          VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, ${input.action === "start" ? "sprint.started" : "sprint.updated"}::text, 'sprint', ${params.id}::uuid, '{}'::jsonb)`
    ]);
  } catch (error) {
    if (String((error as { code?: string })?.code) === "23505") return jsonError("Encerre o sprint ativo antes de iniciar outro.", 409);
    throw error;
  }
  return Response.json({ updated: true }, { headers: noStore });
};
