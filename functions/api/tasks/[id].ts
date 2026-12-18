import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import { completeChildrenQuery, startParentQuery, validateParent } from "../_shared/subtasks";
import { daysBetween, nextOccurrenceDate, shiftDateByDays, type RecurrenceFrequency } from "../_shared/recurrence";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }
const updateInput = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  description: z.string().max(20_000).nullable().optional(),
  status: z.enum(["Backlog", "To plan", "To do", "Doing", "Waiting", "To Review", "Done", "Discarded"]).optional(),
  priority: z.enum(["Urgent", "High", "Medium", "Low", "None"]).optional(),
  startDate: z.string().date().nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
  projectIds: z.array(z.string().uuid()).max(20).optional(),
  assigneeIds: z.array(z.string().uuid()).max(3).optional(),
  parentTaskId: z.string().uuid().nullable().optional()
});

/** D-157: copia as subtarefas da ocorrência atual para a próxima ocorrência de uma série recorrente. */
function copyChildren(sql: NeonQueryFunction<false, false>, sourceId: string, targetId: string, workspaceId: string, actorId: string, shiftDays: number) {
  return sql`
    WITH src AS MATERIALIZED (
      SELECT c.id AS old_id, gen_random_uuid() AS new_id, c.title, c.description, c.priority, c.start_date, c.due_date, c.created_by
      FROM tasks c WHERE c.parent_task_id = ${sourceId}::uuid AND c.deleted_at IS NULL
    ), ins AS (
      INSERT INTO tasks (id, workspace_id, title, description, status, priority, start_date, due_date, created_by, parent_task_id)
      SELECT new_id, ${workspaceId}::uuid, title, description, 'To do', priority,
        start_date + ${shiftDays}::int, due_date + ${shiftDays}::int, created_by, ${targetId}::uuid FROM src
      RETURNING id
    ), proj AS (
      INSERT INTO task_projects (task_id, project_id) SELECT s.new_id, tp.project_id FROM src s JOIN task_projects tp ON tp.task_id = s.old_id
    ), asg AS (
      INSERT INTO task_assignees (task_id, member_id) SELECT s.new_id, ta.member_id FROM src s JOIN task_assignees ta ON ta.task_id = s.old_id
    )
    INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
    SELECT new_id, ${actorId}::uuid, NULL, 'To do' FROM src`;
}


