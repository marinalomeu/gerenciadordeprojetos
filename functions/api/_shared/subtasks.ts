import type { NeonQueryFunction } from "@neondatabase/serverless";

type Sql = NeonQueryFunction<false, false>;
interface MemberRef { id: string; workspace_id: string }

/**
 * D-157: valida o vínculo de subtarefa. A tarefa mãe precisa existir, estar visível para quem edita,
 * fora da lixeira e não ser ela mesma uma subtarefa (um nível só). Ao mover uma tarefa existente,
 * ela não pode ter subtarefas próprias.
 * Retorna uma resposta de erro, ou null quando o vínculo é válido.
 */
export async function validateParent(sql: Sql, member: MemberRef, parentId: string, childId?: string): Promise<Response | null> {
  if (childId && parentId === childId) return Response.json({ error: "Uma tarefa não pode ser subtarefa dela mesma." }, { status: 400 });
  const rows = await sql`
    SELECT t.parent_task_id,
      NOT EXISTS (
        SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
        WHERE tp.task_id = t.id AND p.is_restricted = true
          AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id})
      ) AS can_view
    FROM tasks t
    WHERE t.id = ${parentId}::uuid AND t.workspace_id = ${member.workspace_id} AND t.deleted_at IS NULL
    LIMIT 1
  `;
  const parent = rows[0] as { parent_task_id: string | null; can_view: boolean } | undefined;
  if (!parent || !parent.can_view) return Response.json({ error: "Tarefa mãe não encontrada." }, { status: 404 });
  if (parent.parent_task_id) return Response.json({ error: "Uma subtarefa não pode ter subtarefas." }, { status: 400 });
  if (childId) {
    const children = await sql`SELECT 1 FROM tasks WHERE parent_task_id = ${childId}::uuid AND deleted_at IS NULL LIMIT 1`;
    if (children.length) return Response.json({ error: "Esta tarefa tem subtarefas e não pode virar subtarefa." }, { status: 400 });
  }
  return null;
}

/**
 * D-158: quando uma subtarefa é iniciada (Doing, Waiting, To Review ou Done) e a tarefa mãe
 * ainda não começou (Backlog, To plan ou To do), a mãe passa para Doing. As outras subtarefas não mudam.
 * Roda na mesma transação, depois da gravação da subtarefa.
 */
export function startParentQuery(sql: Sql, childId: string, actorId: string) {
  return sql`
    WITH parent AS (
      SELECT p.id, p.status FROM tasks c JOIN tasks p ON p.id = c.parent_task_id
      WHERE c.id = ${childId}::uuid AND c.deleted_at IS NULL AND p.deleted_at IS NULL
        AND c.status IN ('Doing', 'Waiting', 'To Review', 'Done')
        AND p.status IN ('Backlog', 'To plan', 'To do')
    ), history AS (
      INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
      SELECT id, ${actorId}::uuid, status, 'Doing' FROM parent
    )
    UPDATE tasks SET status = 'Doing', completed_at = NULL, updated_at = now()
    WHERE id IN (SELECT id FROM parent)`;
}

/**
 * D-158: concluir a tarefa mãe conclui as subtarefas ainda em aberto.
 * Subtarefas já concluídas ou descartadas ficam como estão.
 */
export function completeChildrenQuery(sql: Sql, parentId: string, actorId: string) {
  return sql`
    WITH open_children AS (
      SELECT id, status FROM tasks
      WHERE parent_task_id = ${parentId}::uuid AND deleted_at IS NULL AND status NOT IN ('Done', 'Discarded')
    ), history AS (
      INSERT INTO task_status_history (task_id, changed_by, from_status, to_status)
      SELECT id, ${actorId}::uuid, status, 'Done' FROM open_children
    )
    UPDATE tasks SET status = 'Done', completed_at = now(), updated_at = now()
    WHERE id IN (SELECT id FROM open_children)`;
}
