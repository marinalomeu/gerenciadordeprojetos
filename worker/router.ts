/*
 * Roteador mínimo que executa os handlers de functions/api (formato Cloudflare Pages:
 * onRequestGet/Post/Patch/Put/Delete({ request, env, params })) dentro de um Worker.
 */
export interface WorkerEnv {
  DATABASE_URL?: string;
  BOOTSTRAP_SECRET?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

type Handler = (context: { request: Request; env: WorkerEnv; params: Record<string, string> }) => Promise<Response> | Response;
type Module = Partial<Record<"onRequestGet" | "onRequestPost" | "onRequestPatch" | "onRequestPut" | "onRequestDelete" | "onRequest", unknown>>;

export interface Route { pattern: string; segments: string[]; module: Module }

export function route(pattern: string, module: Module): Route {
  return { pattern, segments: pattern.split("/").filter(Boolean), module };
}

const METHOD_EXPORT: Record<string, keyof Module> = {
  GET: "onRequestGet", HEAD: "onRequestGet", POST: "onRequestPost", PATCH: "onRequestPatch", PUT: "onRequestPut", DELETE: "onRequestDelete"
};

export function matchRoute(routes: Route[], pathname: string): { route: Route; params: Record<string, string> } | null {
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  for (const r of routes) {
    if (r.segments.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      const seg = r.segments[i];
      if (seg.startsWith(":")) {
        try { params[seg.slice(1)] = decodeURIComponent(parts[i]); } catch { ok = false; break; }
      } else if (seg !== parts[i]) { ok = false; break; }
    }
    if (ok) return { route: r, params };
  }
  return null;
}

export async function handleApi(routes: Route[], request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const match = matchRoute(routes, url.pathname);
  if (!match) return Response.json({ error: "Rota não encontrada." }, { status: 404 });
  const name = METHOD_EXPORT[request.method];
  const handler = ((name && match.route.module[name]) ?? match.route.module.onRequest) as Handler | undefined;
  if (!handler) {
    const allowed = Object.entries(METHOD_EXPORT).filter(([, exp]) => match.route.module[exp]).map(([m]) => m);
    return Response.json({ error: "Método não permitido." }, { status: 405, headers: { Allow: allowed.join(", ") } });
  }
  try {
    return await handler({ request, env, params: match.params });
  } catch (error) {
    console.error(`[api] ${request.method} ${url.pathname}`, error);
    return Response.json({ error: "Erro interno no servidor." }, { status: 500 });
  }
}
