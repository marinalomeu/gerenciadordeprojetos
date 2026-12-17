import { describe, expect, it } from "vitest";
import { handleApi, matchRoute, route } from "./router";
import { ROUTES } from "./routes";

// Todos os handlers de functions/api (exceto _shared e testes), via glob do Vite.
const FILES = Object.keys(import.meta.glob(["../functions/api/**/*.ts", "!../functions/api/_shared/**", "!../functions/api/**/*.test.ts"]));

describe("worker routes", () => {
  it("cobre todos os arquivos de functions/api", () => {
    const expected = FILES.map(f => f.slice("../functions".length, -3).replace(/\[(\w+)\]/g, ":$1")).sort();
    expect(ROUTES.map(r => r.pattern).sort()).toEqual(expected);
  });

  it("casa rotas estáticas e com parâmetros", () => {
    expect(matchRoute(ROUTES, "/api/tasks")?.route.pattern).toBe("/api/tasks");
    const m = matchRoute(ROUTES, "/api/tasks/abc/comments/xyz/");
    expect(m?.route.pattern).toBe("/api/tasks/:id/comments/:commentId");
    expect(m?.params).toEqual({ id: "abc", commentId: "xyz" });
    expect(matchRoute(ROUTES, "/api/nada")).toBeNull();
  });

  it("responde 404, 405 e 500 sem vazar detalhes", async () => {
    const env = { ASSETS: { fetch: async () => new Response("") } };
    const routes = [route("/api/x", { onRequestGet: async () => { throw new Error("segredo"); } })];
    expect((await handleApi(routes, new Request("https://a/api/y"), env)).status).toBe(404);
    const notAllowed = await handleApi(routes, new Request("https://a/api/x", { method: "POST" }), env);
    expect(notAllowed.status).toBe(405);
    expect(notAllowed.headers.get("Allow")).toBe("GET, HEAD");
    const err = await handleApi(routes, new Request("https://a/api/x"), env);
    expect(err.status).toBe(500);
    expect(await err.text()).not.toContain("segredo");
  });
});

describe("proteção de origem", async () => {
  const { crossSiteWrite } = await import("./index");
  it("bloqueia escrita de outro site e permite a do próprio site", () => {
    expect(crossSiteWrite(new Request("https://app.example/api/tasks", { method: "POST", headers: { Origin: "https://evil.example" } }))).toBe(true);
    expect(crossSiteWrite(new Request("https://app.example/api/tasks", { method: "POST", headers: { Origin: "https://app.example" } }))).toBe(false);
    expect(crossSiteWrite(new Request("https://app.example/api/tasks", { method: "GET", headers: { Origin: "https://evil.example" } }))).toBe(false);
    expect(crossSiteWrite(new Request("https://app.example/api/tasks", { method: "POST" }))).toBe(false);
  });
});
