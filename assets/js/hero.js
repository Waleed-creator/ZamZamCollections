/* Hero slider: auto-plays, pause on hover, arrows, dots and swipe on phones */
(function () {
  const hero = document.getElementById('hero');
  if (!hero) return;
  const slides = [...hero.querySelectorAll('.hero-slide')];
  if (slides.length < 2) return;
  const dotsBox = hero.querySelector('.hero-dots');
  const DELAY = 6000, still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = 0, timer = null, hovering = false;

  slides.forEach((_, n) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', 'Go to slide ' + (n + 1)); b.innerHTML = '<i></i>';
    b.addEventListener('click', () => { go(n); play(); });
    dotsBox.appendChild(b);
  });
  const dots = [...dotsBox.children];

  function go(n) {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('active', k === i); s.setAttribute('aria-hidden', k !== i); });
    dots.forEach((d, k) => { d.classList.remove('on'); d.removeAttribute('aria-current'); if (k === i) { void d.offsetWidth; d.classList.add('on'); d.setAttribute('aria-current', 'true'); } });
  }
  function play() { clearTimeout(timer); if (!still && !document.hidden && !hovering) timer = setTimeout(() => { go(i + 1); play(); }, DELAY); }
  function stop() { clearTimeout(timer); }

  hero.querySelector('.prev').addEventListener('click', () => { go(i - 1); play(); });
  hero.querySelector('.next').addEventListener('click', () => { go(i + 1); play(); });
  hero.addEventListener('mouseenter', () => { hovering = true; hero.classList.add('paused'); stop(); });
  hero.addEventListener('mouseleave', () => { hovering = false; hero.classList.remove('paused'); go(i); play(); });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  hero.setAttribute('tabindex', '0');
  hero.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { go(i - 1); play(); } if (e.key === 'ArrowRight') { go(i + 1); play(); } });

  let x0 = null, y0 = null;                                  // swipe on touch screens
  hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; stop(); }, { passive: true });
  hero.addEventListener('touchend', (e) => {
    if (x0 !== null) {
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? i + 1 : i - 1);
    }
    x0 = null; go(i); play();
  }, { passive: true });

  go(0); play();
})();
