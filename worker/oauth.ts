/*
 * D-160: servidor de autorização OAuth 2.1 para o conector do Claude.
 * - Metadados (RFC 9728 e RFC 8414) em /.well-known/*
 * - Registro dinâmico de clientes públicos (RFC 7591) em /oauth/register
 * - /oauth/authorize valida o pedido e leva à tela de consentimento do app (#/conectar-claude)
 * - /oauth/token troca o código (com PKCE S256) e renova tokens com rotação
 */
import "../functions/api/_shared/db";
import { neon } from "@neondatabase/serverless";
import {
  ACCESS_TOKEN_TTL, isAllowedRedirectUri, newSecret, pkceMatches, REFRESH_TOKEN_TTL, SCOPES, validateAuthorize, redirectWith
} from "../functions/api/_shared/claude";
import { sha256 } from "../functions/api/_shared/security";
import type { WorkerEnv } from "./router";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400"
};

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...CORS_HEADERS, "Cache-Control": "no-store", ...extra } });
}
function oauthError(error: string, description: string, status = 400): Response {
  return json({ error, error_description: description }, status);
}

export function resourceMetadata(origin: string) {
  return {
    resource: `${origin}/mcp`,
    authorization_servers: [origin],
    scopes_supported: [...SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: "Valor Internacional · Gerenciador de projetos"
  };
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...SCOPES]
  };
}

function wellKnown(pathname: string, origin: string): Response | null {
  if (pathname === "/.well-known/oauth-protected-resource" || pathname === "/.well-known/oauth-protected-resource/mcp") {
    return json(resourceMetadata(origin), 200, { "Cache-Control": "public, max-age=300" });
  }
  if (pathname === "/.well-known/oauth-authorization-server" || pathname === "/.well-known/oauth-authorization-server/mcp") {
    return json(authorizationServerMetadata(origin), 200, { "Cache-Control": "public, max-age=300" });
  }
  return null;
}

async function register(request: Request, env: WorkerEnv): Promise<Response> {
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return oauthError("invalid_client_metadata", "Corpo JSON inválido."); }
  const uris = body?.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(u => typeof u === "string" && u.length <= 500 && isAllowedRedirectUri(u))) {
    return oauthError("invalid_redirect_uri", "Somente endereços de retorno do Claude (claude.ai / claude.com) ou locais são aceitos.");
  }
  const method = body.token_endpoint_auth_method ?? "none";
  if (method !== "none") return oauthError("invalid_client_metadata", "Somente clientes públicos (token_endpoint_auth_method=none).");
  const rawName = typeof body.client_name === "string" ? body.client_name.trim() : "";
  const clientName = (rawName || "Claude").slice(0, 120);
  const sql = neon(env.DATABASE_URL!);
  // Freio contra abuso: o registro é público, então limitamos quantos clientes novos surgem por hora.
  const [{ recent }] = await sql`SELECT count(*)::int AS recent FROM oauth_clients WHERE created_at > now() - interval '1 hour'` as { recent: number }[];
  if (recent >= 30) return oauthError("temporarily_unavailable", "Muitos registros recentes. Tente de novo mais tarde.", 429);
  const clientId = `claude-${crypto.randomUUID()}`;
  const rows = await sql`INSERT INTO oauth_clients (client_id, client_name, redirect_uris) VALUES (${clientId}, ${clientName}, ${uris as string[]}::text[]) RETURNING created_at`;
  return json({
    client_id: clientId,
    client_id_issued_at: Math.floor(new Date((rows[0] as { created_at: string }).created_at).getTime() / 1000),
    client_name: clientName,
    redirect_uris: uris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none"
  }, 201);
}

function errorPage(message: string, status = 400): Response {
  const safe = message.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conexão com Claude</title>
<body style="font-family:system-ui,sans-serif;background:#faf8f5;color:#1e2a44;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="max-width:420px;padding:32px;border-radius:16px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.08)"><h1 style="font-size:18px">Não foi possível conectar</h1><p style="font-size:14px;line-height:1.5">${safe}</p></main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY" } });
}

async function authorize(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const result = await validateAuthorize(neon(env.DATABASE_URL!), url.searchParams);
  if (!result.ok) {
    if (result.fatal) return errorPage(result.message);
    return Response.redirect(redirectWith(result.redirectUri, { error: result.error, error_description: result.message, state: result.state }), 302);
  }
  // A tela de consentimento roda no app (exige login) e repassa os mesmos parâmetros à API.
  return Response.redirect(`${url.origin}/#/conectar-claude?${url.searchParams.toString()}`, 302);
}

interface TokenRow { connection_id: string; scopes: string[]; client_id: string }

