import { describe, expect, it } from "vitest";
import { clearSessionCookie, getCookie, hashPassword, randomToken, sessionCookie, sha256, verifyPassword } from "./security";

describe("session and password security primitives", () => {
  it("hashes passwords and verifies only the original value", async () => {
    const encoded = await hashPassword("strong-demo-password");
    expect(encoded.startsWith("pbkdf2-sha256$")).toBe(true);
    expect(await verifyPassword("strong-demo-password", encoded)).toBe(true);
    expect(await verifyPassword("different-password", encoded)).toBe(false);
  });
  it("generates opaque tokens and deterministic token digests", async () => {
    const token = randomToken();
    expect(token.length).toBeGreaterThan(30);
    expect(await sha256("same")).toBe(await sha256("same"));
    expect(await sha256("same")).not.toBe(await sha256("other"));
  });
  it("sets secure, http-only, same-site cookies and clears them", () => {
    const cookie = sessionCookie("opaque");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(getCookie(new Request("https://example.com", { headers: { Cookie: "other=x; gp_session=opaque" } }), "gp_session")).toBe("opaque");
    expect(clearSessionCookie()).toContain("Max-Age=0");
  });
});
