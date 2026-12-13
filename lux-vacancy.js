
(() => {
  'use strict';

  const form = document.getElementById('luxApplicationForm');
  if (!form) return;

  const tabs = document.querySelectorAll('[data-app-type]');
  const typeInput = form.elements.applicationType;
  const contact = form.elements.contact;
  const message = form.elements.message;
  const position = form.elements.position;
  const positionBox = document.getElementById('vacancyPosition');
  const messageLabel = document.getElementById('applicationMessageLabel');
  const result = document.getElementById('applicationResult');
  const submit = document.getElementById('applicationSubmit');

  const db = window.luxSupabase || window.supabaseClient ||
    window.sb || (window.LUX_SUPABASE_URL &&
    window.LUX_SUPABASE_ANON_KEY &&
    window.supabase?.createClient
      ? window.supabase.createClient(
          window.LUX_SUPABASE_URL,
          window.LUX_SUPABASE_ANON_KEY
        )
      : null);

  let currentType = 'join';

  function switchType(type) {
    currentType = type;
    typeInput.value = type;

    const vacancy = type === 'vacancy';

    positionBox.hidden = !vacancy;
    position.required = vacancy;

    contact.required = vacancy;
    message.required = vacancy;

    messageLabel.textContent = vacancy
      ? 'Почему именно вы?'
      : 'Расскажите о себе';

    message.placeholder = vacancy
      ? 'Расскажи о своих навыках и опыте'
      : 'Немного расскажи о себе';

    submit.textContent = vacancy
      ? 'Отправить заявку на вакансию'
      : 'Отправить заявку на вступление';

    result.textContent = '';

    tabs.forEach(button => {
      const active = button.dataset.appType === type;
      button.classList.toggle('active', active);
    });
  }

  tabs.forEach(button => {
    button.addEventListener('click', () => {
      switchType(button.dataset.appType);
    });
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (!db) {
      result.textContent = 'База данных не подключена.';
      return;
    }

    const nickname = form.elements.nickname.value.trim();
    const contactValue = contact.value.trim();
    const messageValue = message.value.trim();
    const selectedPosition = position.value;

    if (!nickname || nickname.length > 32) {
      result.textContent = 'Проверь Minecraft-ник.';
      return;
    }

    if (currentType === 'vacancy') {
      if (!contactValue) {
        result.textContent = 'Для вакансии обязательно укажи контакт.';
        return;
      }

      if (!messageValue) {
        result.textContent = 'Расскажи, почему именно ты подходишь.';
        return;
      }

      if (!selectedPosition) {
        result.textContent = 'Выбери должность.';
        return;
      }
    }

    submit.disabled = true;
    submit.textContent = 'Отправляем...';
    result.textContent = 'Обрабатываем заявку...';

    try {
      const { error } = await db
        .from('lux_applications')
        .insert({
          minecraft_nickname: nickname,
          telegram: contactValue || null,
          message: messageValue || null,
          position: currentType === 'vacancy'
            ? selectedPosition
            : null,
          application_type: currentType,
          status: 'pending'
        });

      if (error) throw error;

      result.textContent = '✓ Заявка успешно отправлена администрации LUX!';
      result.style.color = '#8ee6b2';

      form.reset();
      switchType('join');

    } catch (error) {
      console.error('LUX application:', error);
      result.textContent = 'Ошибка отправки: ' + error.message;
      result.style.color = '#ffb2b2';
    } finally {
      submit.disabled = false;
      submit.textContent = currentType === 'vacancy'
        ? 'Отправить заявку на вакансию'
        : 'Отправить заявку на вступление';
    }
  });

  switchType('join');
})();
