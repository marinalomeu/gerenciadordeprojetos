/*
 * D-160: regras compartilhadas da conexão com Claude (OAuth 2.1 + PKCE para o servidor MCP).
 * Usado pelo Worker (worker/oauth.ts, worker/mcp.ts) e pela API de consentimento (functions/api/claude).
 */
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { randomToken, sha256 } from "./security";

export const SCOPES = ["read", "write", "delete"] as const;
export type Scope = typeof SCOPES[number];
export const SCOPE_LABELS: Record<Scope, string> = {
  read: "Ler projetos, pessoas e tarefas",
  write: "Criar e editar tarefas e comentar",
  delete: "Mover tarefas para a lixeira"
};

export const ACCESS_TOKEN_TTL = 60 * 60;            // 1 hora
export const REFRESH_TOKEN_TTL = 60 * 60 * 24 * 60; // 60 dias
export const CODE_TTL = 60 * 5;                     // 5 minutos

/** Só aceitamos retornos do próprio Claude (claude.ai / claude.com) ou de um app local (Claude Code). */
export function isAllowedRedirectUri(value: string): boolean {
  let url: URL;
  try { url = new URL(value); } catch { return false; }
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") {
    const host = url.hostname.toLowerCase();
    return ["claude.ai", "claude.com"].some(base => host === base || host.endsWith(`.${base}`));
  }
  if (url.protocol === "http:") return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  return false;
}

/** Converte o parâmetro "scope" em escopos conhecidos; sem pedido explícito, oferece todos. */
export function parseScopes(value: string | null | undefined): Scope[] {
  if (!value || !value.trim()) return [...SCOPES];
  const requested = new Set(value.split(/\s+/));
  const scopes = SCOPES.filter(scope => requested.has(scope));
  return scopes.length ? scopes : [...SCOPES];
}

export interface AuthorizeRequest {
  clientId: string;          // client_id público
  clientDbId: string;        // oauth_clients.id
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  scopes: Scope[];
}

export type AuthorizeValidation =
  | { ok: true; value: AuthorizeRequest }
  /** Erro que não pode voltar ao cliente (cliente ou endereço de retorno inválidos). */
  | { ok: false; fatal: true; message: string }
  /** Erro que volta ao cliente pelo redirect_uri, como manda o OAuth. */
  | { ok: false; fatal: false; redirectUri: string; state: string | null; error: string; message: string };

type Sql = NeonQueryFunction<false, false>;

export async function validateAuthorize(sql: Sql, params: URLSearchParams): Promise<AuthorizeValidation> {
  const clientId = params.get("client_id") ?? "";
  if (!clientId || clientId.length > 64) return { ok: false, fatal: true, message: "Aplicativo (client_id) não informado." };
  const rows = await sql`SELECT id, client_name, redirect_uris FROM oauth_clients WHERE client_id = ${clientId} LIMIT 1`;
  const client = rows[0] as { id: string; client_name: string; redirect_uris: string[] } | undefined;
  if (!client) return { ok: false, fatal: true, message: "Aplicativo desconhecido. Remova o conector no Claude e adicione de novo." };
  const requested = params.get("redirect_uri");
  const redirectUri = requested ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : "");
  if (!redirectUri || !client.redirect_uris.includes(redirectUri)) return { ok: false, fatal: true, message: "Endereço de retorno não registrado para este aplicativo." };
  const state = params.get("state");
  const fail = (error: string, message: string): AuthorizeValidation => ({ ok: false, fatal: false, redirectUri, state, error, message });
  if (params.get("response_type") !== "code") return fail("unsupported_response_type", "Somente response_type=code é aceito.");
  const challenge = params.get("code_challenge") ?? "";
  if (params.get("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge)) {
    return fail("invalid_request", "PKCE com S256 é obrigatório.");
  }
  return { ok: true, value: { clientId, clientDbId: client.id, clientName: client.client_name, redirectUri, codeChallenge: challenge, state, scopes: parseScopes(params.get("scope")) } };
}

export function redirectWith(redirectUri: string, values: Record<string, string | null | undefined>): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(values)) if (value) url.searchParams.set(key, value);
  return url.toString();
}

/** PKCE S256: BASE64URL(SHA256(code_verifier)) precisa ser igual ao code_challenge. */
export async function pkceMatches(verifier: string, challenge: string): Promise<boolean> {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  return (await sha256(verifier)) === challenge;
}

export async function newSecret(): Promise<{ token: string; hash: string }> {
  const token = randomToken();
  return { token, hash: await sha256(token) };
}
