import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string } }
const inputSchema=z.object({body:z.string().trim().min(1).max(10000)}).strict();
export const onRequestPost=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success)return Response.json({error:"Comentário inválido."},{status:400});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT t.id,NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view FROM tasks t WHERE t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 if(!rows.length||!(rows[0] as {can_view:boolean}).can_view)return Response.json({error:"Tarefa não encontrada."},{status:404});
 const id=crypto.randomUUID();
 await sql.transaction([
  sql`INSERT INTO task_comments(id,task_id,author_id,body) VALUES(${id}::uuid,${params.id}::uuid,${member.id}::uuid,${parsed.data.body})`,
  sql`INSERT INTO audit_logs(workspace_id,actor_id,action,entity_type,entity_id) VALUES(${member.workspace_id}::uuid,${member.id}::uuid,'task.comment.created','task',${params.id}::uuid)`
 ]);
 return Response.json({id,created:true},{status:201});
};