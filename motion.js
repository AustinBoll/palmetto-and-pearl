/* Progressive enhancement. No hidden content, scroll handlers or animation libraries. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || !window.matchMedia) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = window.matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
  if (motion.matches || !desktop.matches) return;
  const selectors = [
    'main .galleryCard', 'main .experienceCard', 'main .photoLink',
    'main .destinationCard', 'main .upgradeCard', 'main .travelGuideCard',
    'main .settingGallery > img', 'main .grid2 > .photo',
    'main .amenities > .amenity', 'main .favoriteGroup',
    'main .article > section', 'main .related'
  ].join(',');
  const items = Array.from(document.querySelectorAll(selectors))
    .filter(el => !el.closest('#book, #faq, .galleryModal, .bookingPage'));
  const active = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      observer.unobserve(el);
      if (motion.matches || !desktop.matches || el.contains(document.activeElement)) return;
      // Once per element; avoid revealing an element that is already far into view.
      if (entry.boundingClientRect.bottom < 0 ||
          entry.boundingClientRect.top < -60) return;
      el.classList.add('pp-reveal-active');
      active.add(el);
      const clean = () => {
        el.classList.remove('pp-reveal-active');
        el.style.removeProperty('--pp-reveal-delay');
        active.delete(el);
      };
      el.addEventListener('animationend', clean, {once: true});
      // Fallback for interrupted animations or stylesheet loading failures.
      window.setTimeout(clean, 950);
    });
  }, {rootMargin: '0px 0px -3% 0px', threshold: 0.035});
  items.forEach(el => {
    // Above-the-fold content is immediately visible, without entrance animation.
    if (el.getBoundingClientRect().top >= window.innerHeight - 8) observer.observe(el);
  });
  const disable = event => {
    if (!motion.matches && desktop.matches) return;
    observer.disconnect();
    active.forEach(el => {
      el.classList.remove('pp-reveal-active');
      el.style.removeProperty('--pp-reveal-delay');
    });
    active.clear();
  };
  if (motion.addEventListener) motion.addEventListener('change', disable);
  else if (motion.addListener) motion.addListener(disable);
  if (desktop.addEventListener) desktop.addEventListener('change', disable);
  else if (desktop.addListener) desktop.addListener(disable);
})();
