import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import { hashPassword } from "../_shared/security";
import type { AppEnv } from "../_shared/types";
import { MAX_MEMBERS } from "../members";

interface Context { request: Request; env: AppEnv; params: { id: string } }

const input = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  role: z.enum(["Admin", "Manager", "Collaborator", "Viewer"]).optional(),
  isActive: z.boolean().optional(),
  /** Nova senha provisória definida pelo Admin (ex.: a pessoa esqueceu a dela). */
  password: z.string().min(12).max(128).optional()
}).strict().refine(v => Object.keys(v).length > 0, "Nada para alterar.");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin altera nome, perfil, senha provisória ou desativa/reativa uma pessoa. */
export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (member.role !== "Admin") return Response.json({ error: "Somente Admin pode alterar pessoas." }, { status: 403 });
  if (!UUID.test(params.id)) return Response.json({ error: "Pessoa não encontrada." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = input.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados inválidos (senha com ao menos 12 caracteres).", details: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  const self = params.id === member.id;
  if (self && (data.isActive === false || (data.role && data.role !== "Admin"))) {
    return Response.json({ error: "Você não pode desativar a própria conta nem remover o seu perfil de Admin." }, { status: 400 });
  }
  if (self && data.password) {
    return Response.json({ error: "Para trocar a sua senha, use Configurações." }, { status: 400 });
  }
  const passwordHash = data.password ? await hashPassword(data.password) : null;
  const sql = neon(env.DATABASE_URL);
  // Uma instrução só: trava o workspace, confere o limite ao reativar e aplica a alteração.
  const rows = await sql`
    WITH lock_gate AS (SELECT pg_advisory_xact_lock(hashtext(${member.workspace_id}::text))),
    target AS (
      SELECT m.id, m.is_active FROM members m, lock_gate
      WHERE m.id = ${params.id}::uuid AND m.workspace_id = ${member.workspace_id}::uuid
    ),
    allowed AS (
      SELECT t.id FROM target t
      WHERE NOT (${data.isActive === true}::boolean AND NOT t.is_active)
        OR (SELECT count(*) FROM members WHERE workspace_id = ${member.workspace_id}::uuid AND is_active = true) < ${MAX_MEMBERS}::int
    ),
    updated AS (
      UPDATE members m SET
        display_name = COALESCE(${data.displayName ?? null}::text, m.display_name),
        role = COALESCE(${data.role ?? null}::text, m.role),
        is_active = COALESCE(${data.isActive ?? null}::boolean, m.is_active),
        password_hash = COALESCE(${passwordHash}::text, m.password_hash)
      FROM allowed a WHERE m.id = a.id
      RETURNING m.id, m.is_active
    ),
    revoked AS (
      UPDATE sessions s SET revoked_at = now()
      FROM updated u
      WHERE s.member_id = u.id AND s.revoked_at IS NULL AND (NOT u.is_active OR ${passwordHash !== null}::boolean)
      RETURNING s.id
    ),
    logged AS (
      INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      SELECT ${member.workspace_id}::uuid, ${member.id}::uuid, 'member.updated', 'member', u.id,
        jsonb_build_object('role', ${data.role ?? null}::text, 'isActive', ${data.isActive ?? null}::boolean, 'passwordReset', ${passwordHash !== null}::boolean)
      FROM updated u
      RETURNING id
    )
    SELECT (SELECT count(*) FROM target)::int AS found, (SELECT count(*) FROM updated)::int AS changed,
      (SELECT count(*) FROM revoked)::int AS revoked, (SELECT count(*) FROM logged)::int AS logged
  `;
  const result = rows[0] as { found: number; changed: number };
  if (!result.found) return Response.json({ error: "Pessoa não encontrada." }, { status: 404 });
  if (!result.changed) return Response.json({ error: `O workspace já tem ${MAX_MEMBERS} pessoas ativas, o limite atual.` }, { status: 409 });
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};
