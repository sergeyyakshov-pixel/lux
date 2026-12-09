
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

  const CATEGORIES = ['Новости', 'Инфраструктура', 'Мини-игры'];

  let admin = null;
  let adminUserId = null;
  let editingId = null;

  let newsCache = [];
  let applications = {
    join: [],
    vacancy: []
  };
  let residents = [];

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

  const normalizeSearch = value => String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('ru-RU')
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();

  function message(text, error = false) {
    status.textContent = text;
    status.style.color = error ? '#ff9aaa' : '#9bd0ff';
  }

  function requireAdmin() {
    if (!admin || !adminUserId || !db) {
      throw new Error('Нет доступа администратора.');
    }
  }

  function createAdminSnow() {
    if (document.getElementById('luxAdminSnow') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.id = 'luxAdminSnow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, frame = 0, flakes = [];
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      flakes = Array.from({ length: Math.min(90, Math.max(30, Math.round(w / 14))) }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: 1 + Math.random() * 2.2, v: .5 + Math.random() * 1.3,
        dx: -.35 + Math.random() * .7, a: .35 + Math.random() * .55
      }));
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      flakes.forEach(f => {
        ctx.beginPath();
        ctx.fillStyle = `rgba(235,247,255,${f.a})`;
        ctx.shadowColor = 'rgba(170,220,255,.7)';
        ctx.shadowBlur = 5;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
        f.y += f.v;
        f.x += f.dx + Math.sin(f.y / 50) * .2;
        if (f.y > h + 5) { f.y = -8; f.x = Math.random() * w; }
      });
      ctx.shadowBlur = 0;
      frame = requestAnimationFrame(draw);
    }
    function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; }
    function start() { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); }
    resize(); start();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  }

  function createPanel() {
    if ($('luxDashboard')) return;

    const panel = document.createElement('section');
    panel.id = 'luxDashboard';

    panel.innerHTML = `
      <style>
        #luxDashboard {
          max-width: 1050px;
          margin: 30px auto;
          padding: 15px;
          color: #eef4ff;
          font-family: system-ui, sans-serif;
          scroll-margin-top: 20px;
        }

        #luxDashboard .card {
          background: #101b30;
          border: 1px solid #b9d5ff35;
          border-radius: 18px;
          padding: 20px;
          margin-bottom: 18px;
          scroll-margin-top: 85px;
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

        #luxDashboard .lux-nav {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          padding: 10px;
          margin-bottom: 18px;
          border: 1px solid #b9d5ff35;
          border-radius: 14px;
          background: #101b30;
        }

        #luxDashboard .lux-nav button {
          background: #203653;
          color: white;
          margin: 0;
        }

        #luxDashboard .lux-nav button:hover {
          background: #345477;
        }

        #luxDashboard .winter-banner {
          border: 1px solid rgba(180,220,255,.25);
          background: linear-gradient(120deg,rgba(44,78,115,.55),rgba(99,47,65,.35));
          color: #e4f3ff;
          border-radius: 14px;
          padding: 12px 16px;
          margin: 12px 0 18px;
          text-align: center;
        }
        #luxAdminSnow {
          position: fixed; inset: 0; width: 100%; height: 100%;
          z-index: 900; pointer-events: none;
        }
        #luxDashboard .item { border-color: rgba(180,220,255,.22); }
        #luxDashboard .primary {
          background: linear-gradient(130deg,#f5f8ff,#b8d7f2);
        }

        @media(max-width:600px) {
          #luxDashboard {
            padding: 10px;
          }

          #luxDashboard .card {
            padding: 15px;
          }

          #luxDashboard .lux-nav button {
            flex: 1 1 42%;
          }
        }
      </style>

      <div class="card">
        <h1>✦ LUX ADMIN ❄</h1>
        <div class="winter-banner">🎄 Зимняя смена LUX · Снежный сезон 2026/2027 · ❄</div>
        <p id="luxAdminName"></p>
        <button class="secondary" id="luxLogout">Выйти</button>
      </div>

      <nav class="lux-nav">
        <button type="button" data-section="newsEditor">✚ Создать</button>
        <button type="button" data-section="newsSection">📰 Новости</button>
        <button type="button" data-section="joinSection">🏙️ Вступление</button>
        <button type="button" data-section="vacancySection">💼 Вакансии</button>
        <button type="button" data-section="residentSection">👥 Жители</button>
        <button type="button" data-section="archiveSection">📦 Архив</button>
      </nav>

      <div class="card" id="newsEditor">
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

          <button type="submit" class="primary" id="saveNews">
            Сохранить
          </button>

          <button type="button" class="secondary"
            id="cancelEdit" hidden>
            Отмена
          </button>
        </form>
      </div>

      <div class="card" id="newsSection">
        <h2>📰 Публикации</h2>

        <div class="toolbar" id="newsFilters">
          <button class="primary" data-filter="all">Все</button>
          <button class="secondary" data-filter="Новости">Новости</button>
          <button class="secondary" data-filter="Инфраструктура">Инфраструктура</button>
          <button class="secondary" data-filter="Мини-игры">Мини-игры</button>
          <button class="secondary" data-filter="draft">Черновики</button>
        </div>

        <div id="newsList">Загрузка...</div>
      </div>

      <div class="card" id="joinSection">
        <h2>🏙️ Заявки на вступление</h2>
        <p id="joinCount" class="muted"></p>

        <div class="toolbar" id="joinFilters">
          <button class="primary" data-status="all">Все</button>
          <button class="secondary" data-status="pending">Ожидают</button>
          <button class="secondary" data-status="approved">Одобрены</button>
          <button class="secondary" data-status="rejected">Отклонены</button>
        </div>

        <button class="secondary" id="refreshJoin">
          🔄 Обновить
        </button>

        <div id="joinList">Загрузка...</div>
      </div>

      <div class="card" id="vacancySection">
        <h2>💼 Заявки на вакансии</h2>
        <p id="vacancyCount" class="muted"></p>

        <div class="toolbar" id="vacancyFilters">
          <button class="primary" data-status="all">Все</button>
          <button class="secondary" data-status="pending">Ожидают</button>
          <button class="secondary" data-status="approved">Одобрены</button>
          <button class="secondary" data-status="rejected">Отклонены</button>
        </div>

        <button class="secondary" id="refreshVacancy">
          🔄 Обновить
        </button>

        <div id="vacancyList">Загрузка...</div>
      </div>

      <div class="card" id="archiveSection">
        <h2>📦 Архив заявок</h2>
        <p class="muted">Архив можно свернуть, чтобы он не занимал место в панели.</p>
        <button type="button" class="secondary" id="toggleArchiveButton"
          aria-expanded="false" aria-controls="archiveContent">
          Показать архив
        </button>
        <div id="archiveContent" hidden>
          <p id="archiveCount" class="muted">Загрузка...</p>
          <div id="archiveList">Загрузка...</div>
        </div>
      </div>

      <div class="card" id="residentSection">
        <h2>👥 Жители и паспорта</h2>
        <p class="muted">
          Управление цифровыми паспортами жителей LUX.
        </p>

        <form id="residentCreateForm">
          <h3>❄ Создать паспорт вручную</h3>
          <label>Minecraft-ник</label>
          <input id="newResidentNickname" maxlength="32" required placeholder="Например, Player123">
          <label>Должность</label>
          <input id="newResidentRole" maxlength="80" value="Житель" required>
          <label>Описание</label>
          <textarea id="newResidentDescription" rows="3" maxlength="1500" placeholder="Информация о жителе"></textarea>
          <button type="submit" class="primary" id="createResidentButton">＋ Создать паспорт</button>
        </form>

        <hr style="border-color:#b9d5ff35;margin:22px 0">
        <input id="residentSearch"
          placeholder="Поиск по Minecraft-нику">

        <div id="residentList">Загрузка...</div>
      </div>
    `;

    const main = document.querySelector('main');
    if (!main) throw new Error('Элемент main не найден.');

    main.append(panel);
    createAdminSnow();

    $('luxAdminName').textContent =
      `${admin.username} · ${admin.role}`;

    bindPanel();
    loadAll();
  }

  // =========================
  // СВОРАЧИВАНИЕ АРХИВА
  // =========================

  function setArchiveExpanded(expanded) {
    const content = $('archiveContent');
    const button = $('toggleArchiveButton');
    if (!content || !button) return;

    content.hidden = !expanded;
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Скрыть архив' : 'Показать архив';
  }

  // =========================
  // НАВИГАЦИЯ
  // =========================

  function bindNavigation() {
    $('luxDashboard').querySelector('.lux-nav')
      .addEventListener('click', event => {
        const button = event.target.closest('[data-section]');
        if (!button) return;

        const section = $(button.dataset.section);

        if (button.dataset.section === 'archiveSection') {
          setArchiveExpanded(true);
        }

        if (section) {
          section.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }
      });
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

  function renderNews(filter = 'all') {
    const list = $('newsList');

    let items = newsCache;

    if (filter === 'draft') {
      items = items.filter(item => !item.published);
    } else if (filter !== 'all') {
      items = items.filter(item => item.category === filter);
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
        <small class="muted">${esc(date(item.created_at))}</small>

        <div class="toolbar">
          <button class="secondary" data-edit="${esc(item.id)}">
            Изменить
          </button>

          <button class="secondary" data-publish="${esc(item.id)}">
            ${item.published ? 'Снять' : 'Опубликовать'}
          </button>

          ${admin.role === 'owner' ? `
            <button class="danger" data-delete="${esc(item.id)}">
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
    $('formTitle').textContent = 'Создать публикацию 📰';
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
            .update(payload).eq('id', editingId)
        : await db.from('lux_news').insert(payload);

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

  async function loadApplications(type) {
    const listId = type === 'join' ? 'joinList' : 'vacancyList';
    const list = $(listId);

    list.textContent = 'Загрузка заявок...';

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
        reviewed_at
      `)
      .eq('application_type', type)
      .order('created_at', { ascending: false });

    if (error) throw error;

    applications[type] = data || [];
    renderApplications(type);
    renderArchive();
  }

  function renderApplications(type, filter = 'all') {
    const isJoin = type === 'join';
    const list = $(isJoin ? 'joinList' : 'vacancyList');
    const count = $(isJoin ? 'joinCount' : 'vacancyCount');

    const source = applications[type] || [];

    const items = filter === 'all'
      ? source.filter(item => item.status !== 'archived')
      : source.filter(item => item.status === filter);

    count.textContent =
      `Всего заявок: ${source.length} · Показано: ${items.length}`;

    if (!items.length) {
      list.textContent = 'Заявок пока нет.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">${esc(item.status)}</span>

        <h3>${esc(item.minecraft_nickname)}</h3>

        ${isJoin ? '' : `
          <p><b>Должность:</b> ${esc(item.position || 'Не указана')}</p>
        `}

        <p><b>Telegram:</b> ${esc(item.telegram || 'Не указан')}</p>
        <p><b>Сообщение:</b> ${esc(item.message || 'Нет')}</p>
        <p class="muted">${esc(date(item.created_at))}</p>

        ${item.admin_comment ? `
          <p><b>Комментарий администрации:</b>
          ${esc(item.admin_comment)}</p>
        ` : ''}

        ${item.reviewed_at ? `
          <p class="muted">
            Рассмотрена: ${esc(date(item.reviewed_at))}
          </p>
        ` : ''}

        <button class="secondary"
          data-archive="${esc(item.id)}"
          data-type="${type}">
          📦 В архив
        </button>

        ${item.status === 'pending' ? `
          <button class="success"
            data-review="approved"
            data-type="${type}"
            data-id="${esc(item.id)}">
            ✓ Одобрить
          </button>

          <button class="danger"
            data-review="rejected"
            data-type="${type}"
            data-id="${esc(item.id)}">
            ✕ Отклонить
          </button>
        ` : ''}

        ${type === 'join' && item.status === 'approved' &&
          !residents.some(resident => String(resident.nickname || '').toLowerCase() === String(item.minecraft_nickname || '').toLowerCase()) ? `
          <button class="secondary"
            data-add-resident="${esc(item.id)}">
            ＋ Добавить в каталог
          </button>
        ` : ''}
      </article>
    `).join('');
  }

  function renderArchive() {
    const list = $('archiveList');
    if (!list) return;
    const items = [
      ...(applications.join || []),
      ...(applications.vacancy || [])
    ].filter(item => item.status === 'archived');

    $('archiveCount').textContent = `В архиве: ${items.length}`;

    if (!items.length) {
      list.textContent = 'Архив пока пуст.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">${item.application_type === 'join' ? 'Вступление' : 'Вакансия'}</span>
        <h3>${esc(item.minecraft_nickname)}</h3>
        ${item.application_type === 'vacancy' ? `<p><b>Должность:</b> ${esc(item.position || 'Не указана')}</p>` : ''}
        <p><b>Telegram:</b> ${esc(item.telegram || 'Не указан')}</p>
        <p><b>Сообщение:</b> ${esc(item.message || 'Нет')}</p>
        <p class="muted">${esc(date(item.created_at))}</p>
        <button class="success" data-restore="${esc(item.id)}" data-type="${esc(item.application_type)}">↩ Вернуть в заявки</button>
      </article>
    `).join('');
  }

  async function setApplicationArchived(id, type, archived) {
    requireAdmin();
    const { data, error } = await db
      .from('lux_applications')
      .update({ status: archived ? 'archived' : 'pending' })
      .eq('id', id)
      .eq('application_type', type)
      .select('id');

    if (error) throw error;
    if (!data?.length) throw new Error('Не удалось изменить заявку. Проверь права доступа и ограничение статусов в Supabase.');
    await loadApplications(type);
    renderArchive();
    message(archived ? 'Заявка отправлена в архив.' : 'Заявка возвращена в ожидающие.');
  }

  async function createResident(event) {
    event.preventDefault();
    requireAdmin();
    const button = $('createResidentButton');
    button.disabled = true;

    try {
      const nickname = $('newResidentNickname').value.trim();
      const role = $('newResidentRole').value.trim();
      const description = $('newResidentDescription').value.trim();

      if (!nickname || !role) throw new Error('Заполни ник и должность.');
      if (residents.some(item => String(item.nickname).toLowerCase() === nickname.toLowerCase())) {
        throw new Error('Паспорт с таким ником уже существует.');
      }

      const payload = {
        nickname,
        role,
        description: description || null,
        is_active: true
      };
      const { error } = await db.from('lux_residents').insert(payload);
      if (error) throw error;

      $('residentCreateForm').reset();
      $('newResidentRole').value = 'Житель';
      await loadResidents();
      message('Паспорт создан! 🪪❄');
    } catch (error) {
      message(error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function reviewApplication(id, newStatus, type) {
    requireAdmin();

    if (!['join', 'vacancy'].includes(type)) {
      throw new Error('Неизвестный тип заявки.');
    }

    if (!['approved', 'rejected'].includes(newStatus)) {
      throw new Error('Неизвестный статус.');
    }

    const item = applications[type].find(
      app => String(app.id) === String(id)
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
      .eq('status', 'pending')
      .eq('application_type', type)
      .select('id');

    if (error) throw error;
    if (!data?.length) {
      throw new Error('Заявка не обновлена. Проверь права доступа.');
    }

    await loadApplications(type);

    message(
      newStatus === 'approved'
        ? 'Заявка одобрена!'
        : 'Заявка отклонена.'
    );
  }

  async function addResidentFromApplication(id) {
    requireAdmin();

    const application = applications.join.find(
      item => String(item.id) === String(id)
    );

    if (!application || application.status !== 'approved') {
      throw new Error('Сначала одобри заявку на вступление.');
    }

    const nickname = String(application.minecraft_nickname || '').trim();
    if (!nickname) throw new Error('В заявке нет Minecraft-ника.');

    const privilegedAccounts = ['gienasergo01', 'xxomegaravenxx'];
    if (privilegedAccounts.includes(nickname.toLowerCase())) {
      message('Заявка администрации одобрена. Профиль администрации не добавляется в публичный каталог.');
      return;
    }

    const exists = residents.some(
      resident => String(resident.nickname || '').toLowerCase() === nickname.toLowerCase()
    );

    if (exists) throw new Error('Этот житель уже есть в каталоге.');

    const { error } = await db
      .from('lux_residents')
      .insert({
        nickname,
        role: 'Житель',
        description: application.message || 'Житель города LUX.',
        is_active: true
      });

    if (error) throw error;

    await loadResidents();
    renderApplications('join');
    message('Профиль добавлен в каталог жителей. ✦');
  }

  // =========================
  // ПАСПОРТА ЖИТЕЛЕЙ
  // =========================

  async function loadResidents() {
    const { data, error } = await db
      .from('lux_residents')
      .select(`
        id,nickname,role,description,
        avatar_url,created_at,is_active
      `)
      .order('created_at', { ascending: true });

    if (error) throw error;

    residents = data || [];
    renderResidents();
    if ($('joinList')) renderApplications('join');
  }

  function renderResidents() {
    const list = $('residentList');
    const search = normalizeSearch($('residentSearch')?.value || '');
    const words = search.split(' ').filter(Boolean);

    const items = residents.filter(item => {
      const searchableText = normalizeSearch([
        item.nickname,
        item.role,
        item.description
      ].filter(Boolean).join(' '));

      return words.every(word => searchableText.includes(word));
    });

    if (!items.length) {
      list.textContent = 'Жители не найдены.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <h3>${esc(item.nickname)}</h3>
        <p>Должность: ${esc(item.role || 'Не указана')}</p>
        <p>Статус: ${item.is_active ? 'Активен' : 'Неактивен'}</p>
        <p>${esc(item.description || '')}</p>
        <p class="muted">
          Добавлен: ${esc(date(item.created_at))}
        </p>

        <button class="secondary" data-passport="${esc(item.id)}">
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

    if (!resident) throw new Error('Житель не найден.');

    const nick = prompt('Minecraft-ник:', resident.nickname || '');
    if (nick === null) return;

    const role = prompt('Должность:', resident.role || '');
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

  function bindPanel() {
    bindNavigation();

    $('newsForm').addEventListener('submit', saveNews);
    $('cancelEdit').addEventListener('click', resetNewsForm);

    $('toggleArchiveButton')?.addEventListener('click', () => {
      const content = $('archiveContent');
      setArchiveExpanded(Boolean(content?.hidden));
    });

    $('newsFilters').addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (!button) return;

      $('newsFilters').querySelectorAll('button').forEach(item => {
        item.className = item === button ? 'primary' : 'secondary';
      });

      renderNews(button.dataset.filter);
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

          $('formTitle').textContent = 'Редактирование новости';
          $('saveNews').textContent = 'Сохранить изменения';
          $('cancelEdit').hidden = false;

          $('newsEditor').scrollIntoView({
            behavior: 'smooth'
          });
        }

        if (target.dataset.publish) {
          requireAdmin();

          const item = newsCache.find(
            news => String(news.id) === target.dataset.publish
          );

          if (!item) return;

          const { error } = await db.from('lux_news')
            .update({ published: !item.published })
            .eq('id', item.id);

          if (error) throw error;

          await loadNews();
          message('Статус публикации изменён.');
        }

        if (target.dataset.delete) {
          requireAdmin();

          if (admin.role !== 'owner') {
            throw new Error('Удалять новости может только владелец.');
          }

          if (!confirm('Удалить публикацию?')) return;

          const { error } = await db.from('lux_news')
            .delete().eq('id', target.dataset.delete);

          if (error) throw error;

          await loadNews();
          message('Публикация удалена.');
        }
      } catch (error) {
        message(error.message, true);
      }
    });

    function bindApplicationSection(type, listId, filtersId, refreshId) {
      $(listId).addEventListener('click', async event => {
        const archiveButton = event.target.closest('[data-archive]');
        if (archiveButton) {
          archiveButton.disabled = true;
          try {
            await setApplicationArchived(archiveButton.dataset.archive, archiveButton.dataset.type, true);
          } catch (error) {
            message(error.message, true);
          } finally {
            archiveButton.disabled = false;
          }
          return;
        }

        const addButton = event.target.closest('[data-add-resident]');
        if (addButton) {
          addButton.disabled = true;
          try {
            await addResidentFromApplication(addButton.dataset.addResident);
          } catch (error) {
            message('Не удалось добавить профиль: ' + error.message, true);
          } finally {
            addButton.disabled = false;
          }
          return;
        }

        const button = event.target.closest('[data-review]');
        if (!button) return;

        button.disabled = true;

        try {
          await reviewApplication(
            button.dataset.id,
            button.dataset.review,
            button.dataset.type
          );

          if (button.dataset.type === 'join' && button.dataset.review === 'approved') {
            try {
              await addResidentFromApplication(button.dataset.id);
            } catch (profileError) {
              message('Заявка одобрена, но профиль не добавлен: ' + profileError.message + '. Можно повторить добавление кнопкой в заявке.', true);
              await loadApplications('join');
            }
          }
        } catch (error) {
          message(error.message, true);
        } finally {
          button.disabled = false;
        }
      });

      $(filtersId).addEventListener('click', event => {
        const button = event.target.closest('[data-status]');
        if (!button) return;

        $(filtersId).querySelectorAll('button').forEach(item => {
          item.className = item === button ? 'primary' : 'secondary';
        });

        renderApplications(type, button.dataset.status);
      });

      $(refreshId).addEventListener('click', async () => {
        try {
          await loadApplications(type);
          message('Заявки обновлены.');
        } catch (error) {
          message(error.message, true);
        }
      });
    }

    bindApplicationSection(
      'join',
      'joinList',
      'joinFilters',
      'refreshJoin'
    );

    bindApplicationSection(
      'vacancy',
      'vacancyList',
      'vacancyFilters',
      'refreshVacancy'
    );

    $('residentSearch').addEventListener('input', renderResidents);
    $('residentCreateForm').addEventListener('submit', createResident);

    $('archiveList').addEventListener('click', async event => {
      const button = event.target.closest('[data-restore]');
      if (!button) return;
      button.disabled = true;
      try {
        await setApplicationArchived(button.dataset.restore, button.dataset.type, false);
      } catch (error) {
        message(error.message, true);
      } finally {
        button.disabled = false;
      }
    });

    $('residentList').addEventListener('click', async event => {
      const button = event.target.closest('[data-passport]');
      if (!button) return;

      try {
        await editPassport(button.dataset.passport);
      } catch (error) {
        message(error.message, true);
      }
    });

    $('luxLogout').addEventListener('click', async () => {
      const { error } = await db.auth.signOut();

      if (error) {
        message(error.message, true);
        return;
      }

      $('luxDashboard')?.remove();
      admin = null;
      adminUserId = null;
      message('Вы вышли из системы.');
    });
  }

  // =========================
  // ЗАГРУЗКА ДАННЫХ
  // =========================

  async function loadAll() {
    const tasks = [
      ['Новости', loadNews],
      ['Заявки на вступление', () => loadApplications('join')],
      ['Заявки на вакансии', () => loadApplications('vacancy')],
      ['Каталог жителей', loadResidents]
    ];

    const results = await Promise.allSettled(
      tasks.map(([, task]) => task())
    );

    const errors = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push(
          `${tasks[index][0]}: ${result.reason?.message || 'Ошибка'}`
        );
      }
    });

    if (errors.length) {
      message('Некоторые данные не загрузились: ' + errors.join(' | '), true);
    } else {
      message('Все данные LUX загружены. ✦');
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
      throw new Error('Нет доступа к LUX ADMIN.');
    }

    admin = data;
    adminUserId = user.id;

    createPanel();
  }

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
      const { data, error } = await db.auth.signInWithPassword({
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

  async function initialize() {
    createAdminSnow();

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
