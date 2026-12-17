import { neon } from "@neondatabase/serverless";
import { getAuthenticatedMember } from "../../../_shared/auth";
import type { AppEnv } from "../../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string; linkId: string } }
export const onRequestDelete=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT l.id,t.created_by,
 EXISTS(SELECT 1 FROM task_assignees ta WHERE ta.task_id=t.id AND ta.member_id=${member.id}) AS is_assignee,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM task_external_links l JOIN tasks t ON t.id=l.task_id WHERE l.id=${params.linkId}::uuid AND t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const row=rows[0] as {id:string;created_by:string;is_assignee:boolean;can_view:boolean}|undefined;
 if(!row||!row.can_view)return Response.json({error:"Link não encontrado."},{status:404});
 if(member.role==="Viewer"||(member.role!=="Admin"&&member.role!=="Manager"&&row.created_by!==member.id&&!row.is_assignee))return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`DELETE FROM task_external_links WHERE id=${params.linkId}::uuid AND task_id=${params.id}::uuid`;
 return Response.json({deleted:true});
};