import { neon } from "@neondatabase/serverless";
import { z } from "zod";
import { getAuthenticatedMember } from "../_shared/auth";
import type { AppEnv } from "../_shared/types";
interface Context { request: Request; env: AppEnv; params: { id: string } }
const inputSchema=z.object({name:z.string().trim().min(1).max(60).optional(),color:z.string().trim().min(1).max(24).optional()}).strict();
export const onRequestPatch=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Dados inválidos."},{status:400})}
 const parsed=inputSchema.safeParse(body);if(!parsed.success||Object.keys(parsed.data??{}).length===0)return Response.json({error:"Dados inválidos."},{status:400});
 if(!z.string().uuid().safeParse(params.id).success)return Response.json({error:"Tag não encontrada."},{status:404});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`UPDATE tags SET name=COALESCE(${parsed.data.name??null},name),color=COALESCE(${parsed.data.color??null},color) WHERE id=${params.id}::uuid AND workspace_id=${member.workspace_id} RETURNING id`;
 if(!rows.length)return Response.json({error:"Tag não encontrada."},{status:404});
 return Response.json({updated:true});
};
export const onRequestDelete=async({request,env,params}:Context):Promise<Response>=>{
 if(!env.DATABASE_URL)return Response.json({error:"Banco ainda não configurado."},{status:503});
 const member=await getAuthenticatedMember(request,env);
 if(!member)return Response.json({error:"Não autenticado."},{status:401});
 if(member.role==="Viewer")return Response.json({error:"Permissão insuficiente."},{status:403});
 if(!z.string().uuid().safeParse(params.id).success)return Response.json({error:"Tag não encontrada."},{status:404});
 const sql=neon(env.DATABASE_URL);
 const rows=await sql`DELETE FROM tags WHERE id=${params.id}::uuid AND workspace_id=${member.workspace_id} RETURNING id`;
 if(!rows.length)return Response.json({error:"Tag não encontrada."},{status:404});
 return Response.json({deleted:true});
};