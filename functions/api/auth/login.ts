import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { hashPassword, randomToken, sessionCookie, sha256, verifyPassword } from "../_shared/security";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv }

// Hash fixo para contas inexistentes: mesmo custo de uma verificação real (sem calcular dois PBKDF2),
// o que evita revelar quais e-mails existem pelo tempo de resposta e economiza CPU do Worker.
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= hashPassword("not-a-real-account-password"));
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
  const ipHash = await sha256(request.headers.get("CF-Connecting-IP") ?? "unknown-client");
  const attempts = await sql`
    SELECT
      count(*) FILTER (WHERE email_hash = ${emailHash})::int AS email_total,
      count(*) FILTER (WHERE ip_hash = ${ipHash})::int AS ip_total
    FROM login_attempts
    WHERE attempted_at > now() - interval '15 minutes'
  `;
  if (Number(attempts[0]?.email_total ?? 0) >= 5 || Number(attempts[0]?.ip_total ?? 0) >= 20) {
    return Response.json({ error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." }, { status: 429, headers: { "Retry-After": "900" } });
  }

  const rows = await sql`
    SELECT m.id, m.workspace_id, m.email, m.display_name, m.role, m.password_hash, w.timezone
    FROM members m
    JOIN workspaces w ON w.id = m.workspace_id
    WHERE lower(m.email) = ${email} AND m.is_active = true
    LIMIT 1
  `;
  const member = rows[0] as { id: string; workspace_id: string; email: string; display_name: string; role: string; password_hash: string; timezone: string } | undefined;
  const passwordOk = member ? await verifyPassword(parsed.data.password, member.password_hash) : await verifyPassword(parsed.data.password, await getDummyHash());
  if (!member || !passwordOk) {
    await sql`INSERT INTO login_attempts (email_hash, ip_hash) VALUES (${emailHash}, ${ipHash})`;
    await sql`DELETE FROM login_attempts WHERE attempted_at < now() - interval '24 hours'`;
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
