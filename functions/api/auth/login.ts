import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { hashPassword, randomToken, sessionCookie, sha256, verifyPassword, SESSION_MAX_AGE } from "../_shared/security";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv }
const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256)
});
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Serviço temporariamente indisponível." }, { status: 503 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = credentials.safeParse(body);
  if (!parsed.success) return Response.json({ error: "E-mail ou senha inválidos." }, { status: 401 });

  const email = parsed.data.email.toLowerCase();
  const sql = neon(env.DATABASE_URL);
  const emailHash = await sha256(email);
  const attempts = await sql`
    SELECT count(*)::int AS total
    FROM login_attempts
    WHERE email_hash = ${emailHash}
      AND attempted_at > now() - interval '15 minutes'
  `;
  if (Number(attempts[0]?.total ?? 0) >= 5) {
    return Response.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
  }

  const rows = await sql`
    SELECT m.id, m.workspace_id, m.email, m.display_name, m.role, m.password_hash, w.timezone
    FROM members m
    JOIN workspaces w ON w.id = m.workspace_id
    WHERE lower(m.email) = ${email} AND m.is_active = true
    LIMIT 1
  `;
  const member = rows[0] as { id: string; workspace_id: string; email: string; display_name: string; role: string; password_hash: string; timezone: string } | undefined;
  const passwordOk = member ? await verifyPassword(parsed.data.password, member.password_hash) : await verifyPassword(parsed.data.password, await hashPassword("not-a-real-account-password"));
  if (!member || !passwordOk) {
    await sql`INSERT INTO login_attempts (email_hash) VALUES (${emailHash})`;
    return Response.json({ error: "E-mail ou senha inválidos." }, { status: 401 });
  }

  const token = randomToken();
  const tokenHash = await sha256(token);
  await sql`
    INSERT INTO sessions (member_id, token_hash, expires_at)
    VALUES (${member.id}, ${tokenHash}, now() + interval '14 days')
  `;
  await sql`DELETE FROM login_attempts WHERE email_hash = ${emailHash}`;
  return Response.json({
    user: { id: member.id, email: member.email, displayName: member.display_name, role: member.role, timezone: member.timezone }
  }, {
    headers: { "Set-Cookie": sessionCookie(token), "Cache-Control": "no-store" }
  });
};
