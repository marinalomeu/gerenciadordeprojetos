import { neon, neonConfig } from "@neondatabase/serverless";
import { describe, expect, it } from "vitest";
import "./db";

describe("tipos do banco", () => {
  it("devolve DATE como texto YYYY-MM-DD", async () => {
    neonConfig.fetchFunction = async () => new Response(JSON.stringify({
      command: "SELECT", rowCount: 1, rowAsArray: true,
      fields: [{ name: "d", dataTypeID: 1082 }], rows: [["2026-03-31"]]
    }), { headers: { "content-type": "application/json" } });
    const sql = neon("postgresql://u:p@ep-test.neon.tech/db");
    const rows = await sql`SELECT 1`;
    expect(rows[0].d).toBe("2026-03-31");
  });
});
