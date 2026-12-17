import "../functions/api/_shared/db";
import { neon } from "@neondatabase/serverless";
import { handleApi, type WorkerEnv } from "./router";
import { ROUTES } from "./routes";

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

  /** Rotina diária: apaga a lixeira com mais de 60 dias, sessões vencidas e tentativas de login antigas. */
  async scheduled(_controller: unknown, env: WorkerEnv): Promise<void> {
    if (!env.DATABASE_URL) return;
    const sql = neon(env.DATABASE_URL);
    await sql.transaction([
      sql`DELETE FROM tasks WHERE deleted_at IS NOT NULL AND deleted_at < now() - interval '60 days'`,
      sql`DELETE FROM sessions WHERE expires_at < now() - interval '1 day' OR revoked_at < now() - interval '1 day'`,
      sql`DELETE FROM login_attempts WHERE attempted_at < now() - interval '24 hours'`
    ]);
  }
};
