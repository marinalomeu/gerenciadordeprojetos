import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../../_shared/auth";
import type { AppEnv } from "../../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string; entryId: string } }
const inputSchema=z.object({action:z.enum(["stop"]).optional(),description:z.string().max(2000).nullable().optional(),durationSeconds:z.number().int().positive().max(2678400).optional()}).strict();
export const onRequestPatch=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success||Object.keys(parsed.data??{}).length===0)return Response.json({error:"Atualização inválida."},{status:400});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT te.id,te.member_id,t.created_by,te.ended_at,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM time_entries te JOIN tasks t ON t.id=te.task_id
 WHERE te.id=${params.entryId}::uuid AND t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const row=rows[0] as {id:string;member_id:string;created_by:string;ended_at:string|null;can_view:boolean}|undefined;
 if(!row||!row.can_view)return Response.json({error:"Registro de tempo não encontrado."},{status:404});
 const isManager=member.role==="Admin"||member.role==="Manager";
 const canEdit=member.role!=="Viewer"&&(isManager||row.created_by===member.id||row.member_id===member.id);
 if(!canEdit)return Response.json({error:"Permissão insuficiente."},{status:403});
 if(parsed.data.action==="stop"){
  if(row.ended_at)return Response.json({error:"O cronômetro já foi encerrado."},{status:409});
  await sql`UPDATE time_entries SET ended_at=now(),duration_seconds=GREATEST(0,FLOOR(EXTRACT(EPOCH FROM (now()-started_at)))::integer),description=COALESCE(${parsed.data.description??null},description) WHERE id=${params.entryId}::uuid AND task_id=${params.id}::uuid AND ended_at IS NULL`;
  return Response.json({stopped:true});
 }
 if(row.ended_at===null)return Response.json({error:"Encerre o cronômetro antes de editar a duração."},{status:409});
 await sql`UPDATE time_entries SET description=COALESCE(${parsed.data.description??null},description),duration_seconds=COALESCE(${parsed.data.durationSeconds??null},duration_seconds) WHERE id=${params.entryId}::uuid AND task_id=${params.id}::uuid`;
 return Response.json({updated:true});
};
export const onRequestDelete=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT te.id,te.member_id,t.created_by,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM time_entries te JOIN tasks t ON t.id=te.task_id WHERE te.id=${params.entryId}::uuid AND t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const row=rows[0] as {id:string;member_id:string;created_by:string;can_view:boolean}|undefined;
 if(!row||!row.can_view)return Response.json({error:"Registro de tempo não encontrado."},{status:404});
 if(member.role==="Viewer"||(member.role!=="Admin"&&member.role!=="Manager"&&row.created_by!==member.id&&row.member_id!==member.id))return Response.json({error:"Permissão insuficiente."},{status:403});
 await sql`DELETE FROM time_entries WHERE id=${params.entryId}::uuid AND task_id=${params.id}::uuid`;
 return Response.json({deleted:true});
};