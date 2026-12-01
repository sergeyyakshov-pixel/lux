
(() => {
  'use strict';

  // =========================================================
  // LUX — APP.JS
  // =========================================================

  const $ = (id) => document.getElementById(id);

  const FOUNDERS = ['gienasergo01', 'xxomegaravenxx'];
  const RESIDENTS_TABLE = 'lux_residents';
  const APPLICATIONS_TABLE = 'lux_applications';

  // ---------------------------------------------------------
  // 1. SUPABASE
  // ---------------------------------------------------------

  function getSupabaseClient() {
    if (window.luxSupabase) return window.luxSupabase;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;

    const config = window.LUX_CONFIG || window.SUPABASE_CONFIG || {};

    const url =
      config.url ||
      window.LUX_SUPABASE_URL ||
      window.SUPABASE_URL;

    const key =
      config.key ||
      config.anonKey ||
      window.LUX_SUPABASE_ANON_KEY ||
      window.SUPABASE_ANON_KEY;

    if (
      url &&
      key &&
      window.supabase &&
      typeof window.supabase.createClient === 'function'
    ) {
      window.luxSupabase = window.supabase.createClient(url, key);
      return window.luxSupabase;
    }

    return null;
  }

  const db = getSupabaseClient();

  if (!db) {
    console.error(
      'LUX: Supabase не подключён. Проверь supabase-config.js.'
    );
  }

  // ---------------------------------------------------------
  // 2. МОБИЛЬНОЕ МЕНЮ
  // ---------------------------------------------------------

  const menuBtn = $('menuBtn');
  const nav = $('nav');

  menuBtn?.addEventListener('click', () => {
    const opened = nav?.classList.toggle('active') || false;
    menuBtn.setAttribute('aria-expanded', String(opened));
  });

  nav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('active');
      menuBtn?.setAttribute('aria-expanded', 'false');
    });
  });

  // ---------------------------------------------------------
  // 3. КАТАЛОГ ЖИТЕЛЕЙ
  // Актуальные поля lux_residents:
  // id, nickname, role, description, avatar_url,
  // created_at, is_active
  // ---------------------------------------------------------

  let residents = [];

  const residentsList = $('residentsList');
  const residentsCount = $('residentsCount');
  const residentSearch = $('residentSearch');
  const residentRoleFilter = $('residentRoleFilter');

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]);
  }

  function getInitials(name) {
    const value = String(name || '').trim();
    return value ? value.slice(0, 1).toUpperCase() : '?';
  }

  function formatDate(value) {
    if (!value) return 'Не указана';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Не указана';
    }

    return date.toLocaleDateString('ru-RU');
  }

  function showResidentsError(message) {
    if (residentsList) {
      residentsList.innerHTML = `
        <article class="glass">
          <p>${escapeHTML(message)}</p>
        </article>
      `;
    }

    if (residentsCount) residentsCount.textContent = '';
  }

  function createResidentCard(resident) {
    const nickname = escapeHTML(resident.nickname);
    const role = escapeHTML(resident.role || 'Житель');
    const description = escapeHTML(
      resident.description || 'Житель города LUX.'
    );

    const avatar = resident.avatar_url
      ? `<img
           src="${escapeHTML(resident.avatar_url)}"
           alt="${nickname}"
           class="residentAvatar"
           loading="lazy"
         >`
      : `<div class="residentAvatar">${escapeHTML(
          getInitials(resident.nickname)
        )}</div>`;

    return `
      <article
        class="glass residentCard"
        data-resident-id="${escapeHTML(resident.id)}"
      >
        ${avatar}
        <h3>${nickname}</h3>
        <p>${role}</p>
        <p>${description}</p>
        <button
          class="silver passportButton"
          type="button"
          data-passport-id="${escapeHTML(resident.id)}"
        >
          Открыть паспорт 🪪
        </button>
      </article>
    `;
  }

  function renderResidents(list) {
    if (!residentsList) return;

    if (!list.length) {
      residentsList.innerHTML = `
        <article class="glass">
          <p>Жители не найдены.</p>
        </article>
      `;
    } else {
      residentsList.innerHTML = list.map(createResidentCard).join('');
    }

    if (residentsCount) {
      residentsCount.textContent = `Найдено жителей: ${list.length}`;
    }
  }

  function filterResidents() {
    const search = (residentSearch?.value || '')
      .trim()
      .toLowerCase();

    const role = residentRoleFilter?.value || '';

    const filtered = residents.filter((resident) => {
      const nickname = String(resident.nickname || '').toLowerCase();
      const matchesName = nickname.includes(search);
      const matchesRole = !role || resident.role === role;

      return matchesName && matchesRole;
    });

    renderResidents(filtered);
  }

  async function loadResidents() {
    if (!db) {
      showResidentsError('Не удалось подключиться к базе данных.');
      return;
    }

    if (residentsList) {
      residentsList.innerHTML = `
        <article class="glass">
          <p>Загружаем каталог жителей...</p>
        </article>
      `;
    }

    const { data, error } = await db
      .from(RESIDENTS_TABLE)
      .select(
        'id,nickname,role,description,avatar_url,created_at,is_active'
      )
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('LUX residents:', error);
      showResidentsError(
        'Не удалось загрузить каталог жителей. ' + error.message
      );
      return;
    }

    residents = (data || []).filter((resident) => {
      const nickname = String(resident.nickname || '').toLowerCase();
      return !FOUNDERS.includes(nickname);
    });

    filterResidents();
  }

  residentSearch?.addEventListener('input', filterResidents);
  residentRoleFilter?.addEventListener('change', filterResidents);

  // ---------------------------------------------------------
  // 4. ЦИФРОВОЙ ПАСПОРТ
  // ---------------------------------------------------------

  function closePassport() {
    document.getElementById('luxPassportModal')?.remove();
  }

  function openPassport(resident) {
    closePassport();

    const modal = document.createElement('div');
    modal.id = 'luxPassportModal';
    modal.className = 'luxPassportModal';

    const avatar = resident.avatar_url
      ? `<img src="${escapeHTML(resident.avatar_url)}" alt="">`
      : `<div class="residentAvatar">${escapeHTML(
          getInitials(resident.nickname)
        )}</div>`;

    modal.innerHTML = `
      <div class="luxPassportOverlay" data-close-passport></div>

      <div class="luxPassportWindow glass" role="dialog" aria-modal="true">
        <button
          class="luxPassportClose"
          type="button"
          data-close-passport
          aria-label="Закрыть"
        >×</button>

        <div class="luxPassportHeader">
          ${avatar}
          <small>ЦИФРОВОЙ ПАСПОРТ LUX</small>
          <h2>${escapeHTML(resident.nickname)}</h2>
          <p>${escapeHTML(resident.role || 'Житель')}</p>
        </div>

        <div class="luxPassportInfo">
          <p>
            <b>Описание:</b><br>
            ${escapeHTML(resident.description || 'Не указано')}
          </p>

          <p>
            <b>Дата регистрации:</b><br>
            ${formatDate(resident.created_at)}
          </p>

          <p>
            <b>Статус:</b><br>
            Активный житель
          </p>
        </div>

        <div class="luxPassportFooter">Luminous Urban Xperience ✦</div>
      </div>
    `;

    document.body.appendChild(modal);
  }

  residentsList?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-passport-id]');
    if (!button) return;

    const resident = residents.find(
      (item) => String(item.id) === button.dataset.passportId
    );

    if (resident) openPassport(resident);
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-passport]')) {
      closePassport();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closePassport();
  });

  // ---------------------------------------------------------
  // 5. ФОРМА ВСТУПЛЕНИЯ
  // Telegram необязателен.
  // ---------------------------------------------------------

  const joinForm = $('joinForm');
  const joinResult = $('joinResult');

  function setJoinResult(message, success = false) {
    if (!joinResult) return;

    joinResult.textContent = message;
    joinResult.style.color = success ? '#8ee6b2' : '#ffb2b2';
  }

  joinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!db) {
      setJoinResult('Ошибка: база данных не подключена.');
      return;
    }

    const inputs = joinForm.querySelectorAll('input');
    const textarea = joinForm.querySelector('textarea');

    const nickname = inputs[0]?.value.trim() || '';
    const telegram = inputs[1]?.value.trim() || '';
    const message = textarea?.value.trim() || '';

    if (!nickname) {
      setJoinResult('Укажи свой Minecraft-ник.');
      return;
    }

    if (nickname.length > 32) {
      setJoinResult('Minecraft-ник слишком длинный.');
      return;
    }

    const submitButton = joinForm.querySelector('button[type="submit"], button:not([type])');

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Отправляем...';
    }

    try {
      // Заявка на вступление сразу получает статус approved.
      const { error: applicationError } = await db
        .from(APPLICATIONS_TABLE)
        .insert({
          minecraft_nickname: nickname,
          telegram: telegram || null,
          message: message || null,
          status: 'approved',
          application_type: 'join',
          reviewed_at: new Date().toISOString(),
          admin_comment: 'Автоматическое принятие заявки на вступление.'
        });

      if (applicationError) throw applicationError;

      // Добавляем игрока в публичный каталог.
      // Если RLS запрещает эту операцию, заявка всё равно уже сохранена.
      const { error: residentError } = await db
        .from(RESIDENTS_TABLE)
        .insert({
          nickname,
          role: 'Житель',
          description: message || 'Житель города LUX.',
          is_active: true
        });

      if (residentError) {
        console.error('LUX resident insert:', residentError);

        setJoinResult(
          'Заявка принята! Но профиль не удалось добавить в каталог. ' +
          'Сообщи администрации LUX, чтобы профиль добавили вручную.',
          true
        );

        joinForm.reset();
        return;
      }

      setJoinResult(
        'Добро пожаловать в LUX! Заявка принята, профиль добавлен в каталог. ✦',
        true
      );

      joinForm.reset();
      await loadResidents();

    } catch (error) {
      console.error('LUX join:', error);
      setJoinResult(
        'Не удалось отправить заявку: ' + (error.message || 'неизвестная ошибка')
      );
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Подготовить заявку';
      }
    }
  });

  // ---------------------------------------------------------
  // 6. LUX AI — ЛОКАЛЬНЫЙ ПОМОЩНИК
  // ---------------------------------------------------------

  const chat = $('chat');
  const chatFab = $('chatFab');
  const openChat = $('openChat');
  const closeChat = $('closeChat');
  const chatForm = $('chatForm');
  const chatInput = $('chatInput');
  const messages = $('messages');
  const historyBox = $('history');
  const historyBtn = $('historyBtn');

  const STORAGE_KEY = 'lux_ai_chats_v3';

  let chats = [];
  let activeChatId = null;

  function loadChatStorage() {
    try {
      chats = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(chats)) chats = [];
    } catch {
      chats = [];
    }
  }

  function saveChatStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch (error) {
      console.warn('LUX AI: не удалось сохранить историю.', error);
    }
  }

  function createChat() {
    const item = {
      id: String(Date.now()),
      title: 'Новый чат',
      messages: [],
      createdAt: new Date().toISOString()
    };

    chats.unshift(item);
    activeChatId = item.id;
    saveChatStorage();
    renderChat();
    return item;
  }

  function getActiveChat() {
    return chats.find((item) => item.id === activeChatId);
  }

  function addMessage(text, author = 'ai') {
    const current = getActiveChat();
    if (!current) return;

    current.messages.push({
      text,
      author,
      time: new Date().toISOString()
    });

    if (current.title === 'Новый чат' && author === 'user') {
      current.title = text.slice(0, 35);
    }

    saveChatStorage();
    renderChat();
  }

  function renderChat() {
    const current = getActiveChat();
    if (!messages) return;

    if (!current || !current.messages.length) {
      messages.innerHTML = `
        <div class="message aiMessage">
          Привет! Я LUX AI. Могу рассказать об истории,
          правилах, инфраструктуре и вступлении в город.
        </div>
      `;
      return;
    }

    messages.innerHTML = current.messages.map((item) => `
      <div class="message ${item.author === 'user' ? 'userMessage' : 'aiMessage'}">
        ${escapeHTML(item.text)}
      </div>
    `).join('');

    messages.scrollTop = messages.scrollHeight;
  }

  function openLuxChat() {
    if (!getActiveChat()) createChat();
    chat?.classList.add('active');
    chatFab?.classList.add('hidden');
    renderChat();
    chatInput?.focus();
  }

  function closeLuxChat() {
    chat?.classList.remove('active');
    chatFab?.classList.remove('hidden');
  }

  function luxAnswer(question) {
    const q = question.toLowerCase();

    if (/привет|здравствуй|добрый день|доброе утро/.test(q)) {
      return 'Привет! Рад видеть тебя в LUX. Чем могу помочь? ✦';
    }

    if (/основател|мэр|администрац/.test(q)) {
      return 'Основатели и главные администраторы LUX — GienaSergo01 и XXOmegaRavenXX.';
    }

    if (/правил|грифер|вороват|ломать/.test(q)) {
      return 'В LUX запрещено гриферить, воровать чужие ресурсы и ломать городские постройки или инфраструктуру. За нарушение предусмотрено предупреждение.';
    }

    if (/вступ|попасть в город|стать жител/.test(q)) {
      return 'Чтобы вступить в LUX, заполни форму в разделе «Вступить». Заявки на вступление принимаются автоматически.';
    }

    if (/телеграм|telegram|связаться|контакт/.test(q)) {
      return 'Официальное Telegram-сообщество LUX: https://t.me/SkyLUX110';
    }

    if (/должност|архитектор|полицейск|продавец|заместител/.test(q)) {
      return 'В LUX предусмотрены должности заместителя мэра, архитектора, полицейского, продавца и обычного жителя. Главный архитектор пока не назначен.';
    }

    if (/рынок|магазин|торгов/.test(q)) {
      return 'В LUX есть небольшой рынок с различными категориями товаров. Точные цены и наличие товаров лучше уточнить у администрации.';
    }

    if (/ресторан|вкусно/.test(q)) {
      return 'В городе есть ресторан быстрого питания «Вкусно — и точка».';
    }

    if (/карта|координат/.test(q)) {
      return 'Карта города находится в разделе «Карта». Учти, что она не является точной.';
    }

    if (/жител/.test(q)) {
      return 'Список жителей доступен в разделе «Жители». Там можно открыть цифровой паспорт игрока.';
    }

    if (/истори|когда основан|создан/.test(q)) {
      return 'LUX — небольшой уютный город на сервере AnMine PE. Город был основан GienaSergo01 и XXOmegaRavenXX.';
    }

    if (/minecraft|майнкрафт|построить|строительств/.test(q)) {
      return 'Могу помочь с общими вопросами Minecraft. А по постройкам и инфраструктуре самого LUX лучше обратиться к администрации.';
    }

    return 'К сожалению, у меня пока нет точной информации по этому вопросу. 🏙️ Я не хочу вводить тебя в заблуждение. Уточни информацию у администрации LUX: https://t.me/SkyLUX110';
  }

  chatForm?.addEventListener('submit', (event) => {
    event.preventDefault();

    const text = chatInput?.value.trim();
    if (!text) return;

    if (!getActiveChat()) createChat();

    addMessage(text, 'user');
    chatInput.value = '';

    window.setTimeout(() => {
      addMessage(luxAnswer(text), 'ai');
    }, 250);
  });

  function renderHistory() {
    if (!historyBox) return;

    historyBox.innerHTML = chats.length
      ? chats.map((item) => `
          <button
            class="historyItem"
            type="button"
            data-chat-id="${escapeHTML(item.id)}"
          >
            ${escapeHTML(item.title)}
          </button>
        `).join('')
      : '<p>История пока пуста.</p>';

    historyBox.classList.toggle('hidden');
  }

  historyBtn?.addEventListener('click', renderHistory);

  historyBox?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-chat-id]');
    if (!button) return;

    activeChatId = button.dataset.chatId;
    historyBox.classList.add('hidden');
    renderChat();
  });

  $('newChat')?.addEventListener('click', () => {
    createChat();
    historyBox?.classList.add('hidden');
  });

  $('clearChat')?.addEventListener('click', () => {
    const current = getActiveChat();
    if (!current) return;

    current.messages = [];
    current.title = 'Новый чат';
    saveChatStorage();
    renderChat();
  });

  openChat?.addEventListener('click', openLuxChat);
  chatFab?.addEventListener('click', openLuxChat);
  closeChat?.addEventListener('click', closeLuxChat);

  // ---------------------------------------------------------
  // 7. ЗАПУСК
  // ---------------------------------------------------------

  loadChatStorage();

  if (chats.length) {
    activeChatId = chats[0].id;
  } else {
    createChat();
  }

  renderChat();
  loadResidents();

  console.log('LUX app.js успешно запущен.');
})();

