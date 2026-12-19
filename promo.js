/* Seamless full-width ticker. Every page uses the same wall-clock phase,
   so navigation never restarts it at zero. Pause/play is saved per tab. */
(() => {
  const bar = document.querySelector('.ppPromo');
  if (!bar || !window.matchMedia) return;
  const link = bar.querySelector('.ppPromoLink');
  const track = bar.querySelector('.ppPromoTrack');
  const message = track.querySelector('.ppPromoCopy');
  const toggle = bar.querySelector('.ppPromoToggle');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'ppPromoClockV1';
  let origin = 0, pausedAt = null, lastStep = 0;
  const now = () => Date.now();
  const restore = () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved && Number.isFinite(saved.origin) && saved.origin >= 0) {
        origin = saved.origin;
        pausedAt = Number.isFinite(saved.pausedAt) ? saved.pausedAt : null;
      }
    } catch {}
  };
  const save = () => {
    try { sessionStorage.setItem(key, JSON.stringify({origin, pausedAt})); } catch {}
  };
  const reflectPause = () => {
    const paused = pausedAt !== null;
    bar.classList.toggle('isPaused', paused);
    toggle.textContent = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', paused ? 'Resume scrolling promotion' : 'Pause scrolling promotion');
    toggle.setAttribute('aria-pressed', String(paused));
  };
  const layout = (resync = false) => {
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
    if (!resync && bar.classList.contains('isReady') && Math.abs(step - lastStep) < .01) return;
    lastStep = step;
    const duration = Math.max(8, step / 48);
    const durationMs = duration * 1000;
    bar.classList.remove('isReady');
    track.style.setProperty('--pp-promo-step', step + 'px');
    track.style.setProperty('--pp-promo-duration', duration + 's');
    // Restart only on initial layout or resync, at the clock's current phase.
    // Reading the box flushes the old animation before the new phase is set.
    void track.offsetWidth;
    const elapsed = (pausedAt === null ? now() : pausedAt) - origin;
    const phase = ((elapsed % durationMs) + durationMs) % durationMs;
    track.style.setProperty('--pp-promo-delay', -(phase / 1000) + 's');
    bar.classList.add('isReady');
  };
  const sync = () => {
    const active = !preference.matches;
    bar.classList.toggle('isAnimated', active);
    toggle.hidden = !active;
    if (!active) bar.classList.remove('isReady');
    else layout(true);
  };
  restore();
  reflectPause();
  toggle.addEventListener('click', () => {
    const time = now();
    if (pausedAt === null) pausedAt = time;
    else {
      origin += Math.max(0, time - pausedAt);
      pausedAt = null;
    }
    save();
    reflectPause();
    layout(true);
  });
  if (preference.addEventListener) preference.addEventListener('change', sync);
  else if (preference.addListener) preference.addListener(sync);
  sync();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => layout());
    observer.observe(link);
    observer.observe(message);
  } else window.addEventListener('resize', () => layout(), {passive:true});
  if (document.fonts) document.fonts.ready.then(() => layout());
  window.addEventListener('pageshow', event => {
    if (event.persisted) { restore(); reflectPause(); layout(true); }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { restore(); reflectPause(); layout(true); }
  });
})();
