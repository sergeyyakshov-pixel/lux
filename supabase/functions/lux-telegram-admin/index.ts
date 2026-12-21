type Row = Record<string, any>;
type State = { last?: number; expires?: number; mode?: string; entity?: string; id?: string;
  field?: string; draft?: Row; original?: Row; action?: string; token?: string; step?: number; fields?: string[]; cities?: Row[] };
const configs: Record<string, { table: string; title: string; label: string; fields: Record<string, [string, number]> }> = {
  a: {table:"lux_applications",title:"Заявки",label:"minecraft_nickname",fields:{}},
  r: {table:"lux_residents",title:"Жители",label:"nickname",fields:{
    nickname:["Minecraft-ник",64],role:["Должность",100],description:["Описание",2000],
    avatar_url:["Ссылка на аватар",1000],telegram:["Telegram",200],discord:["Discord",200],vk:["ВКонтакте",500]}},
  n: {table:"lux_news",title:"Новости",label:"title",fields:{
    title:["Заголовок",160],content:["Текст новости",3500],category:["Категория",40],image_url:["Ссылка на изображение",1000]}},
  s: {table:"lux_social_links",title:"Ссылки",label:"name",fields:{
    name:["Название",100],url:["Адрес ссылки",1000],description:["Описание",300],sort_order:["Порядок сортировки",10],icon:["Иконка или смайлик",40]}}
};
const categories = ["Новости","Инфраструктура","Мини-игры"];
const button = (text: string, data: string) => ({text,callback_data:data});
const back = [button("Главное меню","home")];
const clip = (value: any, length = 500) => String(value ?? "—").slice(0,length);
const now = () => new Date().toISOString();
class VisibleError extends Error {}

