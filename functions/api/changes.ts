import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "./_shared/auth";
import type { AppEnv } from "./_shared/types";

/**
 * D-161: número de revisão dos dados. A interface consulta este endpoint (barato, uma linha)
 * a cada poucos segundos e só recarrega tarefas, projetos e planejamento quando ele muda.
 */
interface Context { request: Request; env: AppEnv }

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DATABASE_URL) return Response.json({ error: "Banco ainda não configurado." }, { status: 503 });
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  const rows = await neon(env.DATABASE_URL)`SELECT revision::text AS revision FROM data_revision WHERE id = 1`;
  return Response.json({ revision: (rows[0] as { revision: string } | undefined)?.revision ?? "0" }, { headers: { "Cache-Control": "no-store" } });
};
