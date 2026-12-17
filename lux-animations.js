(() => {
  'use strict';

  if (!window.anime) {
    console.error('LUX: anime.js не подключён');
    return;
  }

  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  if (reduceMotion) return;

  // Плавное появление первого экрана
  anime({
    targets: 'header, .hero, .hero-content',
    opacity: [0, 1],
    translateY: [25, 0],
    duration: 1000,
    delay: anime.stagger(150),
    easing: 'easeOutExpo'
  });

  // Появление заголовков
  anime({
    targets: 'h1, h2',
    opacity: [0, 1],
    translateY: [20, 0],
    duration: 900,
    delay: anime.stagger(120),
    easing: 'easeOutCubic'
  });

  // Появление карточек при прокрутке
  const cards = document.querySelectorAll(
    '.glass, .card, .news-card, .resident-card'
  );

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;

      anime({
        targets: entry.target,
        opacity: [0, 1],
        translateY: [35, 0],
        scale: [0.97, 1],
        duration: 750,
        easing: 'easeOutExpo'
      });

      obs.unobserve(entry.target);
    });
  }, {
    threshold: 0.12
  });

  cards.forEach(card => {
    card.style.opacity = '0';
    observer.observe(card);
  });

  // Эффект наведения на карточки
  document.querySelectorAll(
    '.glass, .card, .news-card, .resident-card'
  ).forEach(card => {
    card.addEventListener('mouseenter', () => {
      anime.remove(card);

      anime({
        targets: card,
        translateY: -5,
        scale: 1.015,
        duration: 250,
        easing: 'easeOutQuad'
      });
    });

    card.addEventListener('mouseleave', () => {
      anime.remove(card);

      anime({
        targets: card,
        translateY: 0,
        scale: 1,
        duration: 300,
        easing: 'easeOutQuad'
      });
    });
  });

  // Анимация кнопок
  document.querySelectorAll('button, .button, .btn').forEach(button => {
    button.addEventListener('mouseenter', () => {
      if (button.disabled) return;

      anime({
        targets: button,
        scale: 1.04,
        duration: 180,
        easing: 'easeOutQuad'
      });
    });

    button.addEventListener('mouseleave', () => {
      anime({
        targets: button,
        scale: 1,
        duration: 180,
        easing: 'easeOutQuad'
      });
    });

    button.addEventListener('click', () => {
      if (button.disabled) return;

      anime({
        targets: button,
        scale: [0.96, 1],
        duration: 250,
        easing: 'easeOutBack'
      });
    });
  });

  console.log('LUX: анимации успешно запущены');
})();
