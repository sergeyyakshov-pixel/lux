
/* ==========================================
   LUX — MAIN APP.JS
   Luminous Urban Xperience
========================================== */

(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  /* ==========================================
     SUPABASE
  ========================================== */

  const SUPABASE_URL = 'https://hxdlrvrymoffsjebereh.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_E-FBkXbHAFe9PYVBJZjcCQ_5drtgLhB';

  if (!window.supabase?.createClient) {
    console.error('LUX: Supabase SDK не загружен.');
    return;
  }

  const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );

  /* ==========================================
     ОБЩИЕ ФУНКЦИИ
  ========================================== */

  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

  const safeDate = value => {
    if (!value) return 'Не указана';

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? 'Не указана'
      : date.toLocaleDateString('ru-RU');
  };

  /* ==========================================
     LUX AI — ИСТОРИЯ ЧАТОВ
  ========================================== */

  const STORE = 'lux_ai_chats_v2';
  let chats = [];

  try {
    chats = JSON.parse(localStorage.getItem(STORE) || '[]');
    if (!Array.isArray(chats)) chats = [];
  } catch {
    chats = [];
  }

  let activeId = null;

  function persist() {
    try {
      localStorage.setItem(STORE, JSON.stringify(chats));
    } catch (error) {
      console.error('LUX AI:', error);
    }
  }

  function current() {
    return chats.find(chat => chat.id === activeId);
  }

  function createChat() {
    const chat = {
      id: Date.now().toString() + Math.random().toString(16).slice(2),
      title: 'Новый чат',
      messages: []
    };

    chats.unshift(chat);
    activeId = chat.id;

    persist();
    draw();
    historyDraw();
  }

  function draw() {
    const box = $('messages');
    if (!box) return;

    box.innerHTML = '';

    const chat = current();

    if (!chat) {
      box.textContent = 'Нажми «Новый чат», чтобы начать.';
      return;
    }

    chat.messages.forEach(message => {
      const element = document.createElement('div');
      element.className = 'msg ' + (message.role === 'user' ? 'user' : '');
      element.textContent = message.text;
      box.append(element);
    });

    box.scrollTop = box.scrollHeight;
  }

  function reply(question) {
    const text = question.toLowerCase();

    if (/привет|здравств|хай|добрый/.test(text)) {
      return 'Привет! 👋 Я LUX AI — официальный помощник города LUX.';
    }

    if (/кто основател|основател|администрац/.test(text)) {
      return 'Основатели и главные администраторы LUX:\n\n👑 GienaSergo01\n👑 XXOmegaRavenXX';
    }

    if (/истори|основан/.test(text)) {
      return 'LUX — небольшой уютный город на сервере AnMine PE.';
    }

    if (/правил|грифер|вороват/.test(text)) {
      return 'В LUX запрещены гриферство, воровство ресурсов и разрушение городских построек.';
    }

    if (/телеграм|telegram|связаться/.test(text)) {
      return 'Официальное Telegram-сообщество LUX:\nhttps://t.me/SkyLUX110';
    }

    if (/паспорт|жител|каталог/.test(text)) {
      return 'В LUX есть каталог жителей с игровыми никами, должностями и цифровыми паспортами.';
    }

    if (/транспорт|автобус|машин/.test(text)) {
      return 'В городе предусмотрены автомобили, грузовики, автобусы и мотоциклы.';
    }

    if (/minecraft|майнкрафт|крафт/.test(text)) {
      return 'Я помогу с вопросами по Minecraft! Напиши, что тебя интересует.';
    }

    return 'Пока я работаю в демонстрационном SMART MODE. Если информации недостаточно, обратись к администрации LUX.';
  }

  function send(messageText) {
    const input = $('chatInput');
    const question = (messageText ?? input?.value ?? '').trim();

    if (!question) return;

    if (!activeId) createChat();

    const chat = current();
    if (!chat) return;

    chat.messages.push(
      { role: 'user', text: question },
      { role: 'assistant', text: reply(question) }
    );

    if (chat.title === 'Новый чат') {
      chat.title = question.slice(0, 38);
    }

    if (input) input.value = '';

    persist();
    draw();
    historyDraw();
  }

  function historyDraw() {
    const history = $('history');
    if (!history) return;

    history.innerHTML = '';

    chats.forEach(chat => {
      const row = document.createElement('div');
      row.style.display = 'flex';

      const button = document.createElement('button');
      button.textContent = chat.title;
      button.style.flex = '1';

      button.onclick = () => {
        activeId = chat.id;
        draw();
        history.classList.add('hidden');
      };

      const actions = document.createElement('button');
      actions.textContent = '⋯';

      actions.onclick = () => {
        const answer = prompt('Новое название чата. Пустое значение — удаление:', chat.title);

        if (answer === null) return;

        if (answer.trim()) {
          chat.title = answer.trim().slice(0, 50);
        } else if (confirm('Удалить чат?')) {
          chats = chats.filter(item => item.id !== chat.id);
          if (activeId === chat.id) activeId = chats[0]?.id || null;
        }

        persist();
        historyDraw();
        draw();
      };

      row.append(button, actions);
      history.append(row);
    });
  }

  /* ==========================================
     КАТАЛОГ ЖИТЕЛЕЙ
  ========================================== */

  let residents = [];
  let filteredResidents = [];

  function normalizeRole(role) {
    const value = String(role || 'Житель').trim();

    if (/^(заместитель мэра|зам\.\s*мэра)$/i.test(value)) {
      return 'Зам.мэра';
    }

    return value || 'Житель';
  }

  function getInitials(nick) {
    return String(nick || '?').trim().slice(0, 2).toUpperCase();
  }

  function residentsStyles() {
    if ($('luxResidentsStyles')) return;

    const style = document.createElement('style');
    style.id = 'luxResidentsStyles';

    style.textContent = `
      .lux-resident-controls {
        display: grid;
        grid-template-columns: 1fr 220px;
        gap: 12px;
        margin: 20px 0;
      }

      .lux-residents-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit,minmax(230px,1fr));
        gap: 18px;
        margin-top: 18px;
      }

      .lux-resident-card {
        padding: 20px;
        border: 1px solid #8bc5ff55;
        border-radius: 19px;
        background: linear-gradient(145deg,#152b4b,#0b162b);
        text-align: center;
      }

      .lux-resident-avatar,
      .passportPortrait {
        width: 90px;
        height: 90px;
        margin: 0 auto 13px;
        border-radius: 16px;
        object-fit: cover;
        display: grid;
        place-items: center;
        background: #1c3557;
        color: white;
        font-size: 30px;
      }

      .lux-resident-name {
        font-size: 19px;
      }

      .lux-resident-role {
        display: inline-block;
        padding: 5px 12px;
        border-radius: 30px;
        background: #8bc5ff20;
        color: #b9d9ff;
      }

      .lux-passport-button {
        width: 100%;
        margin-top: 15px;
        padding: 11px;
        border: 0;
        border-radius: 11px;
        background: linear-gradient(120deg,#eaf4ff,#a9c9ef);
        color: #10213b;
        font-weight: bold;
        cursor: pointer;
      }

      .lux-residents-message {
        padding: 25px;
        border-radius: 18px;
        background: #101b30;
        text-align: center;
        color: #b9cce5;
      }

      .passportModal {
        display: none;
        position: fixed;
        inset: 0;
        z-index: 1000;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }

      .passportModal.active {
        display: flex;
      }

      .passportOverlay {
        position: absolute;
        inset: 0;
        background: #020712dc;
      }

      .passportWindow {
        position: relative;
        z-index: 1;
        width: min(520px,100%);
        max-height: 90vh;
        overflow-y: auto;
        padding: 20px;
        border-radius: 23px;
        background: #0a1427;
        color: white;
      }

      .passportDocument {
        padding: 20px;
        background: linear-gradient(145deg,#17385d,#0a1830);
        border-radius: 18px;
      }

      .passportField {
        padding: 12px 0;
        border-bottom: 1px solid #a9d0ff30;
      }

      .passportField small {
        display: block;
        color: #a9c9ef;
      }

      .passportClose {
        float: right;
        cursor: pointer;
      }

      @media(max-width:600px) {
        .lux-resident-controls {
          grid-template-columns: 1fr;
        }
      }
    `;

    document.head.append(style);
  }

  function ensurePassportModal() {
    if ($('passportModal')) return;

    const modal = document.createElement('div');
    modal.id = 'passportModal';
    modal.className = 'passportModal';

    modal.innerHTML = `
      <div class="passportOverlay" id="passportOverlay"></div>
      <div class="passportWindow">
        <button class="passportClose" id="passportClose">×</button>
        <div id="passportContent"></div>
      </div>
    `;

    document.body.append(modal);

    $('passportClose').onclick = closePassport;
    $('passportOverlay').onclick = closePassport;
  }

  function closePassport() {
    $('passportModal')?.classList.remove('active');
    document.body.style.overflow = '';
  }

  function openPassport(resident) {
    ensurePassportModal();

    const content = $('passportContent');
    content.innerHTML = '';

    const doc = document.createElement('div');
    doc.className = 'passportDocument';

    const header = document.createElement('h2');
    header.textContent = '🪪 ПАСПОРТ ЖИТЕЛЯ LUX';
    doc.append(header);

    const portrait = document.createElement(
      resident.avatar_url ? 'img' : 'div'
    );

    portrait.className = 'passportPortrait';

    if (resident.avatar_url) {
      portrait.src = resident.avatar_url;
      portrait.alt = 'Аватар жителя';
    } else {
      portrait.textContent = getInitials(resident.minecraft_nick);
    }

    doc.append(portrait);

    const fields = [
      ['Игровой ник', resident.minecraft_nick],
      ['Должность', normalizeRole(resident.role)],
      ['Дата вступления', safeDate(resident.joined_at)],
      ['Статус', resident.is_active ? 'Активный житель' : 'Неактивный'],
      ['Telegram', resident.telegram || 'Не указан'],
      ['Информация', resident.description || 'Нет информации']
    ];

    fields.forEach(([label, value]) => {
      const field = document.createElement('div');
      field.className = 'passportField';

      const small = document.createElement('small');
      small.textContent = label;

      const strong = document.createElement('strong');
      strong.textContent = value || 'Не указано';

      field.append(small, strong);
      doc.append(field);
    });

    content.append(doc);

    $('passportModal').classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function createResidentCard(resident) {
    const card = document.createElement('article');
    card.className = 'lux-resident-card';

    const avatar = document.createElement(
      resident.avatar_url ? 'img' : 'div'
    );

    avatar.className = 'lux-resident-avatar';

    if (resident.avatar_url) {
      avatar.src = resident.avatar_url;
      avatar.alt = 'Аватар ' + resident.minecraft_nick;
    } else {
      avatar.textContent = getInitials(resident.minecraft_nick);
    }

    const name = document.createElement('h3');
    name.className = 'lux-resident-name';
    name.textContent = resident.minecraft_nick;

    const role = document.createElement('div');
    role.className = 'lux-resident-role';
    role.textContent = normalizeRole(resident.role);

    const button = document.createElement('button');
    button.className = 'lux-passport-button';
    button.textContent = 'Открыть паспорт 🪪';
    button.onclick = () => openPassport(resident);

    card.append(avatar, name, role, button);

    return card;
  }

  function filterResidents() {
    const search = ($('residentSearch')?.value || '')
      .trim().toLowerCase();

    const selectedRole = $('residentRoleFilter')?.value || '';

    filteredResidents = residents.filter(resident => {
      const nick = String(resident.minecraft_nick || '').toLowerCase();
      const role = normalizeRole(resident.role);

      return nick.includes(search) &&
        (!selectedRole || role === selectedRole);
    });

    renderResidents();
  }

  function renderResidents() {
    const container = $('residentsList');
    if (!container) return;

    container.innerHTML = '';

    if ($('residentsCount')) {
      $('residentsCount').textContent =
        'Найдено жителей: ' + filteredResidents.length;
    }

    if (!filteredResidents.length) {
      container.textContent = residents.length
        ? 'По запросу никто не найден.'
        : 'В каталоге пока нет жителей.';
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'lux-residents-grid';

    filteredResidents.forEach(resident => {
      grid.append(createResidentCard(resident));
    });

    container.append(grid);
  }

  async function loadResidents() {
    const container = $('residentsList');
    if (!container) return;

    residentsStyles();
    ensurePassportModal();

    container.textContent = 'Загружаем каталог жителей...';

    try {
      const { data, error } = await supabaseClient
        .from('lux_residents')
        .select('id,minecraft_nick,telegram,role,description,avatar_url,joined_at,is_active')
        .eq('is_active', true)
        .order('joined_at', { ascending: true });

      if (error) throw error;

      const founders = ['gienasergo01', 'xxomegaravenxx'];

      residents = (data || []).filter(resident =>
        !founders.includes(
          String(resident.minecraft_nick || '').trim().toLowerCase()
        )
      );

      filterResidents();

    } catch (error) {
      console.error('LUX RESIDENTS:', error);
      container.textContent =
        'Не удалось загрузить каталог жителей. ' + error.message;
    }
  }

  /* ==========================================
     НОВОСТИ
  ========================================== */

  async function loadNews() {
    const containers = {
      'Новости': $('newsGeneral'),
      'Инфраструктура': $('newsInfrastructure'),
      'Мини-игры': $('newsGames')
    };

    Object.values(containers).forEach(container => {
      if (container) container.textContent = 'Загружаем публикации...';
    });

    try {
      const { data, error } = await supabaseClient
        .from('lux_news')
        .select('id,title,content,category,created_at')
        .eq('published', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      Object.entries(containers).forEach(([category, container]) => {
        if (!container) return;

        const items = (data || []).filter(
          item => item.category === category
        );

        if (!items.length) {
          container.textContent = 'Пока нет публикаций.';
          return;
        }

        container.innerHTML = items.map(item => `
          <article class="glass">
            <span class="pill">${esc(category)}</span>
            <h3>${esc(item.title)}</h3>
            <p style="white-space:pre-wrap">${esc(item.content)}</p>
            <small>${esc(safeDate(item.created_at))}</small>
          </article>
        `).join('');
      });

    } catch (error) {
      console.error('LUX NEWS:', error);

      Object.values(containers).forEach(container => {
        if (container) container.textContent = 'Ошибка загрузки публикаций.';
      });
    }
  }

  /* ==========================================
     ЗАЯВКА НА ВСТУПЛЕНИЕ В ГОРОД
  ========================================== */

  $('joinForm')?.addEventListener('submit', async event => {
    event.preventDefault();

    const result = $('joinResult');
    const button = event.currentTarget.querySelector('button[type="submit"]');

    if (button) button.disabled = true;

    try {
      const nickname = $('joinNickname')?.value.trim();
      const telegram = $('joinTelegram')?.value.trim() || null;
      const message = $('joinMessage')?.value.trim() || null;

      if (!nickname) {
        throw new Error('Укажи Minecraft-ник.');
      }

      const { error } = await supabaseClient
        .from('lux_applications')
        .insert({
          minecraft_nickname: nickname,
          telegram,
          message,
          application_type: 'join',
          status: 'approved'
        });

      if (error) throw error;

      if (result) {
        result.textContent =
          'Заявка отправлена! Добро пожаловать в LUX! 🏙️';
      }

      event.currentTarget.reset();

    } catch (error) {
      if (result) result.textContent = 'Ошибка: ' + error.message;
    } finally {
      if (button) button.disabled = false;
    }
  });

  /* ==========================================
     ЧАТ И ИСТОРИЯ
  ========================================== */

  $('chatForm')?.addEventListener('submit', event => {
    event.preventDefault();
    send();
  });

  $('openChat')?.addEventListener('click', openChat);
  $('chatFab')?.addEventListener('click', openChat);

  $('closeChat')?.addEventListener('click', () => {
    $('chat')?.classList.remove('open');
  });

  $('newChat')?.addEventListener('click', createChat);

  $('historyBtn')?.addEventListener('click', () => {
    historyDraw();
    $('history')?.classList.toggle('hidden');
  });

  $('clearChat')?.addEventListener('click', () => {
    const chat = current();
    if (!chat) return;

    if (confirm('Удалить сообщения текущего чата?')) {
      chat.messages = [];
      persist();
      draw();
    }
  });

  /* ==========================================
     МОБИЛЬНОЕ МЕНЮ
  ========================================== */

  const menuBtn = $('menuBtn');
  const nav = $('nav');

  if (menuBtn && nav) {
    menuBtn.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('show');

      menuBtn.setAttribute('aria-expanded', String(isOpen));
      menuBtn.textContent = isOpen ? '×' : '☰';
    });

    nav.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        nav.classList.remove('show');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.textContent = '☰';
      });
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePassport();
  });

  /* ==========================================
     ЗАПУСК
  ========================================== */

  function initializeLux() {
    historyDraw();

    $('residentSearch')?.addEventListener('input', filterResidents);
    $('residentRoleFilter')?.addEventListener('change', filterResidents);

    loadResidents();
    loadNews();
  }

  async function start() {
    if (!supabaseClient) {
      console.error('LUX: Supabase не подключён.');
      return;
    }

    try {
      const { error } = await supabaseClient.auth.getSession();
      if (error) throw error;

      initializeLux();

    } catch (error) {
      console.error('LUX INIT:', error);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

})();