export function createHandler(env = (name: string) => Deno.env.get(name), network = fetch) {
  const appUrl = "https://sergeyyakshov-pixel.github.io/lux/admin-mini.html";
  const token = env("LUX_TELEGRAM_BOT_TOKEN") || "";
  const owner = env("LUX_TELEGRAM_CHAT_ID") || "";
  const secret = env("LUX_WEBHOOK_SECRET") || "";
  const base = env("SUPABASE_URL") || "";
  const key = env("SUPABASE_SERVICE_ROLE_KEY") ||
    JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default || "";

  async function telegram(method: string, body: Row) {
    const response = await network("https://api.telegram.org/bot" + token + "/" + method, {
      method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),
      signal:AbortSignal.timeout(10000)
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error("Telegram request failed");
    return data.result;
  }
  async function database(table: string, query: Row = {}, method = "GET", data?: Row) {
    const params = new URLSearchParams(query);
    const response = await network(base + "/rest/v1/" + table + "?" + params, {
      method,headers:{apikey:key,Authorization:"Bearer " + key,"content-type":"application/json",
        Prefer:method === "POST" && table === "lux_telegram_admin_state"
          ? "resolution=merge-duplicates,return=representation" : "return=representation"},
      body:data ? JSON.stringify(data) : undefined,signal:AbortSignal.timeout(10000)
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.code === "23505") throw new VisibleError("Такая запись уже существует. Обнови список.");
      throw new Error("Database request failed");
    }
    return result;
  }
  const say = (text: string, rows: any[][] = [back]) =>
    telegram("sendMessage",{chat_id:owner,text:text.slice(0,4000),reply_markup:{inline_keyboard:rows}});
  const load = async (e: string, id: string) => {
    if (!configs[e] || !/^[a-zA-Z0-9-]{1,40}$/.test(id)) throw new VisibleError("Запись не найдена.");
    const rows = await database(configs[e].table,{id:"eq." + id,select:"*",limit:"1"});
    if (!rows[0]) throw new VisibleError("Запись удалена. Обнови список.");
    return rows[0];
  };
  const save = (state: State) => database("lux_telegram_admin_state",{on_conflict:"chat_id"},"POST",
    {chat_id:owner,state,updated_at:now()});
  async function weatherRequest(url: string) {
    try {
      const response = await network(url,{signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error("Weather unavailable");
      return await response.json();
    } catch {
      throw new VisibleError("Сервис погоды сейчас недоступен. Попробуй ещё раз чуть позже.");
    }
  }

  async function weatherSearch(city: string, state: State) {
    if (city.length < 2 || city.length > 100) {
      throw new VisibleError("Напиши название города длиной от 2 до 100 символов.");
    }
    const query = new URLSearchParams({name:city,count:"5",language:"ru",format:"json"});
    const response = await weatherRequest("https://geocoding-api.open-meteo.com/v1/search?" + query);
    const cities = (response.results || []).filter((item: Row) =>
      typeof item.name === "string" && Number.isFinite(item.latitude) && Number.isFinite(item.longitude) &&
      Math.abs(item.latitude)<=90 && Math.abs(item.longitude)<=180
    ).map((item: Row) => ({
      name:item.name,latitude:item.latitude,longitude:item.longitude,
      admin1:item.admin1 || "",country:item.country || ""
    }));
    if (!cities.length) {
      await say("Город не найден. Проверь название или отправь его латиницей.",[
        [button("Другой город","weather")],back
      ]);
      return;
    }
    const weatherState: State = {
      last:state.last,mode:"weather-choice",cities,
      token:crypto.randomUUID().slice(0,12),expires:Date.now()+15*60000
    };
    await save(weatherState);
    if (cities.length === 1) {
      await weather(cities[0],weatherState,0);
      return;
    }
    await say("Нашёл несколько вариантов. Выбери город.",[
      ...cities.map((item: Row,index: number) => [
        button(clip([item.name,item.admin1,item.country].filter(Boolean).join(" · "),100),
          "weather-city:" + weatherState.token + ":" + index)
      ]),[button("Другой город","weather")],back
    ]);
  }

  async function weather(city: Row, state: State, index: number) {
    const query = new URLSearchParams({
      latitude:String(city.latitude),longitude:String(city.longitude),
      current:"temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
      daily:"temperature_2m_max,temperature_2m_min,precipitation_probability_max",
      forecast_days:"1",timezone:"auto",wind_speed_unit:"ms"
    });
    const data = await weatherRequest("https://api.open-meteo.com/v1/forecast?" + query);
    const current = data.current;
    if (!current || !Number.isFinite(current.temperature_2m)) {
      throw new VisibleError("Для этого города пока нет данных. Попробуй другой.");
    }
    const code = current.weather_code;
    let description = "Переменная погода";
    if (code===0) description="Ясно";
    else if (code===1) description="Преимущественно ясно";
    else if (code===2) description="Переменная облачность";
    else if (code===3) description="Пасмурно";
    else if ([45,48].includes(code)) description="Туман";
    else if ([51,53,55].includes(code)) description="Морось";
    else if ([56,57,66,67].includes(code)) description="Переохлаждённые осадки";
    else if ([61,63,65,80,81,82].includes(code)) description="Дождь";
    else if ([71,73,75,77,85,86].includes(code)) description="Снег";
    else if ([95,96,99].includes(code)) description="Гроза";
    const number = (value: any, suffix: string) =>
      Number.isFinite(value) ? Math.round(value) + suffix : "нет данных";
    const day = data.daily || {};
    await say("ПОГОДА · " + clip(city.name,100) +
      "\n" + [city.admin1,city.country].filter(Boolean).join(" · ") +
      "\n\n" + description + " · " + number(current.temperature_2m," °C") +
      "\nОщущается как " + number(current.apparent_temperature," °C") +
      "\nВетер · " + number(current.wind_speed_10m," м/с") +
      "\nВлажность · " + number(current.relative_humidity_2m,"%") +
      "\nОсадки за час · " + (Number.isFinite(current.precipitation) ? current.precipitation + " мм" : "нет данных") +
      "\n\nСегодня от " + number(day.temperature_2m_min?.[0]," °C") + " до " + number(day.temperature_2m_max?.[0]," °C") +
      "\nВероятность осадков · " + number(day.precipitation_probability_max?.[0],"%") +
      "\n\nВремя данных в городе · " + clip(current.time?.replace("T"," "),30) +
      "\nИсточник · Open-Meteo",[
        [button("Обновить","weather-city:" + state.token + ":" + index),button("Другой город","weather")],
        [{text:"Данные Open-Meteo",url:"https://open-meteo.com/"}],back
      ]);
  }

  async function count(table: string, query: Row = {}) {
    const params = new URLSearchParams({select:"id",...query});
    const response = await network(base + "/rest/v1/" + table + "?" + params, {
      headers:{apikey:key,Authorization:"Bearer " + key,Prefer:"count=exact",Range:"0-0"},
      signal:AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Count unavailable");
    const total = response.headers.get("content-range")?.split("/")[1];
    if (!total || total === "*") throw new Error("Count missing");
    return Number(total);
  }
  async function pulse() {
    const [day,join,vacancy,residents,news] = await Promise.all([
      count("lux_applications",{created_at:"gte." + new Date(Date.now()-86400000).toISOString()}),
      count("lux_applications",{status:"eq.pending",application_type:"eq.join",archived_at:"is.null"}),
      count("lux_applications",{status:"eq.pending",application_type:"eq.vacancy",archived_at:"is.null"}),
      count("lux_residents",{is_active:"eq.true"}),
      count("lux_news",{published:"eq.true",is_archived:"not.is.true",archived_at:"is.null"})
    ]);
    await say("ПУЛЬС LUX\n\nЗа последние 24 часа · " + day + " новых заявок" +
      "\nЖдут решения · " + (join+vacancy) + "\nВступление · " + join + " / Вакансии · " + vacancy +
      "\n\nАктивных жителей · " + residents + "\nОпубликованных новостей · " + news +
      "\n\n" + (join+vacancy ? "Есть заявки, которым нужно твоё решение." : "Все заявки рассмотрены. Можно выдохнуть."),[
        [button("Открыть вступление","list:a:join:0"),button("Открыть вакансии","list:a:vacancy:0")],
        [button("Обновить сводку","pulse")],back
      ]);
  }
  async function menu() {
    const total = await count("lux_applications",{status:"eq.pending",archived_at:"is.null"});
    await say("LUX ADMIN\nНовые заявки · " + total + "\nВыбери раздел.",[
      [{text:"Открыть панель LUX",web_app:{url:appUrl}}],
      [button("Вступление","list:a:join:0"),button("Вакансии","list:a:vacancy:0")],
      [button("Все заявки","list:a:all:0"),button("Архив заявок","list:a:archive:0")],
      [button("Жители","list:r:all:0"),button("Новости","list:n:all:0")],
      [button("Ссылки","list:s:all:0"),button("Поиск","search")],
      [{text:"Админка на сайте",url:"https://sergeyyakshov-pixel.github.io/lux/admin.html"}],
      [button("Пульс LUX","pulse"),button("Погода","weather")],
      [button("Помощь","help")]
    ]);
  }
  async function list(e: string, filter: string, pageText: string, search?: string) {
    const config = configs[e];
    if (!config) throw new VisibleError("Раздел не найден.");
    const page = Math.max(0,Math.min(10000,Number(pageText) || 0));
    const query: Row = {select:"*",order:e === "s" ? "sort_order.asc,id.asc" : "created_at.desc,id.desc",
      limit:"7",offset:String(page * 6)};
    if (e === "a") {
      query.archived_at = filter === "archive" ? "not.is.null" : "is.null";
      if (filter === "join" || filter === "vacancy") {
        query.application_type = "eq." + filter;
        query.status = "eq.pending";
      }
    }
    if (search) query[config.label] = "ilike.*" + search.replace(/[%*_,().]/g,"") + "*";
    const records = await database(config.table,query);
    const rows = records.slice(0,6).map((r: Row) => [
      button(clip(r[config.label],44) + (e === "a" ? " · " + r.status : ""), "view:" + e + ":" + r.id)
    ]);
    if (!search) {
      const nav = [];
      if (page) nav.push(button("Назад","list:" + e + ":" + filter + ":" + (page-1)));
      if (records.length > 6) nav.push(button("Далее","list:" + e + ":" + filter + ":" + (page+1)));
      if (nav.length) rows.push(nav);
    }
    if (e !== "a") rows.push([button("Добавить","new:" + e)]);
    rows.push(back);
    await say(config.title + (search ? " · Поиск" : " · Страница " + (page+1)) +
      (records.length ? "\nВыбери запись." : "\nЗаписей пока нет."),rows);
  }
  async function view(e: string, id: string) {
    const r = await load(e,id);
    const rows = [];
    let text = configs[e].title + "\n";
    if (e === "a") {
      text += "Игрок: " + clip(r.minecraft_nickname) + "\nТип: " + (r.application_type === "join" ? "Вступление" : "Вакансия") +
        "\nДолжность: " + clip(r.position) + "\nСтатус: " + clip(r.status) +
        "\nКонтакт: " + clip(r.telegram) + "\nДата: " + clip(r.created_at) +
        "\nСообщение: " + clip(r.message,1800) + "\nКомментарий: " + clip(r.admin_comment,500);
      if (r.archived_at) {
        rows.push([button("Восстановить","act:a:restore:" + id),button("Удалить","act:a:delete:" + id)]);
      } else {
        if (r.status === "pending") rows.push([button("Одобрить","act:a:approve:" + id),button("Отклонить","act:a:reject:" + id)]);
        if (r.status === "approved" && r.application_type === "join") rows.push([button("Создать паспорт","resident:" + id)]);
        rows.push([button("В архив","act:a:archive:" + id)]);
      }
    } else {
      for (const [field,[label]] of Object.entries(configs[e].fields)) {
        text += label + ": " + clip(r[field],field === "content" ? 1800 : 300) + "\n";
        rows.push([button("Изменить · " + label,"edit:" + e + ":" + id + ":" + field)]);
      }
      const active = e === "n" ? r.published : r.is_active;
      text += "\n" + (active ? "Опубликовано / активно" : "Скрыто / неактивно");
      rows.push([button(active ? "Скрыть" : "Показать","act:" + e + ":toggle:" + id)]);
      rows.push([button("Удалить","act:" + e + ":delete:" + id)]);
    }
    rows.push(back);
    await say(text,rows);
  }
  async function confirm(state: State, text: string) {
    state.mode = "confirm";
    state.token = crypto.randomUUID().slice(0,12);
    state.expires = Date.now() + 15*60000;
    await save(state);
    await say(text + "\n\nПодтвердить изменение?",[
      [button("Подтвердить","confirm:" + state.token),button("Отмена","cancel")],back
    ]);
  }
  function validate(e: string, field: string, text: string) {
    const spec = configs[e]?.fields[field];
    if (!spec || text.length > spec[1]) throw new VisibleError("Слишком длинное значение. Максимум " + (spec?.[1] || 0) + " символов.");
    if (text === "-" && !["nickname","title","content","name","url","category"].includes(field)) return null;
    if (!text.trim()) throw new VisibleError("Введи непустое значение.");
    if (field === "category" && !categories.includes(text)) throw new VisibleError("Выбери категорию: " + categories.join(", "));
    if (["url","avatar_url","image_url"].includes(field)) {
      let url;
      try { url = new URL(text); } catch { throw new VisibleError("Нужна полная ссылка, начинающаяся с https://"); }
      if (!["http:","https:"].includes(url.protocol)) throw new VisibleError("Ссылка должна начинаться с http:// или https://");
    }
    if (field === "sort_order") {
      if (!/^-?\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Math.abs(Number(text)) > 2147483647) {
        throw new VisibleError("Введи целое число.");
      }
      return Number(text);
    }
    return text;
  }
  async function apply(state: State) {
    const e = state.entity!;
    const original = state.original;
    const draft = state.draft!;
    let result;
    if (state.action === "create") {
      result = await database(configs[e].table,{},"POST",draft);
    } else {
      const updated = await database("rpc/lux_telegram_update",{},"POST",{
        p_entity:e,p_id:state.id,p_original:original,p_patch:draft || {},
        p_delete:state.action === "delete"
      });
      result = updated ? [updated] : [];
      if (!result.length) throw new VisibleError("Запись уже изменилась. Открой её заново и повтори действие.");
    }
    return result[0];
  }

  return async (request: Request) => {
    if (request.method !== "POST") return new Response(null,{status:405});
    if (!token || !owner || !secret || !base || !key) return new Response("Configuration missing",{status:503});
    // Owner setup endpoint. The token stays inside the function environment.
    if (request.headers.get("x-lux-secret") === secret) {
      const setup = await request.json().catch(() => null);
      if (setup?.action === "pulse") {
        try { await pulse(); return new Response("Sent"); }
        catch { return new Response("Pulse unavailable",{status:502}); }
      }
      if (setup?.action === "mini-status") {
        try {
          const encoder=new TextEncoder();
          const seed=await crypto.subtle.importKey("raw",encoder.encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
          const derived=await crypto.subtle.sign("HMAC",seed,encoder.encode(token));
          const signingKey=await crypto.subtle.importKey("raw",derived,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
          const params=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:Number(owner),first_name:"LUX"})});
          const check=[...params.entries()].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+"="+v).join("\n");
          const signature=new Uint8Array(await crypto.subtle.sign("HMAC",signingKey,encoder.encode(check)));
          params.set("hash",[...signature].map(v=>v.toString(16).padStart(2,"0")).join(""));
          const response=await network(base+"/functions/v1/lux-telegram-mini",{
            method:"POST",headers:{"content-type":"application/json","x-telegram-init-data":params.toString()},
            body:JSON.stringify({action:"overview"}),signal:AbortSignal.timeout(20000)
          });
          return Response.json({api_status:response.status,ok:response.ok});
        } catch { return new Response("Mini App check failed",{status:502}); }
      }
      if (setup?.action === "status") {
        try {
          const info = await telegram("getWebhookInfo",{});
          const bot = await telegram("getMe",{});
          return Response.json({username:bot.username,url:info.url,
            pending:info.pending_update_count,last_error:info.last_error_message || null});
        } catch { return new Response("Status unavailable",{status:502}); }
      }
      if (setup?.action !== "setup") return new Response(null,{status:400});
      try {
        await telegram("setWebhook",{
          url:base + "/functions/v1/lux-telegram-admin",secret_token:secret,
          allowed_updates:["message","callback_query"],max_connections:1,drop_pending_updates:false
        });
        await telegram("setMyCommands",{commands:[
          {command:"menu",description:"Открыть админку LUX"},
          {command:"cancel",description:"Отменить ввод"},
          {command:"today",description:"Пульс LUX — сводка за сутки"},
          {command:"weather",description:"Погода — /weather Москва"},
          {command:"help",description:"Помощь"}]});
        await telegram("setChatMenuButton",{chat_id:owner,menu_button:{type:"web_app",text:"Панель LUX",web_app:{url:appUrl}}});
        await menu();
        return new Response("Ready");
      } catch { return new Response("Setup failed",{status:502}); }
    }
    if (request.headers.get("x-telegram-bot-api-secret-token") !== secret) return new Response(null,{status:403});
    const update = await request.json().catch(() => null);
    if (!Number.isSafeInteger(update?.update_id)) return new Response(null,{status:400});
    const callback = update.callback_query;
    const message = callback?.message || update.message;
    const sender = callback?.from || message?.from;
    if (message?.chat?.type !== "private" || String(message.chat.id) !== owner ||
      String(sender?.id) !== owner || sender?.is_bot) return new Response(null,{status:204});
    let state: State = {};
    try {
      const owners = await database("lux_admins",{select:"user_id",role:"eq.owner",limit:"2"});
      if (owners.length !== 1) throw new VisibleError("Нужно проверить владельца в настройках LUX.");
      const saved = await database("lux_telegram_admin_state",{chat_id:"eq." + owner,select:"*",limit:"1"});
      state = saved[0]?.state || {};
      if ((state.last ?? -1) >= update.update_id &&
        Date.parse(saved[0]?.updated_at || "") > Date.now() - 86400000) return new Response(null,{status:204});
      // Claim this update before acting. Telegram delivers this webhook serially.
      state.last = update.update_id;
      await save(state);
      if (callback) await telegram("answerCallbackQuery",{callback_query_id:callback.id}).catch(() => {});
      const data = callback?.data || "";
      const text = update.message?.text?.trim() || "";
      if (text.startsWith("/start") || text === "/menu" || data === "home" || text === "/cancel" || data === "cancel") {
        state = {last:state.last};
        await save(state);
        await menu();
      } else if (/^\/weather(?:@\w+)?(?:\s|$)/.test(text) || data === "weather") {
        state = {last:state.last,mode:"weather",expires:Date.now()+15*60000};
        await save(state);
        const city = text.replace(/^\/weather(?:@\w+)?\s*/,"").trim();
        if (city) await weatherSearch(city,state);
        else await say("В каком городе посмотреть погоду?\nОтправь название, например: Москва.");
      } else if (data.startsWith("weather-city:")) {
        const [,token,indexText] = data.split(":");
        const index = Number(indexText);
        if (state.mode !== "weather-choice" || state.token !== token ||
          (state.expires || 0)<Date.now() || !Number.isInteger(index) || !state.cities?.[index]) {
          throw new VisibleError("Выбор города устарел. Открой /weather заново.");
        }
        await weather(state.cities[index],state,index);
      } else if (text && state.mode === "weather" && (state.expires || 0)>=Date.now()) {
        await weatherSearch(text,state);
      } else if (text === "/today" || data === "pulse") {
        await pulse();
      } else if (text === "/help" || data === "help") {
        await say("LUX ADMIN\n/menu — главное меню\n/today — Пульс LUX, сводка за сутки\n/weather Москва — погода в городе\n/cancel — отменить ввод\n\nЗаявки: просмотр, одобрение с комментарием, отказ с причиной, архив и удаление из архива.\nЖители: создание и редактирование паспорта, активность.\nНовости: черновики, текст со смайликами, публикация.\nСсылки: создание, редактирование и видимость.\n\nЛюбое изменение требует подтверждения. Ввод действует 15 минут. Для очистки необязательного поля отправь минус (-).");
      } else if (data.startsWith("confirm:")) {
        if (state.mode !== "confirm" || data !== "confirm:" + state.token || (state.expires || 0) < Date.now()) {
          throw new VisibleError("Подтверждение устарело. Открой запись заново.");
        }
        const result = await apply(state);
        const entity = state.entity!;
        const deleted = state.action === "delete";
        state = {last:state.last};
        await save(state);
        await say("Готово. Изменения сохранены.",[back]);
        if (!deleted && result) await view(entity,String(result.id));
      } else if (data.startsWith("list:")) {
        const [,e,filter,page] = data.split(":");
        await list(e,filter,page);
      } else if (data.startsWith("view:")) {
        const [,e,id] = data.split(":");
        await view(e,id);
      } else if (data === "search") {
        state = {last:state.last,mode:"search",expires:Date.now()+15*60000};
        await save(state);
        await say("Отправь ник игрока или часть заголовка новости / названия ссылки.");
      } else if (data.startsWith("new:") || data.startsWith("resident:")) {
        const e = data.startsWith("resident:") ? "r" : data.split(":")[1];
        if (!["r","n","s"].includes(e)) throw new VisibleError("Раздел не найден.");
        const draft: Row = e === "r" ? {id:crypto.randomUUID(),is_active:true,role:"Житель"} :
          e === "n" ? {id:crypto.randomUUID(),published:false,is_archived:false} :
          {id:-parseInt(crypto.randomUUID().replaceAll("-","").slice(0,12),16)-1,is_active:true,sort_order:0,icon:"link"};
        if (data.startsWith("resident:")) {
          const app = await load("a",data.split(":")[1]);
          if (app.status !== "approved" || app.application_type !== "join" || app.archived_at) {
            throw new VisibleError("Паспорт можно создать из одобренной активной заявки на вступление.");
          }
          draft.nickname=app.minecraft_nickname;
          draft.description=app.message;
          draft.telegram=app.telegram;
          await confirm({last:state.last,entity:e,action:"create",draft},"Создать паспорт игрока " + clip(draft.nickname) + "?");
        } else {
          const fields = e === "r" ? ["nickname","role","description"] : e === "n" ? ["title","category","content"] : ["name","url","description"];
          state = {last:state.last,entity:e,mode:"create",draft,fields,step:0,expires:Date.now()+15*60000};
          await save(state);
          await say("Новая запись · " + configs[e].fields[fields[0]][0] + "\nОтправь значение сообщением.");
        }
      } else if (data.startsWith("edit:")) {
        const [,e,id,field] = data.split(":");
        if (!configs[e]?.fields[field]) throw new VisibleError("Поле не найдено.");
        const original = await load(e,id);
        state = {last:state.last,entity:e,id,field,original,mode:"edit",expires:Date.now()+15*60000};
        await save(state);
        await say(configs[e].fields[field][0] + "\nСейчас: " + clip(original[field],1200) + "\n\nОтправь новое значение.");
      } else if (data.startsWith("act:")) {
        const [,e,action,id] = data.split(":");
        const original = await load(e,id);
        const draft: Row = {};
        if (e === "a") {
          if (action === "approve" || action === "reject") {
            if (original.status !== "pending" || original.archived_at) throw new VisibleError("Заявка уже рассмотрена или в архиве.");
            state = {last:state.last,entity:e,id,original,action:"update",mode:"review",
              draft:{status:action === "approve" ? "approved" : "rejected",reviewed_by:owners[0].user_id,reviewed_at:now()},
              expires:Date.now()+15*60000};
            await save(state);
            await say(action === "reject" ? "Напиши причину отказа." : "Комментарий к одобрению? Отправь минус (-), чтобы пропустить.");
            return new Response(null,{status:204});
          }
          if (action === "archive") draft.archived_at=now();
          else if (action === "restore") draft.archived_at=null;
          else if (action !== "delete" || !original.archived_at) throw new VisibleError("Сначала перенеси заявку в архив.");
        } else if (action === "toggle") {
          if (e === "n") {
            draft.published=!original.published;
            if (draft.published) {draft.is_archived=false;draft.archived_at=null;}
          } else draft.is_active=!original.is_active;
        } else if (action !== "delete") throw new VisibleError("Действие не найдено.");
        await confirm({last:state.last,entity:e,id,original,action:action === "delete" ? "delete" : "update",draft},
          (action === "delete" ? "Удалить навсегда" : "Изменить") + " · " + clip(original[configs[e].label]) + "?");
      } else if (text && state.mode && (state.expires || 0) >= Date.now()) {
        const e = state.entity!;
        if (state.mode === "search") {
          for (const kind of ["a","r","n","s"]) await list(kind,"all","0",text.slice(0,80));
          state={last:state.last};await save(state);
        } else if (state.mode === "review") {
          if (text.length > 2000 || (text === "-" && state.draft?.status === "rejected")) throw new VisibleError("Укажи причину до 2000 символов.");
          state.draft!.admin_comment=text === "-" ? null : text;
          await confirm(state,"Заявка · " + clip(state.original?.minecraft_nickname) + "\nСтатус: " + state.draft!.status + "\nКомментарий: " + clip(state.draft!.admin_comment,1000));
        } else if (state.mode === "edit") {
          state.draft={[state.field!]:validate(e,state.field!,text)};
          state.action="update";
          await confirm(state,"Сохранить поле «" + configs[e].fields[state.field!][0] + "»?\n" + clip(text,1200));
        } else if (state.mode === "create") {
          const field=state.fields![state.step!];
          state.draft![field]=validate(e,field,text);
          state.step!++;
          if (state.step! < state.fields!.length) {
            await save(state);
            await say(configs[e].fields[state.fields![state.step!]][0] +
              (state.fields![state.step!] === "category" ? "\n" + categories.join(" / ") : "") + "\nОтправь значение сообщением.");
          } else {
            state.action="create";
            await confirm(state,"Создать запись?\n" + Object.entries(state.draft!).filter(([k])=>configs[e].fields[k])
              .map(([k,v])=>configs[e].fields[k][0]+": "+clip(v,800)).join("\n"));
          }
        } else await say("Нажми «Подтвердить» или «Отмена» под последним запросом.");
      } else await say("Открой /menu, чтобы выбрать действие. Если ввод истёк, начни его заново.");
      return new Response(null,{status:204});
    } catch (error) {
      // Neither database responses nor Telegram URLs are written to logs.
      await say(error instanceof VisibleError ? error.message :
        "Не удалось выполнить действие. Проверь запись через /menu и повтори при необходимости.").catch(() => {});
      return new Response(null,{status:204});
    }
  };
}
Deno.serve(createHandler());
