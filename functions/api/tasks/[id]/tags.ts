import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string } }
const inputSchema=z.object({tagIds:z.array(z.string().uuid()).max(100)}).strict();
export const onRequestPut=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success||new Set(parsed.data.tagIds).size!==parsed.data.tagIds.length)return Response.json({error:"Lista de tags inválida."},{status:400});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT t.id,t.created_by,EXISTS(SELECT 1 FROM task_assignees ta WHERE ta.task_id=t.id AND ta.member_id=${member.id}) AS is_assignee,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM tasks t WHERE t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const task=rows[0] as {id:string;created_by:string;is_assignee:boolean;can_view:boolean}|undefined;
 if(!task||!task.can_view)return Response.json({error:"Tarefa não encontrada."},{status:404});
 if(member.role==="Viewer"||(member.role!=="Admin"&&member.role!=="Manager"&&task.created_by!==member.id&&!task.is_assignee))return Response.json({error:"Permissão insuficiente."},{status:403});
 if(parsed.data.tagIds.length){
  const valid=await sql`SELECT id FROM tags WHERE workspace_id=${member.workspace_id} AND id=ANY(${parsed.data.tagIds}::uuid[])`;
  if(valid.length!==parsed.data.tagIds.length)return Response.json({error:"Uma ou mais tags não existem."},{status:400});
 }
 await sql.transaction([
  sql`DELETE FROM task_tags WHERE task_id=${params.id}::uuid`,
  ...parsed.data.tagIds.map(tagId=>sql`INSERT INTO task_tags(task_id,tag_id) VALUES(${params.id}::uuid,${tagId}::uuid)`)
 ]);
 return Response.json({updated:true});
};