import {HttpError,readJson,createGate} from './security.ts';
type Row = Record<string, any>;
class InputError extends Error { status:number; constructor(status:number,message:string){super(message);this.status=status;} }
export function createPublicApi(env=(name:string)=>Deno.env.get(name),network=fetch) {
  const base=env("SUPABASE_URL") || "";
  const key=env("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(env("SUPABASE_SECRET_KEYS")||"{}").default || "";
  const gate=createGate(base,key,network);
  const allowed=new Set(["https://sergeyyakshov-pixel.github.io","null"]);
  const text=(value:any,min:number,max:number)=>{
    if(typeof value!=="string" || value.trim().length<min || value.trim().length>max)throw new InputError(400,"Проверь заполнение полей.");
    return value.trim();
  };
  const validId=(value:any)=>{
    if(typeof value!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))throw new InputError(400,"Некорректный запрос.");
    return value;
  };
  const token=(value:any)=>{
    if(typeof value!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(value))throw new InputError(400,"Вставь полный код заявки.");
    return value;
  };
  const digest=async(value:string)=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,"0")).join("");
  async function database(path:string,body:Row) {
    const response=await network(base+"/rest/v1/"+path,{
      method:"POST",headers:{apikey:key,...(key.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+key}),
        "content-type":"application/json",Prefer:"return=representation"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(12000)
    });
    const result=await response.json();
    if(!response.ok) {
      if(result?.code==="23505")throw new InputError(409,"Запрос уже существует с другими данными. Проверь код или начни новую заявку.");
      throw new InputError(502,"Не удалось сохранить данные. Попробуй ещё раз.");
    }
    return result;
  }
  return async(request:Request)=>{
    const origin=request.headers.get("origin");
    if(origin && !allowed.has(origin))return new Response(null,{status:403});
    const headers={
      "content-type":"application/json","cache-control":"no-store",Vary:"Origin",
      "access-control-allow-origin":origin || "https://sergeyyakshov-pixel.github.io",
      "access-control-expose-headers":"Retry-After",
      "access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type"
    };
    const reply=(body:any,status=200)=>new Response(JSON.stringify(body),{status,headers});
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
    try {
      if(request.method!=="POST")throw new InputError(405,"Используй POST.");
      if(!base || !key)throw new InputError(503,"Сервис временно недоступен.");
      const body:Row=await readJson(request,20000);
      const scope=({submit_application:'spring_submit',application_status:'spring_status',submit_idea:'spring_idea'} as Record<string,string>)[body.action];
      if(!scope)throw new InputError(400,'Действие не найдено.');
      await gate(request,scope);
      if(body.action==="submit_application") {
        const id=validId(body.id),code=token(body.code),input=body.values;
        if(!input || !["join","vacancy"].includes(input.application_type))throw new InputError(400,"Выбери тип заявки.");
        const payload:Row={
          minecraft_nickname:text(input.minecraft_nickname,1,32),
          telegram:text(input.telegram,1,100),message:text(input.message,1,2000),
          application_type:input.application_type,
          position:input.application_type==="vacancy"?text(input.position,1,100):null
        };
        const saved=await database("rpc/lux_submit_application_with_receipt",{
          p_id:id,p_token_hash:await digest(code),
          p_request_hash:await digest(JSON.stringify(payload)),p_payload:payload
        });
        return reply({id:saved,accepted:true});
      }
      if(body.action==="application_status") {
        const code=token(body.code);
        const status=await database("rpc/lux_application_status",{p_token_hash:await digest(code)});
        if(!status)throw new InputError(404,"Заявка по этому коду не найдена. Проверь код. Удалённая заявка больше недоступна.");
        return reply(status);
      }
      if(body.action==="submit_idea") {
        const id=validId(body.id),input=body.values;
        if(!input)throw new InputError(400,"Заполни предложение.");
        const idea={id,nickname:text(input.nickname,1,32),title:text(input.title,1,160),content:text(input.content,1,2000),status:"pending"};
        const saved=await database("rpc/lux_submit_idea",{p_id:id,p_nickname:idea.nickname,p_title:idea.title,p_content:idea.content});
        return reply({id:saved,accepted:true});
      }
      throw new InputError(400,"Действие не найдено.");
    } catch(error) {
      if(error instanceof HttpError){if(error.retryAfter)(headers as Record<string,string>)['retry-after']=String(error.retryAfter);return reply({error:error.message},error.status);}
      return reply({error:error instanceof InputError?error.message:"Сервис временно недоступен. Попробуй ещё раз."},
        error instanceof InputError?error.status:502);
    }
  };
}
Deno.serve(createPublicApi());
