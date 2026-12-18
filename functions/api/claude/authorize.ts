import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import { CODE_TTL, newSecret, redirectWith, SCOPES, validateAuthorize } from "../_shared/claude";
import type { AppEnv, AuthenticatedMember } from "../_shared/types";

/*
 * D-160: consentimento da conexão com Claude. A tela /#/conectar-claude chama estes endpoints
 * com o cookie de sessão de quem está logado; o GET descreve o pedido e o POST aprova ou recusa.
 */
interface Context { request: Request; env: AppEnv }

const decisionInput = z.object({
  query: z.string().max(4000),
  decision: z.enum(["approve", "deny"]),
  scopes: z.array(z.enum(SCOPES)).max(3).default(["read"]),
  confirmDestructive: z.boolean().default(true)
}).strict();

function allowedScopes(member: AuthenticatedMember) {
  return member.role === "Viewer" ? ["read"] : [...SCOPES];
}

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const sql = neon(env.DATABASE_URL);
  const result = await validateAuthorize(sql, new URL(request.url).searchParams);
  if (!result.ok) return Response.json({ error: result.message }, { status: 400 });
  const { value } = result;
  const existing = await sql`SELECT scopes, confirm_destructive FROM ai_connections
    WHERE member_id = ${member.id} AND client_id = ${value.clientDbId}::uuid AND revoked_at IS NULL LIMIT 1`;
  const current = existing[0] as { scopes: string[]; confirm_destructive: boolean } | undefined;
  return Response.json({
    clientName: value.clientName,
    redirectHost: new URL(value.redirectUri).host,
    requestedScopes: value.scopes,
    allowedScopes: allowedScopes(member),
    existing: current ? { scopes: current.scopes, confirmDestructive: current.confirm_destructive } : null
  }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = decisionInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados inválidos." }, { status: 400 });
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  const result = await validateAuthorize(sql, new URLSearchParams(input.query));
  if (!result.ok) {
    if (result.fatal) return Response.json({ error: result.message }, { status: 400 });
    return Response.json({ redirectUrl: redirectWith(result.redirectUri, { error: result.error, error_description: result.message, state: result.state }) });
  }
  const { value } = result;
  if (input.decision === "deny") {
    return Response.json({ redirectUrl: redirectWith(value.redirectUri, { error: "access_denied", error_description: "Conexão recusada.", state: value.state }) });
  }
  const allowed = allowedScopes(member);
  const scopes = SCOPES.filter(scope => scope === "read" || (input.scopes.includes(scope) && allowed.includes(scope)));
  if (input.scopes.some(scope => !allowed.includes(scope))) return Response.json({ error: "Seu perfil só permite leitura." }, { status: 403 });
  const code = await newSecret();
  await sql`
    WITH conn AS (
      INSERT INTO ai_connections (workspace_id, member_id, client_id, scopes, confirm_destructive)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, ${value.clientDbId}::uuid, ${scopes}::text[], ${input.confirmDestructive})
      ON CONFLICT (member_id, client_id) WHERE revoked_at IS NULL
      DO UPDATE SET scopes = EXCLUDED.scopes, confirm_destructive = EXCLUDED.confirm_destructive
      RETURNING id
    ), code AS (
      INSERT INTO oauth_codes (code_hash, connection_id, redirect_uri, code_challenge, expires_at)
      SELECT ${code.hash}, conn.id, ${value.redirectUri}, ${value.codeChallenge}, now() + make_interval(secs => ${CODE_TTL})
      FROM conn
    )
    INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
    SELECT ${member.workspace_id}::uuid, ${member.id}::uuid, 'ai.connection.authorized', 'ai_connection', conn.id,
      jsonb_build_object('client', ${value.clientName}::text, 'scopes', ${scopes}::text[], 'confirmDestructive', ${input.confirmDestructive}::boolean)
    FROM conn
  `;
  return Response.json({ redirectUrl: redirectWith(value.redirectUri, { code: code.token, state: value.state }) });
};
