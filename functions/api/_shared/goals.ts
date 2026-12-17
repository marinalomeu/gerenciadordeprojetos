import { z } from "zod";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { quarterRange } from "./planning";
import type { AuthenticatedMember } from "./types";

const keyResult = z.object({
  /** Id de um resultado-chave existente (edição); ids desconhecidos geram um novo. */
  id: z.string().max(80).optional(),
  title: z.string().trim().min(1).max(200),
  type: z.enum(["number", "tasks"]),
  start: z.number().finite().default(0),
  target: z.number().finite().default(100),
  current: z.number().finite().default(0),
  unit: z.string().trim().max(40).nullable().optional(),
  taskIds: z.array(z.string().uuid()).max(200).default([])
}).strip();

const owner = z.union([
  z.object({ kind: z.literal("person"), memberId: z.string().uuid() }).strip(),
  z.object({ kind: z.literal("role"), role: z.string().trim().min(1).max(120) }).strip(),
  z.null()
]);

const period = z.union([
  z.object({ kind: z.literal("quarter"), year: z.number().int().min(2000).max(2100), quarter: z.number().int().min(1).max(4) }).strip(),
  z.object({ kind: z.literal("custom"), startDate: z.string().date(), endDate: z.string().date() }).strip()
]);

export const goalInput = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  kind: z.enum(["area", "project", "individual"]),
  projectId: z.string().uuid().nullable().optional(),
  owner: owner.optional().default(null),
  period,
  keyResults: z.array(keyResult).min(1).max(5)
}).strip();

export type GoalInput = z.infer<typeof goalInput>;

export interface NormalizedGoal {
  input: GoalInput;
  projectId: string | null;
  ownerMemberId: string | null;
  ownerRole: string | null;
  periodKind: "quarter" | "custom";
  year: number | null;
  quarter: number | null;
  startDate: string;
  endDate: string;
}

/** Regras de negócio da meta; devolve mensagem de erro ou a meta normalizada. */
export async function normalizeGoal(sql: NeonQueryFunction<false, false>, member: AuthenticatedMember, input: GoalInput): Promise<string | NormalizedGoal> {
  const projectId = input.kind === "project" ? input.projectId ?? null : null;
  if (input.kind === "project" && !projectId) return "Escolha o projeto da meta.";
  if (input.kind === "individual" && !input.owner) return "Metas de pessoa ou cargo precisam de um responsável.";
  for (const kr of input.keyResults) {
    if (kr.type === "number" && kr.start === kr.target) return `O alvo de “${kr.title}” precisa ser diferente do valor inicial.`;
  }
  const range = input.period.kind === "quarter" ? quarterRange(input.period.year, input.period.quarter) : { start: input.period.startDate, end: input.period.endDate };
  if (range.start > range.end) return "O fim do período não pode ser anterior ao início.";
  if (projectId) {
    const ok = await sql`
      SELECT 1 FROM projects p WHERE p.id = ${projectId}::uuid AND p.workspace_id = ${member.workspace_id}::uuid
        AND (NOT p.is_restricted OR EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`;
    if (!ok.length) return "O projeto escolhido não está disponível.";
  }
  const ownerMemberId = input.owner?.kind === "person" ? input.owner.memberId : null;
  if (ownerMemberId) {
    const ok = await sql`SELECT 1 FROM members WHERE id = ${ownerMemberId}::uuid AND workspace_id = ${member.workspace_id}::uuid AND is_active`;
    if (!ok.length) return "A pessoa responsável não está disponível.";
  }
  const taskIds = [...new Set(input.keyResults.flatMap(kr => kr.type === "tasks" ? kr.taskIds : []))];
  if (taskIds.length) {
    const ok = await sql`
      SELECT t.id FROM tasks t WHERE t.workspace_id = ${member.workspace_id}::uuid AND t.deleted_at IS NULL AND t.id = ANY(${taskIds}::uuid[])
        AND NOT EXISTS (
          SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id
          WHERE tp.task_id = t.id AND p.is_restricted
            AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`;
    if (ok.length !== taskIds.length) return "Uma ou mais tarefas vinculadas não estão disponíveis.";
  }
  return {
    input, projectId, ownerMemberId, ownerRole: input.owner?.kind === "role" ? input.owner.role : null,
    periodKind: input.period.kind,
    year: input.period.kind === "quarter" ? input.period.year : null,
    quarter: input.period.kind === "quarter" ? input.period.quarter : null,
    startDate: range.start, endDate: range.end
  };
}

/** Instruções que gravam os resultados-chave da meta, reaproveitando os existentes pelo id. */
export function keyResultStatements(sql: NeonQueryFunction<false, false>, goalId: string, goal: NormalizedGoal, existingIds: Set<string>) {
  const rows = goal.input.keyResults.map((kr, position) => ({ ...kr, position, krId: kr.id && existingIds.has(kr.id) ? kr.id : crypto.randomUUID(), isNew: !(kr.id && existingIds.has(kr.id)) }));
  const keep = rows.filter(r => !r.isNew).map(r => r.krId);
  const statements = [
    sql`DELETE FROM goal_key_results WHERE goal_id = ${goalId}::uuid AND NOT (id = ANY(${keep}::uuid[]))`
  ];
  for (const r of rows) {
    const unit = r.type === "number" ? (r.unit || null) : null;
    statements.push(r.isNew
      ? sql`INSERT INTO goal_key_results (id, goal_id, position, title, type, start_value, target_value, current_value, unit)
            VALUES (${r.krId}::uuid, ${goalId}::uuid, ${r.position}::int, ${r.title}, ${r.type}, ${r.start}::numeric, ${r.target}::numeric, ${r.current}::numeric, ${unit}::text)`
      : sql`UPDATE goal_key_results SET position = ${r.position}::int, title = ${r.title}, type = ${r.type},
              start_value = ${r.start}::numeric, target_value = ${r.target}::numeric, current_value = ${r.current}::numeric, unit = ${unit}::text
            WHERE id = ${r.krId}::uuid AND goal_id = ${goalId}::uuid`);
    statements.push(sql`DELETE FROM goal_key_result_tasks WHERE key_result_id = ${r.krId}::uuid`);
    if (r.type === "tasks" && r.taskIds.length) {
      statements.push(sql`INSERT INTO goal_key_result_tasks (key_result_id, task_id)
        SELECT ${r.krId}::uuid, unnest(${[...new Set(r.taskIds)]}::uuid[]) ON CONFLICT DO NOTHING`);
    }
  }
  return statements;
}
