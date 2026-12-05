LUX — обновлённый пакет сайта для GitHub Pages

Основные файлы корня:
- index.html — главная страница, форма вступления и форма вакансий.
- style.css — оформление и адаптивное мобильное меню.
- app.js — мобильная навигация, каталог жителей, форма вступления и LUX AI.
- lux-vacancy.js — отправка заявок на вакансии.
- lux-news.js — загрузка новостей.
- admin.html / admin.js — вход и панель администрации.
- supabase-config.js — публичные параметры Supabase (URL и publishable/anon key).

Публикация:
1. Загрузить содержимое папки lux-main в корень репозитория GitHub Pages.
2. Сохранить структуру и имена файлов без суффиксов «2».
3. Проверить, что supabase-config.js содержит URL проекта и публичный anon/publishable key.
4. Адрес админки: /admin.html (если файлы лежат в корне сайта).

Заявки:
- вступление: lux_applications.application_type = 'join';
- вакансии: lux_applications.application_type = 'vacancy';
- обе формы создают заявки со статусом 'pending';
- профиль в lux_residents создаётся из админ-панели после одобрения заявки.

Важно по Supabase:
- RLS должен быть включён.
- Должна существовать INSERT policy для anon/authenticated на lux_applications, разрешающая application_type join/vacancy и валидный minecraft_nickname.
- Администраторам нужны SELECT/UPDATE на lux_applications и SELECT/INSERT/UPDATE на lux_residents согласно вашей admin-функции/политике.
- Не добавляйте service_role key в клиентские файлы и не отключайте RLS.

Перед публикацией проверьте отправку обеих форм и действия администратора в тестовой заявке.
