import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";

interface Context {
  request: Request;
  env: AppEnv;
  params: { id: string };
}

const updateProjectInput = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(10_000).nullable().optional(),
  isRestricted: z.boolean().optional(),
  memberIds: z.array(z.string().uuid()).max(3).optional(),
  archived: z.boolean().optional()
}).strict();

const canManageProject = (role: string, createdBy: string, memberId: string) =>
  role !== "Viewer" && (role === "Admin" || role === "Manager" || createdBy === memberId);

export const onRequestGet = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });

  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT p.id, p.name, p.description, p.is_restricted AS "isRestricted",
      p.created_by AS "createdBy", p.created_at AS "createdAt", p.archived_at AS "archivedAt",
      EXISTS (
        SELECT 1 FROM project_members pm
        WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
      ) AS "isMember",
      (p.is_restricted = false OR EXISTS (
        SELECT 1 FROM project_members pm
        WHERE pm.project_id = p.id AND pm.member_id = ${member.id}
      )) AS "canViewContent"
    FROM projects p
    WHERE p.id = ${params.id}::uuid
      AND p.workspace_id = ${member.workspace_id}
    LIMIT 1
  `;
  const project = rows[0] as {
    id: string; name: string; description: string | null; isRestricted: boolean;
    createdBy: string; createdAt: string; isMember: boolean; canViewContent: boolean;
  } | undefined;
  if (!project) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });
  if (!project.canViewContent) {
    return Response.json({
      project: { id: project.id, name: project.name, isRestricted: true, canViewContent: false }
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const members = await sql`
    SELECT m.id, m.display_name AS "displayName", m.email
    FROM project_members pm
    JOIN members m ON m.id = pm.member_id
    WHERE pm.project_id = ${params.id}::uuid AND m.is_active = true
    ORDER BY m.display_name
  `;
  return Response.json({
    project: { ...project, canViewContent: true },
    members,
    permissions: { canManage: canManageProject(member.role, project.createdBy, member.id), canDelete: member.role === "Admin" }
  }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPatch = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!z.string().uuid().safeParse(params.id).success) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });

  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = updateProjectInput.safeParse(body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    return Response.json({ error: "Dados do projeto inválidos." }, { status: 400 });
  }
  const input = parsed.data;
  if (input.memberIds && new Set(input.memberIds).size !== input.memberIds.length) {
    return Response.json({ error: "A lista de membros contém duplicidades." }, { status: 400 });
  }

  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT id, created_by AS "createdBy"
    FROM projects
    WHERE id = ${params.id}::uuid
      AND workspace_id = ${member.workspace_id}
    LIMIT 1
  `;
  const project = rows[0] as { id: string; createdBy: string } | undefined;
  if (!project) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });
  if (!canManageProject(member.role, project.createdBy, member.id)) {
    return Response.json({ error: "Permissão insuficiente." }, { status: 403 });
  }

  if (input.memberIds) {
    const requestedIds = [...new Set([...input.memberIds, project.createdBy])];
    const valid = await sql`
      SELECT id FROM members
      WHERE workspace_id = ${member.workspace_id}
        AND is_active = true
        AND id = ANY(${requestedIds}::uuid[])
    `;
    if (valid.length !== requestedIds.length) {
      return Response.json({ error: "Um ou mais membros são inválidos ou estão inativos." }, { status: 400 });
    }
    if (requestedIds.length > 3) {
      return Response.json({ error: "O projeto não pode ter mais de três membros." }, { status: 400 });
    }
    input.memberIds = requestedIds;
  }

  const queries = [
    sql`UPDATE projects SET
      name = CASE WHEN ${input.name !== undefined} THEN ${input.name ?? null} ELSE name END,
      description = CASE WHEN ${input.description !== undefined} THEN ${input.description ?? null} ELSE description END,
      is_restricted = CASE WHEN ${input.isRestricted !== undefined} THEN ${input.isRestricted ?? null} ELSE is_restricted END,
      archived_at = CASE WHEN ${input.archived === true} THEN COALESCE(archived_at, now())
        WHEN ${input.archived === false} THEN NULL ELSE archived_at END
      WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}`,
    ...(input.memberIds ? [
      sql`DELETE FROM project_members WHERE project_id = ${params.id}::uuid`,
      ...input.memberIds.map(memberId => sql`
        INSERT INTO project_members (project_id, member_id, added_by)
        VALUES (${params.id}::uuid, ${memberId}::uuid, ${member.id}::uuid)
      `)
    ] : []),
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'project.updated', 'project', ${params.id}::uuid,
        ${JSON.stringify({ changedFields: Object.keys(input) })}::jsonb)`
  ];
  await sql.transaction(queries);
  return Response.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
};


export const onRequestDelete = async ({ request, env, params }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (member.role !== "Admin") {
    return Response.json({ error: "Somente Admin pode excluir projetos." }, { status: 403 });
  }
  if (!z.string().uuid().safeParse(params.id).success) {
    return Response.json({ error: "Projeto não encontrado." }, { status: 404 });
  }

  const sql = neon(env.DATABASE_URL);
  const rows = await sql`
    SELECT id FROM projects
    WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}
    LIMIT 1
  `;
  if (!rows.length) return Response.json({ error: "Projeto não encontrado." }, { status: 404 });

  await sql.transaction([
    sql`DELETE FROM projects
      WHERE id = ${params.id}::uuid AND workspace_id = ${member.workspace_id}`,
    sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id)
      VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'project.deleted', 'project', ${params.id}::uuid)`
  ]);
  return Response.json({ deleted: true }, { headers: { "Cache-Control": "no-store" } });
};
