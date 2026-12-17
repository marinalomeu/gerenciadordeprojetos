import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../../_shared/auth";
import type { AppEnv } from "../../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string } }
const inputSchema=z.discriminatedUnion("mode",[
 z.object({mode:z.literal("timer"),description:z.string().max(2000).optional().nullable()}).strict(),
 z.object({mode:z.literal("manual"),startedAt:z.string().datetime(),endedAt:z.string().datetime(),durationSeconds:z.number().int().positive().max(2678400).optional(),description:z.string().max(2000).optional().nullable(),memberId:z.string().uuid().optional()}).strict()
]);
export const onRequestPost=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success)return Response.json({error:"Registro de tempo inválido."},{status:400});
 const input=parsed.data;const targetMemberId=input.mode==="manual"?(input.memberId??member.id):member.id;
 if(targetMemberId!==member.id&&member.role!=="Admin"&&member.role!=="Manager")return Response.json({error:"Somente gestores e Admins podem lançar tempo em nome de outra pessoa."},{status:403});
 const sql=neon(env.DATABASE_URL);
 const validMember=await sql`SELECT id FROM members WHERE id=${targetMemberId}::uuid AND workspace_id=${member.workspace_id} AND is_active=true LIMIT 1`;
 if(!validMember.length)return Response.json({error:"Membro inválido ou inativo."},{status:400});
 const rows=await sql`SELECT t.id,t.created_by,EXISTS(SELECT 1 FROM task_assignees ta WHERE ta.task_id=t.id AND ta.member_id=${member.id}) AS is_assignee,
 NOT EXISTS(SELECT 1 FROM task_projects tp JOIN projects p ON p.id=tp.project_id WHERE tp.task_id=t.id AND p.is_restricted=true AND NOT EXISTS(SELECT 1 FROM project_members pm WHERE pm.project_id=p.id AND pm.member_id=${member.id})) AS can_view
 FROM tasks t WHERE t.id=${params.id}::uuid AND t.workspace_id=${member.workspace_id} AND t.deleted_at IS NULL LIMIT 1`;
 const task=rows[0] as {id:string;created_by:string;is_assignee:boolean;can_view:boolean}|undefined;
 if(!task||!task.can_view)return Response.json({error:"Tarefa não encontrada."},{status:404});
 if(member.role==="Viewer"||(member.role!=="Admin"&&member.role!=="Manager"&&task.created_by!==member.id&&!task.is_assignee))return Response.json({error:"Permissão insuficiente."},{status:403});
 if(input.mode==="manual"){
  const start=Date.parse(input.startedAt),end=Date.parse(input.endedAt);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return Response.json({error:"O horário final deve ser posterior ao inicial."},{status:400});
  const duration=input.durationSeconds??Math.floor((end-start)/1000);
  if(duration<=0||duration>2678400)return Response.json({error:"Duração inválida."},{status:400});
  const id=crypto.randomUUID();
  await sql.transaction([
   sql`INSERT INTO time_entries(id,task_id,member_id,started_at,ended_at,duration_seconds,description)
    VALUES(${id}::uuid,${params.id}::uuid,${targetMemberId}::uuid,${input.startedAt},${input.endedAt},${duration},${input.description??null})`,
   sql`INSERT INTO audit_logs(workspace_id,actor_id,action,entity_type,entity_id,metadata)
    VALUES(${member.workspace_id}::uuid,${member.id}::uuid,'time_entry.created','task',${params.id}::uuid,jsonb_build_object('entryId',${id}::text,'memberId',${targetMemberId}::text))`
  ]);
  return Response.json({id,created:true},{status:201});
 }
 const id=crypto.randomUUID();
 try{
  await sql.transaction([
   sql`INSERT INTO time_entries(id,task_id,member_id,started_at,description)
    VALUES(${id}::uuid,${params.id}::uuid,${member.id}::uuid,now(),${input.description??null})`,
   sql`INSERT INTO audit_logs(workspace_id,actor_id,action,entity_type,entity_id,metadata)
    VALUES(${member.workspace_id}::uuid,${member.id}::uuid,'timer.started','task',${params.id}::uuid,jsonb_build_object('entryId',${id}::text))`
  ]);
 }catch{return Response.json({error:"Já existe um cronômetro ativo desta pessoa para esta tarefa."},{status:409})}
 return Response.json({id,created:true,started:true},{status:201});
};