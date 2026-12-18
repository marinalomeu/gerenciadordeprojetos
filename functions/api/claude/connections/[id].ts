import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import { SCOPES } from "../../_shared/claude";
import type { AppEnv } from "../../_shared/types";

/** D-160: ajustar escopos/confirmação ou revogar uma conexão com Claude (só a própria). */
interface Context { request: Request; env: AppEnv; params: { id: string } }

const updateInput = z.object({
  scopes: z.array(z.enum(SCOPES)).max(3).optional(),
  confirmDestructive: z.boolean().optional()
}).strict();

export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Conexão não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = updateInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados inválidos." }, { status: 400 });
  const input = parsed.data;
  const scopes = input.scopes ? SCOPES.filter(scope => scope === "read" || input.scopes!.includes(scope)) : null;
  if (member.role === "Viewer" && scopes && scopes.length > 1) return Response.json({ error: "Seu perfil só permite leitura." }, { status: 403 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    WITH upd AS (
      UPDATE ai_connections
      SET scopes = COALESCE(${scopes}::text[], scopes),
          confirm_destructive = COALESCE(${input.confirmDestructive ?? null}::boolean, confirm_destructive)
      WHERE id = ${params.id}::uuid AND member_id = ${member.id} AND revoked_at IS NULL
      RETURNING id, scopes, confirm_destructive
    ), log AS (
      INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      SELECT ${member.workspace_id}::uuid, ${member.id}::uuid, 'ai.connection.updated', 'ai_connection', upd.id,
        jsonb_build_object('scopes', upd.scopes, 'confirmDestructive', upd.confirm_destructive)
      FROM upd
    )
    SELECT id FROM upd
  `;
  if (!rows.length) return Response.json({ error: "Conexão não encontrada." }, { status: 404 });
  return Response.json({ updated: true });
};

export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Conexão não encontrada." }, { status: 404 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    WITH rev AS (
      UPDATE ai_connections SET revoked_at = now()
      WHERE id = ${params.id}::uuid AND member_id = ${member.id} AND revoked_at IS NULL
      RETURNING id
    ), tok AS (
      UPDATE ai_tokens SET revoked_at = now() WHERE connection_id IN (SELECT id FROM rev) AND revoked_at IS NULL
    ), log AS (
      INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      SELECT ${member.workspace_id}::uuid, ${member.id}::uuid, 'ai.connection.revoked', 'ai_connection', rev.id FROM rev
    )
    SELECT id FROM rev
  `;
  if (!rows.length) return Response.json({ error: "Conexão não encontrada." }, { status: 404 });
  return Response.json({ revoked: true });
};
