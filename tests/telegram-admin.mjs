import assert from 'node:assert/strict';
globalThis.Deno={env:{get:()=>''},serve:()=>{}};
const {createHandler}=await import('../supabase/functions/lux-telegram-admin/index.ts');
const tables={lux_admins:[{user_id:'owner-uuid',role:'owner'}],lux_applications:[],lux_residents:[],lux_news:[],lux_social_links:[],lux_telegram_admin_state:[]};
let calls=0,writes=0,update=100,messages=[];
const env=k=>({LUX_TELEGRAM_BOT_TOKEN:'test',LUX_TELEGRAM_CHAT_ID:'123',LUX_WEBHOOK_SECRET:'secret',SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'server-key'})[k];
async function network(url,options){
 calls++;
 const u=new URL(url),body=options.body?JSON.parse(options.body):null;
 if(u.hostname==='geocoding-api.open-meteo.com'){
  const name=u.searchParams.get('name');
  if(name==='Fail')throw Error('network');
  return Response.json({results:name==='Unknown'?[]:[
   {name:'Москва',latitude:55.75,longitude:37.62,admin1:'Москва',country:'Россия'},
   {name:'Москва',latitude:1,longitude:2,country:'Другая страна'}
  ]});
 }
 if(u.hostname==='api.open-meteo.com'){
  assert.equal(u.searchParams.get('wind_speed_unit'),'ms');
  return Response.json({current:{temperature_2m:8,apparent_temperature:5,relative_humidity_2m:80,precipitation:0.2,weather_code:61,wind_speed_10m:4,time:'2026-12-21T18:45'},
   daily:{temperature_2m_min:[2],temperature_2m_max:[10],precipitation_probability_max:[70]}});
 }
 if(u.hostname==='api.telegram.org'){
  messages.push(body);return Response.json({ok:true,result:true});
 }
 assert.equal(options.headers.apikey,'server-key');
 if(u.pathname.endsWith('/rpc/lux_telegram_update')){
  writes++;
  const names={a:'lux_applications',r:'lux_residents',n:'lux_news',s:'lux_social_links'};
  const table=tables[names[body.p_entity]];
  const i=table.findIndex(r=>r.id===body.p_id && JSON.stringify(r)===JSON.stringify(body.p_original));
  if(i<0)return Response.json(null);
  let result=structuredClone(table[i]);
  if(body.p_delete)table.splice(i,1);
  else {Object.assign(table[i],body.p_patch);result=table[i]}
  return Response.json(result);
 }
 const name=u.pathname.split('/').pop(),table=tables[name];
 assert(table,name);
 const filters=[...u.searchParams].filter(([k])=>!['select','limit','offset','order','on_conflict'].includes(k));
 const matches=row=>filters.every(([k,v])=>{
  if(v==='is.null')return row[k]==null;
  if(v==='not.is.null')return row[k]!=null;
  if(v.startsWith('gte.'))return String(row[k]||'')>=v.slice(4);
  if(v==='not.is.true')return row[k]!==true;
  if(v.startsWith('eq.'))return String(row[k])===v.slice(3);
  if(v.startsWith('ilike.'))return String(row[k]).toLowerCase().includes(v.slice(6).replaceAll('*','').toLowerCase());
  throw Error(v);
 });
 let result=table.filter(matches);
 if(options.method==='POST'){
  writes++;
  if(name==='lux_telegram_admin_state'){
   const i=table.findIndex(r=>r.chat_id===body.chat_id);
   if(i>=0)table[i]=structuredClone(body);else table.push(structuredClone(body));
  }else table.push(structuredClone(body));
  result=[body];
 }else if(options.method==='PATCH'){
  writes++;result.forEach(r=>Object.assign(r,body));
 }else if(options.method==='DELETE'){
  writes++;tables[name]=table.filter(r=>!result.includes(r));
 }
 if(options.headers.Prefer==='count=exact')return Response.json(result.slice(0,1),{headers:{'content-range':'0-0/'+result.length}});
 const offset=Number(u.searchParams.get('offset')||0),limit=Number(u.searchParams.get('limit')||1000);
 return Response.json(structuredClone(result.slice(offset,offset+limit)));
}
const handler=createHandler(env,network);
async function send(text,data,owner=true,id=++update){
 const message={chat:{id:owner?123:456,type:'private'},from:{id:owner?123:456},text};
 const value=data?{update_id:id,callback_query:{id:'callback',from:message.from,message,data}}:{update_id:id,message};
 return handler(new Request('https://fn',{method:'POST',headers:{'x-telegram-bot-api-secret-token':'secret'},body:JSON.stringify(value)}));
}
const state=()=>tables.lux_telegram_admin_state[0]?.state;
const confirm=()=>send(null,'confirm:'+state().token);
let r=await handler(new Request('https://fn',{method:'POST',body:'{}'}));
assert.equal(r.status,403);assert.equal(calls,0);
await send('/menu',null,false);assert.equal(calls,0);
await send('/menu');assert(messages.at(-1).text.includes('Новые заявки · 0'));
tables.lux_applications.push({id:'app1',minecraft_nickname:'Player',application_type:'join',status:'pending',archived_at:null});
await send(null,'act:a:approve:app1');await send('Добро пожаловать');
assert.equal(tables.lux_applications[0].status,'pending');
const valid=state().token;
await confirm();assert.equal(tables.lux_applications[0].status,'approved');
assert.equal(tables.lux_applications[0].admin_comment,'Добро пожаловать');
const previous=writes;await send(null,'confirm:'+valid);assert.equal(writes,previous+1);
assert(messages.at(-1).text.includes('устарело'));
await send(null,'resident:app1');await confirm();
assert.equal(tables.lux_residents[0].nickname,'Player');
const rid=tables.lux_residents[0].id;
await send(null,'edit:r:'+rid+':role');await send('Строитель');await confirm();
assert.equal(tables.lux_residents[0].role,'Строитель');
await send(null,'act:a:archive:app1');await confirm();assert(tables.lux_applications[0].archived_at);
await send(null,'act:a:delete:app1');await send('/cancel');assert.equal(tables.lux_applications.length,1);
await send(null,'act:a:delete:app1');await confirm();assert.equal(tables.lux_applications.length,0);
await send(null,'new:n');await send('Весна 🌷');await send('Новости');await send('Текст 🎉');await confirm();
assert.equal(tables.lux_news[0].content,'Текст 🎉');assert.equal(tables.lux_news[0].published,false);
const nid=tables.lux_news[0].id;
await send(null,'act:n:toggle:'+nid);await confirm();assert.equal(tables.lux_news[0].published,true);
await send(null,'edit:n:'+nid+':title');await send('Мой заголовок');
tables.lux_news[0].title='Изменено на сайте';
await confirm();assert.equal(tables.lux_news[0].title,'Изменено на сайте');
assert(messages.at(-1).text.includes('изменилась'));
await send(null,'new:s');await send('ВК');await send('javascript:alert(1)');
assert.equal(state().step,1);
await send('https://vk.ru/luxanmine');await send('-');await confirm();
assert.equal(tables.lux_social_links[0].url,'https://vk.ru/luxanmine');
const old=update;const before=messages.length;await send('/menu',null,true,old);
assert.equal(messages.length,before);
await send('/today');
assert(messages.at(-1).text.includes('ПУЛЬС LUX'));
assert(messages.at(-1).text.includes('Ждут решения · 0'));
await send('/weather Москва');
assert(messages.at(-1).text.includes('несколько'));
const weatherToken=state().token;
await send(null,'weather-city:'+weatherToken+':0');
assert(messages.at(-1).text.includes('ПОГОДА · Москва'));
assert(messages.at(-1).text.includes('Ветер · 4 м/с'));
assert(messages.at(-1).text.includes('Дождь · 8 °C'));
await send('/menu');
await send(null,'weather-city:'+weatherToken+':0');
assert(messages.at(-1).text.includes('устарел'));
await send('/weather Unknown');
assert(messages.at(-1).text.includes('не найден'));
await send('/weather Fail');
assert(messages.at(-1).text.includes('недоступен'));
await send('/weather');await send('Москва');
assert(messages.at(-1).text.includes('несколько'));
console.log('PASS weather search, selection, units, unavailable service, unknown city, stale button');
console.log('PASS owner-only, confirmation, duplicate updates, applicants, passports, news emojis, publication, stale edit, links, cancellation');
