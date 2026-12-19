(() => {
  // OwnerRez requires an adult count for its live quote. Populate a default
  // before its deferred widget loader runs, while preserving explicit links.
  const bookingUrl = new URL(window.location.href);
  if (!bookingUrl.searchParams.get('or_adults')) {
    bookingUrl.searchParams.set('or_adults', '2');
    try {
      history.replaceState(history.state, '', bookingUrl.pathname + bookingUrl.search + bookingUrl.hash);
    } catch {}
  }
  const options = document.querySelector('.stayOptions');
  const loader = document.querySelector('script[src="https://app.ownerrez.com/widget.js"]');
  const calendarStay = document.getElementById('calendarStay');

  function setupWidget(section) {
    let widget = section.querySelector('.ownerrez-widget');
    const status = section.querySelector('.widgetStatus');
    const fallback = section.querySelector('.widgetFallback');
    const link = fallback.querySelector('a');
    let timeout;
    let scriptFailed = false;

    function showFallback() {
      status.hidden = true;
      fallback.hidden = false;
    }

    loader.addEventListener('error', () => {
      scriptFailed = true;
      clearTimeout(timeout);
      showFallback();
    });

    // A blocked iframe can still fire "load". Wait for OwnerRez to size it.
    const resize = new ResizeObserver(() => {
      if (!widget.querySelector('iframe')?.style.height) return;
      clearTimeout(timeout);
      status.hidden = true;
      fallback.hidden = true;
      widget.style.visibility = '';
      resize.disconnect();
    });

    return propertyId => {
      if (widget.dataset.propertyid !== propertyId) {
        // Replace the whole embed so late resize events from the old iframe
        // still have their original parent and cannot affect the new stay.
        resize.disconnect();
        const next = widget.cloneNode(false);
        next.dataset.propertyid = propertyId;
        widget.replaceWith(next);
        widget = next;
      }

      const url = new URL(link.href);
      url.searchParams.set('propertyKey', propertyId);
      if (widget.dataset.widgetType === 'Booking/Inquiry') {
        for (const name of ['or_adults', 'or_children', 'or_arrival', 'or_departure', 'or_pets', 'or_code', 'or_listingsite']) {
          const value = bookingUrl.searchParams.get(name);
          if (value !== null) url.searchParams.set(name, value);
        }
      }
      link.href = url.href;
      if (scriptFailed) return;

      widget.style.visibility = 'hidden';
      resize.observe(widget);
      status.hidden = false;
      fallback.hidden = true;
      clearTimeout(timeout);
      timeout = setTimeout(showFallback, 12000);
    };
  }

  const widgets = Array.from(document.querySelectorAll('.stayWidget'), setupWidget);
  let current;
  function syncStay() {
    const choice = options.querySelector('input:checked');
    const propertyId = choice.value;
    if (propertyId === current) return;
    current = propertyId;
    calendarStay.textContent = choice.closest('label').querySelector('strong').textContent;
    widgets.forEach(select => select(propertyId));
    // The deferred OwnerRez script handles the initial load.
    window.OwnerRez?.loadWidgets('ownerrez-widget');
  }

  options.hidden = false;
  options.addEventListener('change', syncStay);
  window.addEventListener('pageshow', syncStay);
  syncStay();
})();
