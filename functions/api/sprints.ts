import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import { canPlan, jsonError, noStore, readJson } from "./_shared/planning";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

export const sprintInput = z.object({
  name: z.string().trim().min(1).max(120),
  goal: z.string().trim().max(500).nullable().optional(),
  startDate: z.string().date(),
  endDate: z.string().date()
}).strict();

/** Cria um sprint planejado (Admin/Manager). */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager planejam sprints.", 403);
  const parsed = sprintInput.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Dados do sprint inválidos.", 400, parsed.error.flatten());
  const input = parsed.data;
  if (input.startDate > input.endDate) return jsonError("O fim do sprint não pode ser anterior ao início.", 400);
  const id = crypto.randomUUID();
  const sql = neon(env.DATABASE_URL);
  await sql.transaction([
    sql`INSERT INTO sprints (id, workspace_id, name, goal, start_date, end_date, created_by)
        VALUES (${id}::uuid, ${member.workspace_id}::uuid, ${input.name}, ${input.goal || null}, ${input.startDate}::date, ${input.endDate}::date, ${member.id}::uuid)`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'sprint.created', 'sprint', ${id}::uuid, jsonb_build_object('name', ${input.name}::text))`
  ]);
  return Response.json({ id }, { status: 201, headers: noStore });
};
