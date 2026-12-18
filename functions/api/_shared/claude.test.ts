import { describe, expect, it } from "vitest";
import { isAllowedRedirectUri, parseScopes, pkceMatches } from "./claude";
import { randomToken, sha256 } from "./security";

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
    const verifier = randomToken();
    const challenge = await sha256(verifier);
    // Desafio calculado por fora (openssl sha256 | base64url) para o verificador fixo abaixo.
    expect(await pkceMatches("dBjftJeZ4CVP-mB0unHmB-3Kfh-UTTJwkMgCjQVbbhU", "8geNFMbnkNP00jb4X17w4nQ3n0VCxo3BofVUANAXrog")).toBe(true);
    expect(await pkceMatches(verifier, challenge)).toBe(true);
    expect(await pkceMatches(randomToken(), challenge)).toBe(false);
    expect(await pkceMatches("curto", challenge)).toBe(false);
  });
});
