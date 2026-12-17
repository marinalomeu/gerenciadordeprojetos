import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { constantTimeEqual, hashPassword, sha256 } from "../_shared/security";
import type { AppEnv } from "../_shared/types";

interface Context { request: Request; env: AppEnv & { BOOTSTRAP_SECRET?: string } }
const memberInput = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
  role: z.enum(["Admin", "Manager", "Collaborator", "Viewer"])
});
// D-149: até três contas. A configuração inicial aceita 1 a 3; as demais podem ser criadas
// depois por um Admin em POST /api/members.
const inputSchema = z.object({
  workspaceName: z.string().trim().min(1).max(120),
  users: z.array(memberInput).min(1).max(3)
}).superRefine((value, context) => {
  const emails = value.users.map(user => user.email.toLowerCase());
  if (new Set(emails).size !== emails.length) context.addIssue({ code: "custom", message: "Os e-mails devem ser diferentes.", path: ["users"] });
  if (value.users.filter(user => user.role === "Admin").length < 1) {
    context.addIssue({ code: "custom", message: "É necessário definir ao menos um Admin.", path: ["users"] });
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
  if (!constantTimeEqual(providedHash, expectedHash)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Informe um workspace e de uma a três contas válidas, com ao menos um Admin." }, { status: 400 });

  const users = await Promise.all(parsed.data.users.map(async user => ({
    ...user, email: user.email.toLowerCase(), passwordHash: await hashPassword(user.password), id: crypto.randomUUID()
  })));
  const workspaceId = crypto.randomUUID();
  const admin = users.find(user => user.role === "Admin")!;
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
    created_members AS (
      INSERT INTO members (id, workspace_id, email, display_name, password_hash, role, is_active)
      SELECT u.id, w.id, u.email, u.display_name, u.password_hash, u.role, true
      FROM workspace w
      CROSS JOIN unnest(
        ${users.map(u => u.id)}::uuid[], ${users.map(u => u.email)}::text[], ${users.map(u => u.displayName)}::text[],
        ${users.map(u => u.passwordHash)}::text[], ${users.map(u => u.role)}::text[]
      ) AS u(id, email, display_name, password_hash, role)
      RETURNING id
    )
    INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, metadata)
    SELECT id, ${admin.id}::uuid, 'workspace.bootstrapped', 'workspace',
      jsonb_build_object('accounts', (SELECT count(*) FROM created_members))
    FROM workspace
    RETURNING workspace_id
  `;
  if (!result.length) return Response.json({ error: "O bootstrap já foi concluído ou o workspace já existe." }, { status: 409 });
  return Response.json({ created: true, accountsCreated: users.length }, { status: 201, headers: { "Cache-Control": "no-store" } });
};
