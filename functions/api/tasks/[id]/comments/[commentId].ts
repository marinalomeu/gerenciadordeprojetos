import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../../_shared/auth";
import type { AppEnv } from "../../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string; commentId: string } }
const inputSchema=z.object({body:z.string().trim().min(1).max(10000)}).strict();
async function getComment(databaseUrl:string,taskId:string,commentId:string,workspaceId:string,memberId:string){
 const sql=neon(databaseUrl);
 const rows=await sql`SELECT c.id,c.author_id,t.created_by,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${memberId})) AS can_view
 FROM task_comments c JOIN tasks t ON t.id=c.task_id
 WHERE c.id=${commentId}::uuid AND c.task_id=${taskId}::uuid AND t.workspace_id=${workspaceId} AND t.deleted_at IS NULL LIMIT 1`;
 return (rows as unknown as Array<{id:string;author_id:string;created_by:string;can_view:boolean}>)[0];
}
export const onRequestPatch=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success)return Response.json({error:"Comentário inválido."},{status:400});
 const sql=neon(env.DATABASE_URL);const row=await getComment(env.DATABASE_URL,params.id,params.commentId,member.workspace_id,member.id);
 if(!row||!row.can_view)return Response.json({error:"Comentário não encontrado."},{status:404});
 if(member.role!=="Admin"&&member.role!=="Manager"&&row.author_id!==member.id)return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`UPDATE task_comments SET body=${parsed.data.body},edited_at=now() WHERE id=${params.commentId}::uuid`;
 return Response.json({updated:true});
};
export const onRequestDelete=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 const sql=neon(env.DATABASE_URL);const row=await getComment(env.DATABASE_URL,params.id,params.commentId,member.workspace_id,member.id);
 if(!row||!row.can_view)return Response.json({error:"Comentário não encontrado."},{status:404});
 if(member.role!=="Admin"&&member.role!=="Manager"&&row.author_id!==member.id)return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`DELETE FROM task_comments WHERE id=${params.commentId}::uuid`;
 return Response.json({deleted:true});
};