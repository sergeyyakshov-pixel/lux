import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
globalThis.Deno={env:{get:()=>''},serve:()=>{}};
const {verifyVKLaunch,createApi}=await import('../supabase/functions/lux-vk-mini/index.ts');
const secret='fixture-vk-secret',appId='7001',owner='12345';
function signed(userId=owner,age=0,app=appId){
 const params=new URLSearchParams({vk_app_id:app,vk_user_id:userId,vk_platform:'mobile_iphone',vk_ts:String(Math.floor(Date.now()/1000)-age),vk_ref:'community menu'});
 const fields=[...params.entries()].sort(([a],[b])=>a<b?-1:1);
 params.set('sign',createHmac('sha256',secret).update(new URLSearchParams(fields).toString()).digest('base64url'));
 return params.toString();
}
assert.equal((await verifyVKLaunch(signed(),secret,appId,owner)).id,owner);
for(const raw of ['',signed('9'),signed(owner,4000),signed(owner,0,'7002'),signed().replace('mobile_iphone','desktop_web'),signed()+'&vk_user_id=bad']){
 await assert.rejects(verifyVKLaunch(raw,secret,appId,owner));
}
let dbCalls=0;
const tables={lux_vk_admins:[],lux_admins:[{user_id:'owner-id',username:'Mayor',role:'owner'}],lux_applications:[{id:'a1',minecraft_nickname:'Player',application_type:'join',status:'pending',archived_at:null,created_at:new Date().toISOString()}],lux_news:[],lux_residents:[],lux_social_links:[]};
async function network(url,options){
 dbCalls++;
 const u=new URL(url),body=options.body?JSON.parse(options.body):null;
 if(u.pathname.endsWith('/rpc/lux_telegram_update')){
  const names={a:'lux_applications',r:'lux_residents',n:'lux_news',s:'lux_social_links'},rows=tables[names[body.p_entity]];
  const i=rows.findIndex(r=>String(r.id)===String(body.p_id)&&JSON.stringify(r)===JSON.stringify(body.p_original));
  if(i<0)return Response.json(null);
  let result=structuredClone(rows[i]);
  if(body.p_delete)rows.splice(i,1);
  else {Object.assign(rows[i],body.p_patch);result=rows[i]}
  return Response.json(result);
 }
 const rows=tables[u.pathname.split('/').pop()];
 assert(rows);
 const matches=r=>[...u.searchParams].every(([k,v])=>{
  if(['select','limit','order','offset'].includes(k))return true;
  if(v==='is.null')return r[k]==null;
  if(v==='not.is.null')return r[k]!=null;
  if(v==='not.is.true')return r[k]!==true;
  if(v.startsWith('gte.'))return r[k]>=v.slice(4);
  if(v.startsWith('eq.'))return String(r[k])===v.slice(3);
  if(v.startsWith('ilike.'))return String(r[k]).includes(v.slice(6).replaceAll('*',''));
  throw Error(v);
 });
 let result=rows.filter(matches);
 if(options.method==='POST'){rows.push(structuredClone(body));result=[body];}
 if(options.headers.Prefer==='count=exact')return Response.json(result.slice(0,1),{headers:{'content-range':'0-0/'+result.length}});
 return Response.json(structuredClone(result));
}
const env=k=>({SUPABASE_URL:'https://test',SUPABASE_SERVICE_ROLE_KEY:'server-key',LUX_VK_APP_SECRET:secret,LUX_VK_APP_ID:appId,LUX_VK_ADMIN_ID:owner})[k];
const handler=createApi(env,network);
async function request(action,values={},auth=signed(),origin='https://sergeyyakshov-pixel.github.io'){
 const r=await handler(new Request('https://api',{method:'POST',headers:{'x-vk-launch-params':auth,Origin:origin},body:JSON.stringify({action,...values})}));
 return {status:r.status,data:r.status===403&&origin!=='https://sergeyyakshov-pixel.github.io'?null:await r.json()};
}
assert.equal((await request('overview',{},'')).status,401);assert.equal(dbCalls,0);
assert.equal((await request('overview',{},signed('8'))).status,403);assert.equal(dbCalls,1);
assert.equal((await request('overview',{},signed(),'https://evil.invalid')).status,403);assert.equal(dbCalls,1);
let result=await request('overview');assert.equal(result.data.join,1);assert.equal(result.data.recent[0].minecraft_nickname,'Player');
const original=structuredClone(tables.lux_applications[0]);
assert.equal((await request('review',{entity:'a',id:'a1',original,status:'rejected',comment:''})).status,400);
result=await request('review',{entity:'a',id:'a1',original,status:'approved',comment:'Welcome'});
assert.equal(result.data.status,'approved');
assert.equal((await request('archive',{entity:'a',id:'a1',original,archived:true})).status,409);
const newsId='12345678-1234-1234-1234-123456789012';
result=await request('create',{entity:'n',id:newsId,values:{title:'Весна 🌷',content:'Текст 🎉',published:false,category:'Новости'}});
assert.equal(result.status,200);assert.equal(result.data.content,'Текст 🎉');
assert.equal((await request('save',{entity:'n',id:newsId,original:result.data,values:{user_id:'hacker'}})).status,400);
assert.equal((await request('create',{entity:'s',id:-1,values:{name:'Link',url:'javascript:alert(1)'}})).status,400);
const news=structuredClone(tables.lux_news[0]);
result=await request('save',{entity:'n',id:newsId,original:news,values:{published:true}});
assert.equal(result.data.published,true);assert.equal(result.data.is_archived,false);
const final=structuredClone(result.data);
result=await request('delete',{entity:'n',id:newsId,original:final});assert.equal(result.data.deleted,true);assert.equal(tables.lux_news.length,0);
const unconfigured=createApi(k=>k==='LUX_VK_ADMIN_ID'?'':env(k),network);
let before=dbCalls;
let noOwner=await unconfigured(new Request('https://api',{method:'POST',headers:{'x-vk-launch-params':signed()},body:JSON.stringify({action:'identity'})}));
assert.equal(noOwner.status,200);assert.equal((await noOwner.json()).configured,false);assert.equal(dbCalls,before);
noOwner=await unconfigured(new Request('https://api',{method:'POST',headers:{'x-vk-launch-params':signed()},body:JSON.stringify({action:'overview'})}));
assert.equal(noOwner.status,503);assert.equal(dbCalls,before);
tables.lux_vk_admins.push({user_id:'8',display_name:'Заместитель',actor_id:'12345678-1111-2222-3333-123456789012',is_active:true});
let staff=await request('overview',{},signed('8'));
assert.equal(staff.status,200);assert.equal(staff.data.user.name,'Заместитель');
tables.lux_applications.push({id:'a2',minecraft_nickname:'Second',application_type:'join',status:'pending',archived_at:null});
staff=await request('review',{entity:'a',id:'a2',original:structuredClone(tables.lux_applications.at(-1)),status:'approved',comment:'Принято'},signed('8'));
assert.equal(staff.status,200);assert.equal(staff.data.reviewed_by,tables.lux_vk_admins[0].actor_id);
tables.lux_vk_admins[0].is_active=false;
assert.equal((await request('overview',{},signed('8'))).status,403);
console.log('PASS explicit VK admin access, distinct audit identity, immediate revocation');
console.log('PASS owner setup reveals only verified own ID, other APIs blocked without owner');
console.log('PASS VK signed launch, correct app ID, owner, expiration, tampering, duplicate fields, CORS, private data, approval, validation, optimistic concurrency, news CRUD');
