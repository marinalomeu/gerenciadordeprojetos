import { neon } from "@neondatabase/serverless";
import { getCookie, SESSION_COOKIE, clearSessionCookie, sha256 } from "../_shared/security";
import type { AppEnv } from "../_shared/types";
interface Context { request: Request; env: AppEnv }
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  const token = getCookie(request, SESSION_COOKIE);
  if (token && env.DATABASE_URL) {
    const sql = neon(env.DATABASE_URL);
    const tokenHash = await sha256(token);
    await sql`UPDATE sessions SET revoked_at = now() WHERE token_hash = ${tokenHash} AND revoked_at IS NULL`;
  }
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie(), "Cache-Control": "no-store" } });
};
