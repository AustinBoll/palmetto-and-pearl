/* Seamless ticker: repeat the message enough to cover any viewport and
   travel exactly one message width at a steady speed. */
(() => {
  const bar = document.querySelector('.ppPromo');
  if (!bar || !window.matchMedia) return;
  const link = bar.querySelector('.ppPromoLink');
  const track = bar.querySelector('.ppPromoTrack');
  const message = track.querySelector('.ppPromoCopy');
  const toggle = bar.querySelector('.ppPromoToggle');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const layout = () => {
    if (preference.matches) return;
    const step = message.getBoundingClientRect().width;
    if (!step || !link.clientWidth) return;
    const copies = Math.ceil(link.clientWidth / step) + 2;
    while (track.children.length < copies) {
      const copy = message.cloneNode(true);
      copy.classList.add('ppPromoRepeat');
      copy.setAttribute('aria-hidden', 'true');
      track.appendChild(copy);
    }
    while (track.children.length > copies) track.lastElementChild.remove();
    track.style.setProperty('--pp-promo-step', step + 'px');
    track.style.setProperty('--pp-promo-duration', Math.max(8, step / 48) + 's');
  };
  const sync = () => {
    bar.classList.toggle('isAnimated', !preference.matches);
    toggle.hidden = preference.matches;
    layout();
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
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(layout);
    observer.observe(link);
    observer.observe(message);
  } else {
    window.addEventListener('resize', layout, {passive:true});
  }
  if (document.fonts) document.fonts.ready.then(layout);
})();
