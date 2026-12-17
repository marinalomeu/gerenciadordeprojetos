import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv; params: { id: string } }
const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  isRequired: z.boolean().optional(),
  options: z.array(z.string().trim().min(1).max(100)).max(100).nullable().optional(),
  archived: z.boolean().optional()
});

export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!["Admin", "Manager"].includes(member.role)) return Response.json({ error: "Somente Admin ou Manager pode gerenciar campos." }, { status: 403 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Campo não encontrado." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success || !Object.keys(parsed.data ?? {}).length) return Response.json({ error: "Atualização inválida." }, { status: 400 });
  const input = parsed.data;
  if (input.options && new Set(input.options).size !== input.options.length) return Response.json({ error: "As opções não podem se repetir." }, { status: 400 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`SELECT id, field_type FROM custom_field_definitions WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid LIMIT 1`;
  const field = rows[0] as { id: string; field_type: string } | undefined;
  if (!field) return Response.json({ error: "Campo não encontrado." }, { status: 404 });
  if (input.options !== undefined && field.field_type !== "select") return Response.json({ error: "Somente campos de seleção aceitam opções." }, { status: 400 });
  if (field.field_type === "select" && input.options !== undefined && (!input.options || input.options.length === 0)) return Response.json({ error: "Campos de seleção precisam manter ao menos uma opção." }, { status: 400 });
  await sql.transaction([
    sql`UPDATE custom_field_definitions SET
      name = COALESCE(${input.name ?? null}, name),
      is_required = COALESCE(${input.isRequired ?? null}, is_required),
      options = CASE WHEN ${input.options !== undefined} THEN ${JSON.stringify(input.options)}::jsonb ELSE options END,
      archived_at = CASE WHEN ${input.archived === true} THEN COALESCE(archived_at, now())
        WHEN ${input.archived === false} THEN NULL ELSE archived_at END
      WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'custom_field.updated', 'custom_field', ${params.id}::uuid,
        ${JSON.stringify({ changedFields: Object.keys(input) })}::jsonb)`
  ]);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!["Admin", "Manager"].includes(member.role)) return Response.json({ error: "Somente Admin ou Manager pode excluir campos." }, { status: 403 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Campo não encontrado." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`SELECT id FROM custom_field_definitions WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid`;
  if (!rows.length) return Response.json({ error: "Campo não encontrado." }, { status: 404 });
  await sql.transaction([
    sql`DELETE FROM custom_field_definitions WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}::uuid`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'custom_field.deleted', 'custom_field', ${params.id}::uuid)`
  ]);
  return Response.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
};
