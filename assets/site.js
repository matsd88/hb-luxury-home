/* Luxury HB Home — shared behaviour: header, mobile menu, booking form, lightbox. */
(function () {
  var AIRBNB = 'https://www.airbnb.com/rooms/1303252032926840956';
  var AIRBNB_PATH = 'airbnb.com/rooms/1303252032926840956';

  function trackAirbnbClick(params) {
    if (typeof gtag === 'function') gtag('event', 'airbnb_click', params);
  }
  function airbnbLinkLocation(a) {
    if (a.closest('.site-header')) return 'header';
    if (a.closest('.mbar')) return 'mobile_bar';
    if (a.closest('.site-footer')) return 'footer';
    if (a.closest('.cta')) return 'cta';
    if (a.closest('.stay-card')) return 'stay_card';
    if (a.closest('.bookbox')) return 'booking_box';
    return 'body';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var href = a.href || a.getAttribute('href') || '';
    if (href.indexOf(AIRBNB_PATH) === -1) return;
    trackAirbnbClick({
      link_url: href,
      page_path: location.pathname,
      link_text: (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100),
      link_location: airbnbLinkLocation(a)
    });
  }, true);

  /* Header shadow once the page scrolls */
  var header = document.querySelector('.site-header');
  function onScroll() { if (header) header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* Mobile menu */
  var menuBtn = document.querySelector('.menu-btn'), nav = document.getElementById('site-nav');
  if (menuBtn && nav) {
    function setMenu(open) {
      nav.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  }

  /* Booking form → Airbnb with dates and guests filled in.
     Dates use the visitor's LOCAL calendar day: toISOString() is UTC, which made
     "today" unselectable after 5 p.m. in California, and new Date('YYYY-MM-DD')
     parses as UTC midnight, so the suggested checkout landed a day early. */
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parse(v) { var p = v.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(v, n) { var d = parse(v); d.setDate(d.getDate() + n); return ymd(d); }
  document.querySelectorAll('form.bookbox').forEach(function (f) {
    var ci = f.elements.ci, co = f.elements.co, err = f.querySelector('.form-error');
    var today = ymd(new Date());
    ci.min = today; co.min = addDays(today, 1);
    ci.addEventListener('change', function () {
      if (!ci.value) return;
      co.min = addDays(ci.value, 1);
      if (!co.value || co.value <= ci.value) co.value = addDays(ci.value, 3);
      if (err) err.textContent = '';
    });
    function fail(msg, field) { if (err) err.textContent = msg; field.focus(); }
    co.addEventListener('change', function () { if (err) err.textContent = ''; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      // novalidate skips min/max, so typed dates need checking here
      if (co.value && !ci.value) return fail('Add a check-in date too.', ci);
      if (ci.value && ci.value < ymd(new Date())) return fail('Check-in can\'t be in the past.', ci);
      if (ci.value && co.value && co.value <= ci.value) return fail('Checkout needs to be after check-in.', co);
      var u = new URL(AIRBNB);
      if (ci.value) u.searchParams.set('check_in', ci.value);
      if (co.value) u.searchParams.set('check_out', co.value);
      if (f.elements.g && f.elements.g.value) u.searchParams.set('adults', f.elements.g.value);
      trackAirbnbClick({
        method: 'date_picker',
        link_url: u.toString(),
        page_path: location.pathname,
        link_location: 'date_picker',
        check_in: ci.value || '',
        check_out: co.value || '',
        adults: (f.elements.g && f.elements.g.value) || ''
      });
      var w = window.open(u.toString(), '_blank');
      if (w) w.opener = null;
      else window.location.href = u.toString(); // pop-up blocked
    });
  });

  /* Phone photo carousel: "2 / 5" counter */
  var track = document.querySelector('.ph-track'), phCount = document.querySelector('.ph-count');
  if (track && phCount) {
    var n = track.children.length, raf = 0;
    track.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        phCount.textContent = (Math.round(track.scrollLeft / track.clientWidth) + 1) + ' / ' + n;
      });
    }, { passive: true });
  }

  /* Share: native sheet on phones, copy the link elsewhere */
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, 2200);
  }
  document.querySelectorAll('[data-share]').forEach(function (b) {
    b.addEventListener('click', function () {
      var data = { title: document.title, url: location.origin + location.pathname };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () { toast('Link copied'); }, function () { toast(data.url); });
      else toast(data.url);
    });
  });

  /* Hide the mobile booking bar while the booking card or footer is on screen */
  var mbar = document.querySelector('.mbar');
  if (mbar && 'IntersectionObserver' in window) {
    var seen = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.isIntersecting ? seen.add(en.target) : seen.delete(en.target); });
      mbar.classList.toggle('hide', seen.size > 0);
    });
    document.querySelectorAll('.bookbox, .site-footer, .cta').forEach(function (el) { io.observe(el); });
  }

  /* Lightbox for [data-lightbox] buttons. Photos come from #photo-data (JSON)
     so "Show all photos" can open the full set, not just what's on the page. */
  var dataEl = document.getElementById('photo-data');
  var triggers = document.querySelectorAll('[data-lightbox]');
  if (!triggers.length) return;
  var photos = dataEl ? JSON.parse(dataEl.textContent) : Array.prototype.map.call(triggers, function (b) {
    return { src: b.getAttribute('data-src'), alt: b.getAttribute('data-alt') || '' };
  });
  var box = document.createElement('div');
  box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photo gallery');
  box.innerHTML =
    '<div class="bar"><span class="count" aria-live="polite"></span>' +
    '<button type="button" class="close" aria-label="Close gallery"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
    '<div class="stage"><button type="button" class="prev" aria-label="Previous photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg></button>' +
    '<figure><img alt=""><figcaption></figcaption></figure>' +
    '<button type="button" class="next" aria-label="Next photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg></button></div>';
  document.body.appendChild(box);
  var img = box.querySelector('img'), cap = box.querySelector('figcaption'), count = box.querySelector('.count');
  var idx = 0, lastFocus = null;
  function show(i) {
    idx = (i + photos.length) % photos.length;
    img.src = photos[idx].src; img.alt = photos[idx].alt; cap.textContent = photos[idx].alt;
    count.textContent = (idx + 1) + ' / ' + photos.length;
    new Image().src = photos[(idx + 1) % photos.length].src; // preload next
  }
  function open(i) { lastFocus = document.activeElement; show(i); box.classList.add('open'); document.body.classList.add('no-scroll'); box.querySelector('.close').focus(); }
  function close() { box.classList.remove('open'); document.body.classList.remove('no-scroll'); if (lastFocus) lastFocus.focus(); }
  triggers.forEach(function (b) {
    b.addEventListener('click', function () {
      var src = b.getAttribute('data-src'), i = 0;
      photos.forEach(function (p, k) { if (p.src === src) i = k; });
      open(i);
    });
  });
  box.querySelector('.close').addEventListener('click', close);
  box.querySelector('.prev').addEventListener('click', function () { show(idx - 1); });
  box.querySelector('.next').addEventListener('click', function () { show(idx + 1); });
  box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('stage')) close(); });
  document.addEventListener('keydown', function (e) {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'Tab') { // keep focus inside the dialog
      var f = box.querySelectorAll('button'), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  var x0 = null; // swipe
  box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); x0 = null;
  });
})();
