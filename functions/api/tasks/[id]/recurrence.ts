import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const recurrenceInput = z.object({
  scope: z.enum(["next", "all_future"]).default("all_future"),
  frequency: z.enum(["daily", "weekly", "monthly", "custom"]).optional(),
  intervalCount: z.number().int().min(1).max(365).optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional().nullable(),
  endsAt: z.string().date().nullable().optional(),
  nextOccurrence: z.string().date()
}).superRefine((value, ctx) => {
  if (value.scope === "all_future" && (!value.frequency || !value.intervalCount)) {
    ctx.addIssue({ code: "custom", message: "Frequência e intervalo são obrigatórios para atualizar a série." });
  }
  if (value.weekdays && new Set(value.weekdays).size !== value.weekdays.length) {
    ctx.addIssue({ code: "custom", message: "Os dias da semana não podem se repetir." });
  }
  if (value.frequency !== "weekly" && value.weekdays?.length) {
    ctx.addIssue({ code: "custom", message: "Dias da semana só podem ser definidos para recorrência semanal." });
  }
  if (value.endsAt && value.nextOccurrence > value.endsAt) {
    ctx.addIssue({ code: "custom", message: "A próxima ocorrência não pode ser posterior ao fim da série." });
  }
});

async function getTaskAccess(databaseUrl: string, taskId: string, member: { id: string; workspace_id: string; role: string }) {
  const sql = neon(databaseUrl);
  const rows = await sql`
    SELECT t.id, t.created_by,
      EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.member_id = ${member.id}) AS is_assignee,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${taskId}::uuid AND t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
    LIMIT 1
  `;
  const task = rows[0] as { id: string; created_by: string; is_assignee: boolean; can_view: boolean } | undefined;
  if (!task || !task.can_view) return { response: Response.json({ error: "Tarefa não encontrada." }, { status: 404 }) };
  const canEdit = member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.created_by === member.id || task.is_assignee);
  if (!canEdit) return { response: Response.json({ error: "Permissão insuficiente." }, { status: 403 }) };
  return { task };
}

