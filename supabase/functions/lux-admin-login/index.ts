
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const attempts = new Map<string, { count: number; since: number }>();

function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);

  if (x.length !== y.length) return false;

  let difference = 0;
  for (let i = 0; i < x.length; i++) {
    difference |= x[i] ^ y[i];
  }

  return difference === 0;
}

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return reply({ error: "Метод не поддерживается." }, 405);
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  const now = Date.now();
  const record = attempts.get(ip);

  if (record && now - record.since < 15 * 60 * 1000 && record.count >= 6) {
    return reply({ error: "Слишком много попыток. Попробуй позже." }, 429);
  }

  if (!record || now - record.since >= 15 * 60 * 1000) {
    attempts.set(ip, { count: 0, since: now });
  }

  try {
    const body = await req.json();
    const code = typeof body.code === "string" ? body.code : "";

    const expectedCode = Deno.env.get("LUX_ADMIN_CODE");
    const email = Deno.env.get("LUX_ADMIN_EMAIL");
    const password = Deno.env.get("LUX_ADMIN_PASSWORD");
    const url = Deno.env.get("SUPABASE_URL");

    let publishableKey = Deno.env.get("SUPABASE_ANON_KEY")
      || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

    const keysJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (!publishableKey && keysJson) {
      publishableKey = JSON.parse(keysJson).default;
    }

    if (!expectedCode || !email || !password || !url || !publishableKey) {
      return reply({ error: "Сервер входа не настроен." }, 500);
    }

    if (!code || !sameSecret(code, expectedCode)) {
      const current = attempts.get(ip)!;
      current.count++;
      return reply({ error: "Неверный секретный код." }, 401);
    }

    const supabase = createClient(url, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data.session) {
      return reply({ error: "Не удалось создать сессию администратора." }, 401);
    }

    attempts.delete(ip);

    return reply({
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token
      }
    });

  } catch {
    return reply({ error: "Ошибка обработки запроса." }, 400);
  }
});
