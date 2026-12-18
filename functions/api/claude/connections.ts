import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";

/** D-160: conexões ativas com Claude da pessoa logada (cada pessoa só vê e controla as suas). */
interface Context { request: Request; env: AppEnv }

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT c.id, oc.client_name AS "clientName", c.scopes, c.confirm_destructive AS "confirmDestructive",
      c.created_at AS "createdAt", c.last_used_at AS "lastUsedAt"
    FROM ai_connections c JOIN oauth_clients oc ON oc.id = c.client_id
    WHERE c.member_id = ${member.id} AND c.revoked_at IS NULL
    ORDER BY c.created_at DESC
  `;
  return Response.json({ connections: rows }, { headers: { "Cache-Control": "no-store" } });
};
