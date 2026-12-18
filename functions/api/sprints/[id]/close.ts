import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import { canPlan, jsonError, nextSprint, noStore, readJson, UUID } from "../../_shared/planning";
import type { AppEnv } from "../../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const closeInput = z.object({ carryTo: z.enum(["next", "backlog"]) }).strict();

/**
 * Encerra o sprint gravando o resumo. As pendências continuam registradas nele e, com
 * carryTo "next", passam a ser compartilhadas com o próximo sprint planejado (criado se não houver).
 */
export const onRequestPost = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return jsonError("Banco ainda não configurado.", 503);
  const member = await getAuthenticatedMember(request, env);
  if (!member) return jsonError("Não autenticado.", 401);
  if (!canPlan(member)) return jsonError("Somente Admin e Manager planejam sprints.", 403);
  if (!UUID.test(params.id)) return jsonError("Sprint não encontrado.", 404);
  const parsed = closeInput.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Informe para onde vão as pendências.", 400);
  const sql = neon(env.DATABASE_URL);
  const ws = member.workspace_id;
  const all = await sql`
    SELECT id, name, end_date, state, start_date FROM sprints WHERE workspace_id = ${ws}::uuid ORDER BY start_date`;
  const sprint = all.find(s => s.id === params.id);
  if (!sprint) return jsonError("Sprint não encontrado.", 404);
  if (sprint.state === "closed") return jsonError("Este sprint já foi encerrado.", 409);

  const counts = await sql`
    SELECT count(*) FILTER (WHERE t.status <> 'Discarded')::int AS total, count(*) FILTER (WHERE t.status = 'Done')::int AS done
    FROM task_sprints ts JOIN tasks t ON t.id = ts.task_id
    WHERE ts.sprint_id = ${params.id}::uuid AND t.deleted_at IS NULL`;
  const { total, done } = counts[0] as { total: number; done: number };
  const pending = total - done;

  let target: { id: string; name: string } | null = null;
  let created: { id: string; name: string; startDate: string; endDate: string } | null = null;
  if (parsed.data.carryTo === "next") {
    const planned = all.filter(s => s.state === "planned" && s.id !== params.id)[0];
    if (planned) target = { id: planned.id as string, name: planned.name as string };
    else {
      const today = (await sql`SELECT (now() AT TIME ZONE ${member.timezone || "America/Sao_Paulo"})::date::text AS today`)[0].today as string;
      const next = nextSprint(all.map(s => ({ name: s.name as string, end_date: s.end_date as string })), today);
      created = { id: crypto.randomUUID(), ...next };
      target = { id: created.id, name: created.name };
    }
  }
  const carried = target ? pending : 0;
  const summary = { total, done, carriedOver: carried, closedAt: new Date().toISOString() };

  await sql.transaction([
    ...(created ? [sql`
      INSERT INTO sprints (id, workspace_id, name, start_date, end_date, created_by)
      VALUES (${created.id}::uuid, ${ws}::uuid, ${created.name}, ${created.startDate}::date, ${created.endDate}::date, ${member.id}::uuid)`] : []),
    ...(target ? [sql`
      INSERT INTO task_sprints (task_id, sprint_id, carried_from_sprint_id)
      SELECT ts.task_id, ${target.id}::uuid, ${params.id}::uuid
      FROM task_sprints ts JOIN tasks t ON t.id = ts.task_id
      WHERE ts.sprint_id = ${params.id}::uuid AND t.deleted_at IS NULL AND t.status NOT IN ('Done', 'Discarded')
      ON CONFLICT DO NOTHING`] : []),
    sql`UPDATE sprints SET state = 'closed', closed_summary = ${JSON.stringify(summary)}::jsonb, updated_at = now()
        WHERE id = ${params.id}::uuid AND workspace_id = ${ws}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${ws}::uuid, ${member.id}::uuid, 'sprint.closed', 'sprint', ${params.id}::uuid, ${JSON.stringify({ ...summary, carryTo: parsed.data.carryTo })}::jsonb)`
  ]);
  return Response.json({ closed: true, summary, nextSprint: target }, { headers: noStore });
};
