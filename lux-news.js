
(() => {
  'use strict';

  const containers = {
    'Новости': document.getElementById('newsGeneral'),
    'Инфраструктура': document.getElementById('newsInfrastructure'),
    'Мини-игры': document.getElementById('newsGames')
  };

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
        ? window.supabase.createClient(
            SUPABASE_URL,
            SUPABASE_KEY
          )
        : null
    );

  const categoryMap = {
    'Новости': 'Новости',
    'general': 'Новости',
    'news': 'Новости',

    'Инфраструктура': 'Инфраструктура',
    'infrastructure': 'Инфраструктура',

    'Мини-игры': 'Мини-игры',
    'games': 'Мини-игры'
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

  function showMessage(container, title, message = '') {
    if (!container) return;

    container.innerHTML = `
      <article class="glass">
        <h3>${escapeHTML(title)}</h3>
        ${message
          ? `<p>${escapeHTML(message)}</p>`
          : ''
        }
      </article>
    `;
  }

  function formatDate(value) {
    if (!value) return '';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleDateString('ru-RU');
  }

  function renderNews(news) {
    const grouped = {
      'Новости': [],
      'Инфраструктура': [],
      'Мини-игры': []
    };

    news.forEach(item => {
      const category = categoryMap[
        String(item.category || 'Новости').trim()
      ];

      if (category && grouped[category]) {
        grouped[category].push(item);
      }
    });

    Object.entries(grouped).forEach(([category, items]) => {
      const container = containers[category];

      if (!items.length) {
        showMessage(
          container,
          'Пока нет публикаций',
          'Следите за обновлениями LUX!'
        );
        return;
      }

      container.innerHTML = items.map(item => `
        <article class="glass">
          <span class="pill">
            ${escapeHTML(category)}
          </span>

          <h3>${escapeHTML(item.title)}</h3>

          ${item.image_url ? `
            <img
              src="${escapeHTML(item.image_url)}"
              alt="${escapeHTML(item.title)}"
              loading="lazy"
              style="
                width:100%;
                max-height:280px;
                object-fit:cover;
                border-radius:12px;
                margin:10px 0;
              "
            >
          ` : ''}

          <p style="white-space:pre-wrap">
            ${escapeHTML(item.content)}
          </p>

          <small>
            ${escapeHTML(formatDate(item.created_at))}
          </small>
        </article>
      `).join('');
    });
  }

  async function loadNews() {
    if (Object.values(containers).some(c => !c)) {
      console.error(
        'LUX: не найдены блоки новостей в HTML.'
      );
      return;
    }

    if (!db) {
      Object.values(containers).forEach(container =>
        showMessage(
          container,
          'Новости временно недоступны',
          'Проверь подключение Supabase.'
        )
      );
      return;
    }

    Object.values(containers).forEach(container =>
      showMessage(container, 'Загружаем публикации...')
    );

    try {
      const { data, error } = await db
        .from('lux_news')
        .select(`
          id,
          title,
          content,
          category,
          published,
          created_at,
          archived_at,
          is_archived,
          image_url
        `)
        .eq('published', true)
        .eq('is_archived', false)
        .is('archived_at', null)
        .order('created_at', {
          ascending: false
        });

      if (error) throw error;

      renderNews(data || []);

    } catch (error) {
      console.error('LUX NEWS ERROR:', error);

      Object.values(containers).forEach(container =>
        showMessage(
          container,
          'Ошибка загрузки публикаций',
          error.message || 'Не удалось загрузить новости.'
        )
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      loadNews,
      { once: true }
    );
  } else {
    loadNews();
  }

})();
