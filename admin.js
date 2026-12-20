(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const SUPABASE_URL = window.LUX_SUPABASE_URL;
  const SUPABASE_KEY = window.LUX_SUPABASE_ANON_KEY;

  const db = window.luxSupabase ||
    window.supabaseClient ||
    window.sb ||
    (
      SUPABASE_URL &&
      SUPABASE_KEY &&
      window.supabase?.createClient
        ? window.supabase.createClient(
            SUPABASE_URL,
            SUPABASE_KEY
          )
        : null
    );

  const TABLES = {
    admins: 'lux_admins',
    news: 'lux_news',
    applications: 'lux_applications',
    residents: 'lux_residents',
    socials: 'lux_social_links'
  };

  const CATEGORIES = [
    'Новости',
    'Инфраструктура',
    'Мини-игры'
  ];

  let admin = null;
  let adminUserId = null;
  let news = [];
  let applications = {
    join: [],
    vacancy: []
  };
  let residents = [];
  let socials = [];
  let newsEditingId = null;
  let newsFilter = 'all';

  const applicationFilters = {
    join: 'all',
    vacancy: 'all'
  };

  const applicationViews = {
    join: 'active',
    vacancy: 'active'
  };

  const esc = value => String(value ?? '').replace(
    /[&<>"']/g,
    character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[character]
  );

  const date = value => {
    if (!value) return '—';

    const parsed = new Date(value);

    return Number.isNaN(parsed.getTime())
      ? '—'
      : parsed.toLocaleString('ru-RU');
  };

  function notify(message, error = false) {
    const element = $('adminNotice') || $('status');

    if (!element) return;

    element.textContent = message;
    element.style.color = error
      ? '#ffd2cd'
      : '#e4efd7';
    element.hidden = false;
  }

  let confirmationPending = false;

  function confirmAction(message) {
    if (confirmationPending) {
      return Promise.resolve(false);
    }

    confirmationPending = true;

    const previousFocus = document.activeElement;

    return new Promise(resolve => {
      const dialog = document.createElement('dialog');

      dialog.className = 'admin-confirm';
      dialog.setAttribute(
        'aria-labelledby',
        'adminConfirmTitle'
      );

      dialog.innerHTML = `
        <h2 id="adminConfirmTitle">
          Подтвердить действие
        </h2>

        <p class="confirm-message"></p>

        <div class="confirm-actions">
          <button type="button" data-confirm-no>
            Отмена
          </button>

          <button type="button" data-confirm-yes>
            Подтвердить
          </button>
        </div>
      `;

      dialog.querySelector(
        '.confirm-message'
      ).textContent = message;

      let accepted = false;

      dialog.querySelector(
        '[data-confirm-no]'
      ).onclick = () => {
        dialog.close();
      };

      dialog.querySelector(
        '[data-confirm-yes]'
      ).onclick = () => {
        accepted = true;
        dialog.close();
      };

      dialog.addEventListener('click', event => {
        if (event.target === dialog) {
          dialog.close();
        }
      });

      dialog.addEventListener('close', () => {
        confirmationPending = false;
        dialog.remove();
        previousFocus?.focus();
        resolve(accepted);
      }, {
        once: true
      });

      document.body.append(dialog);
      dialog.showModal();

      dialog.querySelector(
        '[data-confirm-no]'
      ).focus();
    });
  }

  function requestText(message, initialValue = '') {
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const dialog = document.createElement('dialog');

      dialog.className = 'admin-confirm';
      dialog.setAttribute('aria-label', message);

      dialog.innerHTML = `
        <form>
          <label class="admin-input-label"></label>

          <textarea
            rows="3"
            maxlength="2000"
            aria-label="Ответ"
          ></textarea>

          <div class="confirm-actions">
            <button type="button" data-input-cancel>
              Отмена
            </button>

            <button type="submit">
              Сохранить
            </button>
          </div>
        </form>
      `;

      dialog.querySelector(
        'label'
      ).textContent = message;

      const input = dialog.querySelector('textarea');

      input.value = initialValue;

      let result = null;

      dialog.querySelector('form').onsubmit = event => {
        event.preventDefault();

        result = input.value;
        dialog.close();
      };

      dialog.querySelector(
        '[data-input-cancel]'
      ).onclick = () => {
        dialog.close();
      };

      dialog.addEventListener('close', () => {
        dialog.remove();
        previousFocus?.focus();
        resolve(result);
      }, {
        once: true
      });

      document.body.append(dialog);
      dialog.showModal();
      input.focus();
    });
  }

  function checkAdmin() {
    if (!db || !admin || !adminUserId) {
      throw new Error(
        'Нет доступа администратора.'
      );
    }
  }

  function checkDatabase() {
    if (!db) {
      throw new Error(
        'Supabase не подключён. Проверь конфигурацию.'
      );
    }
  }

  function handleError(error, prefix = 'Ошибка') {
    console.error('LUX ADMIN:', error);

    notify(
      `${prefix}: ${error?.message || error}`,
      true
    );
  }

  function addStyles() {
    if ($('luxAdminStyles')) return;

    const style = document.createElement('style');

    style.id = 'luxAdminStyles';

    style.textContent = `
      #luxDashboard {
        max-width: 1050px;
        margin: 30px auto;
        padding: 15px;
        color: #eef4ff;
        font-family: system-ui, sans-serif;
      }

      #luxDashboard .card {
        padding: 20px;
        margin-bottom: 18px;
        border: 1px solid #b9d5ff35;
        border-radius: 18px;
        background: linear-gradient(
          145deg,
          #101b30,
          #14243a
        );
        scroll-margin-top: 85px;
      }

      #luxDashboard input:not([type=checkbox]),
      #luxDashboard textarea,
      #luxDashboard select {
        width: 100%;
        box-sizing: border-box;
        padding: 12px;
        margin: 7px 0 14px;
        border: 1px solid #526b91;
        border-radius: 10px;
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
        background: linear-gradient(
          130deg,
          #f4f7fc,
          #a9b8ce
        );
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
        padding: 16px;
        margin: 12px 0;
        border: 1px solid #b9d5ff35;
        border-radius: 14px;
        background: #0b1528;
      }

      #luxDashboard .item p {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      #luxDashboard .muted {
        color: #a9b8d0;
        font-size: 13px;
      }

      #luxDashboard .badge {
        display: inline-block;
        padding: 5px 10px;
        margin: 3px;
        border-radius: 20px;
        background: #8bc5ff20;
        color: #b9d9ff;
        font-size: 12px;
      }

      #luxDashboard .toolbar,
      #luxDashboard .nav {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        align-items: center;
      }

      #luxDashboard .nav {
        padding: 10px;
        margin-bottom: 18px;
        border: 1px solid #b9d5ff35;
        border-radius: 14px;
        background: #101b30;
      }

      #luxDashboard .nav button {
        background: #203653;
        color: white;
      }

      #luxDashboard h1,
      #luxDashboard h2 {
        color: #d9edff;
      }

      #luxDashboard .empty {
        padding: 18px;
        color: #a9b8d0;
      }

      @media (max-width: 600px) {
        #luxDashboard {
          padding: 10px;
        }

        #luxDashboard .card {
          padding: 14px;
        }

        #luxDashboard .nav button {
          flex: 1 1 40%;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function createPanel() {
    if ($('luxDashboard')) return;

    const panel = document.createElement('section');

    panel.id = 'luxDashboard';

    panel.innerHTML = `
      <p
        id="adminNotice"
        role="status"
        aria-live="polite"
        hidden
      ></p>

      <div class="card">
        <small>LUMINOUS URBAN XPERIENCE</small>
        <h1>✦ LUX ADMIN</h1>
        <p id="luxAdminName"></p>

        <button class="danger" id="luxLogout">
          Выйти
        </button>
      </div>

      <nav class="nav">
        <button data-section="newsEditor">
          Создать новость
        </button>

        <button data-section="newsSection">
          Новости
        </button>

        <button data-section="joinSection">
          Вступление
        </button>

        <button data-section="vacancySection">
          Вакансии
        </button>

        <button data-section="residentSection">
          Жители
        </button>

        <button data-section="socialSection">
          Соцсети
        </button>
      </nav>

      <section class="card" id="newsEditor">
        <h2 id="newsFormTitle">
          Создать публикацию
        </h2>

        <form id="newsForm">
          <label>Заголовок</label>
          <input
            id="newsTitle"
            maxlength="160"
            required
          >

          <label>Категория</label>

          <select id="newsCategory">
            <option>Новости</option>
            <option>Инфраструктура</option>
            <option>Мини-игры</option>
          </select>

          <label>Текст публикации</label>

          <textarea
            id="newsContent"
            rows="7"
            maxlength="10000"
            required
          ></textarea>

          <label>
            <input
              type="checkbox"
              id="newsPublished"
            >
            Опубликовать сразу
          </label>

          <button
            type="submit"
            class="primary"
            id="newsSave"
          >
            Сохранить
          </button>

          <button
            type="button"
            class="secondary"
            id="newsCancel"
            hidden
          >
            Отмена
          </button>
        </form>
      </section>

      <section class="card" id="newsSection">
        <h2>Новости и архив</h2>

        <div class="toolbar" id="newsFilters">
          <button
            class="primary"
            data-filter="all"
          >
            Все
          </button>

          <button
            class="secondary"
            data-filter="Новости"
          >
            Новости
          </button>

          <button
            class="secondary"
            data-filter="Инфраструктура"
          >
            Инфраструктура
          </button>

          <button
            class="secondary"
            data-filter="Мини-игры"
          >
            Мини-игры
          </button>

          <button
            class="secondary"
            data-filter="draft"
          >
            Архив
          </button>
        </div>

        <div id="newsList">
          Загрузка...
        </div>
      </section>

      <section class="card" id="joinSection">
        <h2>Заявки на вступление</h2>
        <p id="joinCount" class="muted"></p>

        <div class="toolbar" id="joinFilters">
          <button
            class="primary"
            data-status="all"
          >
            Все
          </button>

          <button
            class="secondary"
            data-status="pending"
          >
            Ожидают
          </button>

          <button
            class="secondary"
            data-status="approved"
          >
            Одобрены
          </button>

          <button
            class="secondary"
            data-status="rejected"
          >
            Отклонены
          </button>
        </div>

        <div class="toolbar">
          <button
            class="secondary"
            data-application-filter="active"
            data-type="join"
          >
            Активные
          </button>

          <button
            class="secondary"
            data-application-filter="archived"
            data-type="join"
          >
            Архив
          </button>

          <button
            class="secondary"
            id="refreshJoin"
          >
            Обновить
          </button>
        </div>

        <div id="joinList">
          Загрузка...
        </div>
      </section>

      <section class="card" id="vacancySection">
        <h2>Заявки на вакансии</h2>
        <p id="vacancyCount" class="muted"></p>

        <div class="toolbar" id="vacancyFilters">
          <button
            class="primary"
            data-status="all"
          >
            Все
          </button>

          <button
            class="secondary"
            data-status="pending"
          >
            Ожидают
          </button>

          <button
            class="secondary"
            data-status="approved"
          >
            Одобрены
          </button>

          <button
            class="secondary"
            data-status="rejected"
          >
            Отклонены
          </button>
        </div>

        <div class="toolbar">
          <button
            class="secondary"
            data-application-filter="active"
            data-type="vacancy"
          >
            Активные
          </button>

          <button
            class="secondary"
            data-application-filter="archived"
            data-type="vacancy"
          >
            Архив
          </button>

          <button
            class="secondary"
            id="refreshVacancy"
          >
            Обновить
          </button>
        </div>

        <div id="vacancyList">
          Загрузка...
        </div>
      </section>

      <section class="card" id="residentSection">
        <h2>Жители LUX</h2>

        <form id="residentForm">
          <label>Minecraft-ник</label>

          <input
            id="residentNickname"
            maxlength="32"
            required
          >

          <label>Должность</label>

          <input
            id="residentRole"
            maxlength="80"
            value="Житель"
            required
          >

          <label>Описание</label>

          <textarea
            id="residentDescription"
            maxlength="1500"
          ></textarea>

          <button type="submit" class="primary">
            Добавить жителя
          </button>
        </form>

        <input
          id="residentSearch"
          type="search"
          placeholder="Поиск жителя"
        >

        <div id="residentList">
          Загрузка...
        </div>
      </section>

      <section class="card" id="socialSection">
        <h2>Социальные сети</h2>

        <form id="socialForm">
          <input
            type="hidden"
            id="socialId"
          >

          <label>Название</label>

          <input
            id="socialName"
            maxlength="80"
            required
          >

          <label>Ссылка</label>

          <input
            id="socialUrl"
            type="url"
            required
          >

          <label>Иконка</label>

          <input
            id="socialIcon"
            maxlength="16"
            value="🔗"
          >

          <label>Описание</label>

          <textarea
            id="socialDescription"
            maxlength="300"
          ></textarea>

          <label>Порядок сортировки</label>

          <input
            id="socialOrder"
            type="number"
            value="0"
          >

          <label>
            <input
              id="socialActive"
              type="checkbox"
              checked
            >
            Показывать на сайте
          </label>

          <button
            type="submit"
            class="primary"
            id="socialSave"
          >
            Добавить ссылку
          </button>

          <button
            type="button"
            class="secondary"
            id="socialCancel"
          >
            Очистить
          </button>
        </form>

        <div id="socialList">
          Загрузка...
        </div>
      </section>
    `;

    const main = document.querySelector('main');

    if (!main) {
      throw new Error(
        'В admin.html отсутствует тег main.'
      );
    }

    main.appendChild(panel);

    $('luxAdminName').textContent =
      `${admin.username || 'Администратор'} · ${admin.role}`;

    bindPanel();
    loadAll();
  }

  function bindNavigation() {
    $('luxDashboard')
      .querySelector('.nav')
      .addEventListener('click', event => {
        const button = event.target.closest(
          '[data-section]'
        );

        if (!button) return;

        $(button.dataset.section)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      });

    $('luxLogout').addEventListener(
      'click',
      async () => {
        if (!await confirmAction(
          'Выйти из админ-панели?'
        )) {
          return;
        }

        const { error } = await db.auth.signOut();

        if (error) {
          handleError(error, 'Выход');
          return;
        }

        admin = null;
        adminUserId = null;

        $('luxDashboard')?.remove();

        notify('Вы вышли из системы.');
      }
    );
  }

  async function loadNews() {
    checkAdmin();

    const { data, error } = await db
      .from(TABLES.news)
      .select(
        'id,title,content,category,published,' +
        'created_at,archived_at,is_archived,image_url'
      )
      .order('created_at', {
        ascending: false
      });

    if (error) throw error;

    news = data || [];

    renderNews();
  }

  function renderNews() {
    const list = $('newsList');

    if (!list) return;

    let items = [...news];

    if (newsFilter === 'draft') {
      items = items.filter(item =>
        !item.published ||
        item.is_archived ||
        item.archived_at
      );
    } else if (newsFilter !== 'all') {
      items = items.filter(
        item => item.category === newsFilter
      );
    }

    if (!items.length) {
      list.innerHTML = `
        <p class="empty">
          Публикаций нет.
        </p>
      `;

      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">
          ${esc(item.category)}
        </span>

        <span class="badge">
          ${
            item.is_archived || item.archived_at
              ? 'Архив'
              : item.published
                ? 'Опубликовано'
                : 'Черновик'
          }
        </span>

        <h3>${esc(item.title)}</h3>
        <p>${esc(item.content)}</p>

        <p class="muted">
          ${esc(date(item.created_at))}
        </p>

        ${
          item.image_url
            ? `
              <a
                href="${esc(item.image_url)}"
                target="_blank"
                rel="noopener noreferrer"
              >
                Изображение
              </a>
            `
            : ''
        }

        <div class="toolbar">
          <button
            class="secondary"
            data-news-edit="${esc(item.id)}"
          >
            Изменить
          </button>

          <button
            class="secondary"
            data-news-publish="${esc(item.id)}"
          >
            ${
              item.published
                ? 'Снять с публикации'
                : 'Опубликовать'
            }
          </button>

          <button
            class="secondary"
            data-news-archive="${esc(item.id)}"
          >
            ${
              item.is_archived || item.archived_at
                ? 'Вернуть из архива'
                : 'В архив'
            }
          </button>

          <button
            class="danger"
            data-news-delete="${esc(item.id)}"
          >
            Удалить
          </button>
        </div>
      </article>
    `).join('');
  }

  function resetNewsForm() {
    newsEditingId = null;

    $('newsForm').reset();

    $('newsFormTitle').textContent =
      'Создать публикацию';

    $('newsSave').textContent = 'Сохранить';
    $('newsCancel').hidden = true;
  }

  async function saveNews(event) {
    event.preventDefault();
    checkAdmin();

    const button = $('newsSave');

    button.disabled = true;

    try {
      const payload = {
        title: $('newsTitle').value.trim(),
        content: $('newsContent').value.trim(),
        category: $('newsCategory').value,
        published: $('newsPublished').checked,
        is_archived: false,
        archived_at: null
      };

      if (!payload.title || !payload.content) {
        throw new Error(
          'Заполни заголовок и текст.'
        );
      }

      if (!CATEGORIES.includes(payload.category)) {
        throw new Error(
          'Неизвестная категория.'
        );
      }

      const query = newsEditingId
        ? db
            .from(TABLES.news)
            .update(payload)
            .eq('id', newsEditingId)
        : db
            .from(TABLES.news)
            .insert(payload);

      const { error } = await query;

      if (error) throw error;

      resetNewsForm();

      await loadNews();

      notify('Публикация сохранена.');
    } catch (error) {
      handleError(error, 'Новости');
    } finally {
      button.disabled = false;
    }
  }

  function editNews(id) {
    const item = news.find(
      entry => String(entry.id) === String(id)
    );

    if (!item) return;

    newsEditingId = item.id;

    $('newsTitle').value = item.title || '';
    $('newsContent').value = item.content || '';
    $('newsCategory').value =
      item.category || 'Новости';

    $('newsPublished').checked =
      !!item.published;

    $('newsFormTitle').textContent =
      'Редактирование публикации';

    $('newsSave').textContent =
      'Сохранить изменения';

    $('newsCancel').hidden = false;

    $('newsEditor').scrollIntoView({
      behavior: 'smooth'
    });
  }

  async function handleNewsClick(event) {
    const button = event.target.closest('button');

    if (!button) return;

    try {
      const editId = button.dataset.newsEdit;
      const publishId = button.dataset.newsPublish;
      const archiveId = button.dataset.newsArchive;
      const deleteId = button.dataset.newsDelete;

      if (editId) {
        editNews(editId);
        return;
      }

      if (publishId) {
        const item = news.find(
          entry => String(entry.id) === publishId
        );

        if (!item) return;

        const { error } = await db
          .from(TABLES.news)
          .update({
            published: !item.published
          })
          .eq('id', publishId);

        if (error) throw error;

        await loadNews();

        notify(
          'Статус публикации изменён.'
        );
      }

      if (archiveId) {
        const item = news.find(
          entry => String(entry.id) === archiveId
        );

        if (!item) return;

        const archived = !(
          item.is_archived ||
          item.archived_at
        );

        const { error } = await db
          .from(TABLES.news)
          .update({
            is_archived: archived,

            archived_at: archived
              ? new Date().toISOString()
              : null,

            published: archived
              ? false
              : item.published
          })
          .eq('id', archiveId);

        if (error) throw error;

        await loadNews();

        notify('Архив обновлён.');
      }

      if (deleteId) {
        if (!await confirmAction(
          'Удалить публикацию навсегда?'
        )) {
          return;
        }

        const { error } = await db
          .from(TABLES.news)
          .delete()
          .eq('id', deleteId);

        if (error) throw error;

        await loadNews();

        notify('Публикация удалена.');
      }
    } catch (error) {
      handleError(error, 'Новости');
    }
  }

  async function loadApplications(type) {
    checkAdmin();

    const list = $(
      type === 'join'
        ? 'joinList'
        : 'vacancyList'
    );

    list.textContent = 'Загружаем заявки...';

    const { data, error } = await db
      .from(TABLES.applications)
      .select(
        'id,minecraft_nickname,telegram,message,' +
        'status,created_at,application_type,position,' +
        'reviewed_by,reviewed_at,admin_comment,archived_at'
      )
      .eq('application_type', type)
      .order('created_at', {
        ascending: false
      });

    if (error) throw error;

    applications[type] = data || [];

    renderApplications(type);
  }

  function renderApplications(type) {
    const list = $(
      type === 'join'
        ? 'joinList'
        : 'vacancyList'
    );

    const count = $(
      type === 'join'
        ? 'joinCount'
        : 'vacancyCount'
    );

    const source = applications[type] || [];
    const view = applicationViews[type];

    const visible = source.filter(item =>
      view === 'archived'
        ? !!item.archived_at
        : !item.archived_at
    );

    const filter = applicationFilters[type];

    const items = filter === 'all'
      ? visible
      : visible.filter(
          item => item.status === filter
        );

    count.textContent =
      `Всего: ${source.length} · ` +
      `В архиве: ${
        source.filter(
          item => item.archived_at
        ).length
      } · Показано: ${items.length}`;

    if (!items.length) {
      list.innerHTML = view === 'archived'
        ? `
          <p class="empty">
            В архиве пока нет заявок.
          </p>
        `
        : `
          <p class="empty">
            Активных заявок нет.
          </p>
        `;

      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <span class="badge">
          ${esc(item.status)}
        </span>

        ${
          item.archived_at
            ? `
              <span class="badge">
                В архиве
              </span>
            `
            : ''
        }

        <h3>${esc(item.minecraft_nickname)}</h3>

        ${
          type === 'vacancy'
            ? `
              <p>
                <b>Должность:</b>
                ${esc(item.position || 'Не указана')}
              </p>
            `
            : ''
        }

        <p>
          <b>Контакт:</b>
          ${esc(item.telegram || 'Не указан')}
        </p>

        <p><b>Сообщение:</b></p>

        <p>
          ${esc(item.message || 'Нет сообщения')}
        </p>

        <p class="muted">
          Дата: ${esc(date(item.created_at))}
        </p>

        ${
          item.admin_comment
            ? `
              <p>
                <b>Комментарий администрации:</b>
                ${esc(item.admin_comment)}
              </p>
            `
            : ''
        }

        ${
          item.reviewed_at
            ? `
              <p class="muted">
                Рассмотрена:
                ${esc(date(item.reviewed_at))}
              </p>
            `
            : ''
        }

        ${
          !item.archived_at &&
          item.status === 'pending'
            ? `
              <div class="toolbar">
                <button
                  class="success"
                  data-review="approved"
                  data-type="${type}"
                  data-id="${esc(item.id)}"
                >
                  Одобрить
                </button>

                <button
                  class="danger"
                  data-review="rejected"
                  data-type="${type}"
                  data-id="${esc(item.id)}"
                >
                  Отклонить
                </button>
              </div>
            `
            : ''
        }

        ${
          !item.archived_at &&
          item.status === 'approved' &&
          type === 'join'
            ? `
              <button
                class="secondary"
                data-create-resident="${esc(item.id)}"
              >
                Создать жителя
              </button>
            `
            : ''
        }

        <div class="toolbar">
          ${
            item.archived_at
              ? `
                <button
                  class="success"
                  data-application-restore="${esc(item.id)}"
                  data-type="${type}"
                >
                  Восстановить
                </button>
              `
              : `
                <button
                  class="secondary"
                  data-application-archive="${esc(item.id)}"
                  data-type="${type}"
                >
                  В архив
                </button>
              `
          }

          <button
            class="danger"
            data-application-delete="${esc(item.id)}"
            data-type="${type}"
          >
            Удалить навсегда
          </button>
        </div>
      </article>
    `).join('');
  }

  async function reviewApplication(
    id,
    type,
    newStatus
  ) {
    checkAdmin();

    if (!['join', 'vacancy'].includes(type)) {
      throw new Error(
        'Неизвестный тип заявки.'
      );
    }

    if (![
      'approved',
      'rejected'
    ].includes(newStatus)) {
      throw new Error(
        'Неизвестный статус.'
      );
    }

    const item = applications[type].find(
      entry => String(entry.id) === String(id)
    );

    if (
      !item ||
      item.status !== 'pending' ||
      item.archived_at
    ) {
      throw new Error(
        'Заявка уже рассмотрена или находится в архиве.'
      );
    }

    let comment = await requestText(
      newStatus === 'rejected'
        ? 'Укажи причину отказа:'
        : 'Комментарий администрации (необязательно):'
    );

    if (comment === null) return;

    comment = comment.trim();

    if (
      newStatus === 'rejected' &&
      !comment
    ) {
      throw new Error(
        'Причина отказа обязательна.'
      );
    }

    const { data, error } = await db
      .from(TABLES.applications)
      .update({
        status: newStatus,
        reviewed_by: adminUserId,
        reviewed_at: new Date().toISOString(),
        admin_comment: comment || null
      })
      .eq('id', id)
      .eq('status', 'pending')
      .is('archived_at', null)
      .select('id');

    if (error) throw error;

    if (!data?.length) {
      throw new Error(
        'Заявка не обновлена. Проверь права доступа Supabase.'
      );
    }

    await loadApplications(type);

    notify(
      newStatus === 'approved'
        ? 'Заявка одобрена.'
        : 'Заявка отклонена.'
    );
  }

  async function archiveApplication(
    id,
    type,
    archived
  ) {
    checkAdmin();

    const { data, error } = await db
      .from(TABLES.applications)
      .update({
        archived_at: archived
          ? new Date().toISOString()
          : null
      })
      .eq('id', id)
      .eq('application_type', type)
      .select('id');

    if (error) throw error;

    if (!data?.length) {
      throw new Error(
        'Не удалось изменить архив заявки.'
      );
    }

    await loadApplications(type);

    notify(
      archived
        ? 'Заявка перемещена в архив.'
        : 'Заявка восстановлена.'
    );
  }

  async function deleteApplication(id, type) {
    checkAdmin();

    if (!await confirmAction(
      'Удалить заявку навсегда? Это действие нельзя отменить.'
    )) {
      return;
    }

    const { data, error } = await db
      .from(TABLES.applications)
      .delete()
      .eq('id', id)
      .eq('application_type', type)
      .select('id');

    if (error) throw error;

    if (!data?.length) {
      throw new Error(
        'Сервер не подтвердил удаление заявки. ' +
        'Возможны ограничения DELETE/SELECT ' +
        'для администратора или заявка уже удалена.'
      );
    }

    await loadApplications(type);

    notify('Заявка удалена навсегда.');
  }

  async function handleApplicationClick(
    type,
    event
  ) {
    const button = event.target.closest('button');

    if (!button || button.disabled) return;

    button.disabled = true;

    const item = button.closest('.item');

    let actionStatus = item?.querySelector(
      '.application-action-status'
    );

    if (item && !actionStatus) {
      actionStatus = document.createElement('p');

      actionStatus.className =
        'application-action-status';

      actionStatus.setAttribute('role', 'status');

      item.append(actionStatus);
    }

    if (actionStatus) {
      actionStatus.textContent = '';
    }

    try {
      if (button.dataset.review) {
        await reviewApplication(
          button.dataset.id,
          button.dataset.type,
          button.dataset.review
        );
      }

      if (button.dataset.createResident) {
        await createResidentFromApplication(
          button.dataset.createResident
        );
      }

      if (button.dataset.applicationArchive) {
        await archiveApplication(
          button.dataset.applicationArchive,
          type,
          true
        );
      }

      if (button.dataset.applicationRestore) {
        await archiveApplication(
          button.dataset.applicationRestore,
          type,
          false
        );
      }

      if (button.dataset.applicationDelete) {
        await deleteApplication(
          button.dataset.applicationDelete,
          type
        );
      }
    } catch (error) {
      handleError(error, 'Заявки');

      if (actionStatus) {
        actionStatus.textContent =
          error?.message ||
          'Не удалось выполнить действие.';
      }
    } finally {
      button.disabled = false;
    }
  }

  async function loadResidents() {
    checkAdmin();

    const { data, error } = await db
      .from(TABLES.residents)
      .select(
        'id,nickname,role,description,avatar_url,' +
        'created_at,is_active'
      )
      .order('created_at', {
        ascending: false
      });

    if (error) throw error;

    residents = data || [];

    renderResidents();
  }

  function renderResidents() {
    const list = $('residentList');

    const search = $('residentSearch')
      .value
      .trim()
      .toLowerCase();

    const items = residents.filter(item =>
      String(item.nickname || '')
        .toLowerCase()
        .includes(search)
    );

    if (!items.length) {
      list.innerHTML = `
        <p class="empty">
          Жители не найдены.
        </p>
      `;

      return;
    }

    list.innerHTML = items.map(item => `
      <article class="item">
        <h3>${esc(item.nickname)}</h3>

        <p>
          Должность:
          ${esc(item.role || 'Житель')}
        </p>

        <p>
          ${esc(item.description || '')}
        </p>

        <p>
          Статус:
          ${item.is_active ? 'Активен' : 'Неактивен'}
        </p>

        <p class="muted">
          Добавлен: ${esc(date(item.created_at))}
        </p>

        <div class="toolbar">
          <button
            class="secondary"
            data-resident-edit="${esc(item.id)}"
          >
            Изменить
          </button>

          <button
            class="secondary"
            data-resident-toggle="${esc(item.id)}"
          >
            ${
              item.is_active
                ? 'Отключить'
                : 'Активировать'
            }
          </button>

          <button
            class="danger"
            data-resident-delete="${esc(item.id)}"
          >
            Удалить
          </button>
        </div>
      </article>
    `).join('');
  }

  async function createResident(payload) {
    checkAdmin();

    const nickname = payload.nickname.trim();

    if (
      !nickname ||
      nickname.length > 32
    ) {
      throw new Error(
        'Ник должен содержать от 1 до 32 символов.'
      );
    }

    if (residents.some(item =>
      item.nickname.toLowerCase() ===
      nickname.toLowerCase()
    )) {
      throw new Error(
        'Такой житель уже существует.'
      );
    }

    const { error } = await db
      .from(TABLES.residents)
      .insert({
        nickname,
        role: payload.role || 'Житель',
        description: payload.description || null,
        is_active: true
      });

    if (error) throw error;

    await loadResidents();
  }

  async function createResidentFromApplication(id) {
    const item = applications.join.find(
      entry => String(entry.id) === String(id)
    );

    if (
      !item ||
      item.status !== 'approved'
    ) {
      throw new Error(
        'Сначала одобри заявку.'
      );
    }

    await createResident({
      nickname: item.minecraft_nickname,
      role: 'Житель',
      description:
        item.message ||
        'Житель города LUX.'
    });

    notify('Житель добавлен в каталог.');
  }

  async function handleResidentClick(event) {
    const button = event.target.closest('button');

    if (!button) return;

    try {
      const id =
        button.dataset.residentEdit ||
        button.dataset.residentToggle ||
        button.dataset.residentDelete;

      if (!id) return;

      const item = residents.find(
        entry => String(entry.id) === String(id)
      );

      if (!item) return;

      if (button.dataset.residentEdit) {
        const nickname = await requestText(
          'Minecraft-ник:',
          item.nickname
        );

        if (nickname === null) return;

        const role = await requestText(
          'Должность:',
          item.role || 'Житель'
        );

        if (role === null) return;

        const description = await requestText(
          'Описание:',
          item.description || ''
        );

        if (description === null) return;

        if (!nickname.trim()) {
          throw new Error(
            'Ник не может быть пустым.'
          );
        }

        const { error } = await db
          .from(TABLES.residents)
          .update({
            nickname: nickname.trim(),
            role: role.trim() || 'Житель',
            description:
              description.trim() || null
          })
          .eq('id', id);

        if (error) throw error;

        await loadResidents();

        notify('Паспорт обновлён.');
      }

      if (button.dataset.residentToggle) {
        const { error } = await db
          .from(TABLES.residents)
          .update({
            is_active: !item.is_active
          })
          .eq('id', id);

        if (error) throw error;

        await loadResidents();

        notify(
          'Статус жителя изменён.'
        );
      }

      if (button.dataset.residentDelete) {
        if (!await confirmAction(
          'Удалить жителя?'
        )) {
          return;
        }

        const { error } = await db
          .from(TABLES.residents)
          .delete()
          .eq('id', id);

        if (error) throw error;

        await loadResidents();

        notify('Житель удалён.');
      }
    } catch (error) {
      handleError(error, 'Жители');
    }
  }

  async function saveResidentForm(event) {
    event.preventDefault();

    const button = event.submitter;

    if (button) {
      button.disabled = true;
    }

    try {
      await createResident({
        nickname: $('residentNickname').value,
        role: $('residentRole').value,
        description:
          $('residentDescription').value
      });

      $('residentForm').reset();
      $('residentRole').value = 'Житель';

      notify('Житель добавлен.');
    } catch (error) {
      handleError(error, 'Жители');
    } finally {
      if (button) {
        button.disabled = false;
      }
    }
  }

  async function loadSocials() {
    checkAdmin();

    const { data, error } = await db
      .from(TABLES.socials)
      .select(
        'id,name,url,icon,description,is_active,' +
        'sort_order,created_at'
      )
      .order('sort_order', {
        ascending: true
      })
      .order('id', {
        ascending: true
      });

    if (error) throw error;

    socials = data || [];

    renderSocials();
  }

  function renderSocials() {
    const list = $('socialList');

    if (!socials.length) {
      list.innerHTML = `
        <p class="empty">
          Ссылок пока нет.
        </p>
      `;

      return;
    }

    list.innerHTML = socials.map(item => `
      <article class="item">
        <span class="badge">
          ${item.is_active ? 'Активна' : 'Скрыта'}
        </span>

        <h3>
          ${esc(item.icon || '🔗')}
          ${esc(item.name)}
        </h3>

        <p>
          ${esc(item.description || '')}
        </p>

        <p>
          <a
            href="${esc(item.url)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            ${esc(item.url)}
          </a>
        </p>

        <p class="muted">
          Порядок: ${esc(item.sort_order)}
        </p>

        <div class="toolbar">
          <button
            class="secondary"
            data-social-edit="${esc(item.id)}"
          >
            Изменить
          </button>

          <button
            class="secondary"
            data-social-toggle="${esc(item.id)}"
          >
            ${
              item.is_active
                ? 'Скрыть'
                : 'Показать'
            }
          </button>

          <button
            class="danger"
            data-social-delete="${esc(item.id)}"
          >
            Удалить
          </button>
        </div>
      </article>
    `).join('');
  }

  function resetSocialForm() {
    $('socialForm').reset();

    $('socialId').value = '';
    $('socialIcon').value = '🔗';
    $('socialOrder').value = '0';
    $('socialActive').checked = true;

    $('socialSave').textContent =
      'Добавить ссылку';
  }

  async function saveSocial(event) {
    event.preventDefault();
    checkAdmin();

    const button = $('socialSave');

    button.disabled = true;

    try {
      const id = $('socialId').value;
      const url = $('socialUrl').value.trim();

      if (!/^https?:\/\//i.test(url)) {
        throw new Error(
          'Ссылка должна начинаться с http:// или https://'
        );
      }

      const payload = {
        name: $('socialName').value.trim(),
        url,
        icon:
          $('socialIcon').value.trim() ||
          '🔗',
        description:
          $('socialDescription').value.trim() ||
          null,
        is_active: $('socialActive').checked,
        sort_order:
          Number.parseInt(
            $('socialOrder').value,
            10
          ) || 0
      };

      if (!payload.name) {
        throw new Error(
          'Укажи название.'
        );
      }

      const result = id
        ? await db
            .from(TABLES.socials)
            .update(payload)
            .eq('id', id)
        : await db
            .from(TABLES.socials)
            .insert(payload);

      if (result.error) {
        throw result.error;
      }

      resetSocialForm();

      await loadSocials();

      notify(
        'Социальная ссылка сохранена.'
      );
    } catch (error) {
      handleError(error, 'Соцсети');
    } finally {
      button.disabled = false;
    }
  }

  async function handleSocialClick(event) {
    const button = event.target.closest('button');

    if (!button) return;

    try {
      const editId = button.dataset.socialEdit;
      const toggleId = button.dataset.socialToggle;
      const deleteId = button.dataset.socialDelete;

      const id = editId || toggleId || deleteId;

      if (!id) return;

      const item = socials.find(
        entry => String(entry.id) === String(id)
      );

      if (!item) return;

      if (editId) {
        $('socialId').value = item.id;
        $('socialName').value = item.name || '';
        $('socialUrl').value = item.url || '';
        $('socialIcon').value = item.icon || '🔗';

        $('socialDescription').value =
          item.description || '';

        $('socialOrder').value =
          item.sort_order ?? 0;

        $('socialActive').checked =
          !!item.is_active;

        $('socialSave').textContent =
          'Сохранить изменения';

        $('socialForm').scrollIntoView({
          behavior: 'smooth'
        });
      }

      if (toggleId) {
        const { error } = await db
          .from(TABLES.socials)
          .update({
            is_active: !item.is_active
          })
          .eq('id', id);

        if (error) throw error;

        await loadSocials();

        notify(
          'Статус ссылки изменён.'
        );
      }

      if (deleteId) {
        if (!await confirmAction(
          'Удалить ссылку?'
        )) {
          return;
        }

        const { error } = await db
          .from(TABLES.socials)
          .delete()
          .eq('id', id);

        if (error) throw error;

        await loadSocials();

        notify('Ссылка удалена.');
      }
    } catch (error) {
      handleError(error, 'Соцсети');
    }
  }

  function bindPanel() {
    bindNavigation();

    $('newsForm').addEventListener(
      'submit',
      saveNews
    );

    $('newsCancel').addEventListener(
      'click',
      resetNewsForm
    );

    $('newsFilters').addEventListener(
      'click',
      event => {
        const button = event.target.closest(
          '[data-filter]'
        );

        if (!button) return;

        newsFilter = button.dataset.filter;

        $('newsFilters')
          .querySelectorAll('button')
          .forEach(item => {
            item.className = item === button
              ? 'primary'
              : 'secondary';
          });

        renderNews();
      }
    );

    $('newsList').addEventListener(
      'click',
      handleNewsClick
    );

    $('joinList').addEventListener(
      'click',
      event => {
        handleApplicationClick('join', event);
      }
    );

    $('vacancyList').addEventListener(
      'click',
      event => {
        handleApplicationClick('vacancy', event);
      }
    );

    function bindApplicationFilters(type) {
      const filters = $(
        type === 'join'
          ? 'joinFilters'
          : 'vacancyFilters'
      );

      filters.addEventListener('click', event => {
        const button = event.target.closest(
          '[data-status]'
        );

        if (!button) return;

        applicationFilters[type] =
          button.dataset.status;

        filters
          .querySelectorAll('button')
          .forEach(item => {
            item.className = item === button
              ? 'primary'
              : 'secondary';
          });

        renderApplications(type);
      });
    }

    bindApplicationFilters('join');
    bindApplicationFilters('vacancy');

    $('luxDashboard').addEventListener(
      'click',
      event => {
        const button = event.target.closest(
          '[data-application-filter]'
        );

        if (!button) return;

        const type = button.dataset.type;

        if (![
          'join',
          'vacancy'
        ].includes(type)) {
          return;
        }

        applicationViews[type] =
          button.dataset.applicationFilter;

        const section = $(
          type === 'join'
            ? 'joinSection'
            : 'vacancySection'
        );

        section
          .querySelectorAll(
            '[data-application-filter]'
          )
          .forEach(item => {
            item.className = item === button
              ? 'primary'
              : 'secondary';
          });

        renderApplications(type);
      }
    );

    $('refreshJoin').addEventListener(
      'click',
      () => {
        loadApplications('join').catch(
          error => handleError(error, 'Заявки')
        );
      }
    );

    $('refreshVacancy').addEventListener(
      'click',
      () => {
        loadApplications('vacancy').catch(
          error => handleError(error, 'Заявки')
        );
      }
    );

    $('residentForm').addEventListener(
      'submit',
      saveResidentForm
    );

    $('residentSearch').addEventListener(
      'input',
      renderResidents
    );

    $('residentList').addEventListener(
      'click',
      handleResidentClick
    );

    $('socialForm').addEventListener(
      'submit',
      saveSocial
    );

    $('socialCancel').addEventListener(
      'click',
      resetSocialForm
    );

    $('socialList').addEventListener(
      'click',
      handleSocialClick
    );
  }

  async function loadAll() {
    const tasks = [
      ['Новости', loadNews],

      [
        'Заявки на вступление',
        () => loadApplications('join')
      ],

      [
        'Заявки на вакансии',
        () => loadApplications('vacancy')
      ],

      ['Жители', loadResidents],
      ['Соцсети', loadSocials]
    ];

    const results = await Promise.allSettled(
      tasks.map(([, task]) => task())
    );

    const errors = [];

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        errors.push(
          `${tasks[index][0]}: ` +
          (
            result.reason?.message ||
            'Ошибка'
          )
        );
      }
    });

    if (errors.length) {
      notify(
        'Ошибки загрузки: ' +
        errors.join(' | '),
        true
      );
    } else {
      notify(
        'Все разделы загружены. LUX готов к работе. ✦'
      );
    }
  }

  async function authorize(user) {
    if (!user || !db) {
      throw new Error(
        'Пользователь не авторизован.'
      );
    }

    const { data, error } = await db
      .from(TABLES.admins)
      .select('username,role')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) throw error;

    if (
      !data ||
      !['owner', 'editor'].includes(data.role)
    ) {
      await db.auth.signOut();

      throw new Error(
        'Нет доступа к LUX ADMIN.'
      );
    }

    admin = data;
    adminUserId = user.id;

    createPanel();
  }

  async function login(event) {
    event.preventDefault();
    checkDatabase();

    const button = $('loginForm').querySelector(
      '[type="submit"]'
    );

    button.disabled = true;

    notify(
      'Проверяем секретный код...'
    );

    try {
      const accessCode = $('accessCode')
        .value
        .trim();

      if (!accessCode) {
        throw new Error(
          'Введи секретный код.'
        );
      }

      const { data, error } =
        await db.functions.invoke(
          'hyper-action',
          {
            body: {
              code: accessCode
            }
          }
        );

      if (error) throw error;

      if (!data?.token_hash) {
        throw new Error(
          data?.error ||
          'hyper-action не вернула token_hash.'
        );
      }

      const {
        data: authData,
        error: authError
      } = await db.auth.verifyOtp({
        token_hash: data.token_hash,
        type: 'magiclink'
      });

      if (authError) {
        throw authError;
      }

      if (!authData.user) {
        throw new Error(
          'Пользователь не получен.'
        );
      }

      await authorize(authData.user);

      $('loginForm').reset();

      notify(
        'Добро пожаловать в LUX ADMIN! ✦'
      );
    } catch (error) {
      handleError(
        error,
        'Авторизация'
      );
    } finally {
      button.disabled = false;
    }
  }

  async function initialize() {
    addStyles();
    checkDatabase();

    $('loginForm').addEventListener(
      'submit',
      event => {
        login(event).catch(
          error => handleError(error)
        );
      }
    );

    try {
      const { data, error } =
        await db.auth.getSession();

      if (error) throw error;

      if (data.session?.user) {
        await authorize(
          data.session.user
        );

        notify(
          'Сессия восстановлена.'
        );
      }
    } catch (error) {
      handleError(
        error,
        'Восстановление сессии'
      );
    }

    db.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') {
        admin = null;
        adminUserId = null;

        $('luxDashboard')?.remove();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        initialize().catch(
          error => handleError(error)
        );
      },
      {
        once: true
      }
    );
  } else {
    initialize().catch(
      error => handleError(error)
    );
  }
})();
