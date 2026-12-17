import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import { canPlan, jsonError, noStore, readJson, UUID } from "../../_shared/planning";
import type { AppEnv } from "../../_shared/types";
import { findGoal } from "../[id]";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const input = z.object({
  keyResultId: z.string().regex(UUID),
  value: z.number().finite(),
  note: z.string().trim().max(2000).nullable().optional()
}).strict();

/** Atualiza o valor de um resultado-chave numérico e registra no histórico (Admin, Manager ou a pessoa responsável). */
export const onRequestPost = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  const sql = neon(env.DATABASE_URL);
  const goal = await findGoal(sql, member, params.id);
  if (!goal) return jsonError("Meta não encontrada.", 404);
  const isOwner = member.role !== "Viewer" && goal.ownerMemberId === member.id;
  if (!canPlan(member) && !isOwner) return jsonError("Só Admin, Manager ou a pessoa responsável atualizam o progresso.", 403);
  const parsed = input.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Valor inválido.", 400, parsed.error.flatten());
  const kr = await sql`SELECT type FROM goal_key_results WHERE id = ${parsed.data.keyResultId}::uuid AND goal_id = ${params.id}::uuid`;
  if (!kr.length) return jsonError("Resultado-chave não encontrado.", 404);
  if (kr[0].type !== "number") return jsonError("O progresso deste resultado-chave vem das tarefas vinculadas.", 400);
  const id = crypto.randomUUID();
  await sql.transaction([
    sql`UPDATE goal_key_results SET current_value = ${parsed.data.value}::numeric WHERE id = ${parsed.data.keyResultId}::uuid`,
    sql`INSERT INTO goal_check_ins (id, key_result_id, value, note, author_id)
        VALUES (${id}::uuid, ${parsed.data.keyResultId}::uuid, ${parsed.data.value}::numeric, ${parsed.data.note || null}::text, ${member.id}::uuid)`,
    sql`UPDATE goals SET updated_at = now() WHERE id = ${params.id}::uuid`
  ]);
  return Response.json({ id }, { status: 201, headers: noStore });
};