export const onRequestGet = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const visible = await sql`
    SELECT t.id FROM tasks t WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id}
      AND t.deleted_at IS NULL AND NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) LIMIT 1
  `;
  if (!visible.length) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const rows = await sql`
    SELECT r.id, r.series_id, r.frequency, r.interval_count, r.weekdays, r.ends_at,
      r.next_occurrence, r.is_active, o.occurrence_date, o.sequence
    FROM task_recurrence_occurrences o
    JOIN task_recurrence_rules r ON r.id = o.rule_id
    WHERE o.task_id = ${params.id}::uuid
    LIMIT 1
  `;
  return Response.json({ recurrence: rows[0] ?? null }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPut = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = recurrenceInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Configuração de recorrência inválida.", details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  const access = await getTaskAccess(env.DATABASE_URL, params.id, member);
  if (access.response) return access.response;

  const existing = await sql`
    SELECT r.id, r.ends_at, o.occurrence_date, o.sequence,
      (SELECT max(l.occurrence_date) FROM task_recurrence_occurrences l WHERE l.rule_id = r.id) AS latest_date
    FROM task_recurrence_occurrences o JOIN task_recurrence_rules r ON r.id = o.rule_id
    WHERE o.task_id = ${params.id}::uuid LIMIT 1
  `;
  if (existing.length) {
    const rule = existing[0] as { id: string; ends_at: string | null; occurrence_date: string; sequence: number; latest_date: string };
    // Compara com a ocorrência mais recente da série (não com esta), para não gerar datas repetidas.
    if (input.nextOccurrence <= rule.latest_date || (rule.ends_at && input.nextOccurrence > rule.ends_at)) {
      return Response.json({ error: "A próxima ocorrência deve ser posterior à ocorrência atual." }, { status: 400 });
    }
    const queries = input.scope === "next"
      ? [sql`UPDATE task_recurrence_rules SET next_occurrence = ${input.nextOccurrence}::date, updated_at = now() WHERE id = ${rule.id}::uuid`]
      : [sql`UPDATE task_recurrence_rules r SET frequency = ${input.frequency!}, interval_count = ${input.intervalCount!},
          weekdays = ${input.weekdays ?? null}::smallint[], ends_at = ${input.endsAt ?? null}::date,
          next_occurrence = ${input.nextOccurrence}::date,
          anchor_day = EXTRACT(DAY FROM o.occurrence_date)::smallint,
          anchor_is_month_end = o.occurrence_date = (date_trunc('month', o.occurrence_date::timestamp) + interval '1 month - 1 day')::date,
          is_active = true, updated_at = now()
          FROM task_recurrence_occurrences o WHERE r.id = ${rule.id}::uuid AND o.task_id = ${params.id}::uuid`];
    queries.push(sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.recurrence_updated', 'task', ${params.id}::uuid,
        jsonb_build_object('scope', ${input.scope}::text, 'nextOccurrence', ${input.nextOccurrence}::text))`);
    await sql.transaction(queries);
    return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (input.scope !== "all_future" || !input.frequency || !input.intervalCount) {
    return Response.json({ error: "Uma nova série exige a configuração completa." }, { status: 400 });
  }
  const taskRows = await sql`SELECT start_date, due_date, CURRENT_DATE::text AS today FROM tasks WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id} LIMIT 1`;
  const task = taskRows[0] as { start_date: string | null; due_date: string | null; today: string } | undefined;
  if (!task) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const anchor = task.due_date ?? task.start_date ?? task.today;
  const anchorDate = new Date(anchor + "T00:00:00.000Z");
  const anchorDay = anchorDate.getUTCDate();
  const anchorIsMonthEnd = new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() + 1, 0)).getUTCDate() === anchorDay;
  if (input.nextOccurrence <= anchor) return Response.json({ error: "A próxima ocorrência deve ser posterior à data atual da tarefa." }, { status: 400 });

  const ruleId = crypto.randomUUID();
  await sql.transaction([
    sql`INSERT INTO task_recurrence_rules (id, task_id, frequency, interval_count, weekdays, ends_at, next_occurrence, anchor_day, anchor_is_month_end, created_by)
      VALUES (${ruleId}::uuid, ${params.id}::uuid, ${input.frequency}, ${input.intervalCount},
        ${input.weekdays ?? null}::smallint[], ${input.endsAt ?? null}::date, ${input.nextOccurrence}::date,
        ${anchorDay}, ${anchorIsMonthEnd}, ${member.id}::uuid)`,
    sql`INSERT INTO task_recurrence_occurrences (rule_id, task_id, occurrence_date, sequence)
      VALUES (${ruleId}::uuid, ${params.id}::uuid, ${anchor}::date, 1)`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.recurrence_created', 'task', ${params.id}::uuid,
        jsonb_build_object('frequency', ${input.frequency}::text, 'intervalCount', ${input.intervalCount}::int, 'nextOccurrence', ${input.nextOccurrence}::text))`
  ]);
  return Response.json({ id: ruleId, created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
};

export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const access = await getTaskAccess(env.DATABASE_URL, params.id, member);
  if (access.response) return access.response;
  const rows = await sql`SELECT r.id FROM task_recurrence_occurrences o JOIN task_recurrence_rules r ON r.id = o.rule_id WHERE o.task_id = ${params.id}::uuid LIMIT 1`;
  if (!rows.length) return Response.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
  const ruleId = (rows[0] as { id: string }).id;
  await sql.transaction([
    sql`UPDATE task_recurrence_rules SET is_active = false, next_occurrence = NULL, updated_at = now() WHERE id = ${ruleId}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.recurrence_cancelled', 'task', ${params.id}::uuid)`
  ]);
  return Response.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
};
