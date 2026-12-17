import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../../_shared/auth";
import type { AppEnv } from "../../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string; subtaskId: string } }
const inputSchema=z.object({title:z.string().trim().min(1).max(240).optional(),isCompleted:z.boolean().optional(),position:z.number().int().min(0).max(10000).optional()}).strict();
export const onRequestPatch=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success||Object.keys(parsed.data??{}).length===0)return Response.json({error:"Dados inválidos."},{status:400});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT s.id,t.created_by,
 EXISTS(SELECT 1 FROM task_assignees ta WHERE ta.task_id=t.id AND ta.member_id=${member.id}) AS is_assignee,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM task_subtasks s JOIN tasks t ON t.id=s.task_id
 WHERE s.id=${params.subtaskId}::uuid AND s.task_id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const row=rows[0] as {id:string;created_by:string;is_assignee:boolean;can_view:boolean}|undefined;
 if(!row||!row.can_view)return Response.json({error:"Subtarefa não encontrada."},{status:404});
 if(member.role==="Viewer"||(member.role!=="Admin"&&member.role!=="Manager"&&row.created_by!==member.id&&!row.is_assignee))return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`UPDATE task_subtasks SET
 title=CASE WHEN ${parsed.data.title!==undefined} THEN ${parsed.data.title??null} ELSE title END,
 is_completed=CASE WHEN ${parsed.data.isCompleted!==undefined} THEN ${parsed.data.isCompleted??null} ELSE is_completed END,
 completed_at=CASE WHEN ${parsed.data.isCompleted===true} THEN now() WHEN ${parsed.data.isCompleted===false} THEN NULL ELSE completed_at END,
 position=CASE WHEN ${parsed.data.position!==undefined} THEN ${parsed.data.position??null} ELSE position END
 WHERE id=${params.subtaskId}::uuid AND task_id=${params.id}::uuid`;
 return Response.json({updated:true},{headers:{"Cache-Control":"no-store"}});
};
export const onRequestDelete=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT t.id,t.created_by,EXISTS(SELECT 1 FROM task_assignees ta WHERE ta.task_id=t.id AND ta.member_id=${member.id}) AS is_assignee,NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view FROM tasks t JOIN task_subtasks s ON s.task_id=t.id WHERE s.id=${params.subtaskId}::uuid AND t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const row=rows[0] as {created_by:string;is_assignee:boolean;can_view:boolean}|undefined;
 if(!row||!row.can_view)return Response.json({error:"Subtarefa não encontrada."},{status:404});
 if(member.role!=="Admin"&&member.role!=="Manager"&&row.created_by!==member.id&&!row.is_assignee)return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`DELETE FROM task_subtasks WHERE id=${params.subtaskId}::uuid AND task_id=${params.id}::uuid`;
 return Response.json({deleted:true});
};