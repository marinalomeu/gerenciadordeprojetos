import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isAllowedRedirectUri, parseScopes, pkceMatches } from "./claude";

describe("conexão com Claude (D-160)", () => {
  it("aceita só retornos do Claude ou locais", () => {
    expect(isAllowedRedirectUri("https://claude.ai/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirectUri("https://claude.com/api/mcp/auth_callback")).toBe(true);
    expect(isAllowedRedirectUri("http://localhost:33418/callback")).toBe(true);
    expect(isAllowedRedirectUri("http://127.0.0.1:5000/cb")).toBe(true);
    expect(isAllowedRedirectUri("http://claude.ai/cb")).toBe(false);
    expect(isAllowedRedirectUri("https://claude.ai.evil.com/cb")).toBe(false);
    expect(isAllowedRedirectUri("https://evilclaude.ai/cb")).toBe(false);
    expect(isAllowedRedirectUri("https://claude.ai/cb#x")).toBe(false);
    expect(isAllowedRedirectUri("javascript:alert(1)")).toBe(false);
  });
  it("interpreta escopos", () => {
    expect(parseScopes(null)).toEqual(["read", "write", "delete"]);
    expect(parseScopes("write read")).toEqual(["read", "write"]);
    expect(parseScopes("openid profile")).toEqual(["read", "write", "delete"]);
  });
  it("confere PKCE S256", async () => {
    const b64 = (b: Buffer) => b.toString("base64url");
    const verifier = b64(randomBytes(32));
    const challenge = b64(createHash("sha256").update(verifier).digest());
    expect(await pkceMatches(verifier, challenge)).toBe(true);
    expect(await pkceMatches(b64(randomBytes(32)), challenge)).toBe(false);
    expect(await pkceMatches("curto", challenge)).toBe(false);
  });
});
