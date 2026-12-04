
(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const form = $('loginForm');
  const status = $('status');

  if (!form || !status) {
    console.error('LUX: loginForm или status не найдены');
    return;
  }

  const URL = window.LUX_SUPABASE_URL;
  const KEY = window.LUX_SUPABASE_ANON_KEY;

  const db = URL && KEY && window.supabase?.createClient
    ? window.supabase.createClient(URL, KEY)
    : null;

  const CATEGORIES = [
    'Новости',
    'Инфраструктура',
    'Мини-игры'
  ];

  const APPLICATION_TYPES = ['join', 'vacancy'];

  let admin = null;
  let adminUserId = null;
  let editingId = null;

  let newsCache = [];
  let applications = [];
  let residents = [];

  let newsFilter = 'all';
  let cityFilter = 'all';
  let vacancyFilter = 'all';

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);

  const date = value => value
    ? new Date(value).toLocaleString('ru-RU')
    : 'Не указана';

  function message(text, error = false) {
    status.textContent = text;
    status.style.color = error ? '#ff9aaa' : '#9bd0ff';
  }

  function requireAdmin() {
    if (!admin || !adminUserId || !db) {
      throw new Error('Нет доступа администратора.');
    }
  }

  function createPanel() {
    if ($('luxDashboard')) return;

    const panel = document.createElement('section');
    panel.id = 'luxDashboard';

    panel.innerHTML = `
      <style>
        #luxDashboard {
          max-width: 950px;
          margin: 30px auto;
          padding: 15px;
          color: #eef4ff;
          font-family: system-ui,sans-serif;
        }

        #luxDashboard .card {
          background: #101b30;
          border: 1px solid #b9d5ff35;
          border-radius: 18px;
          padding: 20px;
          margin-bottom: 18px;
        }

        #luxDashboard input:not([type=checkbox]),
        #luxDashboard textarea,
        #luxDashboard select {
          box-sizing: border-box;
          width: 100%;
          padding: 12px;
          margin: 7px 0 15px;
          border-radius: 10px;
          border: 1px solid #526b91;
          background: #080f1e;
          color: white;
          font: inherit;
        }

        #luxDashboard button {
          padding: 11px 15px;
          margin: 4px;
          border: 0;
          border-radius: 10px;
          font-weight: bold;
          cursor: pointer;
        }

        #luxDashboard button:disabled {
          opacity: .5;
          cursor: wait;
        }

        #luxDashboard .primary {
          background: linear-gradient(130deg,#f4f7fc,#a9b8ce);
          color: #101827;
        }

        #luxDashboard .secondary {
          background: #203653;
          color: white;
        }

        #luxDashboard .success {
          background: #24543f;
          color: white;
        }

        #luxDashboard .danger {
          background: #542c3a;
          color: white;
        }

        #luxDashboard .item {
          padding: 17px;
          margin: 12px 0;
          border: 1px solid #b9d5ff35;
          border-radius: 14px;
          background: #0b1528;
        }

        #luxDashboard .muted {
          color: #a9b8d0;
          font-size: 13px;
        }

        #luxDashboard .badge {
          display: inline-block;
          padding: 5px 10px;
          border-radius: 20px;
          background: #8bc5ff20;
          color: #b9d9ff;
          font-size: 12px;
        }

        #luxDashboard .toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          align-items: center;
        }

        #luxDashboard .item p {
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        #luxDashboard [hidden] {
          display: none !important;
        }

        @media(max-width:600px) {
          #luxDashboard {
            padding: 10px;
          }
        }
      </style>

      <div class="card">
        <h1>✦ LUX ADMIN</h1>
        <p id="luxAdminName"></p>
        <button class="secondary" id="luxLogout">Выйти</button>
      </div>

      <!-- НОВОСТИ -->

      <div class="card">
        <h2 id="formTitle">Создать публикацию 📰</h2>

        <form id="newsForm">
          <label>Заголовок</label>
          <input id="newsTitle" maxlength="160" required>

          <label>Категория</label>
          <select id="newsCategory">
            <option value="Новости">Новости</option>
            <option value="Инфраструктура">Инфраструктура</option>
            <option value="Мини-игры">Мини-игры</option>
          </select>

          <label>Текст</label>
          <textarea id="newsContent" rows="7"
            maxlength="10000" required></textarea>

          <label>
            <input id="newsPublished" type="checkbox">
            Опубликовать сразу
          </label>

          <button class="primary" id="saveNews">
            Сохранить
          </button>

          <button type="button" class="secondary"
            id="cancelEdit" hidden>
            Отмена
          </button>
        </form>
      </div>

      <div class="card">
        <h2>📰 Публикации</h2>

        <div class="toolbar" id="newsFilters">
          <button class="primary" data-filter="all">Все</button>
          <button class="secondary" data-filter="Новости">Новости</button>
          <button class="secondary" data-filter="Инфраструктура">
            Инфраструктура
          </button>
          <button class="secondary" data-filter="Мини-игры">
            Мини-игры
          </button>
          <button class="secondary" data-filter="draft">
            Черновики
          </button>
        </div>

        <div id="newsList">Загрузка...</div>
      </div>

      <!-- ЗАЯВКИ В ГОРОД -->

      <div class="card">
        <h2>🏙️ Заявки на вступление в город</h2>

        <p id="cityApplicationCount" class="muted"></p>

        <div class="toolbar" id="cityApplicationFilters">
          <button class="primary" data-status="all">Все</button>
          <button class="secondary" data-status="pending">Ожидают</button>
          <button class="secondary" data-status="approved">Одобрены</button>
          <button class="secondary" data-status="rejected">Отклонены</button>
        </div>

        <div id="cityApplicationList">Загрузка...</div>
      </div>

      <!-- ЗАЯВКИ НА ВАКАНСИИ -->

      <div class="card">
        <h2>💼 Заявки на вакансии</h2>

        <p id="vacancyApplicationCount" class="muted"></p>

        <div class="toolbar" id="vacancyApplicationFilters">
          <button class="primary" data-status="all">Все</button>
          <button class="secondary" data-status="pending">Ожидают</button>
          <button class="secondary" data-status="approved">Одобрены</button>
          <button class="secondary" data-status="rejected">Отклонены</button>
        </div>

        <button class="secondary" id="refreshApplications">
          🔄 Обновить заявки
        </button>

        <div id="vacancyApplicationList">Загрузка...</div>
      </div>

      <!-- ЖИТЕЛИ -->

      <div class="card">
        <h2>👥 Жители и паспорта</h2>

        <p class="muted">
          Управление цифровыми паспортами жителей LUX.
        </p>

        <input id="residentSearch"
          placeholder="Поиск по Minecraft-нику">

        <div id="residentList">Загрузка...</div>
      </div>
    `;

    const main = document.querySelector('main');

    if (!main) {
      throw new Error('Элемент main не найден.');
    }

    main.append(panel);

    $('luxAdminName').textContent =
      `${admin.username} · ${admin.role}`;

    bindPanel();
    loadAll();
  }

  // =========================
  // НОВОСТИ
  // =========================

  async function loadNews() {
    const { data, error } = await db
      .from('lux_news')
      .select('id,title,content,category,published,created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    newsCache = data || [];
    renderNews();
  }

  function renderNews() {
    const list = $('newsList');

    let items = newsCache;

    if (newsFilter === 'draft') {
      items = items.filter(item => !item.published);
    } else if (newsFilter !== 'all') {
      items = items.filter(
        item => item.category === newsFilter
      );
    }

    if (!items.length) {
      list.textContent = 'Публикаций нет.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">${esc(item.category)}</span>

        <span class="muted">
          ${item.published ? 'Опубликована' : 'Черновик'}
        </span>

        <h3>${esc(item.title)}</h3>
        <p>${esc(item.content)}</p>

        <small class="muted">
          ${esc(date(item.created_at))}
        </small>

        <div class="toolbar">
          <button class="secondary"
            data-edit="${esc(item.id)}">
            Изменить
          </button>

          <button class="secondary"
            data-publish="${esc(item.id)}">
            ${item.published ? 'Снять' : 'Опубликовать'}
          </button>

          ${admin.role === 'owner' ? `
            <button class="danger"
              data-delete="${esc(item.id)}">
              Удалить
            </button>
          ` : ''}
        </div>
      </article>
    `).join('');
  }

  function resetNewsForm() {
    editingId = null;

    $('newsForm').reset();

    $('formTitle').textContent =
      'Создать публикацию 📰';

    $('saveNews').textContent = 'Сохранить';
    $('cancelEdit').hidden = true;
  }

  async function saveNews(event) {
    event.preventDefault();

    const button = $('saveNews');
    button.disabled = true;

    try {
      requireAdmin();

      const payload = {
        title: $('newsTitle').value.trim(),
        content: $('newsContent').value.trim(),
        category: $('newsCategory').value,
        published: $('newsPublished').checked
      };

      if (!payload.title || !payload.content) {
        throw new Error('Заполни заголовок и текст.');
      }

      if (!CATEGORIES.includes(payload.category)) {
        throw new Error('Неизвестная категория.');
      }

      const result = editingId
        ? await db.from('lux_news')
            .update(payload)
            .eq('id', editingId)
        : await db.from('lux_news')
            .insert(payload);

      if (result.error) throw result.error;

      resetNewsForm();

      await loadNews();

      message('Публикация сохранена! ✦');

    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  // =========================
  // ЗАЯВКИ
  // =========================

  async function loadApplications() {
    const cityList = $('cityApplicationList');
    const vacancyList = $('vacancyApplicationList');

    cityList.textContent = 'Загрузка заявок...';
    vacancyList.textContent = 'Загрузка заявок...';

    const { data, error } = await db
      .from('lux_applications')
      .select(`
        id,
        minecraft_nickname,
        telegram,
        message,
        status,
        created_at,
        application_type,
        position,
        admin_comment,
        reviewed_by,
        reviewed_at
      `)
      .in('application_type', APPLICATION_TYPES)
      .order('created_at', { ascending: false });

    if (error) throw error;

    applications = data || [];

    renderApplications('join');
    renderApplications('vacancy');
  }

  function renderApplications(type) {
    const isCity = type === 'join';

    const list = $(
      isCity
        ? 'cityApplicationList'
        : 'vacancyApplicationList'
    );

    const count = $(
      isCity
        ? 'cityApplicationCount'
        : 'vacancyApplicationCount'
    );

    const filter = isCity ? cityFilter : vacancyFilter;

    let items = applications.filter(
      item => item.application_type === type
    );

    if (filter !== 'all') {
      items = items.filter(
        item => item.status === filter
      );
    }

    const total = applications.filter(
      item => item.application_type === type
    ).length;

    count.textContent =
      `Всего заявок: ${total} · Показано: ${items.length}`;

    if (!items.length) {
      list.textContent = 'Заявок пока нет.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">

        <span class="badge">
          ${esc(item.status)}
        </span>

        <h3>${esc(item.minecraft_nickname)}</h3>

        ${!isCity ? `
          <p>
            <b>Должность:</b>
            ${esc(item.position || 'Не указана')}
          </p>
        ` : ''}

        <p>
          <b>Telegram:</b>
          ${esc(item.telegram || 'Не указан')}
        </p>

        <p>
          <b>Сообщение:</b>
          ${esc(item.message || 'Нет')}
        </p>

        <p class="muted">
          Дата подачи: ${esc(date(item.created_at))}
        </p>

        ${item.admin_comment ? `
          <p>
            <b>Комментарий администрации:</b>
            ${esc(item.admin_comment)}
          </p>
        ` : ''}

        ${item.reviewed_at ? `
          <p class="muted">
            Рассмотрена: ${esc(date(item.reviewed_at))}
          </p>
        ` : ''}

        ${item.status === 'pending' ? `
          <div class="toolbar">
            <button class="success"
              data-review="approved"
              data-id="${esc(item.id)}"
              data-type="${type}">
              ✓ Одобрить
            </button>

            <button class="danger"
              data-review="rejected"
              data-id="${esc(item.id)}"
              data-type="${type}">
              ✕ Отклонить
            </button>
          </div>
        ` : `
          <p class="muted">
            Заявка уже рассмотрена.
          </p>
        `}

      </article>
    `).join('');
  }

  async function reviewApplication(id, newStatus, type) {
    requireAdmin();

    if (!['approved', 'rejected'].includes(newStatus)) {
      throw new Error('Недопустимый статус.');
    }

    if (!APPLICATION_TYPES.includes(type)) {
      throw new Error('Неизвестный тип заявки.');
    }

    const item = applications.find(app =>
      String(app.id) === String(id) &&
      app.application_type === type
    );

    if (!item || item.status !== 'pending') {
      throw new Error('Заявка уже рассмотрена.');
    }

    let comment = prompt(
      newStatus === 'rejected'
        ? 'Укажи причину отказа:'
        : 'Комментарий администрации (необязательно):'
    );

    if (comment === null) return;

    comment = comment.trim();

    if (newStatus === 'rejected' && !comment) {
      throw new Error('Причина отказа обязательна.');
    }

    const { data, error } = await db
      .from('lux_applications')
      .update({
        status: newStatus,
        reviewed_by: adminUserId,
        reviewed_at: new Date().toISOString(),
        admin_comment: comment || null
      })
      .eq('id', id)
      .eq('application_type', type)
      .eq('status', 'pending')
      .select('id');

    if (error) throw error;

    if (!data?.length) {
      throw new Error(
        'Заявка не обновлена. Возможно, её уже рассмотрел другой администратор.'
      );
    }

    await loadApplications();

    message(
      newStatus === 'approved'
        ? 'Заявка одобрена! ✦'
        : 'Заявка отклонена.'
    );
  }

  // =========================
  // ЖИТЕЛИ И ПАСПОРТА
  // =========================

  async function loadResidents() {
    const { data, error } = await db
      .from('lux_residents')
      .select(`
        id,
        nickname,
        role,
        description,
        avatar_url,
        created_at,
        is_active
      `)
      .order('created_at', { ascending: true });

    if (error) throw error;

    residents = data || [];

    renderResidents();
  }

  function renderResidents() {
    const list = $('residentList');

    const search = $('residentSearch')
      .value.trim().toLowerCase();

    const items = residents.filter(item =>
      String(item.nickname || '')
        .toLowerCase()
        .includes(search)
    );

    if (!items.length) {
      list.textContent = 'Жители не найдены.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">

        <h3>${esc(item.nickname)}</h3>

        <p>
          <b>Должность:</b>
          ${esc(item.role || 'Не указана')}
        </p>

        <p>
          <b>Описание:</b>
          ${esc(item.description || 'Нет')}
        </p>

        <p>
          <b>Статус:</b>
          ${item.is_active ? 'Активен' : 'Неактивен'}
        </p>

        <p class="muted">
          Добавлен: ${esc(date(item.created_at))}
        </p>

        <button class="secondary"
          data-passport="${esc(item.id)}">
          ✏️ Редактировать паспорт
        </button>

      </article>
    `).join('');
  }

  async function editPassport(id) {
    requireAdmin();

    const resident = residents.find(
      item => String(item.id) === String(id)
    );

    if (!resident) {
      throw new Error('Житель не найден.');
    }

    const nick = prompt(
      'Minecraft-ник:',
      resident.nickname || ''
    );

    if (nick === null) return;

    const role = prompt(
      'Должность:',
      resident.role || ''
    );

    if (role === null) return;

    const description = prompt(
      'Информация о жителе:',
      resident.description || ''
    );

    if (description === null) return;

    if (!nick.trim()) {
      throw new Error('Minecraft-ник не может быть пустым.');
    }

    const { error } = await db
      .from('lux_residents')
      .update({
        nickname: nick.trim(),
        role: role.trim(),
        description: description.trim() || null
      })
      .eq('id', id);

    if (error) throw error;

    await loadResidents();

    message('Паспорт обновлён! 🪪');
  }

  // =========================
  // СОБЫТИЯ ПАНЕЛИ
  // =========================

  function bindFilter(containerId, type) {
    $(containerId).addEventListener('click', event => {
      const button = event.target.closest('[data-status]');

      if (!button) return;

      $(containerId)
        .querySelectorAll('button')
        .forEach(item => {
          item.className =
            item === button ? 'primary' : 'secondary';
        });

      if (type === 'join') {
        cityFilter = button.dataset.status;
      } else {
        vacancyFilter = button.dataset.status;
      }

      renderApplications(type);
    });
  }

  function bindPanel() {
    $('newsForm').addEventListener(
      'submit',
      saveNews
    );

    $('cancelEdit').addEventListener(
      'click',
      resetNewsForm
    );

    $('newsFilters').addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');

      if (!button) return;

      newsFilter = button.dataset.filter;

      $('newsFilters')
        .querySelectorAll('button')
        .forEach(item => {
          item.className =
            item === button ? 'primary' : 'secondary';
        });

      renderNews();
    });

    $('newsList').addEventListener('click', async event => {
      const target = event.target.closest('button');

      if (!target) return;

      try {
        if (target.dataset.edit) {
          const item = newsCache.find(
            news => String(news.id) === target.dataset.edit
          );

          if (!item) return;

          editingId = item.id;

          $('newsTitle').value = item.title;
          $('newsContent').value = item.content;
          $('newsCategory').value = item.category;
          $('newsPublished').checked = item.published;

          $('formTitle').textContent =
            'Редактирование новости';

          $('saveNews').textContent =
            'Сохранить изменения';

          $('cancelEdit').hidden = false;

          $('luxDashboard').scrollIntoView({
            behavior: 'smooth'
          });
        }

        if (target.dataset.publish) {
          requireAdmin();

          const item = newsCache.find(
            news => String(news.id) === target.dataset.publish
          );

          if (!item) return;

          const { error } = await db
            .from('lux_news')
            .update({
              published: !item.published
            })
            .eq('id', item.id);

          if (error) throw error;

          await loadNews();

          message('Статус публикации изменён.');
        }

        if (target.dataset.delete) {
          requireAdmin();

          if (admin.role !== 'owner') {
            throw new Error(
              'Удалять новости может только владелец.'
            );
          }

          if (!confirm('Удалить публикацию?')) return;

          const { error } = await db
            .from('lux_news')
            .delete()
            .eq('id', target.dataset.delete);

          if (error) throw error;

          await loadNews();

          message('Публикация удалена.');
        }

      } catch (error) {
        message(error.message, true);
      }
    });

    // Рассмотрение обеих категорий заявок

    async function handleApplicationClick(event) {
      const button = event.target.closest('[data-review]');

      if (!button) return;

      button.disabled = true;

      try {
        await reviewApplication(
          button.dataset.id,
          button.dataset.review,
          button.dataset.type
        );
      } catch (error) {
        message(error.message, true);
      } finally {
        button.disabled = false;
      }
    }

    $('cityApplicationList').addEventListener(
      'click',
      handleApplicationClick
    );

    $('vacancyApplicationList').addEventListener(
      'click',
      handleApplicationClick
    );

    bindFilter(
      'cityApplicationFilters',
      'join'
    );

    bindFilter(
      'vacancyApplicationFilters',
      'vacancy'
    );

    $('refreshApplications').addEventListener(
      'click',
      async () => {
        try {
          await loadApplications();
          message('Заявки обновлены.');
        } catch (error) {
          message(error.message, true);
        }
      }
    );

    // Паспорта

    $('residentSearch').addEventListener(
      'input',
      renderResidents
    );

    $('residentList').addEventListener(
      'click',
      async event => {
        const button = event.target.closest('[data-passport]');

        if (!button) return;

        try {
          await editPassport(button.dataset.passport);
        } catch (error) {
          message(error.message, true);
        }
      }
    );

    // Выход

    $('luxLogout').addEventListener(
      'click',
      async () => {
        const { error } = await db.auth.signOut();

        if (error) {
          message(error.message, true);
          return;
        }

        $('luxDashboard')?.remove();

        admin = null;
        adminUserId = null;

        message('Вы вышли из системы.');
      }
    );
  }

  // =========================
  // ЗАГРУЗКА
  // =========================

  async function loadAll() {
    try {
      requireAdmin();

      const results = await Promise.allSettled([
        loadNews(),
        loadApplications(),
        loadResidents()
      ]);

      const names = [
        'Новости',
        'Заявки',
        'Жители'
      ];

      const errors = [];

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(
            `LUX: ошибка загрузки ${names[index]}`,
            result.reason
          );

          errors.push(
            `${names[index]}: ${result.reason.message}`
          );
        }
      });

      if (errors.length) {
        message(
          'Часть данных не загружена: ' +
          errors.join(' | '),
          true
        );
      } else {
        message('Все данные LUX загружены. ✦');
      }

    } catch (error) {
      message(
        'Ошибка загрузки: ' + error.message,
        true
      );
    }
  }

  // =========================
  // АВТОРИЗАЦИЯ
  // =========================

  async function authorize(user) {
    if (!user || !db) {
      throw new Error('Пользователь не авторизован.');
    }

    const { data, error } = await db
      .from('lux_admins')
      .select('username,role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data || !['owner', 'editor'].includes(data.role)) {
      await db.auth.signOut();

      throw new Error(
        'Нет доступа к LUX ADMIN.'
      );
    }

    admin = data;
    adminUserId = user.id;

    createPanel();
  }

  // =========================
  // ФОРМА ВХОДА
  // =========================

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!db) {
      message('Проверь настройки Supabase.', true);
      return;
    }

    const button = form.querySelector('[type="submit"]');

    if (button) button.disabled = true;

    message('Выполняется вход...');

    try {
      const { data, error } = await db.auth
        .signInWithPassword({
          email: $('email').value.trim(),
          password: $('password').value
        });

      if (error) throw error;

      await authorize(data.user);

      message('Добро пожаловать в LUX ADMIN! ✦');

    } catch (error) {
      message('Ошибка: ' + error.message, true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  // =========================
  // ИНИЦИАЛИЗАЦИЯ
  // =========================

  async function initialize() {
    if (!db) {
      message('Supabase не настроен.', true);
      return;
    }

    try {
      const { data, error } = await db.auth.getSession();

      if (error) throw error;

      if (data.session?.user) {
        await authorize(data.session.user);
        message('Сессия восстановлена.');
      }

      db.auth.onAuthStateChange(event => {
        if (event === 'SIGNED_OUT') {
          admin = null;
          adminUserId = null;

          $('luxDashboard')?.remove();
        }
      });

    } catch (error) {
      message('Ошибка: ' + error.message, true);
    }
  }

  initialize();

})();
