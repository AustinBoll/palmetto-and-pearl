/* Keep scrolling accessible: pause/play control and reduced-motion preference. */
(() => {
  const bar = document.querySelector('.ppPromo');
  if (!bar || !window.matchMedia) return;
  const toggle = bar.querySelector('.ppPromoToggle');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sync = () => {
    bar.classList.toggle('isAnimated', !preference.matches);
    toggle.hidden = preference.matches;
  };
  toggle.addEventListener('click', () => {
    const paused = bar.classList.toggle('isPaused');
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', paused ? 'Resume scrolling promotion' : 'Pause scrolling promotion');
    toggle.setAttribute('aria-pressed', String(paused));
  });
  if (preference.addEventListener) preference.addEventListener('change', sync);
  else if (preference.addListener) preference.addListener(sync);
  sync();
})();
