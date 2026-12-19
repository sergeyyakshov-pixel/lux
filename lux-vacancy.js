(() => {
  'use strict';
  const db = window.luxSupabase || window.supabaseClient || window.sb;
  const buttons = document.querySelectorAll('.switcher button');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const option of buttons) {
        const selected = option === button;
        option.setAttribute('aria-pressed', String(selected));
        document.getElementById(option.getAttribute('aria-controls')).hidden = !selected;
      }
    });
  }

  function bindApplication(type) {
    const form = document.getElementById(type + 'Form');
    const result = document.getElementById(type + 'Result');
    const submit = form.querySelector('[type=submit]');
    const label = submit.textContent.trim();
    function report(text, success = false) {
      result.textContent = text;
      result.style.color = success ? '#8ee6b2' : '#ffb2b2';
    }
    form.addEventListener('input', () => report(''));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      for (const field of form.querySelectorAll('[required]')) {
        if (!field.value.trim()) {
          field.focus();
          return report('Заполни обязательное поле.');
        }
      }
      if (!db) return report('Нет подключения к базе. Обнови страницу и попробуй ещё раз.');
      const fields = form.elements;
      // В админке общий контакт хранится в исходной колонке telegram.
      const payload = {
        minecraft_nickname: fields.nickname.value.trim(),
        telegram: fields.contact.value.trim(),
        message: fields.message.value.trim(),
        application_type: type,
        status: 'pending'
      };
      if (type === 'vacancy') payload.position = fields.position.value;
      submit.disabled = true;
      submit.textContent = 'Отправляем…';
      try {
        const {error} = await db.from('lux_applications').insert(payload);
        if (error) throw error;
        form.reset();
        report('Заявка отправлена на рассмотрение администрации LUX.', true);
      } catch (error) {
        console.error('LUX application', error);
        report('Не удалось отправить заявку. Попробуй ещё раз позже.');
      } finally {
        submit.disabled = false;
        submit.textContent = label;
      }
    });
  }
  bindApplication('join');
  bindApplication('vacancy');

  async function loadSocials() {
    if (!db) return;
    const {data, error} = await db.from('lux_social_links')
      .select('id,name,url,description,icon,is_active,sort_order')
      .eq('is_active', true).order('sort_order').order('id');
    if (error) throw error;
    const links = document.createDocumentFragment();
    for (const item of data || []) {
      if (!item.is_active || !/^https?:\/\//i.test(item.url)) continue;
      const link = document.createElement('a');
      link.className = 'glass network';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const title = document.createElement('strong');
      title.textContent = [item.icon, item.name].filter(Boolean).join(' ');
      const detail = document.createElement('p');
      detail.textContent = item.description || link.hostname;
      link.append(title, detail);
      links.append(link);
    }
    if (links.childElementCount) document.getElementById('socialLinks').replaceChildren(links);
  }
  loadSocials().catch(error => console.warn('LUX social links', error));
})();
