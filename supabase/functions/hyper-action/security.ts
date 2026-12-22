export class HttpError extends Error {
 status:number;retryAfter:number;
 constructor(status:number,message:string,retryAfter=0){super(message);this.status=status;this.retryAfter=retryAfter;}
}
export async function readJson(request:Request,maxBytes:number){
 if(Number(request.headers.get('content-length'))>maxBytes)throw new HttpError(413,'Слишком большой запрос.');
 const reader=request.body?.getReader();if(!reader)throw new HttpError(400,'Пустой запрос.');
 let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
  if(size>maxBytes){await reader.cancel();throw new HttpError(413,'Слишком большой запрос.');}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!body || typeof body!=='object' || Array.isArray(body))throw new Error();return body;
 }catch{throw new HttpError(400,'Некорректный запрос.');}
}
export async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(v=>v.toString(16).padStart(2,'0')).join('');}
export function createGate(base:string,key:string,network=fetch){
 const blocked=new Map<string,number>();
 return async(request:Request,scope:string)=>{
  // Match the client-IP convention documented by the Supabase gateway.
  const raw=(request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim().slice(0,128);
  const subject=await hash(raw),cacheKey=scope+':'+subject,now=Date.now();
  const until=blocked.get(cacheKey)||0;
  if(until>now)throw new HttpError(429,'Слишком много попыток. Попробуй позже.',Math.ceil((until-now)/1000));
  if(blocked.size>=5000){for(const [k,v]of blocked){if(v<=now)blocked.delete(k);}if(blocked.size>=5000)blocked.delete(blocked.keys().next().value!);}
  let response:Response;
  try{response=await network(base+'/rest/v1/rpc/lux_security_gate',{method:'POST',headers:{apikey:key,...(key.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+key}),'content-type':'application/json'},body:JSON.stringify({p_scope:scope,p_subject:subject}),signal:AbortSignal.timeout(8000)});}catch{throw new HttpError(503,'Сервис временно недоступен.');}
  if(!response.ok)throw new HttpError(503,'Сервис временно недоступен.');
  const result=await response.json();
  if(result.allowed!==true){const retry=Math.min(3600,Math.max(1,Number(result.retry_after)||60));blocked.set(cacheKey,now+retry*1000);throw new HttpError(429,'Слишком много попыток. Попробуй позже.',retry);}
 };
}
