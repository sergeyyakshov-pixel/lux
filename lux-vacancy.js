(() => {
  'use strict';

  // Используем общий клиент сайта, чтобы не создавать несколько подключений.
  const URL = window.LUX_SUPABASE_URL;
  const KEY = window.LUX_SUPABASE_ANON_KEY;

  const client =
    window.luxSupabase ||
    window.supabaseClient ||
    window.sb ||
    (URL && KEY && window.supabase?.createClient
      ? window.supabase.createClient(URL, KEY)
      : null);

  const form = document.getElementById('vacancyForm');
  const result = document.getElementById('vacancyResult');

  if (!form || !result) return;

  const showResult = (message, success = false) => {
    result.textContent = message;
    result.style.color = success ? '#8ee6b2' : '#ffb2b2';
  };

  if (!client) {
    showResult('Форма временно недоступна: база данных не подключена.');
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
      showResult('Проверь Minecraft-ник: от 1 до 32 символов.');
      return;
    }

    if (!telegram) {
      showResult('Укажи Discord, VK или Telegram для связи.');
      return;
    }

    if (!position) {
      showResult('Выбери желаемую должность.');
      return;
    }

    if (!message) {
      showResult('Напиши, почему именно ты подходишь на эту должность.');
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = 'Отправляем...';
    }

    showResult('Отправляем заявку...', true);

    try {
      const { error } = await client
        .from('lux_applications')
        .insert({
          minecraft_nickname: nickname,
          telegram,
          position,
          message,
          application_type: 'vacancy',
          status: 'pending'
        });

      if (error) throw error;

      showResult('✓ Заявка отправлена! Администрация LUX рассмотрит её.', true);
      form.reset();

    } catch (error) {
      console.error('LUX vacancy:', error);
      showResult(
        'Не удалось отправить заявку: ' +
        (error.message || 'проверь подключение и права Supabase.')
      );

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = 'Отправить заявку на вакансию';
      }
    }
  });
})();
