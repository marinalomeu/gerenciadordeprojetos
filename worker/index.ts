import "../functions/api/_shared/db";
import { neon } from "@neondatabase/serverless";
import { handleApi, type WorkerEnv } from "./router";
import { ROUTES } from "./routes";
import { handleMcp } from "./mcp";
import { handleOAuth } from "./oauth";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Bloqueia escrita vinda de outro site (defesa extra além do cookie SameSite=Lax). */
export function crossSiteWrite(request: Request): boolean {
  if (SAFE_METHODS.has(request.method)) return false;
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).host !== new URL(request.url).host; } catch { return true; }
}

/** Worker: /api/* executa a API (functions/api); o resto é servido de dist/ (SPA). */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const { pathname } = new URL(request.url);
    // D-160: conector do Claude (servidor MCP + OAuth). Autenticação só por token Bearer, sem cookie.
    if (pathname === "/mcp") return handleMcp(request, env);
    const oauth = await handleOAuth(request, env);
    if (oauth) return oauth;
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      const response = crossSiteWrite(request)
        ? Response.json({ error: "Origem não permitida." }, { status: 403 })
        : await handleApi(ROUTES, request, env);
      const headers = new Headers(response.headers);
      if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(request.method === "HEAD" ? null : response.body, { status: response.status, statusText: response.statusText, headers });
    }
    return env.ASSETS.fetch(request);
  },

  /**
   * Rotina diária: apaga a lixeira com mais de 60 dias, sessões vencidas, tentativas de login antigas
   * e, da conexão com Claude, códigos e tokens vencidos e clientes registrados que nunca foram autorizados.
   */
  async scheduled(_controller: unknown, env: WorkerEnv): Promise<void> {
    if (!env.DATABASE_URL) return;
    const sql = neon(env.DATABASE_URL);
    await sql.transaction([
      sql`DELETE FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at < now() - interval '60 days'`,
      sql`DELETE FROM sessions WHERE expires_at < now() - interval '1 day' OR revoked_at < now() - interval '1 day'`,
      sql`DELETE FROM login_attempts WHERE attempted_at < now() - interval '24 hours'`,
      sql`DELETE FROM oauth_codes WHERE expires_at < now() - interval '1 day'`,
      sql`DELETE FROM ai_tokens WHERE expires_at < now() - interval '1 day' OR revoked_at < now() - interval '1 day'`,
      sql`DELETE FROM oauth_clients cl WHERE cl.created_at < now() - interval '1 day' AND NOT EXISTS (SELECT 1 FROM ai_connections c WHERE c.client_id = cl.id)`
    ]);
  }
};
