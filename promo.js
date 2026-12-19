/* Seamless full-width ticker. Every page uses the same wall-clock phase,
   so navigation never restarts it at zero. Pause/play is shared across tabs. */
(() => {
  const bar = document.querySelector('.ppPromo');
  if (!bar || !window.matchMedia) return;
  const link = bar.querySelector('.ppPromoLink');
  const track = bar.querySelector('.ppPromoTrack');
  const message = track.querySelector('.ppPromoCopy');
  const toggle = bar.querySelector('.ppPromoToggle');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'ppPromoClockV2';
  const version = '5';
  const versionParam = '_ppv';
  const routePaths = new Set(['/', '/stay/', '/experiences/', '/explore/', '/upgrades/', '/faq/', '/book/', '/historic-st-augustine/', '/family-vacations-st-augustine/', '/st-augustine-holiday-events/', '/st-augustine-wedding-accommodations/', '/cancellation-policy/', '/rental-agreement/']);
  // Version internal page navigation to bypass recently cached HTML. The
  // temporary marker is removed on arrival, without dropping booking params.
  const currentUrl = new URL(location.href);
  if (currentUrl.searchParams.has(versionParam)) {
    currentUrl.searchParams.delete(versionParam);
    try { history.replaceState(history.state, '', currentUrl.pathname + currentUrl.search + currentUrl.hash); } catch {}
  }
  document.querySelectorAll('a[href]').forEach(anchor => {
    const raw = anchor.getAttribute('href');
    if (!raw || raw.startsWith('#')) return;
    let url;
    try { url = new URL(raw, location.href); } catch { return; }
    if (url.origin !== location.origin || !routePaths.has(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    url.searchParams.set(versionParam, version);
    anchor.setAttribute('href', url.pathname + url.search + url.hash);
  });
  let origin = 0, pausedAt = null, lastStep = 0;
  const now = () => Date.now();
  // The site is one origin, so localStorage and its storage events share
  // pause state and clock origin between independently opened browser tabs.
  let storage = null;
  try { storage = window.localStorage; storage.getItem(key); }
  catch {
    try { storage = window.sessionStorage; storage.getItem(key); }
    catch { storage = null; }
  }
  const migrateLegacy = () => {
    if (!storage) return;
    try {
      if (storage.getItem(key) === null) {
        const legacy = sessionStorage.getItem('ppPromoClockV1');
        if (legacy) {
          const data = JSON.parse(legacy);
          if (data && Number.isFinite(data.origin) && data.origin >= 0) storage.setItem(key, legacy);
        }
      }
    } catch {}
  };
  const restore = () => {
    if (!storage) return;
    try {
      const saved = JSON.parse(storage.getItem(key) || 'null');
      if (saved && Number.isFinite(saved.origin) && saved.origin >= 0) {
        origin = saved.origin;
        pausedAt = Number.isFinite(saved.pausedAt) ? saved.pausedAt : null;
      } else {
        origin = 0;
        pausedAt = null;
      }
    } catch {}
  };
  const save = () => {
    try { storage?.setItem(key, JSON.stringify({origin, pausedAt})); } catch {}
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
  migrateLegacy();
  restore();
  reflectPause();
  toggle.addEventListener('click', () => {
    restore();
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
  window.addEventListener('storage', event => {
    if (event.storageArea === storage && (event.key === key || event.key === null)) {
      restore(); reflectPause(); layout(true);
    }
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { restore(); reflectPause(); layout(true); }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { restore(); reflectPause(); layout(true); }
  });
})();
