import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "./_shared/auth";
import type { AppEnv } from "./_shared/types";
interface Context { request: Request; env: AppEnv }
const inputSchema=z.object({name:z.string().trim().min(1).max(60),color:z.string().trim().min(1).max(24).default("slate")}).strict();
export const onRequestGet=async({request,env}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`SELECT id,name,color,created_by AS "createdBy",created_at AS "createdAt" FROM tags WHERE workspace_id=${member.workspace_id} ORDER BY name`;
 return Response.json({tags:rows},{headers:{"Cache-Control":"no-store"}});
};
export const onRequestPost=async({request,env}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success)return Response.json({error:"Tag inválida."},{status:400});
 const sql=neon(env.DATABASE_URL);const id=crypto.randomUUID();
 try{
  await sql`INSERT INTO tags(id,workspace_id,name,color,created_by) VALUES(${id}::uuid,${member.workspace_id}::uuid,${parsed.data.name},${parsed.data.color},${member.id}::uuid)`;
 }catch{return Response.json({error:"Já existe uma tag com esse nome ou os dados são inválidos."},{status:409})}
 return Response.json({id,created:true},{status:201});
};