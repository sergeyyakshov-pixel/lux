(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const form = $('loginForm');
  const status = $('status');

  if (!form || !status) return;

  const URL = window.LUX_SUPABASE_URL;
  const KEY = window.LUX_SUPABASE_ANON_KEY;

  const db = window.luxSupabase || window.supabaseClient ||
    window.sb || (URL && KEY && window.supabase?.createClient
      ? window.supabase.createClient(URL, KEY) : null);

  const CATEGORIES = ['Новости', 'Инфраструктура', 'Мини-игры'];

  let admin = null;
  let adminUserId = null;
  let editingId = null;
  let newsCache = [];
  let residents = [];
  let socialLinks = [];
  let applications = { join: [], vacancy: [] };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  })[c]);

  const date = value => value
    ? new Date(value).toLocaleString('ru-RU')
    : 'Не указана';

  function message(text, error = false) {
    status.textContent = text;
    status.style.color = error ? '#ff9aaa' : '#9bd0ff';
  }

  function requireAdmin() {
    if (!admin || !adminUserId || !db)
      throw new Error('Нет доступа администратора.');
  }

  function addAdminWinterEffect() {
    if ($('luxAdminSnow')) return;

    const style = document.createElement('style');
    style.textContent = `
      #luxAdminSnow {
        position:fixed;inset:0;pointer-events:none;
        z-index:900;overflow:hidden
      }
      #luxAdminSnow span {
        position:absolute;top:-30px;color:white;
        text-shadow:0 0 8px #9bdcff;
        animation:luxAdminFall linear infinite
      }
      @keyframes luxAdminFall {
        to {transform:translate3d(35px,110vh,0) rotate(360deg)}
      }
      #luxDashboard .card {
        box-shadow:0 10px 30px #02081755
      }
    `;
    document.head.appendChild(style);

    const layer = document.createElement('div');
    layer.id = 'luxAdminSnow';

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (let i = 0; i < 40; i++) {
        const flake = document.createElement('span');
        flake.textContent = ['❄','❅','❆'][Math.floor(Math.random()*3)];
        flake.style.left = Math.random()*100+'%';
        flake.style.fontSize = 8+Math.random()*12+'px';
        flake.style.opacity = .35+Math.random()*.55;
        flake.style.animationDuration = 10+Math.random()*14+'s';
        flake.style.animationDelay = -Math.random()*20+'s';
        layer.appendChild(flake);
      }
    }

    document.body.appendChild(layer);
  }

  // =========================
  // СОЗДАНИЕ ПАНЕЛИ
  // =========================

  function createPanel() {
    if ($('luxDashboard')) return;

    const panel = document.createElement('section');
    panel.id = 'luxDashboard';

    panel.innerHTML = `
      <style>
        #luxDashboard {
          max-width:1050px;margin:30px auto;padding:15px;
          color:#eef4ff;font-family:system-ui,sans-serif;
        }
        #luxDashboard .card {
          background:linear-gradient(145deg,#101b30,#14243a);
          border:1px solid #b9d5ff35;border-radius:18px;
          padding:20px;margin-bottom:18px;
          scroll-margin-top:85px;
        }
        #luxDashboard input:not([type=checkbox]),
        #luxDashboard textarea,#luxDashboard select {
          box-sizing:border-box;width:100%;padding:12px;
          margin:7px 0 15px;border-radius:10px;
          border:1px solid #526b91;background:#080f1e;
          color:white;font:inherit;
        }
        #luxDashboard button {
          padding:11px 15px;margin:4px;border:0;
          border-radius:10px;font-weight:bold;cursor:pointer;
        }
        #luxDashboard button:disabled {opacity:.5}
        #luxDashboard .primary {
          background:linear-gradient(130deg,#f4f7fc,#a9b8ce);
          color:#101827;
        }
        #luxDashboard .secondary {background:#203653;color:white}
        #luxDashboard .success {background:#24543f;color:white}
        #luxDashboard .danger {background:#542c3a;color:white}
        #luxDashboard .item {
          padding:17px;margin:12px 0;
          border:1px solid #b9d5ff35;border-radius:14px;
          background:#0b1528;
        }
        #luxDashboard .muted {color:#a9b8d0;font-size:13px}
        #luxDashboard h1,#luxDashboard h2 {color:#d9edff}
        #luxDashboard .badge {
          display:inline-block;padding:5px 10px;
          border-radius:20px;background:#8bc5ff20;
          color:#b9d9ff;font-size:12px;
        }
        #luxDashboard .toolbar {
          display:flex;flex-wrap:wrap;gap:7px;align-items:center;
        }
        #luxDashboard .item p {
          white-space:pre-wrap;overflow-wrap:anywhere;
        }
        #luxDashboard [hidden] {display:none!important}
        #luxDashboard .lux-nav {
          display:flex;flex-wrap:wrap;gap:6px;padding:10px;
          margin-bottom:18px;border:1px solid #b9d5ff35;
          border-radius:14px;background:#101b30;
        }
        #luxDashboard .lux-nav button {
          background:#203653;color:white;margin:0;
        }
        @media(max-width:600px) {
          #luxDashboard {padding:10px}
          #luxDashboard .card {padding:15px}
          #luxDashboard .lux-nav button {flex:1 1 42%}
        }
      </style>

      <div class="card">
        <h1>✦ LUX ADMIN</h1>
        <p id="luxAdminName"></p>
        <button class="secondary" id="luxLogout">Выйти</button>
      </div>

      <nav class="lux-nav">
        <button data-section="newsEditor">✚ Создать</button>
        <button data-section="newsSection">📰 Новости</button>
        <button data-section="joinSection">🏙️ Вступление</button>
        <button data-section="vacancySection">💼 Вакансии</button>
        <button data-section="residentSection">👥 Жители</button>
        <button data-section="socialSection">🔗 Соцсети</button>
      </nav>

      <div class="card" id="newsEditor">
        <h2 id="formTitle">Создать публикацию 📰</h2>
        <form id="newsForm">
          <label>Заголовок</label>
          <input id="newsTitle" maxlength="160" required>
          <label>Категория</label>
          <select id="newsCategory">
            <option>Новости</option>
            <option>Инфраструктура</option>
            <option>Мини-игры</option>
          </select>
          <label>Текст</label>
          <textarea id="newsContent" rows="7" maxlength="10000" required></textarea>
          <label><input id="newsPublished" type="checkbox"> Опубликовать сразу</label>
          <button type="submit" class="primary" id="saveNews">Сохранить</button>
          <button type="button" class="secondary" id="cancelEdit" hidden>Отмена</button>
        </form>
      </div>

      <div class="card" id="newsSection">
        <h2>📰 Публикации и архив</h2>
        <div class="toolbar" id="newsFilters">
          <button class="primary" data-filter="all">Все</button>
          <button class="secondary" data-filter="Новости">Новости</button>
          <button class="secondary" data-filter="Инфраструктура">Инфраструктура</button>
          <button class="secondary" data-filter="Мини-игры">Мини-игры</button>
          <button class="secondary" data-filter="draft">Архив / скрытые</button>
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
        <button class="secondary" id="refreshJoin">🔄 Обновить</button>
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
        <button class="secondary" id="refreshVacancy">🔄 Обновить</button>
        <div id="vacancyList">Загрузка...</div>
      </div>

      <div class="card" id="residentSection">
        <h2>👥 Жители и паспорта ✦</h2>
        <h3>＋ Создать паспорт вручную</h3>
        <form id="residentCreateForm">
          <label>Minecraft-ник</label>
          <input id="newResidentNickname" maxlength="32" required>
          <label>Должность</label>
          <select id="newResidentRole">
            <option>Житель</option>
            <option>Зам.мэра</option>
            <option>Архитектор</option>
            <option>Полицейский</option>
            <option>Продавец</option>
            <option>Стажёр</option>
            <option>Администратор</option>
          </select>
          <label>Описание</label>
          <textarea id="newResidentDescription" rows="3" maxlength="1500"></textarea>
          <button class="primary" type="submit" id="createResidentButton">Создать паспорт 🪪</button>
        </form>
        <hr>
        <h3>Каталог жителей</h3>
        <input id="residentSearch" type="search" placeholder="Поиск по Minecraft-нику">
        <div id="residentList">Загрузка...</div>
      </div>

      <div class="card" id="socialSection">
        <h2>🔗 Социальные сети</h2>
        <p class="muted">Управление ссылками сайта LUX.</p>
        <form id="socialForm">
          <input type="hidden" id="socialId">
          <label>Название</label>
          <input id="socialName" maxlength="80" required>
          <label>Ссылка</label>
          <input id="socialUrl" type="url" required>
          <label>Иконка</label>
          <input id="socialIcon" maxlength="16" value="🔗">
          <label>Описание</label>
          <textarea id="socialDescription" rows="2"></textarea>
          <label>Порядок сортировки</label>
          <input id="socialSortOrder" type="number" value="0">
          <label><input id="socialActive" type="checkbox" checked> Показывать на сайте</label>
          <button class="primary" type="submit" id="socialSave">Добавить ссылку</button>
          <button class="secondary" type="button" id="socialCancel" hidden>Отмена</button>
          <button class="secondary" type="button" id="socialRefresh">Обновить</button>
        </form>
        <div id="socialList">Загрузка...</div>
      </div>
    `;

    document.querySelector('main').append(panel);
    $('luxAdminName').textContent = `${admin.username} · ${admin.role}`;
    bindPanel();
    loadAll();
  }

  function bindNavigation() {
    $('luxDashboard').querySelector('.lux-nav')
      .addEventListener('click', event => {
        const button = event.target.closest('[data-section]');
        if (!button) return;
        $(button.dataset.section)?.scrollIntoView({
          behavior: 'smooth', block: 'start'
        });
      });
  }

  // =========================
  // НОВОСТИ И АРХИВ
  // =========================

  async function loadNews() {
    const { data, error } = await db.from('lux_news')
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
        <span class="muted">${item.published ? 'Опубликована' : 'В архиве / скрыта'}</span>
        <h3>${esc(item.title)}</h3>
        <p>${esc(item.content)}</p>
        <small class="muted">${esc(date(item.created_at))}</small>
        <div class="toolbar">
          <button class="secondary" data-edit="${esc(item.id)}">Изменить</button>
          <button class="secondary" data-publish="${esc(item.id)}">
            ${item.published ? 'Скрыть / в архив' : 'Опубликовать'}
          </button>
          ${admin.role === 'owner' ? `<button class="danger" data-delete="${esc(item.id)}">Удалить</button>` : ''}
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
    requireAdmin();
    const button = $('saveNews');
    button.disabled = true;

    try {
      const payload = {
        title: $('newsTitle').value.trim(),
        content: $('newsContent').value.trim(),
        category: $('newsCategory').value,
        published: $('newsPublished').checked
      };

      if (!payload.title || !payload.content) throw new Error('Заполни заголовок и текст.');
      if (!CATEGORIES.includes(payload.category)) throw new Error('Неизвестная категория.');

      const result = editingId
        ? await db.from('lux_news').update(payload).eq('id', editingId)
        : await db.from('lux_news').insert(payload);

      if (result.error) throw result.error;
      resetNewsForm();
      await loadNews();
      message('Публикация сохранена!');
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
    const isJoin = type === 'join';
    const list = $(isJoin ? 'joinList' : 'vacancyList');
    list.textContent = 'Загрузка заявок...';

    const { data, error } = await db.from('lux_applications')
      .select('id,minecraft_nickname,telegram,message,status,created_at,application_type,position,admin_comment,reviewed_at')
      .eq('application_type', type)
      .order('created_at', { ascending: false });

    if (error) throw error;
    applications[type] = data || [];
    renderApplications(type);
  }

  function renderApplications(type, filter = 'all') {
    const isJoin = type === 'join';
    const list = $(isJoin ? 'joinList' : 'vacancyList');
    const count = $(isJoin ? 'joinCount' : 'vacancyCount');
    const source = applications[type] || [];
    const items = filter === 'all' ? source : source.filter(x => x.status === filter);

    count.textContent = `Всего заявок: ${source.length} · Показано: ${items.length}`;

    if (!items.length) {
      list.textContent = 'Заявок пока нет.';
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">${esc(item.status)}</span>
        <h3>${esc(item.minecraft_nickname)}</h3>
        ${isJoin ? '' : `<p><b>Должность:</b> ${esc(item.position || 'Не указана')}</p>`}
        <p><b>Контакт (Discord / VK / Telegram):</b> ${esc(item.telegram || 'Не указан')}</p>
        <p><b>Сообщение:</b> ${esc(item.message || 'Нет')}</p>
        <p class="muted">${esc(date(item.created_at))}</p>
        ${item.admin_comment ? `<p><b>Комментарий:</b> ${esc(item.admin_comment)}</p>` : ''}
        ${item.reviewed_at ? `<p class="muted">Рассмотрена: ${esc(date(item.reviewed_at))}</p>` : ''}
        ${item.status === 'pending' ? `
          <button class="success" data-review="approved" data-type="${type}" data-id="${esc(item.id)}">✓ Одобрить</button>
          <button class="danger" data-review="rejected" data-type="${type}" data-id="${esc(item.id)}">✕ Отклонить</button>
        ` : ''}
        ${item.status === 'approved' && !residents.some(r =>
          String(r.nickname || '').trim().toLowerCase() ===
          String(item.minecraft_nickname || '').trim().toLowerCase()
        ) ? `
          <button class="secondary" data-add-resident="${esc(item.id)}" data-add-type="${type}">＋ Создать паспорт жителя</button>
        ` : ''}
      </article>
    `).join('');
  }

  async function reviewApplication(id, newStatus, type) {
    requireAdmin();
    if (!['join', 'vacancy'].includes(type)) throw new Error('Неизвестный тип заявки.');
    if (!['approved', 'rejected'].includes(newStatus)) throw new Error('Неизвестный статус.');

    const item = applications[type].find(x => String(x.id) === String(id));
    if (!item || item.status !== 'pending') throw new Error('Заявка уже рассмотрена.');

    let comment = prompt(
      newStatus === 'rejected' ? 'Укажи причину отказа:' : 'Комментарий администрации (необязательно):'
    );
    if (comment === null) return;
    comment = comment.trim();

    if (newStatus === 'rejected' && !comment)
      throw new Error('Причина отказа обязательна.');

    const { data, error } = await db.from('lux_applications')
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
    if (!data?.length) throw new Error('Заявка не обновлена. Проверь права доступа.');

    await loadApplications(type);
    message(newStatus === 'approved' ? 'Заявка одобрена!' : 'Заявка отклонена.');
  }

  async function addResidentFromApplication(id, type = 'join') {
    requireAdmin();
    const application = (applications[type] || []).find(x => String(x.id) === String(id));

    if (!application || application.status !== 'approved')
      throw new Error('Сначала одобри заявку.');

    const nickname = String(application.minecraft_nickname || '').trim();
    if (!nickname) throw new Error('В заявке нет Minecraft-ника.');

    if (residents.some(r => String(r.nickname || '').toLowerCase() === nickname.toLowerCase()))
      throw new Error('Этот житель уже есть в каталоге.');

    const { error } = await db.from('lux_residents').insert({
      nickname,
      role: type === 'vacancy' ? (application.position || 'Житель') : 'Житель',
      description: application.message || 'Житель города LUX.',
      is_active: true
    });

    if (error) throw error;
    await loadResidents();
    renderApplications(type);
    message('Цифровой паспорт создан.');
  }

  // =========================
  // ЖИТЕЛИ И ПАСПОРТА
  // =========================

  async function loadResidents() {
    const { data, error } = await db.from('lux_residents')
      .select('id,nickname,role,description,avatar_url,created_at,is_active')
      .order('created_at', { ascending: true });

    if (error) throw error;
    residents = data || [];
    renderResidents();
    if ($('joinList')) renderApplications('join');
    if ($('vacancyList')) renderApplications('vacancy');
  }

  function renderResidents() {
    const list = $('residentList');
    const search = ($('residentSearch')?.value || '').trim().toLowerCase();
    const items = residents.filter(item =>
      String(item.nickname || '').toLowerCase().includes(search)
    );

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
        <p class="muted">Добавлен: ${esc(date(item.created_at))}</p>
        <button class="secondary" data-passport="${esc(item.id)}">✏️ Редактировать паспорт</button>
      </article>
    `).join('');
  }

  async function createResidentManually(event) {
    event.preventDefault();
    requireAdmin();

    const nickname = $('newResidentNickname').value.trim();
    const role = $('newResidentRole').value.trim() || 'Житель';
    const description = $('newResidentDescription').value.trim();

    if (!nickname || nickname.length > 32)
      throw new Error('Minecraft-ник должен содержать от 1 до 32 символов.');

    if (residents.some(r =>
      String(r.nickname || '').trim().toLowerCase() === nickname.toLowerCase()
    )) throw new Error('Паспорт с таким Minecraft-ником уже существует.');

    const button = $('createResidentButton');
    button.disabled = true;

    try {
      const { error } = await db.from('lux_residents').insert({
        nickname,
        role,
        description: description || 'Житель города LUX.',
        is_active: true
      });

      if (error) throw error;
      $('residentCreateForm').reset();
      await loadResidents();
      message('Паспорт создан и добавлен в каталог.');
    } finally {
      button.disabled = false;
    }
  }

  async function editPassport(id) {
    requireAdmin();
    const resident = residents.find(x => String(x.id) === String(id));
    if (!resident) throw new Error('Житель не найден.');

    const nick = prompt('Minecraft-ник:', resident.nickname || '');
    if (nick === null) return;
    const role = prompt('Должность:', resident.role || '');
    if (role === null) return;
    const description = prompt('Информация о жителе:', resident.description || '');
    if (description === null) return;

    if (!nick.trim()) throw new Error('Minecraft-ник не может быть пустым.');

    const { error } = await db.from('lux_residents').update({
      nickname: nick.trim(),
      role: role.trim(),
      description: description.trim() || null
    }).eq('id', id);

    if (error) throw error;
    await loadResidents();
    message('Паспорт обновлён.');
  }

  // =========================
  // СОЦИАЛЬНЫЕ ССЫЛКИ
  // =========================

  async function loadSocialLinks() {
    const { data, error } = await db.from('lux_social_links')
      .select('id,name,url,icon,description,is_active,sort_order,created_at')
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });

    if (error) throw error;
    socialLinks = data || [];
    renderSocialLinks();
  }

  function renderSocialLinks() {
    const list = $('socialList');
    if (!socialLinks.length) {
      list.textContent = 'Социальных ссылок пока нет.';
      return;
    }

    list.innerHTML = socialLinks.map(item => `
      <article class="item">
        <span class="badge">${item.is_active ? 'Активна на сайте' : 'Скрыта'}</span>
        <h3>${esc(item.icon || '🔗')} ${esc(item.name)}</h3>
        <p>${esc(item.description || '')}</p>
        <p><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.url)}</a></p>
        <small class="muted">Порядок: ${esc(item.sort_order)}</small>
        <div class="toolbar">
          <button class="secondary" data-social-edit="${esc(item.id)}">Изменить</button>
          <button class="secondary" data-social-toggle="${esc(item.id)}">${item.is_active ? 'Скрыть' : 'Показать'}</button>
          <button class="danger" data-social-delete="${esc(item.id)}">Удалить</button>
        </div>
      </article>
    `).join('');
  }

  function resetSocialForm() {
    $('socialForm').reset();
    $('socialId').value = '';
    $('socialIcon').value = '🔗';
    $('socialSortOrder').value = '0';
    $('socialActive').checked = true;
    $('socialSave').textContent = 'Добавить ссылку';
    $('socialCancel').hidden = true;
  }

  async function saveSocialLink(event) {
    event.preventDefault();
    requireAdmin();

    const id = $('socialId').value;
    const url = $('socialUrl').value.trim();

    if (!/^https?:\/\//i.test(url))
      throw new Error('Ссылка должна начинаться с https:// или http://');

    const payload = {
      name: $('socialName').value.trim(),
      url,
      icon: $('socialIcon').value.trim() || '🔗',
      description: $('socialDescription').value.trim() || null,
      is_active: $('socialActive').checked,
      sort_order: Number.parseInt($('socialSortOrder').value, 10) || 0
    };

    if (!payload.name) throw new Error('Укажи название соцсети.');

    const result = id
      ? await db.from('lux_social_links').update(payload).eq('id', id)
      : await db.from('lux_social_links').insert(payload);

    if (result.error) throw result.error;
    resetSocialForm();
    await loadSocialLinks();
    message('Социальная ссылка сохранена.');
  }

  async function handleSocialClick(event) {
    const button = event.target.closest('button');
    if (!button) return;

    try {
      if (button.dataset.socialEdit) {
        const item = socialLinks.find(x => String(x.id) === button.dataset.socialEdit);
        if (!item) return;

        $('socialId').value = item.id;
        $('socialName').value = item.name || '';
        $('socialUrl').value = item.url || '';
        $('socialIcon').value = item.icon || '🔗';
        $('socialDescription').value = item.description || '';
        $('socialSortOrder').value = item.sort_order ?? 0;
        $('socialActive').checked = !!item.is_active;
        $('socialSave').textContent = 'Сохранить изменения';
        $('socialCancel').hidden = false;

        $('socialForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      if (button.dataset.socialToggle) {
        const item = socialLinks.find(x => String(x.id) === button.dataset.socialToggle);
        if (!item) return;

        const { error } = await db.from('lux_social_links')
          .update({ is_active: !item.is_active }).eq('id', item.id);

        if (error) throw error;
        await loadSocialLinks();
        message(item.is_active ? 'Ссылка скрыта на сайте.' : 'Ссылка снова отображается.');
      }

      if (button.dataset.socialDelete) {
        if (!confirm('Удалить эту социальную ссылку?')) return;

        const { error } = await db.from('lux_social_links')
          .delete().eq('id', button.dataset.socialDelete);

        if (error) throw error;
        await loadSocialLinks();
        message('Ссылка удалена.');
      }
    } catch (error) {
      message('Соцсети: ' + error.message, true);
    }
  }

  // =========================
  // СОБЫТИЯ
  // =========================

  function bindPanel() {
    bindNavigation();

    $('newsForm').addEventListener('submit', saveNews);
    $('cancelEdit').addEventListener('click', resetNewsForm);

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
          const item = newsCache.find(x => String(x.id) === target.dataset.edit);
          if (!item) return;

          editingId = item.id;
          $('newsTitle').value = item.title;
          $('newsContent').value = item.content;
          $('newsCategory').value = item.category;
          $('newsPublished').checked = item.published;
          $('formTitle').textContent = 'Редактирование новости';
          $('saveNews').textContent = 'Сохранить изменения';
          $('cancelEdit').hidden = false;
          $('newsEditor').scrollIntoView({ behavior: 'smooth' });
        }

        if (target.dataset.publish) {
          requireAdmin();
          const item = newsCache.find(x => String(x.id) === target.dataset.publish);
          if (!item) return;

          const { error } = await db.from('lux_news')
            .update({ published: !item.published }).eq('id', item.id);

          if (error) throw error;
          await loadNews();
          message('Статус публикации изменён.');
        }

        if (target.dataset.delete) {
          requireAdmin();
          if (admin.role !== 'owner')
            throw new Error('Удалять новости может только владелец.');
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
        const addButton = event.target.closest('[data-add-resident]');
        if (addButton) {
          addButton.disabled = true;
          try {
            await addResidentFromApplication(
              addButton.dataset.addResident,
              addButton.dataset.addType || type
            );
          } catch (error) {
            message('Не удалось создать паспорт: ' + error.message, true);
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

          if (button.dataset.review === 'approved') {
            try {
              await addResidentFromApplication(button.dataset.id, button.dataset.type);
            } catch (error) {
              message('Заявка одобрена. Паспорт можно создать отдельно: ' + error.message, true);
              await loadApplications(button.dataset.type);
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

    bindApplicationSection('join', 'joinList', 'joinFilters', 'refreshJoin');
    bindApplicationSection('vacancy', 'vacancyList', 'vacancyFilters', 'refreshVacancy');

    $('residentCreateForm').addEventListener('submit', async event => {
      try {
        await createResidentManually(event);
      } catch (error) {
        message('Не удалось создать паспорт: ' + error.message, true);
      }
    });

    $('residentSearch').addEventListener('input', renderResidents);

    $('residentList').addEventListener('click', async event => {
      const button = event.target.closest('[data-passport]');
      if (!button) return;
      try {
        await editPassport(button.dataset.passport);
      } catch (error) {
        message(error.message, true);
      }
    });

    $('socialForm').addEventListener('submit', async event => {
      try {
        await saveSocialLink(event);
      } catch (error) {
        message('Соцсети: ' + error.message, true);
      }
    });

    $('socialCancel').addEventListener('click', resetSocialForm);
    $('socialRefresh').addEventListener('click', async () => {
      try {
        await loadSocialLinks();
        message('Список соцсетей обновлён.');
      } catch (error) {
        message(error.message, true);
      }
    });

    $('socialList').addEventListener('click', handleSocialClick);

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
  // ЗАГРУЗКА
  // =========================

  async function loadAll() {
    const tasks = [
      ['Новости', loadNews],
      ['Заявки на вступление', () => loadApplications('join')],
      ['Заявки на вакансии', () => loadApplications('vacancy')],
      ['Каталог жителей', loadResidents],
      ['Социальные сети', loadSocialLinks]
    ];

    const results = await Promise.allSettled(tasks.map(([, task]) => task()));
    const errors = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push(`${tasks[index][0]}: ${result.reason?.message || 'Ошибка'}`);
      }
    });

    message(
      errors.length
        ? 'Некоторые данные не загрузились: ' + errors.join(' | ')
        : 'Все данные LUX загружены. ✦',
      errors.length > 0
    );
  }

  // =========================
  // АВТОРИЗАЦИЯ
  // =========================

  async function authorize(user) {
    if (!user || !db) throw new Error('Пользователь не авторизован.');

    const { data, error } = await db.from('lux_admins')
      .select('username,role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) throw error;

    if (!data || !['owner', 'editor'].includes(data.role)) {
      await db.auth.signOut();
      throw new Error('Нет доступа к LUX ADMIN. Проверь запись в lux_admins.');
    }

    admin = data;
    adminUserId = user.id;
    createPanel();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!db) {
      message('Supabase не настроен. Проверь supabase-config.js.', true);
      return;
    }

    const button = form.querySelector('[type="submit"]');
    if (button) button.disabled = true;

    message('Проверяем секретный код...');

    try {
      const accessCode = $('accessCode')?.value.trim();
      if (!accessCode) throw new Error('Введи секретный код.');

      const { data: loginData, error: loginError } =
        await db.functions.invoke('hyper-action', {
          body: { code: accessCode }
        });

      if (loginError) throw loginError;

      if (!loginData?.token_hash) {
        throw new Error(
          loginData?.error || 'hyper-action не вернула token_hash.'
        );
      }

      const { data, error } = await db.auth.verifyOtp({
        token_hash: loginData.token_hash,
        type: 'magiclink'
      });

      if (error) throw error;
      if (!data.user) throw new Error('Supabase не вернул пользователя.');

      await authorize(data.user);
      form.reset();
      message('Добро пожаловать в LUX ADMIN! ✦');

    } catch (error) {
      console.error('LUX ADMIN LOGIN:', error);
      message('Не удалось войти: ' + (error.message || 'проверь код и функцию.'), true);
    } finally {
      if (button) button.disabled = false;
    }
  });

  async function initialize() {
    addAdminWinterEffect();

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
