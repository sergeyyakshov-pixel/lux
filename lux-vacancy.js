(() => {
  'use strict';

  const URL = window.LUX_SUPABASE_URL;
  const KEY = window.LUX_SUPABASE_ANON_KEY;

  const client = URL && KEY && window.supabase?.createClient
    ? window.supabase.createClient(URL, KEY)
    : window.luxSupabase || window.supabaseClient || window.sb || null;

  const form = document.getElementById('vacancyForm');
  const result = document.getElementById('vacancyResult');

  if (!form || !result) return;

  if (!client) {
    result.textContent = 'Форма временно недоступна: база данных не подключена.';
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const nickname = form.elements.nickname.value.trim();
    const telegram = form.elements.telegram.value.trim();
    const position = form.elements.position.value;
    const message = form.elements.message.value.trim();

    if (!nickname || nickname.length > 32) {
      result.textContent = 'Проверь Minecraft-ник: от 1 до 32 символов.';
      return;
    }

    if (!position) {
      result.textContent = 'Выбери должность.';
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = 'Отправляем...';
    }

    result.textContent = 'Отправляем заявку...';
    result.style.color = '#9bd0ff';

    try {
      const { error } = await client
        .from('lux_applications')
        .insert({
          minecraft_nickname: nickname,
          telegram: telegram || null,
          position,
          message: message || null,
          application_type: 'vacancy',
          status: 'pending'
        });

      if (error) throw error;

      result.textContent = '✓ Заявка отправлена. Заявка на рассмотрении...';
      result.style.color = '#8ee6b2';

      form.reset();

    } catch (error) {
      console.error('LUX vacancy:', error);

      result.textContent =
        'Не удалось отправить заявку: ' +
        (error.message || 'проверь подключение и права Supabase.');

      result.style.color = '#ffb2b2';

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Отправить заявку на вакансию';
      }
    }
  });
})();
