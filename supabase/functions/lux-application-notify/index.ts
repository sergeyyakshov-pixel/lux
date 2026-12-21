Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const secret = Deno.env.get("LUX_WEBHOOK_SECRET");
  const token = Deno.env.get("LUX_TELEGRAM_BOT_TOKEN");
  const chat = Deno.env.get("LUX_TELEGRAM_CHAT_ID");
  if (!secret || !token || !chat) return new Response("Configuration missing", { status: 503 });
  if (request.headers.get("x-lux-secret") !== secret) return new Response(null, { status: 403 });

  const event = await request.json().catch(() => null);
  if (!event || typeof event !== "object") return new Response(null, { status: 400 });
  if (event.type !== "INSERT" || event.schema !== "public" || event.table !== "lux_applications") {
    return new Response(null, { status: 204 });
  }
  const kind = event.record?.application_type;
  if (kind !== "join" && kind !== "vacancy") return new Response(null, { status: 204 });
  const title = kind === "join" ? "LUX · Новая заявка на вступление" : "LUX · Новая заявка на вакансию";
  const record = event.record;
  const field = (value: unknown) =>
    typeof value === "string" ? value.replace(/[\r\n\t]/g, " ").trim().slice(0, 120) : "";
  const lines = [title, "Игрок: " + (field(record.minecraft_nickname) || "Не указан")];
  if (kind === "vacancy") lines.push("Вакансия: " + (field(record.position) || "Не указана"));
  const text = lines.join("\n");
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chat, text,
        reply_markup: { inline_keyboard: [
          ...(typeof record.id === "string" && /^[0-9a-f-]{36}$/.test(record.id) ? [[{text:"Рассмотреть в Telegram",callback_data:"view:a:" + record.id}]] : []),
          [{
          text: "Открыть админку", url: "https://sergeyyakshov-pixel.github.io/lux/admin.html"
        }]] }
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (response.ok && (await response.json()).ok) return new Response(null, { status: 204 });
  } catch {
    // Network errors may include the bot URL. Keep credentials out of logs.
  }
  return new Response("Telegram delivery failed", { status: 502 });
});
