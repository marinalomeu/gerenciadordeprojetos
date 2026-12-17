import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import type { AppEnv } from "./_shared/types";

interface Context { request: Request; env: AppEnv }
const fieldType = z.enum(["short_text", "long_text", "number", "date", "select", "checkbox", "url", "currency"]);
const inputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  fieldType,
  projectId: z.string().uuid().nullable().optional(),
  isRequired: z.boolean().optional().default(false),
  options: z.array(z.string().trim().min(1).max(100)).max(100).optional().nullable()
}).superRefine((value, ctx) => {
  if (value.fieldType === "select" && (!value.options || value.options.length === 0)) ctx.addIssue({ code: "custom", message: "Campos de seleção precisam de opções.", path: ["options"] });
  if (value.fieldType !== "select" && value.options?.length) ctx.addIssue({ code: "custom", message: "Somente campos de seleção aceitam opções.", path: ["options"] });
  if (value.options && new Set(value.options).size !== value.options.length) ctx.addIssue({ code: "custom", message: "As opções não podem se repetir.", path: ["options"] });
});

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("includeArchived") === "true" && ["Admin", "Manager"].includes(member.role);
  const projectId = url.searchParams.get("projectId");
  if (projectId && !z.string().uuid().safeParse(projectId).success) return Response.json({ error: "Projeto inválido." }, { status: 400 });
  const sql = neon(env.DATABASE_URL);
  const fields = await sql`
    SELECT f.id, f.project_id AS "projectId", f.name, f.field_type AS "fieldType",
      f.is_required AS "isRequired", f.options, f.archived_at AS "archivedAt",
      f.created_by AS "createdBy", f.created_at AS "createdAt"
    FROM custom_field_definitions f
    WHERE f.workspace_id = ${member.workspace_id}::uuid
      AND (${includeArchived} OR f.archived_at IS NULL)
      AND (${projectId ?? null}::uuid IS NULL OR f.project_id IS NULL OR f.project_id = ${projectId ?? null}::uuid)
      AND (f.project_id IS NULL OR EXISTS (
        SELECT 1 FROM project_members pm WHERE pm.project_id = f.project_id AND pm.member_id = ${member.id}::uuid
      ) OR ${member.role} IN ('Admin','Manager'))
    ORDER BY f.project_id NULLS FIRST, f.name
  `;
  return Response.json({ fields }, { headers: { "Cache-Control": "no-store" } });
};

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  if (!["Admin", "Manager"].includes(member.role)) return Response.json({ error: "Somente Admin ou Manager pode gerenciar campos." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Dados inválidos." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Definição de campo inválida.", details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data;
  const sql = neon(env.DATABASE_URL);
  if (input.projectId) {
    const project = await sql`SELECT id FROM projects WHERE id = ${input.projectId}::uuid AND workspace_id = ${member.workspace_id}::uuid AND archived_at IS NULL`;
    if (!project.length) return Response.json({ error: "Projeto não encontrado ou arquivado." }, { status: 404 });
  }
  const id = crypto.randomUUID();
  try {
    await sql.transaction([
      sql`INSERT INTO custom_field_definitions (id, workspace_id, project_id, name, field_type, is_required, options, created_by)
        VALUES (${id}::uuid, ${member.workspace_id}::uuid, ${input.projectId ?? null}::uuid, ${input.name},
          ${input.fieldType}, ${input.isRequired}, ${JSON.stringify(input.fieldType === "select" ? input.options : null)}::jsonb, ${member.id}::uuid)`,
      sql`INSERT INTO audit_logs (workspace_id, actor_id, action, entity_type, entity_id, metadata)
        VALUES (${member.workspace_id}::uuid, ${member.id}::uuid, 'custom_field.created', 'custom_field', ${id}::uuid,
          jsonb_build_object('name', ${input.name}::text, 'fieldType', ${input.fieldType}::text, 'projectId', ${input.projectId ?? null}::text))`
    ]);
  } catch {
    return Response.json({ error: "Não foi possível criar o campo. Verifique se já existe uma definição equivalente." }, { status: 409 });
  }
  return Response.json({ id, created: true }, { status: 201 });
};
