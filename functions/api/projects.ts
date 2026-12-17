import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }
const projectInput = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().max(10_000).optional().nullable(),
  isRestricted: z.boolean().default(false),
  memberIds: z.array(z.string().uuid()).max(3).default([])
});

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const sql = neon(env.DATABASE_URL);
  const includeArchived = new URL(request.url).searchParams.get("includeArchived") === "true" && (member.role === "Admin" || member.role === "Manager");
  const projects = await sql`
    SELECT p.id, p.name,
      CASE WHEN p.is_restricted = false OR EXISTS (
        SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
      ) THEN p.description ELSE NULL END AS description,
      p.is_restricted AS "isRestricted",
      (p.is_restricted = false OR EXISTS (
        SELECT 1 FROM project_members pm WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
      )) AS "canViewContent",
      p.created_at AS "createdAt", p.archived_at AS "archivedAt"
    FROM projects p
    WHERE p.workspace_id = ${member.workspace_id} AND (p.archived_at IS NULL OR ${includeArchived})
    ORDER BY p.created_at DESC
  `;
  return Response.json({ projects }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (member.role !== "Admin" && member.role !== "Manager") return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = projectInput.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Dados do projeto inválidos." }, { status: 400 });
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  const memberIds = [...new Set([...input.memberIds, member.id])];
  if (memberIds.length > 3) return Response.json({ error: "O projeto não pode ter mais de três membros." }, { status: 400 });
  if (memberIds.length !== input.memberIds.length + (input.memberIds.includes(member.id) ? 0 : 1)) {
    return Response.json({ error: "A lista de membros contém duplicidades." }, { status: 400 });
  }
  const valid = await sql`SELECT id FROM members WHERE workspace_id = ${member.workspace_id} AND is_active = true AND id = ANY(${memberIds}::uuid[])`;
  if (valid.length !== memberIds.length) return Response.json({ error: "Um ou mais membros são inválidos." }, { status: 400 });
  const projectId = crypto.randomUUID();
  const queries = [
    sql`INSERT INTO projects (id, workspace_id, name, description, is_restricted, created_by)
      VALUES (${projectId}::uuid, ${member.workspace_id}::uuid, ${input.name}, ${input.description ?? null}, ${input.isRestricted}, ${member.id}::uuid)`,
    sql`INSERT INTO project_members (project_id, member_id, added_by)
      VALUES (${projectId}::uuid, ${member.id}::uuid, ${member.id}::uuid)`,
    ...memberIds.filter(id => id !== member.id).map(id => sql`
      INSERT INTO project_members (project_id, member_id, added_by)
      VALUES (${projectId}::uuid, ${id}::uuid, ${member.id}::uuid)
    `),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'project.created', 'project', ${projectId}::uuid)`
  ];
  await sql.transaction(queries);
  return Response.json({ id: projectId, created: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
};