async function issueTokens(env: WorkerEnv, row: TokenRow): Promise<Response> {
  const sql = neon(env.DATABASE_URL!);
  const access = await newSecret();
  const refresh = await newSecret();
  await sql.transaction([
    sql`INSERT INTO ai_tokens (token_hash, connection_id, kind, expires_at) VALUES
      (${access.hash}, ${row.connection_id}::uuid, 'access', now() + make_interval(secs => ${ACCESS_TOKEN_TTL})),
      (${refresh.hash}, ${row.connection_id}::uuid, 'refresh', now() + make_interval(secs => ${REFRESH_TOKEN_TTL}))`
  ]);
  return json({
    access_token: access.token,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_TTL,
    refresh_token: refresh.token,
    scope: row.scopes.join(" ")
  });
}

async function token(request: Request, env: WorkerEnv): Promise<Response> {
  const type = request.headers.get("Content-Type") ?? "";
  let form: URLSearchParams;
  try {
    form = type.includes("application/json")
      ? new URLSearchParams(Object.entries(await request.json() as Record<string, string>).map(([k, v]) => [k, String(v)]))
      : new URLSearchParams(await request.text());
  } catch { return oauthError("invalid_request", "Corpo inválido."); }
  const clientId = form.get("client_id") ?? "";
  if (!clientId) return oauthError("invalid_client", "client_id é obrigatório.", 401);
  const sql = neon(env.DATABASE_URL!);
  const grant = form.get("grant_type");

  if (grant === "authorization_code") {
    const code = form.get("code") ?? "";
    const verifier = form.get("code_verifier") ?? "";
    if (!code || !verifier) return oauthError("invalid_request", "code e code_verifier são obrigatórios.");
    // Marca o código como usado na mesma instrução que o lê: um código vale uma única vez.
    const rows = await sql`
      UPDATE oauth_codes oc SET used_at = now()
      FROM ai_connections c JOIN oauth_clients cl ON cl.id = c.client_id JOIN members m ON m.id = c.member_id
      WHERE oc.code_hash = ${await sha256(code)} AND oc.used_at IS NULL AND oc.expires_at > now()
        AND c.id = oc.connection_id AND c.revoked_at IS NULL AND m.is_active = true
      RETURNING oc.connection_id, oc.redirect_uri, oc.code_challenge, c.scopes, cl.client_id
    ` as (TokenRow & { redirect_uri: string; code_challenge: string })[];
    const row = rows[0];
    if (!row || row.client_id !== clientId) return oauthError("invalid_grant", "Código inválido, expirado ou já usado.");
    const redirectUri = form.get("redirect_uri");
    if (redirectUri && redirectUri !== row.redirect_uri) return oauthError("invalid_grant", "redirect_uri não confere.");
    if (!await pkceMatches(verifier, row.code_challenge)) return oauthError("invalid_grant", "code_verifier não confere (PKCE).");
    return issueTokens(env, row);
  }

  if (grant === "refresh_token") {
    const refresh = form.get("refresh_token") ?? "";
    if (!refresh) return oauthError("invalid_request", "refresh_token é obrigatório.");
    const hash = await sha256(refresh);
    // Rotação atômica: o refresh token usado deixa de valer na mesma instrução que o lê.
    const rows = await sql`
      UPDATE ai_tokens t SET revoked_at = now()
      FROM ai_connections c JOIN oauth_clients cl ON cl.id = c.client_id JOIN members m ON m.id = c.member_id
      WHERE t.token_hash = ${hash} AND t.kind = 'refresh' AND t.revoked_at IS NULL AND t.expires_at > now()
        AND c.id = t.connection_id AND c.revoked_at IS NULL AND m.is_active = true
      RETURNING t.connection_id, c.scopes, cl.client_id
    ` as TokenRow[];
    const row = rows[0];
    if (!row || row.client_id !== clientId) return oauthError("invalid_grant", "Token de renovação inválido ou revogado.");
    return issueTokens(env, row);
  }

  return oauthError("unsupported_grant_type", "Use authorization_code ou refresh_token.");
}

/** Atende /.well-known/*, /oauth/*; devolve null se o caminho não for daqui. */
export async function handleOAuth(request: Request, env: WorkerEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const { pathname } = url;
  if (!pathname.startsWith("/.well-known/") && !pathname.startsWith("/oauth/")) return null;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  const known = wellKnown(pathname, url.origin);
  if (known) return request.method === "GET" || request.method === "HEAD" ? known : json({ error: "Método não permitido." }, 405);
  if (pathname.startsWith("/.well-known/")) return json({ error: "Não encontrado." }, 404);
  if (!env.DATABASE_URL) return oauthError("temporarily_unavailable", "Banco ainda não configurado.", 503);
  try {
    if (pathname === "/oauth/register" && request.method === "POST") return await register(request, env);
    if (pathname === "/oauth/authorize" && request.method === "GET") return await authorize(request, env);
    if (pathname === "/oauth/token" && request.method === "POST") return await token(request, env);
  } catch (error) {
    console.error(`[oauth] ${request.method} ${pathname}`, error);
    return oauthError("server_error", "Erro interno no servidor.", 500);
  }
  return json({ error: "Não encontrado." }, 404);
}
