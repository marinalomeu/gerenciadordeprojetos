import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { hashPassword, sha256 } from "../_shared/security";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv & { BOOTSTRAP_SECRET?: string } }
const memberInput = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
  role: z.enum(["Admin", "Manager", "Collaborator", "Viewer"])
});
const inputSchema = z.object({
  workspaceName: z.string().trim().min(1).max(120),
  users: z.array(memberInput).length(3)
}).superRefine((value, context) => {
  const emails = value.users.map(user => user.email.toLowerCase());
  if (new Set(emails).size !== 3) context.addIssue({ code: "custom", message: "Os três e-mails devem ser diferentes.", path: ["users"] });
  if (value.users.filter(user => user.role === "Admin").length !== 1) {
    context.addIssue({ code: "custom", message: "É necessário definir exatamente um Admin.", path: ["users"] });
  }
});

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL || !env.BOOTSTRAP_SECRET) {
    return Response.json({ error: "Bootstrap não habilitado." }, { status: 404 });
  }
  const authorization = request.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return Response.json({ error: "Não autorizado." }, { status: 401 });
  const providedHash = await sha256(authorization.slice(7));
  const expectedHash = await sha256(env.BOOTSTRAP_SECRET);
  if (providedHash.length !== expectedHash.length || ![...providedHash].every((char, i) => char === expectedHash[i])) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Informe um workspace e exatamente três contas válidas, com um único Admin." }, { status: 400 });

  const users = parsed.data.users.map(user => ({ ...user, email: user.email.toLowerCase() }));
  const [first, second, third] = await Promise.all(users.map(async user => ({
    ...user, passwordHash: await hashPassword(user.password), id: crypto.randomUUID()
  })));
  const workspaceId = crypto.randomUUID();
  const admin = [first, second, third].find(user => user.role === "Admin")!;
  const sql = neon(env.DATABASE_URL);
  const result = await sql`
    WITH lock_gate AS (
      SELECT pg_advisory_xact_lock(867530917)
    ),
    claimed AS (
      UPDATE bootstrap_state
      SET completed_at = now()
      FROM lock_gate
      WHERE id = true AND completed_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM workspaces)
      RETURNING id
    ),
    workspace AS (
      INSERT INTO workspaces (id, name)
      SELECT ${workspaceId}::uuid, ${parsed.data.workspaceName} FROM claimed
      RETURNING id
    ),
    member_one AS (
      INSERT INTO members (id, workspace_id, email, display_name, password_hash, role, is_active)
      SELECT ${first.id}::uuid, id, ${first.email}, ${first.displayName}, ${first.passwordHash}, ${first.role}, true FROM workspace
      RETURNING id
    ),
    member_two AS (
      INSERT INTO members (id, workspace_id, email, display_name, password_hash, role, is_active)
      SELECT ${second.id}::uuid, id, ${second.email}, ${second.displayName}, ${second.passwordHash}, ${second.role}, true FROM workspace
      RETURNING id
    ),
    member_three AS (
      INSERT INTO members (id, workspace_id, email, display_name, password_hash, role, is_active)
      SELECT ${third.id}::uuid, id, ${third.email}, ${third.displayName}, ${third.passwordHash}, ${third.role}, true FROM workspace
      RETURNING id
    )
    INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type)
    SELECT id, ${admin.id}::uuid, 'workspace.bootstrapped', 'workspace' FROM workspace
    RETURNING workspace_id
  `;
  if (!result.length) return Response.json({ error: "O bootstrap já foi concluído ou o workspace já existe." }, { status: 409 });
  return Response.json({ created: true, accountsCreated: 3 }, { status: 201, headers: { "Cache-Control": "no-store" } });
};