export const onRequestGet = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });

  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT t.id, t.title, t.description, t.status, t.priority,
      t.start_date, t.due_date, t.completed_at, t.created_at, t.updated_at,
      t.created_by, t.parent_task_id,
      EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.member_id = ${member.id}) AS is_assignee,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${params.id}::uuid
      AND t.workspace_id = ${member.workspace_id}
      AND t.deleted_at IS NULL
    LIMIT 1
  `;
  const task = rows[0] as { id: string; created_by: string; can_view: boolean } | undefined;
  if (!task || !task.can_view) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });

  const [projects, assignees, subtasks, comments, tags, links, timeEntries] = await Promise.all([
    sql`SELECT p.id, p.name FROM task_projects tp JOIN projects p ON p.id = tp.project_id WHERE tp.task_id = ${params.id}::uuid ORDER BY p.name`,
    sql`SELECT m.id, m.display_name AS "displayName" FROM task_assignees ta JOIN members m ON m.id = ta.member_id WHERE ta.task_id = ${params.id}::uuid AND m.is_active = true ORDER BY m.display_name`,
    // D-157: subtarefas são tarefas filhas; só as visíveis para quem consulta.
    sql`SELECT c.id, c.title, c.status, c.priority, c.start_date, c.due_date, c.completed_at, c.created_at,
        COALESCE((SELECT json_agg(json_build_object('id', m.id, 'displayName', m.display_name))
          FROM task_assignees ta JOIN members m ON m.id = ta.member_id WHERE ta.task_id = c.id), '[]'::json) AS assignees,
        (SELECT count(*)::int FROM task_dependencies d JOIN tasks dt ON dt.id = d.depends_on_task_id
          WHERE d.task_id = c.id AND dt.deleted_at IS NULL AND dt.status NOT IN ('Done', 'Discarded')) AS blocked_by_count
      FROM tasks c
      WHERE c.parent_task_id = ${params.id}::uuid AND c.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = c.id AND p.is_restricted = true
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
        )
      ORDER BY c.created_at, c.id`,
    sql`SELECT c.id, c.body, c.author_id AS "authorId", m.display_name AS "authorName", c.created_at AS "createdAt", c.edited_at AS "editedAt" FROM task_comments c JOIN members m ON m.id = c.author_id WHERE c.task_id = ${params.id}::uuid ORDER BY c.created_at`,
    sql`SELECT g.id, g.name, g.color FROM task_tags tt JOIN tags g ON g.id = tt.tag_id WHERE tt.task_id = ${params.id}::uuid ORDER BY g.name`,
    sql`SELECT id, url, label, created_by AS "createdBy", created_at AS "createdAt" FROM task_external_links WHERE task_id = ${params.id}::uuid ORDER BY created_at`,
    sql`SELECT te.id, te.member_id AS "memberId", m.display_name AS "memberName", te.started_at AS "startedAt", te.ended_at AS "endedAt", te.duration_seconds AS "durationSeconds", te.description FROM time_entries te JOIN members m ON m.id = te.member_id WHERE te.task_id = ${params.id}::uuid ORDER BY te.started_at DESC`
  ]);

  const parentId = (rows[0] as { parent_task_id: string | null }).parent_task_id;
  const parentRows = parentId ? await sql`
    SELECT pt.id, pt.title, pt.status FROM tasks pt
    WHERE pt.id = ${parentId}::uuid AND pt.deleted_at IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = pt.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      )` : [];
  return Response.json({
    task: { ...rows[0], projects, assignees },
    parent: parentRows[0] ?? null,
    subtasks, comments, tags, externalLinks: links, timeEntries,
    permissions: {
      canEdit: member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.created_by === member.id || Boolean((rows[0] as { is_assignee?: boolean }).is_assignee)),
      canDelete: member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || task.created_by === member.id)
    }
  }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = updateInput.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) return Response.json({ error: "Dados da tarefa inválidos." }, { status: 400 });
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT t.id, t.created_by, t.status, t.start_date::text AS start_date, t.due_date::text AS due_date,
      EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.member_id = ${member.id}) AS is_assignee,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
    LIMIT 1
  `;
  const current = rows[0] as { id: string; created_by: string; status: string; start_date: string | null; due_date: string | null; is_assignee: boolean; can_view: boolean } | undefined;
  if (!current || !current.can_view) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const canEdit = member.role !== "Viewer" && (member.role === "Admin" || member.role === "Manager" || current.created_by === member.id || current.is_assignee);
  if (!canEdit) return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  const finalStart = input.startDate !== undefined ? input.startDate : current.start_date;
  const finalDue = input.dueDate !== undefined ? input.dueDate : current.due_date;
  if (finalStart && finalDue && finalStart > finalDue) return Response.json({ error: "A data de início não pode ser posterior ao prazo." }, { status: 400 });
  if (input.assigneeIds && new Set(input.assigneeIds).size !== input.assigneeIds.length) return Response.json({ error: "Responsáveis repetidos." }, { status: 400 });
  if (input.projectIds && new Set(input.projectIds).size !== input.projectIds.length) return Response.json({ error: "Projetos repetidos." }, { status: 400 });
  if (input.parentTaskId) {
    const invalid = await validateParent(sql, member, input.parentTaskId, params.id);
    if (invalid) return invalid;
  }

  if (input.assigneeIds) {
    const valid = await sql`SELECT id FROM members WHERE workspace_id = ${member.workspace_id} AND is_active = true AND id = ANY(${input.assigneeIds}::uuid[])`;
    if (valid.length !== input.assigneeIds.length) return Response.json({ error: "Um ou mais responsáveis são inválidos." }, { status: 400 });
  }
  if (input.projectIds) {
    const valid = await sql`
      SELECT p.id FROM projects p
      WHERE p.workspace_id = ${member.workspace_id} AND p.archived_at IS NULL
        AND p.id = ANY(${input.projectIds}::uuid[])
        AND (p.is_restricted = false OR EXISTS (
          SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
        ))
    `;
    if (valid.length !== input.projectIds.length) return Response.json({ error: "Um ou mais projetos não estão disponíveis." }, { status: 403 });
  }

  const statusChanged = input.status !== undefined && input.status !== current.status;
  let recurrenceQueries: Parameters<typeof sql.transaction>[0] = [];
  if (statusChanged && input.status === "Done") {
    const recurrenceRows = await sql`
      SELECT r.id AS rule_id, r.next_occurrence, r.ends_at, r.frequency, r.interval_count, r.weekdays, r.anchor_day, r.anchor_is_month_end,
        o.occurrence_date, o.sequence, t.title, t.description, t.priority, t.start_date, t.due_date, t.created_by
      FROM task_recurrence_occurrences o JOIN task_recurrence_rules r ON r.id = o.rule_id
      JOIN tasks t ON t.id = o.task_id
      WHERE o.task_id = ${params.id}::uuid AND r.is_active = true AND r.next_occurrence IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM task_recurrence_occurrences later WHERE later.rule_id = o.rule_id AND later.sequence > o.sequence)
      LIMIT 1
    `;
    const recurrence = recurrenceRows[0] as {
      rule_id: string; next_occurrence: string; ends_at: string | null; frequency: RecurrenceFrequency;
      interval_count: number; weekdays: number[] | null; anchor_day: number; anchor_is_month_end: boolean; occurrence_date: string; sequence: number;
      title: string; description: string | null; priority: string; start_date: string | null;
      due_date: string | null; created_by: string;
    } | undefined;
    if (recurrence && (!recurrence.ends_at || recurrence.next_occurrence <= recurrence.ends_at)) {
      const nextDate = recurrence.next_occurrence;
      const followingDate = nextOccurrenceDate(nextDate, recurrence.frequency, recurrence.interval_count, recurrence.weekdays, recurrence.anchor_day, recurrence.anchor_is_month_end);
      const hasFollowing = !recurrence.ends_at || followingDate <= recurrence.ends_at;
      const dayShift = daysBetween(recurrence.occurrence_date, nextDate);
      const nextStart = shiftDateByDays(input.startDate !== undefined ? input.startDate : recurrence.start_date, dayShift);
      const nextDue = shiftDateByDays(input.dueDate !== undefined ? input.dueDate : recurrence.due_date, dayShift);
      const nextTaskId = crypto.randomUUID();
      recurrenceQueries = [
        sql`INSERT INTO tasks (id, workspace_id, title, description, status, priority, start_date, due_date, created_by)
          VALUES (${nextTaskId}::uuid, ${member.workspace_id}::uuid, ${input.title ?? recurrence.title},
            ${input.description !== undefined ? input.description : recurrence.description},
            'To do', ${input.priority ?? recurrence.priority}, ${nextStart}::date, ${nextDue}::date, ${recurrence.created_by}::uuid)`,
        sql`INSERT INTO task_projects (task_id, project_id) SELECT ${nextTaskId}::uuid, project_id FROM task_projects WHERE task_id = ${params.id}::uuid`,
        sql`INSERT INTO task_assignees (task_id, member_id) SELECT ${nextTaskId}::uuid, member_id FROM task_assignees WHERE task_id = ${params.id}::uuid`,
        sql`INSERT INTO task_tags (task_id, tag_id) SELECT ${nextTaskId}::uuid, tag_id FROM task_tags WHERE task_id = ${params.id}::uuid`,
        copyChildren(sql, params.id, nextTaskId, member.workspace_id, member.id, dayShift),
        sql`INSERT INTO task_recurrence_occurrences (rule_id, task_id, occurrence_date, sequence)
          VALUES (${recurrence.rule_id}::uuid, ${nextTaskId}::uuid, ${nextDate}::date, ${recurrence.sequence + 1})`,
        sql`UPDATE task_recurrence_rules SET next_occurrence = ${hasFollowing ? followingDate : null}::date,
          is_active = ${hasFollowing}, updated_at = now() WHERE id = ${recurrence.rule_id}::uuid`,
        sql`INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
          VALUES (${nextTaskId}::uuid, ${member.id}::uuid, NULL, 'To do')`,
        sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
          VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.recurrence_occurrence_created', 'task', ${nextTaskId}::uuid,
            jsonb_build_object('seriesId', ${recurrence.rule_id}::text, 'sourceTaskId', ${params.id}::text, 'occurrenceDate', ${nextDate}::text))`
      ];
    }
  }
  const queries = [
    sql`UPDATE tasks SET
      title = CASE WHEN ${input.title !== undefined} THEN ${input.title ?? null} ELSE title END,
      description = CASE WHEN ${input.description !== undefined} THEN ${input.description ?? null} ELSE description END,
      status = CASE WHEN ${input.status !== undefined} THEN ${input.status ?? null} ELSE status END,
      priority = CASE WHEN ${input.priority !== undefined} THEN ${input.priority ?? null} ELSE priority END,
      start_date = CASE WHEN ${input.startDate !== undefined} THEN ${input.startDate ?? null}::date ELSE start_date END,
      due_date = CASE WHEN ${input.dueDate !== undefined} THEN ${input.dueDate ?? null}::date ELSE due_date END,
      parent_task_id = CASE WHEN ${input.parentTaskId !== undefined} THEN ${input.parentTaskId ?? null}::uuid ELSE parent_task_id END,
      completed_at = CASE WHEN ${statusChanged && input.status === "Done"} THEN now()
        WHEN ${statusChanged && input.status !== "Done"} THEN NULL ELSE completed_at END,
      updated_at = now()
      WHERE id = ${params.id}::uuid`,
    ...(input.projectIds ? [
      sql`DELETE FROM task_projects WHERE task_id = ${params.id}::uuid`,
      ...input.projectIds.map(projectId => sql`INSERT INTO task_projects (task_id, project_id) VALUES (${params.id}::uuid, ${projectId}::uuid)`)
    ] : []),
    ...(input.assigneeIds ? [
      sql`DELETE FROM task_assignees WHERE task_id = ${params.id}::uuid`,
      ...input.assigneeIds.map(memberId => sql`INSERT INTO task_assignees (task_id, member_id) VALUES (${params.id}::uuid, ${memberId}::uuid)`)
    ] : []),
    ...(statusChanged ? [sql`
      INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
      VALUES (${params.id}::uuid, ${member.id}::uuid, ${current.status}, ${input.status!})
    `] : []),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.updated', 'task', ${params.id}::uuid)`,
    // Regras automáticas de subtarefas (D-158): iniciar uma subtarefa leva a mãe para Doing;
    // concluir a mãe conclui as subtarefas em aberto.
    ...(statusChanged || input.parentTaskId ? [startParentQuery(sql, params.id, member.id)] : []),
    ...(statusChanged && input.status === "Done" ? [completeChildrenQuery(sql, params.id, member.id)] : [])
    , ...recurrenceQueries
  ];
  await sql.transaction(queries);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT t.id, t.created_by,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
  `;
  const task = rows[0] as { id: string; created_by: string; can_view: boolean } | undefined;
  if (!task || !task.can_view) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  if (member.role === "Viewer" || (member.role !== "Admin" && member.role !== "Manager" && task.created_by !== member.id)) {
    return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  }
  const recurrenceRows = await sql`
    SELECT r.id AS rule_id, r.next_occurrence, r.ends_at, r.frequency, r.interval_count, r.weekdays,
      r.anchor_day, r.anchor_is_month_end, o.occurrence_date, o.sequence,
      t.title, t.description, t.priority, t.start_date, t.due_date, t.created_by
    FROM task_recurrence_occurrences o
    JOIN task_recurrence_rules r ON r.id = o.rule_id
    JOIN tasks t ON t.id = o.task_id
    WHERE o.task_id = ${params.id}::uuid AND r.is_active = true AND r.next_occurrence IS NOT NULL
      -- Só a ocorrência mais recente gera a próxima; reabrir e concluir (ou excluir) uma antiga não duplica a série.
      AND NOT EXISTS (SELECT 1 FROM task_recurrence_occurrences later WHERE later.rule_id = o.rule_id AND later.sequence > o.sequence)
    LIMIT 1
  `;
  const recurrence = recurrenceRows[0] as {
    rule_id: string; next_occurrence: string; ends_at: string | null; frequency: RecurrenceFrequency;
    interval_count: number; weekdays: number[] | null; anchor_day: number; anchor_is_month_end: boolean;
    occurrence_date: string; sequence: number; title: string; description: string | null; priority: string;
    start_date: string | null; due_date: string | null; created_by: string;
  } | undefined;
  const deleteQueries: Parameters<typeof sql.transaction>[0] = [
    sql`UPDATE tasks SET deleted_at = now(), updated_at = now() WHERE id = ${params.id}::uuid`,
    // D-157: as subtarefas vão para a lixeira junto (mesmo instante), e voltam junto ao restaurar a mãe.
    sql`UPDATE tasks SET deleted_at = now(), updated_at = now() WHERE parent_task_id = ${params.id}::uuid AND deleted_at IS NULL`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.trashed', 'task', ${params.id}::uuid)`
  ];
  if (recurrence && (!recurrence.ends_at || recurrence.next_occurrence <= recurrence.ends_at)) {
    const nextDate = recurrence.next_occurrence;
    const followingDate = nextOccurrenceDate(nextDate, recurrence.frequency, recurrence.interval_count,
      recurrence.weekdays, recurrence.anchor_day, recurrence.anchor_is_month_end);
    const hasFollowing = !recurrence.ends_at || followingDate <= recurrence.ends_at;
    const shift = daysBetween(recurrence.occurrence_date, nextDate);
    const nextTaskId = crypto.randomUUID();
    deleteQueries.push(
      sql`INSERT INTO tasks (id, workspace_id, title, description, status, priority, start_date, due_date, created_by)
        VALUES (${nextTaskId}::uuid, ${member.workspace_id}::uuid, ${recurrence.title}, ${recurrence.description},
          'To do', ${recurrence.priority}, ${shiftDateByDays(recurrence.start_date, shift)}::date,
          ${shiftDateByDays(recurrence.due_date, shift)}::date, ${recurrence.created_by}::uuid)`,
      sql`INSERT INTO task_projects (task_id, project_id) SELECT ${nextTaskId}::uuid, project_id FROM task_projects WHERE task_id = ${params.id}::uuid`,
      sql`INSERT INTO task_assignees (task_id, member_id) SELECT ${nextTaskId}::uuid, member_id FROM task_assignees WHERE task_id = ${params.id}::uuid`,
      sql`INSERT INTO task_tags (task_id, tag_id) SELECT ${nextTaskId}::uuid, tag_id FROM task_tags WHERE task_id = ${params.id}::uuid`,
      copyChildren(sql, params.id, nextTaskId, member.workspace_id, member.id, shift),
      sql`INSERT INTO task_recurrence_occurrences (rule_id, task_id, occurrence_date, sequence)
        VALUES (${recurrence.rule_id}::uuid, ${nextTaskId}::uuid, ${nextDate}::date, ${recurrence.sequence + 1})`,
      sql`UPDATE task_recurrence_rules SET next_occurrence = ${hasFollowing ? followingDate : null}::date,
        is_active = ${hasFollowing}, updated_at = now() WHERE id = ${recurrence.rule_id}::uuid`,
      sql`INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
        VALUES (${nextTaskId}::uuid, ${member.id}::uuid, NULL, 'To do')`,
      sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.recurrence_occurrence_created', 'task', ${nextTaskId}::uuid,
          jsonb_build_object('seriesId', ${recurrence.rule_id}::text, 'sourceTaskId', ${params.id}::text, 'occurrenceDate', ${nextDate}::text, 'reason', 'source_occurrence_trashed'))`
    );
  }
  await sql.transaction(deleteQueries);
  return Response.json({ deleted: true, retentionDays: 60 }, { headers: { "Cache-Control": "no-store" } });
};
