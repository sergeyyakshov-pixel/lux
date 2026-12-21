# Уведомления о заявках в Telegram

1. В Telegram открой официального [@BotFather](https://t.me/BotFather), отправь `/newbot` и создай бота. Открой личный чат с созданным ботом и нажми **Старт**. Включи уведомления для этого чата на телефоне.
2. В Supabase → **Edge Functions → Secrets** сохрани три значения. `LUX_TELEGRAM_BOT_TOKEN` — токен от BotFather. `LUX_TELEGRAM_CHAT_ID` — числовой ID твоего личного чата с ботом. В личном чате он совпадает с твоим числовым Telegram ID. `LUX_WEBHOOK_SECRET` — новая случайная строка из менеджера паролей (32 символа или больше). Вводи эти значения только в настройки своего проекта.
3. В **Edge Functions** создай функцию `lux-application-notify`, вставь в её `index.ts` код из [файла функции](../supabase/functions/lux-application-notify/index.ts) и нажми **Deploy**. Для этой функции отключи **Verify JWT**. Запрос проверяется по отдельному секрету в заголовке.
4. В **Database → Webhooks** включи вебхуки и создай один webhook для таблицы `public.lux_applications`. Выбери только **Insert**. Тип **HTTP Request**, метод **POST**, URL скопируй из карточки развёрнутой функции. Выставь timeout **10000 ms**. Укажи заголовки `Content-Type: application/json` и `x-lux-secret` со значением из `LUX_WEBHOOK_SECRET`. Сохрани.
5. Отправь тестовую заявку через форму LUX. В Telegram должно прийти сообщение с типом заявки и кнопкой **Открыть админку**. Личные контакты и текст анкеты остаются в базе.

Если нужен ID чата, после нажатия «Старт» можно вызвать метод Telegram Bot API `getUpdates` на своём компьютере. Пример для Python 3 (токен вводится скрыто):
```python
import getpass
import json
import urllib.request

token = getpass.getpass("Токен нового бота: ")
with urllib.request.urlopen(f"https://api.telegram.org/bot{token}/getUpdates") as response:
    for update in json.load(response)["result"]:
        chat = update.get("message", {}).get("chat", {})
        if chat.get("type") == "private":
            print(chat.get("first_name"), chat["id"])
```

Если сообщение не пришло, проверь вызовы функции в **Edge Functions → Invocations**. Код 403 означает, что нужно сверить заголовок вебхука, 503 — проверить три секрета, 502 — проверить токен, ID и запуск чата с ботом. Заявка сохраняется, даже когда Telegram недоступен. Автоматический повтор недоставленных сообщений в этой версии не предусмотрен.
