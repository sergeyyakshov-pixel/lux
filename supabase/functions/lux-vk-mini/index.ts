type Row = Record<string, any>;
const entities: Record<string,{table:string;fields:Record<string,string|number>}> = {
  a:{table:"lux_applications",fields:{}},
  r:{table:"lux_residents",fields:{nickname:64,role:100,description:2000,avatar_url:1000,telegram:200,discord:200,vk:500,is_active:"boolean"}},
  n:{table:"lux_news",fields:{title:160,content:12000,category:40,image_url:1000,published:"boolean"}},
  s:{table:"lux_social_links",fields:{name:100,url:1000,description:300,icon:40,sort_order:"integer",is_active:"boolean"}}
};
class ApiError extends Error {
  status:number;
  constructor(status:number,message:string) {super(message);this.status=status;}
}
const encoder = new TextEncoder();
async function hmacKey(value:Uint8Array) {
  return crypto.subtle.importKey("raw",value,{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export async function verifyVKLaunch(raw:string,secret:string,appId:string,owner:string,now=Date.now()) {
  if (!raw || raw.length>12000) throw new ApiError(401,"Открой панель из приложения ВКонтакте.");
  const params=new URLSearchParams(raw);
  if (new Set([...params.keys()]).size!==[...params.keys()].length) throw new ApiError(401,"Некорректный вход.");
  const signature=params.get("sign") || "";
  const timestamp=Number(params.get("vk_ts"));
  if (!/^[a-zA-Z0-9_-]{43}$/.test(signature) || !Number.isInteger(timestamp) ||
    timestamp*1000>now+60000 || timestamp*1000<now-3600000) {
    throw new ApiError(401,"Сессия истекла. Закрой панель и открой её снова во ВКонтакте.");
  }
  const fields=[...params.entries()].filter(([name])=>name.startsWith("vk_"))
    .sort(([a],[b])=>a<b?-1:a>b?1:0);
  const check=new URLSearchParams(fields).toString();
  const key=await hmacKey(encoder.encode(secret));
  const encoded=signature.replace(/-/g,"+").replace(/_/g,"/") + "=";
  let bytes:Uint8Array;
  try {bytes=Uint8Array.from(atob(encoded),char=>char.charCodeAt(0));}
  catch {throw new ApiError(401,"Некорректная подпись.");}
  if (!await crypto.subtle.verify("HMAC",key,bytes,encoder.encode(check))) throw new ApiError(401,"Не удалось подтвердить вход.");
  if (params.get("vk_app_id")!==appId) throw new ApiError(403,"Неверное приложение ВКонтакте.");
  const userId=params.get("vk_user_id") || "";
  if (!/^[1-9][0-9]{0,15}$/.test(userId) || (owner && userId!==owner)) throw new ApiError(403,"Эта панель доступна владельцу LUX.");
  return {id:userId};
}
export function createApi(env=(key:string)=>Deno.env.get(key),network=fetch) {
  const appSecret=env("LUX_VK_APP_SECRET") || "";
  const appId=(env("LUX_VK_APP_ID") || "54986011").trim();
  const owner=env("LUX_VK_ADMIN_ID") || "";
  const base=env("SUPABASE_URL") || "";
  const key=env("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default || "";
  async function db(table:string,params:Row={},method="GET",body?:Row,count=false) {
    const response=await network(base+"/rest/v1/"+table+"?"+new URLSearchParams(params),{
      method,headers:{apikey:key,...(key.startsWith("sb_secret_")?{}:{Authorization:"Bearer "+key}),"content-type":"application/json",
        Prefer:count?"count=exact":"return=representation",...(count?{Range:"0-0"}:{})},
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)
    });
    const data=await response.json();
    if (!response.ok) {
      if(data?.code==="23505") throw new ApiError(409,"Такая запись уже существует. Проверь список.");
      throw new ApiError(502,"База временно недоступна. Попробуй ещё раз.");
    }
    if (count) {
      const total=response.headers.get("content-range")?.split("/")[1];
      if (!total || total==="*") throw new ApiError(502,"Не удалось получить статистику.");
      return Number(total);
    }
    return data;
  }
  async function record(e:string,id:any) {
    if (!entities[e] || !/^[a-zA-Z0-9-]{1,40}$/.test(String(id))) throw new ApiError(400,"Некорректная запись.");
    const rows=await db(entities[e].table,{id:"eq."+id,select:"*",limit:"1"});
    if(!rows[0])throw new ApiError(404,"Запись уже удалена.");
    return rows[0];
  }
  function clean(e:string,input:Row) {
    const fields=entities[e]?.fields;
    if(!fields || e==="a" || !input || typeof input!=="object" || Array.isArray(input))throw new ApiError(400,"Некорректные данные.");
    const output:Row={};
    for(const [field,value] of Object.entries(input)) {
      const limit=fields[field];
      if(!limit)throw new ApiError(400,"Неизвестное поле.");
      if(limit==="boolean") {
        if(typeof value!=="boolean")throw new ApiError(400,"Проверь переключатели.");
      } else if(limit==="integer") {
        if(!Number.isInteger(value) || Math.abs(value as number)>2147483647)throw new ApiError(400,"Порядок должен быть целым числом.");
      } else {
        if(value!==null && (typeof value!=="string" || value.length>Number(limit)))throw new ApiError(400,"Проверь длину полей.");
        if(["nickname","title","content","name","url","category"].includes(field) && (typeof value!=="string" || !value.trim()))throw new ApiError(400,"Заполни обязательные поля.");
        if(value && ["url","avatar_url","image_url"].includes(field)) {
          try {if(!["http:","https:"].includes(new URL(String(value)).protocol))throw Error();}
          catch {throw new ApiError(400,"Вставь полную ссылку, начинающуюся с https://");}
        }
        if(field==="category" && !["Новости","Инфраструктура","Мини-игры"].includes(String(value)))throw new ApiError(400,"Выбери категорию.");
      }
      output[field]=value;
    }
    return output;
  }
  async function change(e:string,id:string,original:Row,patch:Row,remove=false) {
    if(!original || String(original.id)!==String(id))throw new ApiError(400,"Обнови карточку.");
    const result=await db("rpc/lux_telegram_update",{},"POST",{
      p_entity:e,p_id:String(id),p_original:original,p_patch:patch,p_delete:remove
    });
    if(!result)throw new ApiError(409,"Запись изменилась в другом окне. Обнови карточку.");
    return result;
  }
  return async(request:Request)=>{
    const origin=request.headers.get("origin");
    const headers={"content-type":"application/json","cache-control":"no-store",
      "access-control-allow-origin":"https://sergeyyakshov-pixel.github.io",
      "access-control-allow-headers":"content-type,x-vk-launch-params",
      "access-control-allow-methods":"POST, OPTIONS",Vary:"Origin"};
    if(origin && origin!=="https://sergeyyakshov-pixel.github.io")return new Response(null,{status:403});
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
    const reply=(value:any,status=200)=>new Response(JSON.stringify(value),{status,headers});
    try {
      if(request.method!=="POST")throw new ApiError(405,"Используй POST.");
      if(!appSecret || !appId || !base || !key)throw new ApiError(503,"Панель временно недоступна.");
      const user=await verifyVKLaunch(request.headers.get("x-vk-launch-params")||"",appSecret,appId,"");
      if(Number(request.headers.get("content-length"))>200000)throw new ApiError(413,"Слишком большой запрос.");
      const raw=await request.text();
      if(raw.length>200000)throw new ApiError(413,"Слишком большой запрос.");
      let body;
      try {body=JSON.parse(raw);}catch {throw new ApiError(400,"Некорректный запрос.");}
      if(!body || typeof body!=="object" || Array.isArray(body))throw new ApiError(400,"Некорректный запрос.");
      const {action,entity:e,id}=body;
      const isOwner=Boolean(owner && user.id===owner);
      let administrator:Row|null=null;
      if(owner && !isOwner) {
        const access=await db("lux_vk_admins",{
          select:"user_id,display_name,actor_id",
          user_id:"eq."+user.id,is_active:"eq.true",limit:"1"
        });
        administrator=access[0] || null;
        if(!administrator)throw new ApiError(403,"Нет доступа. Панель доступна администрации LUX.");
      }
      if(action==="identity")return reply({
        user_id:user.id,configured:Boolean(owner),role:isOwner?"owner":administrator?"editor":null
      });
      if(!owner)throw new ApiError(503,"Нужно подключить владельца ВКонтакте.");
      const owners=await db("lux_admins",{select:"user_id,username",role:"eq.owner",limit:"2"});
      if(owners.length!==1)throw new ApiError(403,"Проверь владельца проекта.");
      const actorId=isOwner?owners[0].user_id:administrator!.actor_id;
      const actorName=isOwner?owners[0].username:administrator!.display_name || "Администратор";
      if(action==="overview") {
        const [join,vacancy,day,residents,news,recent]=await Promise.all([
          db("lux_applications",{status:"eq.pending",application_type:"eq.join",archived_at:"is.null"}, "GET",undefined,true),
          db("lux_applications",{status:"eq.pending",application_type:"eq.vacancy",archived_at:"is.null"},"GET",undefined,true),
          db("lux_applications",{created_at:"gte."+new Date(Date.now()-86400000).toISOString()},"GET",undefined,true),
          db("lux_residents",{is_active:"eq.true"},"GET",undefined,true),
          db("lux_news",{published:"eq.true",is_archived:"not.is.true",archived_at:"is.null"},"GET",undefined,true),
          db("lux_applications",{select:"*",status:"eq.pending",archived_at:"is.null",order:"created_at.desc,id.desc",limit:"4"})
        ]);
        return reply({user:{name:actorName},join,vacancy,day,residents,news,recent});
      }
      if(!entities[e])throw new ApiError(400,"Раздел не найден.");
      if(action==="list") {
        const page=Math.max(0,Math.min(10000,Number(body.page)||0));
        const query:Row={select:"*",order:e==="s"?"sort_order.asc,id.asc":"created_at.desc,id.desc",limit:"21",offset:String(page*20)};
        if(e==="a"){
          query.archived_at=body.filter==="archive"?"not.is.null":"is.null";
          if(["join","vacancy"].includes(body.filter)){query.application_type="eq."+body.filter;query.status="eq.pending";}
        }
        const search=String(body.search||"").trim().slice(0,100).replace(/[%*_,().]/g,"");
        if(search)query[e==="a"?"minecraft_nickname":e==="r"?"nickname":e==="n"?"title":"name"]="ilike.*"+search+"*";
        const rows=await db(entities[e].table,query);
        return reply({rows:rows.slice(0,20),more:rows.length>20,page});
      }
      if(action==="detail")return reply(await record(e,id));
      if(action==="create") {
        const patch=clean(e,body.values);
        const required=e==="r"?["nickname"]:e==="n"?["title","content"]:["name","url"];
        if(required.some(k=>!patch[k]))throw new ApiError(400,"Заполни обязательные поля.");
        const newId=e==="s"?String(id):id;
        if(e==="s"?!/^-?[0-9]{1,16}$/.test(String(newId)):!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(String(newId)))throw new ApiError(400,"Некорректный ID.");
        const result=await db(entities[e].table,{},"POST",{...patch,id:newId});
        return reply(result[0]);
      }
      const current=await record(e,id);
      if(action==="delete"){
        if(e==="a" && !current.archived_at)throw new ApiError(400,"Сначала перенеси заявку в архив.");
        await change(e,id,body.original,{},true);
        return reply({deleted:true});
      }
      if(action==="save") {
        const patch=clean(e,body.values);
        if(e==="n" && patch.published){patch.is_archived=false;patch.archived_at=null;}
        return reply(await change(e,id,body.original,patch));
      }
      if(e==="a" && action==="review"){
        if(current.archived_at || current.status!=="pending")throw new ApiError(409,"Заявка уже рассмотрена или в архиве.");
        if(!["approved","rejected"].includes(body.status))throw new ApiError(400,"Некорректный статус.");
        const comment=String(body.comment || "").trim();
        if(comment.length>2000 || (body.status==="rejected" && !comment))throw new ApiError(400,"Укажи причину отказа до 2000 символов.");
        return reply(await change(e,id,body.original,{status:body.status,admin_comment:comment||null,
          reviewed_by:actorId,reviewed_at:new Date().toISOString()}));
      }
      if(e==="a" && action==="archive")return reply(await change(e,id,body.original,{archived_at:body.archived?new Date().toISOString():null}));
      throw new ApiError(400,"Действие не найдено.");
    } catch(error) {
      return reply({error:error instanceof ApiError?error.message:"Не удалось выполнить запрос. Попробуй ещё раз."},
        error instanceof ApiError?error.status:502);
    }
  };
}
Deno.serve(createApi());
