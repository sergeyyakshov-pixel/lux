(() => {
  'use strict';

  // ==========================================
  // LUX — APP.JS
  // Winter / New Year Edition 2026
  // ==========================================

  const $ = (id) => document.getElementById(id);

  const FOUNDERS = [
    'gienasergo01',
    'xxomegaravenxx'
  ];

  const RESIDENTS_TABLE = 'lux_residents';
  const APPLICATIONS_TABLE = 'lux_applications';
  const STORAGE_KEY = 'lux_ai_chats_v3';

  // ==========================================
  // 1. SUPABASE
  // ==========================================

  function getSupabaseClient() {
    if (window.luxSupabase) return window.luxSupabase;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb) return window.sb;

    const config =
      window.LUX_CONFIG ||
      window.SUPABASE_CONFIG ||
      {};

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
      window.luxSupabase =
        window.supabase.createClient(url, key);

      return window.luxSupabase;
    }

    return null;
  }

  const db = getSupabaseClient();

  if (!db) {
    console.error(
      'LUX: Supabase не подключён. Проверь supabase-config.js'
    );
  }

  // ==========================================
  // 2. НОВОГОДНИЙ ИНТЕРФЕЙС
  // ==========================================

  function addWinterTheme() {
    if ($('luxWinterStyles')) return;

    const style = document.createElement('style');
    style.id = 'luxWinterStyles';

    style.textContent = `
      .lux-snow {
        position: fixed;
        inset: 0;
        width: 100vw;
        height: 100vh;
        overflow: visible;
        pointer-events: none;
        z-index: 1000;
        contain: layout style;
      }

      .lux-snowflake {
        position: absolute;
        top: -35px;
        display: block;
        color: #fff;
        line-height: 1;
        opacity: .85;
        text-shadow: 0 0 8px #bdeaff, 0 0 15px #80caff;
        user-select: none;
        will-change: transform;
        animation-name: luxSnowFall;
        animation-timing-function: linear;
        animation-iteration-count: infinite;
      }

      @keyframes luxSnowFall {
        0% {
          transform: translate3d(0, -40px, 0) rotate(0deg);
        }

        50% {
          transform: translate3d(35px, 50vh, 0) rotate(180deg);
        }

        100% {
          transform: translate3d(-20px, 110vh, 0) rotate(360deg);
        }
      }

      .lux-winter-decor {
        text-align: center;
        color: #d7edff;
        font-size: 13px;
        letter-spacing: 2px;
        opacity: .9;
        margin: 12px 0;
      }

      .lux-winter-label {
        display: inline-block;
        padding: 6px 12px;
        border: 1px solid rgba(180,220,255,.25);
        border-radius: 20px;
        background: rgba(130,180,255,.08);
        color: #d8edff;
        font-size: 12px;
      }

      .top,
      footer {
        position: relative;
      }

      .logo span {
        color: #a9dcff;
        text-shadow: 0 0 12px #80caff;
      }

      .glass {
        border-color: rgba(180,220,255,.17);
      }

      .silver {
        transition: transform .2s ease, box-shadow .2s ease;
      }

      .silver:hover {
        transform: translateY(-2px);
        box-shadow: 0 5px 20px rgba(110,190,255,.15);
      }

      @media (prefers-reduced-motion: reduce) {
        .lux-snowflake {
          animation: none !important;
          display: none;
        }

        .silver {
          transition: none;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function createSnow() {
    if ($('luxSnow')) return;

    const snow = document.createElement('div');
    snow.id = 'luxSnow';
    snow.className = 'lux-snow';
    snow.setAttribute('aria-hidden', 'true');

    document.body.appendChild(snow);

    const mobile = window.matchMedia(
      '(max-width: 600px)'
    ).matches;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reducedMotion) return;

    const amount = mobile ? 32 : 75;

    for (let i = 0; i < amount; i++) {
      const flake = document.createElement('span');

      flake.className = 'lux-snowflake';

      flake.textContent = ['❄', '❅', '❆'][
        Math.floor(Math.random() * 3)
      ];

      flake.style.left = Math.random() * 100 + '%';

      flake.style.fontSize =
        (8 + Math.random() * 12) + 'px';

      flake.style.opacity =
        (0.3 + Math.random() * 0.6).toFixed(2);

      flake.style.animationDuration =
        (9 + Math.random() * 13) + 's';

      flake.style.animationDelay =
        (-Math.random() * 20) + 's';

      snow.appendChild(flake);
    }
  }

  function addWinterDecorations() {
    const hero = document.querySelector('.hero');

    if (hero && !$('luxWinterHero')) {
      const decor = document.createElement('div');

      decor.id = 'luxWinterHero';
      decor.className = 'lux-winter-decor';
      decor.textContent = '❄ ✦ 🎄 ✦ ❄';

      hero.appendChild(decor);
    }

    const footer = document.querySelector('footer');

    if (footer && !$('luxWinterFooter')) {
      const decor = document.createElement('div');

      decor.id = 'luxWinterFooter';
      decor.className = 'lux-winter-decor';
      decor.textContent = '🎄 С НОВЫМ 2027 ГОДОМ! ❄';

      footer.appendChild(decor);
    }
  }

  addWinterTheme();
  createSnow();
  addWinterDecorations();

  // ==========================================
  // 3. МОБИЛЬНОЕ МЕНЮ
  // ==========================================

  const menuBtn = $('menuBtn');
  const nav = $('nav');

  menuBtn?.addEventListener('click', () => {
    const opened =
      nav?.classList.toggle('show') || false;

    menuBtn.setAttribute(
      'aria-expanded',
      String(opened)
    );
  });

  nav?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('show');

      menuBtn?.setAttribute(
        'aria-expanded',
        'false'
      );
    });
  });

  document.addEventListener('click', (event) => {
    if (!nav || !menuBtn) return;
    if (!nav.classList.contains('show')) return;

    if (
      nav.contains(event.target) ||
      menuBtn.contains(event.target)
    ) return;

    nav.classList.remove('show');

    menuBtn.setAttribute(
      'aria-expanded',
      'false'
    );
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    nav?.classList.remove('show');

    menuBtn?.setAttribute(
      'aria-expanded',
      'false'
    );

    closePassport();
  });

  // ==========================================
  // 4. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
  // ==========================================

  function escapeHTML(value) {
    return String(value ?? '').replace(
      /[&<>"']/g,
      (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      })[char]
    );
  }

  function getInitials(name) {
    const value = String(name || '').trim();

    return value
      ? value.slice(0, 1).toUpperCase()
      : '?';
  }

  function formatDate(value) {
    if (!value) return 'Не указана';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Не указана';
    }

    return date.toLocaleDateString('ru-RU');
  }

  function getFormValue(form, names) {
    for (const name of names) {
      const field = form?.elements?.namedItem(name);

      if (field && typeof field.value === 'string') {
        return field.value.trim();
      }
    }

    return '';
  }

  // ==========================================
  // 5. КАТАЛОГ ЖИТЕЛЕЙ
  // ==========================================

  let residents = [];

  const residentsList = $('residentsList');
  const residentsCount = $('residentsCount');
  const residentSearch = $('residentSearch');
  const residentRoleFilter = $('residentRoleFilter');

  function showResidentsError(message) {
    if (residentsList) {
      residentsList.innerHTML = `
        <article class="glass">
          <p>${escapeHTML(message)}</p>
        </article>
      `;
    }

    if (residentsCount) {
      residentsCount.textContent = '';
    }
  }

  function createResidentCard(resident) {
    const nickname = escapeHTML(resident.nickname);

    const role = escapeHTML(
      resident.role || 'Житель'
    );

    const description = escapeHTML(
      resident.description || 'Житель города LUX.'
    );

    const avatar = resident.avatar_url
      ? `
        <img
          src="${escapeHTML(resident.avatar_url)}"
          alt="${nickname}"
          class="residentAvatar"
          loading="lazy"
        >
      `
      : `
        <div class="residentAvatar">
          ${escapeHTML(getInitials(resident.nickname))}
        </div>
      `;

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
      residentsList.innerHTML =
        list.map(createResidentCard).join('');
    }

    if (residentsCount) {
      residentsCount.textContent =
        `Найдено жителей: ${list.length}`;
    }
  }

  function filterResidents() {
    const search = (
      residentSearch?.value || ''
    ).trim().toLocaleLowerCase('ru-RU').replace(/\s+/g, ' ');

    const role = residentRoleFilter?.value || '';

    const filtered = residents.filter((resident) => {
      const nickname = String(
        resident.nickname || ''
      ).toLocaleLowerCase('ru-RU').replace(/\s+/g, ' ');

      const matchesName = nickname.includes(search);

      const matchesRole =
        !role || resident.role === role;

      return matchesName && matchesRole;
    });

    renderResidents(filtered);
  }

  async function loadResidents() {
    if (!db) {
      showResidentsError(
        'Не удалось подключиться к базе данных.'
      );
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
      .select('*')
      .eq('is_active', true)
      .order('created_at', {
        ascending: true
      });

    if (error) {
      console.error('LUX residents:', error);

      showResidentsError(
        'Не удалось загрузить каталог жителей. ' +
        error.message
      );

      return;
    }

    residents = (data || []).filter((resident) => {
      const nickname = String(
        resident.nickname || ''
      ).toLocaleLowerCase('ru-RU').replace(/\s+/g, ' ');

      return !FOUNDERS.includes(nickname);
    });

    filterResidents();
  }

  residentSearch?.addEventListener(
    'input',
    filterResidents
  );

  residentRoleFilter?.addEventListener(
    'change',
    filterResidents
  );

  // ==========================================
  // 6. ЦИФРОВОЙ ПАСПОРТ
  // ==========================================

  function closePassport() {
    $('luxPassportModal')?.remove();
  }

  function openPassport(resident) {
    closePassport();

    const modal = document.createElement('div');

    modal.id = 'luxPassportModal';
    modal.className = 'luxPassportModal';

    const avatar = resident.avatar_url
      ? `
        <img
          src="${escapeHTML(resident.avatar_url)}"
          alt=""
        >
      `
      : `
        <div class="residentAvatar">
          ${escapeHTML(getInitials(resident.nickname))}
        </div>
      `;

    const contacts = [
      resident.discord
        ? `<p><b>Discord:</b><br>${escapeHTML(resident.discord)}</p>`
        : '',

      resident.vk
        ? `<p><b>VK:</b><br>${escapeHTML(resident.vk)}</p>`
        : '',

      resident.telegram
        ? `<p><b>Telegram:</b><br>${escapeHTML(resident.telegram)}</p>`
        : ''
    ].filter(Boolean).join('');

    modal.innerHTML = `
      <div
        class="luxPassportOverlay"
        data-close-passport
      ></div>

      <div
        class="luxPassportWindow glass"
        role="dialog"
        aria-modal="true"
        aria-label="Цифровой паспорт"
      >
        <button
          class="luxPassportClose"
          type="button"
          data-close-passport
          aria-label="Закрыть"
        >×</button>

        <div class="luxPassportHeader">
          ${avatar}

          <div class="lux-winter-label">
            ❄ LUX WINTER EDITION
          </div>

          <small>ЦИФРОВОЙ ПАСПОРТ LUX</small>

          <h2>${escapeHTML(resident.nickname)}</h2>

          <p>${escapeHTML(resident.role || 'Житель')}</p>
        </div>

        <div class="luxPassportInfo">
          <p>
            <b>Описание:</b><br>
            ${escapeHTML(
              resident.description || 'Не указано'
            )}
          </p>

          ${contacts}

          <p>
            <b>Дата регистрации:</b><br>
            ${formatDate(resident.created_at)}
          </p>

          <p>
            <b>Статус:</b><br>
            Активный житель
          </p>
        </div>

        <div class="luxPassportFooter">
          Luminous Urban Xperience ✦
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  }

  residentsList?.addEventListener('click', (event) => {
    const button = event.target.closest(
      '[data-passport-id]'
    );

    if (!button) return;

    const resident = residents.find(
      (item) =>
        String(item.id) === button.dataset.passportId
    );

    if (resident) {
      openPassport(resident);
    }
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-passport]')) {
      closePassport();
    }
  });

  // ==========================================
  // 7. ФОРМА ВСТУПЛЕНИЯ
  // ==========================================

  const joinForm = $('joinForm');
  const joinResult = $('joinResult');

  function setJoinResult(text, success = false) {
    if (!joinResult) return;

    joinResult.textContent = text;

    joinResult.style.color = success
      ? '#8ee6b2'
      : '#ffb2b2';
  }

  joinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!db) {
      setJoinResult(
        'Ошибка: база данных не подключена.'
      );

      return;
    }

    const nickname = getFormValue(
      joinForm,
      ['nickname', 'minecraft_nickname']
    );

    const discord = getFormValue(
      joinForm,
      ['discord']
    );

    const vk = getFormValue(
      joinForm,
      ['vk']
    );

    const telegram = getFormValue(
      joinForm,
      ['telegram']
    );

    const applicationMessage = getFormValue(
      joinForm,
      ['message', 'about', 'description']
    );

    if (!nickname || nickname.length > 32) {
      setJoinResult(
        'Проверь Minecraft-ник: от 1 до 32 символов.'
      );

      return;
    }

    const button = joinForm.querySelector(
      'button[type="submit"]'
    );

    if (button) {
      button.disabled = true;
      button.dataset.originalText = button.textContent;
      button.textContent = 'Создаём паспорт...';
    }

    try {
      const { data: existingResident, error: lookupError } = await db
        .from(RESIDENTS_TABLE)
        .select('id,nickname')
        .ilike('nickname', nickname)
        .limit(1);

      if (lookupError) throw lookupError;

      if (existingResident && existingResident.length) {
        setJoinResult(
          'Для этого Minecraft-ника паспорт жителя уже существует. Если это твой аккаунт, обратись к администрации.',
          false
        );

        return;
      }

      const residentPayload = {
        nickname,
        role: 'Житель',
        description:
          applicationMessage || 'Новый житель города LUX.',
        is_active: true
      };

      if (discord) residentPayload.discord = discord;
      if (vk) residentPayload.vk = vk;
      if (telegram) residentPayload.telegram = telegram;

      const { data: createdResident, error: insertError } = await db
        .from(RESIDENTS_TABLE)
        .insert(residentPayload)
        .select('*')
        .single();

      if (insertError) throw insertError;

      setJoinResult(
        'Добро пожаловать в LUX! ✦ Твой паспорт жителя создан.',
        true
      );

      joinForm.reset();

      if (createdResident) {
        residents.push(createdResident);
        filterResidents();
      } else {
        await loadResidents();
      }

    } catch (error) {
      console.error('LUX join:', error);

      setJoinResult(
        'Не удалось создать паспорт: ' +
        (error.message || 'неизвестная ошибка')
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent =
          button.dataset.originalText || 'Отправить заявку';
      }
    }
  });

  // ==========================================
  // 8. LUX AI — ИСТОРИЯ ЧАТОВ
  // ==========================================

  const chat = $('chat');
  const chatFab = $('chatFab');
  const openChat = $('openChat');
  const closeChat = $('closeChat');
  const chatForm = $('chatForm');
  const chatInput = $('chatInput');
  const messages = $('messages');
  const historyBox = $('history');
  const historyBtn = $('historyBtn');

  let chats = [];
  let activeChatId = null;

  function loadChatStorage() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || '[]'
      );

      chats = Array.isArray(saved)
        ? saved.filter(
            (item) =>
              item &&
              typeof item.id === 'string' &&
              Array.isArray(item.messages)
          )
        : [];

    } catch {
      chats = [];
    }
  }

  function saveChatStorage() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(chats)
      );

    } catch (error) {
      console.warn(
        'LUX AI: не удалось сохранить историю.',
        error
      );
    }
  }

  function createChat() {
    const item = {
      id:
        Date.now().toString() +
        Math.random().toString(36).slice(2, 7),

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
    return chats.find(
      (item) => item.id === activeChatId
    );
  }

  function addMessage(text, author = 'ai') {
    const current = getActiveChat();

    if (!current) return;

    current.messages.push({
      text,
      author,
      time: new Date().toISOString()
    });

    if (
      current.title === 'Новый чат' &&
      author === 'user'
    ) {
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
          Привет! Я LUX AI ✦

          Могу рассказать об истории,
          правилах, инфраструктуре и
          вступлении в город.

          ❄ С наступающим Новым годом!
        </div>
      `;

      return;
    }

    messages.innerHTML = current.messages
      .map((item) => `
        <div class="message ${
          item.author === 'user'
            ? 'userMessage'
            : 'aiMessage'
        }">
          ${escapeHTML(item.text)}
        </div>
      `)
      .join('');

    messages.scrollTop = messages.scrollHeight;
  }

  function openLuxChat() {
    if (!getActiveChat()) {
      createChat();
    }

    chat?.classList.add('active');
    chatFab?.classList.add('hidden');

    renderChat();

    chatInput?.focus();
  }

  function closeLuxChat() {
    chat?.classList.remove('active');
    chatFab?.classList.remove('hidden');
  }

  // ==========================================
  // 9. БАЗА ЗНАНИЙ LUX AI
  // ==========================================

  function luxAnswer(question) {
    const q = question.toLowerCase();

    if (/привет|здравствуй|добрый день|доброе утро/.test(q)) {
      return 'Привет! Рад видеть тебя в LUX. Чем могу помочь? ✦';
    }

    if (/новый год|новогод|снег|зима|праздник/.test(q)) {
      return 'С наступающим Новым годом! 🎄 В LUX включено зимнее оформление и падающий снег. Желаю тебе отличного праздника! ❄';
    }

    if (/основател|мэр|администрац/.test(q)) {
      return 'Основатели и главные администраторы LUX — GienaSergo01 и XXOmegaRavenXX.';
    }

    if (/правил|грифер|вороват|ломать/.test(q)) {
      return 'В LUX запрещено гриферить, воровать чужие ресурсы и ломать городские постройки или инфраструктуру. За нарушение предусмотрено предупреждение.';
    }

    if (/вступ|попасть в город|стать жител/.test(q)) {
      return 'Чтобы вступить в LUX, заполни форму в разделе «Вступить». После успешной отправки для тебя создаётся цифровой паспорт жителя.';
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
      return 'LUX — небольшой город на сервере AnMine PE Владуса. Раньше он был небольшим магазином, но со временем вырос в город. Идея создания появилась весной 2026 года по предложению GienaSergo01.';
    }

    if (/minecraft|майнкрафт|построить|строительств/.test(q)) {
      return 'Могу помочь с общими вопросами Minecraft. А по постройкам и инфраструктуре самого LUX лучше обратиться к администрации.';
    }

    return 'К сожалению, у меня пока нет точной информации по этому вопросу. 🏙️ Я не хочу вводить тебя в заблуждение. Уточни информацию у администрации LUX: https://t.me/SkyLUX110';
  }

  // ==========================================
  // 10. ОТПРАВКА СООБЩЕНИЙ
  // ==========================================

  chatForm?.addEventListener('submit', (event) => {
    event.preventDefault();

    const text = chatInput?.value.trim();

    if (!text) return;

    if (!getActiveChat()) {
      createChat();
    }

    addMessage(text, 'user');

    chatInput.value = '';

    window.setTimeout(() => {
      addMessage(luxAnswer(text), 'ai');
    }, 250);
  });

  // ==========================================
  // 11. ИСТОРИЯ ЧАТОВ
  // ==========================================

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

  historyBtn?.addEventListener(
    'click',
    renderHistory
  );

  historyBox?.addEventListener('click', (event) => {
    const button = event.target.closest(
      '[data-chat-id]'
    );

    if (!button) return;

    activeChatId = button.dataset.chatId;

    historyBox.classList.add('hidden');

    renderChat();
  });

  // ==========================================
  // 12. УПРАВЛЕНИЕ ЧАТАМИ
  // ==========================================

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

  openChat?.addEventListener(
    'click',
    openLuxChat
  );

  chatFab?.addEventListener(
    'click',
    openLuxChat
  );

  closeChat?.addEventListener(
    'click',
    closeLuxChat
  );

  // ==========================================
  // 13. ЗАПУСК
  // ==========================================

  loadChatStorage();

  if (chats.length) {
    activeChatId = chats[0].id;
  } else {
    createChat();
  }

  renderChat();
  loadResidents();

  console.log(
    'LUX APP успешно запущен. Winter Edition 2026 ❄'
  );

})();
