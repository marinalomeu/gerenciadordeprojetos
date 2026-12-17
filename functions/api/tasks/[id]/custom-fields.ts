import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }
const valueSchema = z.union([
  z.string().max(20_000), z.number().finite(), z.boolean(), z.null()
]);
const bodySchema = z.object({ values: z.record(z.string().uuid(), valueSchema) });

function validValue(type: string, value: unknown, options: string[] | null): boolean {
  if (value === null || value === "") return true;
  switch (type) {
    case "short_text": return typeof value === "string" && value.length <= 500;
    case "long_text": return typeof value === "string" && value.length <= 20_000;
    case "number": case "currency": return typeof value === "number" && Number.isFinite(value);
    // Date.parse aceita "2026-02-31" (vira 3 de março); a volta para texto garante uma data real.
    case "date": return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
    case "select": return typeof value === "string" && Boolean(options?.includes(value));
    case "checkbox": return typeof value === "boolean";
    case "url": {
      if (typeof value !== "string") return false;
      try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:"; } catch { return false; }
    }
    default: return false;
  }
}

export const onRequestGet = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const tasks = await sql`SELECT t.id FROM tasks t WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id}::uuid AND t.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id WHERE tp.task_id = t.id AND p.is_restricted = true
      AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid))`;
  if (!tasks.length) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  const values = await sql`
    SELECT f.id AS "fieldId", f.name, f.field_type AS "fieldType", f.is_required AS "isRequired",
      f.options, f.project_id AS "projectId", v.value
    FROM custom_field_definitions f
    JOIN tasks t ON t.id = ${params.id}::uuid
    LEFT JOIN task_custom_values v ON v.task_id = t.id AND v.field_id = f.id
    WHERE f.workspace_id = ${member.workspace_id}::uuid AND f.archived_at IS NULL
      AND (f.project_id IS NULL OR EXISTS (SELECT 1 FROM task_projects tp WHERE tp.task_id = t.id AND tp.project_id = f.project_id))
    ORDER BY f.project_id NULLS FIRST, f.name
  `;
  return Response.json({ fields: values }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPut = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Valores inválidos.", details: parsed.error.flatten() }, { status: 400 });
  const sql = neon(env.DATABASE_URL);
  const tasks = await sql`
    SELECT t.id, t.created_by,
      EXISTS (SELECT 1 FROM task_assignees ta WHERE ta.task_id = t.id AND ta.member_id = ${member.id}::uuid) AS is_assignee,
      NOT EXISTS (SELECT 1 FROM task_projects tp JOIN projects p ON p.id = tp.project_id WHERE tp.task_id = t.id AND p.is_restricted = true
        AND NOT EXISTS (SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}::uuid)) AS can_view
    FROM tasks t WHERE t.id = ${params.id}::uuid AND t.workspace_id = ${member.workspace_id}::uuid AND t.deleted_at IS NULL
  `;
  const task = tasks[0] as { id: string; created_by: string; is_assignee: boolean; can_view: boolean } | undefined;
  if (!task || !task.can_view) return Response.json({ error: "Tarefa não encontrada." }, { status: 404 });
  if (member.role === "Viewer" || !(member.role === "Admin" || member.role === "Manager" || task.created_by === member.id || task.is_assignee)) {
    return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  }
  const definitions = await sql`
    SELECT f.id, f.field_type, f.is_required, f.options
    FROM custom_field_definitions f
    WHERE f.workspace_id = ${member.workspace_id}::uuid AND f.archived_at IS NULL
      AND (f.project_id IS NULL OR EXISTS (SELECT 1 FROM task_projects tp WHERE tp.task_id = ${params.id}::uuid AND tp.project_id = f.project_id))
  `;
  const allowed = new Map(definitions.map((f: any) => [f.id as string, f as { id: string; field_type: string; is_required: boolean; options: string[] | null }]));
  for (const [fieldId, value] of Object.entries(parsed.data.values)) {
    const field = allowed.get(fieldId);
    if (!field) return Response.json({ error: "Campo não disponível para esta tarefa." }, { status: 400 });
    if (!validValue(field.field_type, value, field.options)) return Response.json({ error: "Valor incompatível com o tipo do campo.", details: { fieldId } }, { status: 400 });
  }
  const currentRows = await sql`SELECT field_id, value FROM task_custom_values WHERE task_id = ${params.id}::uuid`;
  const combined = new Map(currentRows.map((row: any) => [row.field_id as string, row.value]));
  for (const [id, value] of Object.entries(parsed.data.values)) combined.set(id, value);
  const missing = definitions.filter((field: any) => field.is_required && (combined.get(field.id) === null || combined.get(field.id) === undefined || combined.get(field.id) === ""));
  if (missing.length) return Response.json({ error: "Preencha todos os campos obrigatórios antes de salvar.", details: { fieldIds: missing.map((f: any) => f.id) } }, { status: 400 });
  const queries = Object.entries(parsed.data.values).map(([fieldId, value]) =>
    value === null || value === ""
      ? sql`DELETE FROM task_custom_values WHERE task_id = ${params.id}::uuid AND field_id = ${fieldId}::uuid`
      : sql`INSERT INTO task_custom_values (task_id, field_id, value, updated_by) VALUES (${params.id}::uuid, ${fieldId}::uuid, ${JSON.stringify(value)}::jsonb, ${member.id}::uuid)
        ON CONFLICT (task_id, field_id) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`
  );
  queries.push(sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
    VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'task.custom_fields_updated', 'task', ${params.id}::uuid,
      jsonb_build_object('fieldIds', ${JSON.stringify(Object.keys(parsed.data.values))}::jsonb))`);
  if (queries.length) await sql.transaction(queries);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};
