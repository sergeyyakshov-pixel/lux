
(() => {
  'use strict';

  async function loadNews() {
    const containers = {
      'Новости': document.getElementById('newsGeneral'),
      'Инфраструктура': document.getElementById('newsInfrastructure'),
      'Мини-игры': document.getElementById('newsGames')
    };

    const showMessage = (container, title, message = '') => {
      if (!container) return;
      container.innerHTML = `
        <article class="glass">
          <h3>${title}</h3>
          ${message ? `<p>${message}</p>` : ''}
        </article>
      `;
    };

    if (Object.values(containers).some(c => !c)) {
      console.error('LUX: не найдены блоки новостей');
      return;
    }

    const url = window.LUX_SUPABASE_URL;
    const key = window.LUX_SUPABASE_ANON_KEY;

    if (!url || !key || !window.supabase?.createClient) {
      Object.values(containers).forEach(c =>
        showMessage(c, 'Новости временно недоступны')
      );
      return;
    }

    Object.values(containers).forEach(c =>
      showMessage(c, 'Загружаем публикации...')
    );

    try {
      const db = window.luxSupabase ||
        window.supabaseClient ||
        window.sb ||
        window.supabase.createClient(url, key);

      const { data, error } = await db
        .from('lux_news')
        .select('id,title,content,category,created_at')
        .eq('published', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const escapeHTML = value =>
        String(value ?? '').replace(/[&<>"']/g, char => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        })[char]);

      const grouped = {
        'Новости': [],
        'Инфраструктура': [],
        'Мини-игры': []
      };

      (data || []).forEach(news => {
        const category = String(
          news.category || 'Новости'
        ).trim();

        if (grouped[category]) {
          grouped[category].push(news);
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

        container.innerHTML = items.map(news => `
          <article class="glass">
            <span class="pill">${escapeHTML(category)}</span>
            <h3>${escapeHTML(news.title)}</h3>
            <p style="white-space:pre-wrap">${escapeHTML(news.content)}</p>
            <small>
              ${escapeHTML(
                news.created_at
                  ? new Date(news.created_at).toLocaleDateString('ru-RU')
                  : ''
              )}
            </small>
          </article>
        `).join('');
      });

    } catch (error) {
      console.error('LUX NEWS ERROR:', error);

      Object.values(containers).forEach(c =>
        showMessage(
          c,
          'Ошибка загрузки публикаций',
          error?.message || 'Проверь доступ Supabase.'
        )
      );
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadNews);
  } else {
    loadNews();
  }
})();
