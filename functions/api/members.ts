import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import { hashPassword } from "./_shared/security";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }

/** D-149: o workspace tem no máximo três contas ativas. */
export const MAX_MEMBERS = 3;

const memberInput = z.object({
  email: z.string().trim().email().max(254),
  displayName: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(128),
  role: z.enum(["Admin", "Manager", "Collaborator", "Viewer"])
}).strict();

/** Lista as pessoas do workspace (e-mail só para Admin/Manager; inativas só para Admin). */
export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const canSeeEmail = member.role === "Admin" || member.role === "Manager";
  // Admin também vê contas desativadas, para poder reativá-las.
  const includeInactive = member.role === "Admin";
  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT id, display_name AS "displayName", role, is_active AS "isActive", created_at AS "createdAt",
      CASE WHEN ${canSeeEmail} OR id = ${member.id}::uuid THEN email ELSE NULL END AS email
    FROM members
    WHERE workspace_id = ${member.workspace_id}::uuid AND (is_active OR ${includeInactive}::boolean)
    ORDER BY is_active DESC, display_name
  `;
  return Response.json({ members: rows, maxMembers: MAX_MEMBERS }, { headers: { "Cache-Control": "no-store" } });
};

/** Admin adiciona uma pessoa (respeitando o limite de contas). */
export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (member.role !== "Admin") return Response.json({ error: "Somente Admin pode adicionar pessoas." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = memberInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados da pessoa inválidos (senha com ao menos 12 caracteres).", details: parsed.error.flatten() }, { status: 400 });
  const input = { ...parsed.data, email: parsed.data.email.toLowerCase() };
  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(input.password);
  const sql = neon(env.DATABASE_URL);
  try {
    // Uma única instrução: trava por workspace, confere o limite e insere, sem corrida entre dois cadastros.
    const rows = await sql`
      WITH lock_gate AS (SELECT pg_advisory_xact_lock(hashtext(${member.workspace_id}::text))),
      allowed AS (
        SELECT 1 FROM lock_gate
        WHERE (SELECT count(*) FROM members WHERE workspace_id = ${member.workspace_id}::uuid AND is_active = true) < ${MAX_MEMBERS}
      ),
      created AS (
        INSERT INTO members (id, workspace_id, email, display_name, password_hash, role, is_active)
        SELECT ${id}::uuid, ${member.workspace_id}::uuid, ${input.email}, ${input.displayName}, ${passwordHash}, ${input.role}, true
        FROM allowed
        RETURNING id
      )
      INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      SELECT ${member.workspace_id}::uuid, ${member.id}::uuid, 'member.created', 'member', id, jsonb_build_object('role', ${input.role}::text)
      FROM created
      RETURNING entity_id
    `;
    if (!rows.length) return Response.json({ error: `O workspace já tem ${MAX_MEMBERS} pessoas, o limite atual.` }, { status: 409 });
  } catch (error) {
    if (String((error as { code?: string })?.code) === "23505") return Response.json({ error: "Já existe uma pessoa com este e-mail." }, { status: 409 });
    throw error;
  }
  return Response.json({ id, created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
};
