import "./db";
import { neon } from "@neondatabase/serverless";
import type { AppEnv, AuthenticatedMember } from "./types";
import { getCookie, SESSION_COOKIE, sha256 } from "./security";

export async function getAuthenticatedMember(request: Request, env: AppEnv): Promise<AuthenticatedMember | null> {
  if (!env.DATABASE_URL) return null;
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const sql = neon(env.DATABASE_URL);
  const tokenHash = await sha256(token);
  const rows = await sql`
    SELECT m.id, m.workspace_id, m.email, m.display_name, m.role, w.timezone
    FROM sessions s
    JOIN members m ON m.id = s.member_id
    JOIN workspaces w ON w.id = m.workspace_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND m.is_active = true
    LIMIT 1
  `;
  return (rows[0] as AuthenticatedMember | undefined) ?? null;
}
