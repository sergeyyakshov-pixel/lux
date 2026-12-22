import {HttpError,readJson,hash,createGate} from './security.ts';
export function createLogin(env=(name:string)=>Deno.env.get(name),network=fetch){
 const base=env('SUPABASE_URL')||'',key=env('SUPABASE_SERVICE_ROLE_KEY')||'';
 const gate=createGate(base,key,network);
 const origins=new Set(['https://sergeyyakshov-pixel.github.io','null']);
 return async(request:Request)=>{
  const origin=request.headers.get('origin');if(origin && !origins.has(origin))return new Response(null,{status:403});
  const headers:Record<string,string>={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':origin||'https://sergeyyakshov-pixel.github.io','access-control-expose-headers':'Retry-After','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, x-client-info, apikey, content-type','vary':'Origin','x-content-type-options':'nosniff'};
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  try{
   if(request.method!=='POST')throw new HttpError(405,'Используй POST.');
   const body=await readJson(request,4096);
   if(typeof body.code!=='string' || !body.code.length || body.code.length>1024)throw new HttpError(400,'Введи код доступа.');
   const code=env('LUX_ADMIN_CODE'),email=env('LUX_ADMIN_EMAIL');
   if(!base||!key||!code||!email)throw new HttpError(503,'Сервис временно недоступен.');
   await gate(request,'admin_login');
   const actual=await hash(body.code),expected=await hash(code);let different=0;
   for(let i=0;i<actual.length;i++)different|=actual.charCodeAt(i)^expected.charCodeAt(i);
   if(different)throw new HttpError(401,'Неверный код доступа.');
   const response=await network(base+'/auth/v1/admin/generate_link',{method:'POST',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'content-type':'application/json'},body:JSON.stringify({type:'magiclink',email}),signal:AbortSignal.timeout(10000)});
   if(!response.ok)throw new HttpError(503,'Не удалось выполнить вход.');
   const data=await response.json(),token=data.hashed_token||data.properties?.hashed_token;
   if(typeof token!=='string'||!token)throw new HttpError(503,'Не удалось выполнить вход.');
   return reply({token_hash:token});
  }catch(error){
   if(error instanceof HttpError){if(error.retryAfter)headers['retry-after']=String(error.retryAfter);return reply({error:error.message},error.status);}
   return reply({error:'Сервис временно недоступен.'},503);
  }
 };
}
Deno.serve(createLogin());
