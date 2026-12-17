import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";
interface Context { request: Request; env: AppEnv }
export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  const member = await getAuthenticatedMember(request, env);
  if (!member) return Response.json({ error: "Não autenticado." }, { status: 401 });
  return Response.json({
    user: { id: member.id, email: member.email, displayName: member.display_name, role: member.role, timezone: member.timezone }
  }, { headers: { "Cache-Control": "no-store" } });
};
