(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const SUPABASE_URL = window.LUX_SUPABASE_URL;
  const SUPABASE_KEY = window.LUX_SUPABASE_ANON_KEY;

  const db =
    window.luxSupabase ||
    window.supabaseClient ||
    window.sb ||
    (
      SUPABASE_URL &&
      SUPABASE_KEY &&
      window.supabase?.createClient
        ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
        : null
    );

  const APPLICATIONS_TABLE = 'lux_applications';
  const NEWS_TABLE = 'lux_news';
  const RESIDENTS_TABLE = 'lux_residents';
  const SOCIAL_TABLE = 'lux_social_links';

  const state = {
    applications: [],
    news: [],
    residents: [],
    socials: [],
    currentApplicationType: 'join',
    currentNewsCategory: 'all'
  };

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]);
  }

  function showMessage(element, message, success = false) {
    if (!element) return;

    element.textContent = message;
    element.style.color = success ? '#8ee6b2' : '#ffaaaa';
  }

  function formatDate(value) {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString('ru-RU');
  }

  function normalize(value) {
    return String(value || '').trim().toLowerCase();
  }

  function setButtonLoading(button, loading, text) {
    if (!button) return;

    if (loading) {
      button.dataset.originalText = button.textContent;
      button.disabled = true;
      button.textContent = text || 'Загрузка...';
    } else {
      button.disabled = false;
      button.textContent =
        button.dataset.originalText || text || 'Сохранить';
    }
  }

  function requireDatabase() {
    if (db) return true;

    alert(
      'Не удалось подключиться к Supabase. Проверь supabase-config.js.'
    );

    return false;
  }

  // ==========================================
  // 1. СТИЛИ АДМИН-ПАНЕЛИ
  // ==========================================

  function injectStyles() {
    if ($('luxAdminExtraStyles')) return;

    const style = document.createElement('style');
    style.id = 'luxAdminExtraStyles';

    style.textContent = `
      #luxDashboard .lux-collapse-title {
        cursor: pointer;
        list-style: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 0;
        font-size: 17px;
        font-weight: 700;
        color: #eef4ff;
        user-select: none;
      }

      #luxDashboard .lux-collapse-title::-webkit-details-marker {
        display: none;
      }

      #luxDashboard .lux-collapse-title::after {
        content: '＋';
        color: #a9d8ff;
        font-size: 20px;
        transition: transform .2s ease;
      }

      #luxDashboard details[open] > .lux-collapse-title::after {
        content: '−';
      }

      #luxDashboard .lux-collapse-content {
        padding-top: 10px;
      }

      #luxDashboard #newsSection,
      #luxDashboard #joinSection,
      #luxDashboard #vacancySection {
        margin-bottom: 16px;
      }

      #luxDashboard #newsSection > details,
      #luxDashboard #joinSection > details,
      #luxDashboard #vacancySection > details {
        width: 100%;
      }

      #luxDashboard #socialSection {
        padding: 14px;
      }

      #luxDashboard #socialSection label {
        display: block;
        margin: 8px 0 5px;
        font-size: 13px;
      }

      #luxDashboard #socialSection input:not([type="checkbox"]),
      #luxDashboard #socialSection textarea,
      #luxDashboard #socialSection select {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 10px;
        min-height: 36px;
        margin-bottom: 8px;
        font-size: 13px;
      }

      #luxDashboard #socialSection textarea {
        min-height: 58px;
        resize: vertical;
      }

      #luxDashboard .lux-admin-status {
        display: inline-block;
        padding: 4px 9px;
        border-radius: 20px;
        font-size: 12px;
        background: rgba(130,170,220,.12);
      }

      #luxDashboard .lux-admin-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }

      #luxDashboard .lux-admin-actions button {
        cursor: pointer;
      }

      #luxDashboard .lux-admin-item {
        padding: 13px;
        margin: 10px 0;
        border: 1px solid rgba(160,190,230,.16);
        border-radius: 12px;
        background: rgba(15,27,48,.65);
      }

      #luxDashboard .lux-admin-item h3 {
        margin: 0 0 8px;
      }

      #luxDashboard .lux-admin-muted {
        opacity: .7;
        font-size: 12px;
      }

      #luxDashboard .lux-admin-empty {
        padding: 15px;
        opacity: .7;
      }

      #luxDashboard .lux-admin-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit,minmax(220px,1fr));
        gap: 12px;
      }

      #luxDashboard .lux-admin-grid input,
      #luxDashboard .lux-admin-grid textarea,
      #luxDashboard .lux-admin-grid select {
        width: 100%;
        box-sizing: border-box;
      }

      @media(max-width:600px) {
        #luxDashboard .lux-collapse-title {
          font-size: 15px;
        }

        #luxDashboard .lux-admin-actions button {
          min-height: 38px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  // ==========================================
  // 2. СОЗДАНИЕ РАЗМЕТКИ ПАНЕЛИ
  // ==========================================

  function createPanel() {
    const root = $('luxDashboard');

    if (!root) return;

    root.innerHTML = `
      <div class="luxAdminHeader">
        <div>
          <div class="lux-winter-label">❄ LUX WINTER EDITION</div>
          <h1>Админ-панель LUX</h1>
          <p>Управление городом, публикациями и заявками.</p>
        </div>

        <button id="luxAdminLogout" type="button">
          Выйти
        </button>
      </div>

      <nav class="luxAdminNav">
        <button type="button" data-section="newsSection">
          📰 Новости
        </button>

        <button type="button" data-section="joinSection">
          🤝 Заявки в город
        </button>

        <button type="button" data-section="vacancySection">
          💼 Вакансии
        </button>

        <button type="button" data-section="residentSection">
          🏘️ Жители
        </button>

        <button type="button" data-section="socialSection">
          🔗 Соцсети
        </button>
      </nav>

      <section class="luxAdminSection card" id="newsSection">
        <details open>
          <summary class="lux-collapse-title">
            📰 Публикации и архив
          </summary>

          <div class="lux-collapse-content">
            <form id="newsForm" class="lux-admin-grid">
              <input
                name="title"
                required
                maxlength="160"
                placeholder="Заголовок новости"
              >

              <select name="category" required>
                <option value="general">Новости</option>
                <option value="infrastructure">Инфраструктура</option>
                <option value="games">Мини-игры</option>
              </select>

              <textarea
                name="content"
                required
                maxlength="10000"
                placeholder="Текст публикации"
              ></textarea>

              <input
                name="image_url"
                type="url"
                placeholder="Ссылка на изображение (необязательно)"
              >

              <label>
                <input name="is_published" type="checkbox" checked>
                Опубликовать сразу
              </label>

              <button type="submit">Сохранить публикацию</button>
              <p id="newsResult" aria-live="polite"></p>
            </form>

            <div class="luxAdminFilters">
              <select id="newsCategoryFilter">
                <option value="all">Все категории</option>
                <option value="general">Новости</option>
                <option value="infrastructure">Инфраструктура</option>
                <option value="games">Мини-игры</option>
              </select>

              <select id="newsStatusFilter">
                <option value="all">Все публикации</option>
                <option value="published">Опубликованные</option>
                <option value="draft">Черновики</option>
                <option value="archived">Архив</option>
              </select>
            </div>

            <div id="newsList">
              <p>Загружаем публикации...</p>
            </div>
          </div>
        </details>
      </section>

      <section class="luxAdminSection card" id="joinSection">
        <details open>
          <summary class="lux-collapse-title">
            🤝 Заявки в город
          </summary>

          <div class="lux-collapse-content">
            <div id="joinApplicationsList">
              <p>Загружаем заявки...</p>
            </div>
          </div>
        </details>
      </section>

      <section class="luxAdminSection card" id="vacancySection">
        <details open>
          <summary class="lux-collapse-title">
            💼 Заявки на вакансии
          </summary>

          <div class="lux-collapse-content">
            <div id="vacancyApplicationsList">
              <p>Загружаем заявки...</p>
            </div>
          </div>
        </details>
      </section>

      <section class="luxAdminSection card" id="residentSection">
        <h2>🏘️ Жители LUX</h2>

        <form id="residentForm" class="lux-admin-grid">
          <input
            name="nickname"
            required
            maxlength="32"
            placeholder="Minecraft-ник"
          >

          <input
            name="role"
            required
            maxlength="80"
            placeholder="Должность"
          >

          <textarea
            name="description"
            maxlength="1000"
            placeholder="Описание жителя"
          ></textarea>

          <input
            name="avatar_url"
            type="url"
            placeholder="Ссылка на аватар (необязательно)"
          >

          <label>
            <input name="is_active" type="checkbox" checked>
            Активный житель
          </label>

          <button type="submit">Добавить жителя</button>
          <p id="residentResult" aria-live="polite"></p>
        </form>

        <div id="residentList">
          <p>Загружаем жителей...</p>
        </div>
      </section>

      <section class="luxAdminSection card" id="socialSection">
        <h2>🔗 Социальные сети</h2>

        <form id="socialForm">
          <input type="hidden" name="id">

          <label for="socialTitle">Название</label>
          <input
            id="socialTitle"
            name="title"
            required
            maxlength="80"
            placeholder="Например, Telegram"
          >

          <label for="socialUrl">Ссылка</label>
          <input
            id="socialUrl"
            name="url"
            required
            type="url"
            placeholder="https://..."
          >

          <label for="socialDescription">Описание</label>
          <textarea
            id="socialDescription"
            name="description"
            maxlength="300"
            rows="2"
            placeholder="Краткое описание"
          ></textarea>

          <label>
            <input name="is_active" type="checkbox" checked>
            Показывать на сайте
          </label>

          <button type="submit">Сохранить ссылку</button>
          <button type="button" id="socialReset">
            Очистить форму
          </button>

          <p id="socialResult" aria-live="polite"></p>
        </form>

        <div id="socialList">
          <p>Загружаем ссылки...</p>
        </div>
      </section>
    `;
  }

  // ==========================================
  // 3. НАВИГАЦИЯ
  // ==========================================

  function bindNavigation() {
    const root = $('luxDashboard');

    if (!root) return;

    root.querySelectorAll('[data-section]').forEach(button => {
      button.addEventListener('click', () => {
        const sectionId = button.dataset.section;
        const section = $(sectionId);

        if (!section) return;

        section.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      });
    });

    $('luxAdminLogout')?.addEventListener('click', () => {
      sessionStorage.removeItem('luxAdminAuthenticated');
      location.href = 'admin.html';
    });
  }

  // ==========================================
  // 4. ЗАГРУЗКА ЗАЯВОК
  // ==========================================

  async function loadApplications(type) {
    if (!db) return [];

    const { data, error } = await db
      .from(APPLICATIONS_TABLE)
      .select('*')
      .eq('application_type', type)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('LUX applications:', error);
      return [];
    }

    return data || [];
  }

  function applicationCard(application, type) {
    const nickname = escapeHTML(
      application.minecraft_nickname ||
      application.nickname ||
      'Не указан'
    );

    const position = escapeHTML(
      application.position || 'Не указана'
    );

    const telegram = escapeHTML(
      application.telegram || 'Не указан'
    );

    const message = escapeHTML(
      application.message || 'Без комментария'
    );

    const status = escapeHTML(
      application.status || 'pending'
    );

    const id = escapeHTML(application.id);

    return `
      <article class="lux-admin-item">
        <h3>${nickname}</h3>

        ${type === 'vacancy'
          ? `<p><b>Должность:</b> ${position}</p>`
          : ''
        }

        <p><b>Контакт (Discord / VK / Telegram):</b> ${telegram}</p>

        <p><b>Сообщение:</b></p>
        <p>${message}</p>

        <p class="lux-admin-muted">
          Дата: ${formatDate(application.created_at)}
        </p>

        <p>
          Статус:
          <span class="lux-admin-status">${status}</span>
        </p>

        <div class="lux-admin-actions">
          <button
            type="button"
            data-application-action="approved"
            data-application-id="${id}"
          >
            Одобрить
          </button>

          <button
            type="button"
            data-application-action="rejected"
            data-application-id="${id}"
          >
            Отклонить
          </button>

          <button
            type="button"
            data-application-action="delete"
            data-application-id="${id}"
          >
            Удалить
          </button>
        </div>
      </article>
    `;
  }

  async function renderApplications(type) {
    const container = type === 'join'
      ? $('joinApplicationsList')
      : $('vacancyApplicationsList');

    if (!container) return;

    container.innerHTML = '<p>Загружаем заявки...</p>';

    const applications = await loadApplications(type);

    state.applications = applications;
    state.currentApplicationType = type;

    if (!applications.length) {
      container.innerHTML = `
        <p class="lux-admin-empty">
          Заявок пока нет.
        </p>
      `;

      return;
    }

    container.innerHTML = applications
      .map(item => applicationCard(item, type))
      .join('');
  }

  async function updateApplicationStatus(id, status) {
    if (!requireDatabase()) return;

    const { error } = await db
      .from(APPLICATIONS_TABLE)
      .update({ status })
      .eq('id', id);

    if (error) {
      console.error(error);
      alert('Не удалось изменить статус заявки: ' + error.message);
      return;
    }

    await renderApplications(state.currentApplicationType);
  }

  async function deleteApplication(id) {
    if (!confirm('Удалить эту заявку?')) return;

    if (!requireDatabase()) return;

    const { error } = await db
      .from(APPLICATIONS_TABLE)
      .delete()
      .eq('id', id);

    if (error) {
      alert('Не удалось удалить заявку: ' + error.message);
      return;
    }

    await renderApplications(state.currentApplicationType);
  }

  function bindApplicationActions() {
    const root = $('luxDashboard');

    root?.addEventListener('click', async event => {
      const button = event.target.closest(
        '[data-application-action]'
      );

      if (!button) return;

      const id = button.dataset.applicationId;
      const action = button.dataset.applicationAction;

      if (action === 'delete') {
        await deleteApplication(id);
        return;
      }

      if (
        action === 'approved' ||
        action === 'rejected'
      ) {
        await updateApplicationStatus(id, action);
      }
    });
  }

  // ==========================================
  // 5. НОВОСТИ
  // ==========================================

  async function loadNews() {
    if (!db) return [];

    const { data, error } = await db
      .from(NEWS_TABLE)
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('LUX news:', error);
      return [];
    }

    state.news = data || [];

    return state.news;
  }

  function getNewsCategoryName(category) {
    const names = {
      general: 'Новости',
      infrastructure: 'Инфраструктура',
      games: 'Мини-игры'
    };

    return names[category] || category || 'Новости';
  }

  function renderNews() {
    const container = $('newsList');

    if (!container) return;

    const categoryFilter =
      $('newsCategoryFilter')?.value || 'all';

    const statusFilter =
      $('newsStatusFilter')?.value || 'all';

    let list = [...state.news];

    if (categoryFilter !== 'all') {
      list = list.filter(
        item => item.category === categoryFilter
      );
    }

    if (statusFilter === 'published') {
      list = list.filter(
        item => item.is_published && !item.is_archived
      );
    } else if (statusFilter === 'draft') {
      list = list.filter(
        item => !item.is_published && !item.is_archived
      );
    } else if (statusFilter === 'archived') {
      list = list.filter(item => item.is_archived);
    }

    if (!list.length) {
      container.innerHTML = `
        <p class="lux-admin-empty">
          Публикации не найдены.
        </p>
      `;

      return;
    }

    container.innerHTML = list.map(item => {
      const id = escapeHTML(item.id);

      const title = escapeHTML(item.title);
      const content = escapeHTML(item.content);

      const category = escapeHTML(
        getNewsCategoryName(item.category)
      );

      const status = item.is_archived
        ? 'В архиве'
        : item.is_published
          ? 'Опубликовано'
          : 'Черновик';

      const image = item.image_url
        ? `<p><a href="${escapeHTML(item.image_url)}" target="_blank" rel="noopener">Открыть изображение</a></p>`
        : '';

      return `
        <article class="lux-admin-item">
          <h3>${title}</h3>

          <p>${category}</p>
          <p>${content}</p>

          ${image}

          <p class="lux-admin-muted">
            ${formatDate(item.created_at)}
          </p>

          <p>
            Статус:
            <span class="lux-admin-status">
              ${status}
            </span>
          </p>

          <div class="lux-admin-actions">
            <button
              type="button"
              data-news-action="edit"
              data-news-id="${id}"
            >
              Изменить
            </button>

            <button
              type="button"
              data-news-action="toggle"
              data-news-id="${id}"
            >
              ${item.is_published ? 'Снять с публикации' : 'Опубликовать'}
            </button>

            <button
              type="button"
              data-news-action="archive"
              data-news-id="${id}"
            >
              ${item.is_archived ? 'Вернуть из архива' : 'В архив'}
            </button>

            <button
              type="button"
              data-news-action="delete"
              data-news-id="${id}"
            >
              Удалить
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  async function refreshNews() {
    await loadNews();
    renderNews();
  }

  async function saveNews(event) {
    event.preventDefault();

    if (!requireDatabase()) return;

    const form = $('newsForm');
    const result = $('newsResult');

    if (!form) return;

    const button = form.querySelector(
      'button[type="submit"]'
    );

    const values = new FormData(form);

    const payload = {
      title: String(values.get('title') || '').trim(),
      category: String(values.get('category') || 'general'),
      content: String(values.get('content') || '').trim(),
      image_url: String(values.get('image_url') || '').trim() || null,
      is_published: values.get('is_published') === 'on',
      is_archived: false
    };

    if (!payload.title || !payload.content) {
      showMessage(result, 'Заполни заголовок и текст.');
      return;
    }

    setButtonLoading(button, true, 'Сохраняем...');

    try {
      const { error } = await db
        .from(NEWS_TABLE)
        .insert(payload);

      if (error) throw error;

      form.reset();

      const checkbox = form.elements.is_published;
      if (checkbox) checkbox.checked = true;

      showMessage(result, 'Публикация сохранена.', true);

      await refreshNews();

    } catch (error) {
      console.error(error);
      showMessage(result, 'Ошибка: ' + error.message);

    } finally {
      setButtonLoading(button, false);
    }
  }

  async function editNews(id) {
    const item = state.news.find(
      news => String(news.id) === String(id)
    );

    if (!item) return;

    const form = $('newsForm');

    form.elements.title.value = item.title || '';
    form.elements.category.value = item.category || 'general';
    form.elements.content.value = item.content || '';
    form.elements.image_url.value = item.image_url || '';
    form.elements.is_published.checked = !!item.is_published;

    form.dataset.editId = item.id;

    const button = form.querySelector(
      'button[type="submit"]'
    );

    if (button) button.textContent = 'Сохранить изменения';

    form.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  }

  async function updateNews(id, changes) {
    if (!requireDatabase()) return;

    const { error } = await db
      .from(NEWS_TABLE)
      .update(changes)
      .eq('id', id);

    if (error) {
      alert('Ошибка изменения публикации: ' + error.message);
      return;
    }

    await refreshNews();
  }

  async function deleteNews(id) {
    if (!confirm('Удалить публикацию без возможности восстановления?')) {
      return;
    }

    if (!requireDatabase()) return;

    const { error } = await db
      .from(NEWS_TABLE)
      .delete()
      .eq('id', id);

    if (error) {
      alert('Ошибка удаления: ' + error.message);
      return;
    }

    await refreshNews();
  }

  async function handleNewsActions(event) {
    const button = event.target.closest('[data-news-action]');

    if (!button) return;

    const id = button.dataset.newsId;
    const action = button.dataset.newsAction;

    const item = state.news.find(
      news => String(news.id) === String(id)
    );

    if (!item) return;

    if (action === 'edit') {
      editNews(id);
      return;
    }

    if (action === 'toggle') {
      await updateNews(id, {
        is_published: !item.is_published,
        is_archived: false
      });

      return;
    }

    if (action === 'archive') {
      await updateNews(id, {
        is_archived: !item.is_archived
      });

      return;
    }

    if (action === 'delete') {
      await deleteNews(id);
    }
  }

  // ==========================================
  // 6. ЖИТЕЛИ
  // ==========================================

  async function loadResidents() {
    if (!db) return [];

    const { data, error } = await db
      .from(RESIDENTS_TABLE)
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('LUX residents:', error);
      return [];
    }

    state.residents = data || [];

    return state.residents;
  }

  function renderResidents() {
    const container = $('residentList');

    if (!container) return;

    if (!state.residents.length) {
      container.innerHTML = `
        <p class="lux-admin-empty">
          Жителей пока нет.
        </p>
      `;

      return;
    }

    container.innerHTML = state.residents.map(resident => {
      const id = escapeHTML(resident.id);

      return `
        <article class="lux-admin-item">
          <h3>${escapeHTML(resident.nickname)}</h3>

          <p>
            Должность:
            ${escapeHTML(resident.role || 'Житель')}
          </p>

          <p>
            ${escapeHTML(resident.description || '')}
          </p>

          <p>
            Статус:
            ${resident.is_active ? 'Активен' : 'Неактивен'}
          </p>

          <div class="lux-admin-actions">
            <button
              type="button"
              data-resident-action="toggle"
              data-resident-id="${id}"
            >
              ${resident.is_active ? 'Отключить' : 'Активировать'}
            </button>

            <button
              type="button"
              data-resident-action="delete"
              data-resident-id="${id}"
            >
              Удалить
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  async function refreshResidents() {
    await loadResidents();
    renderResidents();
  }

  async function saveResident(event) {
    event.preventDefault();

    if (!requireDatabase()) return;

    const form = $('residentForm');
    const result = $('residentResult');

    const values = new FormData(form);

    const payload = {
      nickname: String(values.get('nickname') || '').trim(),
      role: String(values.get('role') || 'Житель').trim(),
      description: String(values.get('description') || '').trim(),
      avatar_url: String(values.get('avatar_url') || '').trim() || null,
      is_active: values.get('is_active') === 'on'
    };

    if (!payload.nickname) {
      showMessage(result, 'Укажи Minecraft-ник.');
      return;
    }

    const button = form.querySelector(
      'button[type="submit"]'
    );

    setButtonLoading(button, true, 'Добавляем...');

    try {
      const { error } = await db
        .from(RESIDENTS_TABLE)
        .insert(payload);

      if (error) throw error;

      form.reset();

      form.elements.is_active.checked = true;

      showMessage(result, 'Житель добавлен.', true);

      await refreshResidents();

    } catch (error) {
      console.error(error);
      showMessage(result, 'Ошибка: ' + error.message);

    } finally {
      setButtonLoading(button, false);
    }
  }

  async function handleResidentActions(event) {
    const button = event.target.closest(
      '[data-resident-action]'
    );

    if (!button) return;

    const id = button.dataset.residentId;
    const action = button.dataset.residentAction;

    const resident = state.residents.find(
      item => String(item.id) === String(id)
    );

    if (!resident) return;

    if (action === 'toggle') {
      const { error } = await db
        .from(RESIDENTS_TABLE)
        .update({
          is_active: !resident.is_active
        })
        .eq('id', id);

      if (error) {
        alert(error.message);
        return;
      }

      await refreshResidents();
    }

    if (action === 'delete') {
      if (!confirm('Удалить жителя?')) return;

      const { error } = await db
        .from(RESIDENTS_TABLE)
        .delete()
        .eq('id', id);

      if (error) {
        alert(error.message);
        return;
      }

      await refreshResidents();
    }
  }

  // ==========================================
  // 7. СОЦИАЛЬНЫЕ СЕТИ
  // ==========================================

  async function loadSocialLinks() {
    if (!db) return [];

    const { data, error } = await db
      .from(SOCIAL_TABLE)
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('LUX social links:', error);
      return [];
    }

    state.socials = data || [];

    return state.socials;
  }

  function renderSocialLinks() {
    const container = $('socialList');

    if (!container) return;

    if (!state.socials.length) {
      container.innerHTML = `
        <p class="lux-admin-empty">
          Ссылок пока нет.
        </p>
      `;

      return;
    }

    container.innerHTML = state.socials.map(item => `
      <article class="lux-admin-item">
        <h3>${escapeHTML(item.title)}</h3>

        <p>
          <a
            href="${escapeHTML(item.url)}"
            target="_blank"
            rel="noopener"
          >
            ${escapeHTML(item.url)}
          </a>
        </p>

        <p>${escapeHTML(item.description || '')}</p>

        <p>
          ${item.is_active ? 'Показывается на сайте' : 'Скрыта'}
        </p>

        <div class="lux-admin-actions">
          <button
            type="button"
            data-social-action="edit"
            data-social-id="${escapeHTML(item.id)}"
          >
            Изменить
          </button>

          <button
            type="button"
            data-social-action="toggle"
            data-social-id="${escapeHTML(item.id)}"
          >
            ${item.is_active ? 'Скрыть' : 'Показать'}
          </button>

          <button
            type="button"
            data-social-action="delete"
            data-social-id="${escapeHTML(item.id)}"
          >
            Удалить
          </button>
        </div>
      </article>
    `).join('');
  }

  async function refreshSocialLinks() {
    await loadSocialLinks();
    renderSocialLinks();
  }

  function resetSocialForm() {
    const form = $('socialForm');

    if (!form) return;

    form.reset();

    form.elements.id.value = '';
    form.elements.is_active.checked = true;

    const button = form.querySelector(
      'button[type="submit"]'
    );

    if (button) button.textContent = 'Сохранить ссылку';
  }

  async function saveSocialLink(event) {
    event.preventDefault();

    if (!requireDatabase()) return;

    const form = $('socialForm');
    const result = $('socialResult');

    const values = new FormData(form);

    const id = String(values.get('id') || '').trim();

    const payload = {
      title: String(values.get('title') || '').trim(),
      url: String(values.get('url') || '').trim(),
      description: String(values.get('description') || '').trim(),
      is_active: values.get('is_active') === 'on'
    };

    if (!payload.title || !payload.url) {
      showMessage(result, 'Заполни название и ссылку.');
      return;
    }

    const button = form.querySelector(
      'button[type="submit"]'
    );

    setButtonLoading(button, true, 'Сохраняем...');

    try {
      let response;

      if (id) {
        response = await db
          .from(SOCIAL_TABLE)
          .update(payload)
          .eq('id', id);
      } else {
        response = await db
          .from(SOCIAL_TABLE)
          .insert(payload);
      }

      if (response.error) throw response.error;

      resetSocialForm();

      showMessage(result, 'Ссылка сохранена.', true);

      await refreshSocialLinks();

    } catch (error) {
      console.error(error);
      showMessage(result, 'Ошибка: ' + error.message);

    } finally {
      setButtonLoading(button, false);
    }
  }

  function editSocialLink(id) {
    const item = state.socials.find(
      social => String(social.id) === String(id)
    );

    if (!item) return;

    const form = $('socialForm');

    form.elements.id.value = item.id;
    form.elements.title.value = item.title || '';
    form.elements.url.value = item.url || '';
    form.elements.description.value = item.description || '';
    form.elements.is_active.checked = !!item.is_active;

    const button = form.querySelector(
      'button[type="submit"]'
    );

    if (button) button.textContent = 'Сохранить изменения';

    form.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  }

  async function handleSocialActions(event) {
    const button = event.target.closest(
      '[data-social-action]'
    );

    if (!button) return;

    const id = button.dataset.socialId;
    const action = button.dataset.socialAction;

    const item = state.socials.find(
      social => String(social.id) === String(id)
    );

    if (!item) return;

    if (action === 'edit') {
      editSocialLink(id);
      return;
    }

    if (action === 'toggle') {
      const { error } = await db
        .from(SOCIAL_TABLE)
        .update({
          is_active: !item.is_active
        })
        .eq('id', id);

      if (error) {
        alert(error.message);
        return;
      }

      await refreshSocialLinks();
      return;
    }

    if (action === 'delete') {
      if (!confirm('Удалить ссылку?')) return;

      const { error } = await db
        .from(SOCIAL_TABLE)
        .delete()
        .eq('id', id);

      if (error) {
        alert(error.message);
        return;
      }

      await refreshSocialLinks();
    }
  }

  // ==========================================
  // 8. ОБРАБОТЧИКИ ФОРМ И СПИСКОВ
  // ==========================================

  function bindPanel() {
    $('newsForm')?.addEventListener(
      'submit',
      saveNews
    );

    $('newsCategoryFilter')?.addEventListener(
      'change',
      renderNews
    );

    $('newsStatusFilter')?.addEventListener(
      'change',
      renderNews
    );

    $('newsList')?.addEventListener(
      'click',
      handleNewsActions
    );

    $('residentForm')?.addEventListener(
      'submit',
      saveResident
    );

    $('residentList')?.addEventListener(
      'click',
      handleResidentActions
    );

    $('socialForm')?.addEventListener(
      'submit',
      saveSocialLink
    );

    $('socialReset')?.addEventListener(
      'click',
      resetSocialForm
    );

    $('socialList')?.addEventListener(
      'click',
      handleSocialActions
    );

    bindApplicationActions();
    bindNavigation();
  }

  // ==========================================
  // 9. ЗАГРУЗКА ДАННЫХ
  // ==========================================

  async function loadEverything() {
    if (!requireDatabase()) return;

    await Promise.all([
      refreshNews(),
      renderApplications('join'),
      renderApplications('vacancy'),
      refreshResidents(),
      refreshSocialLinks()
    ]);
  }

  // ==========================================
  // 10. ИНИЦИАЛИЗАЦИЯ
  // ==========================================

  function init() {
    injectStyles();

    createPanel();

    bindPanel();

    loadEverything();
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      init,
      { once: true }
    );
  } else {
    init();
  }

})();
