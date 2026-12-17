import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import { getCookie, hashPassword, SESSION_COOKIE, sha256, verifyPassword } from "../_shared/security";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv }

const input = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128)
}).strict();

/** A própria pessoa troca a senha; as outras sessões dela são encerradas. */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = input.safeParse(body);
  if (!parsed.success) return Response.json({ error: "A nova senha precisa ter ao menos 12 caracteres." }, { status: 400 });
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return Response.json({ error: "A nova senha precisa ser diferente da atual." }, { status: 400 });
  }
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`SELECT password_hash FROM members WHERE id = ${member.id}::uuid AND is_active = true`;
  const stored = rows[0]?.password_hash as string | undefined;
  if (!stored || !(await verifyPassword(parsed.data.currentPassword, stored))) {
    return Response.json({ error: "A senha atual está incorreta." }, { status: 400 });
  }
  const newHash = await hashPassword(parsed.data.newPassword);
  const currentToken = getCookie(request, SESSION_COOKIE) ?? "";
  const currentHash = await sha256(currentToken);
  await sql.transaction([
    sql`UPDATE members SET password_hash = ${newHash} WHERE id = ${member.id}::uuid`,
    sql`UPDATE sessions SET revoked_at = now() WHERE member_id = ${member.id}::uuid AND revoked_at IS NULL AND token_hash <> ${currentHash}`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'member.password_changed', 'member', ${member.id}::uuid, '{}'::jsonb)`
  ]);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};
