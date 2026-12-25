/* Luxury HB Home — shared behaviour: header, mobile menu, booking form, GA4 outbound clicks, direct inquiry, lightbox. */
(function () {
  var AIRBNB = 'https://www.airbnb.com/rooms/1303252032926840956';
  /* Inquiry inbox: not published in site HTML. Uses the repository owner's commit email.
     Confirm or replace this address before relying on it in production. */
  var INQUIRY_EMAIL = 'matsdegerstedt@gmail.com';
  var LISTING_ID = '1303252032926840956';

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
        placement: 'date_widget',
        check_in: ci.value || undefined,
        check_out: co.value || undefined,
        guests: f.elements.g && f.elements.g.value ? f.elements.g.value : undefined,
        link_url: u.toString()
      });
      var w = window.open(u.toString(), '_blank', 'noopener');
      if (!w) window.location.href = u.toString(); // pop-up blocked
    });
  });

  function stayDetails() {
    var f = document.querySelector('form.bookbox');
    if (!f) return {};
    return {
      check_in: f.elements.ci && f.elements.ci.value ? f.elements.ci.value : '',
      check_out: f.elements.co && f.elements.co.value ? f.elements.co.value : '',
      guests: f.elements.g && f.elements.g.value ? f.elements.g.value : ''
    };
  }

  function trackEvent(name, params) {
    var payload = params || {};
    payload.page_path = location.pathname;
    payload.page_title = document.title;
    payload.transport_type = 'beacon';
    if (typeof gtag === 'function') gtag('event', name, payload);
    else {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: name }, payload));
    }
  }

  function trackAirbnbClick(extra) {
    var stay = stayDetails();
    var params = {
      listing_id: LISTING_ID,
      placement: extra && extra.placement ? extra.placement : 'other',
      link_url: extra && extra.link_url ? extra.link_url : AIRBNB
    };
    var checkIn = (extra && extra.check_in) || stay.check_in;
    var checkOut = (extra && extra.check_out) || stay.check_out;
    var guests = (extra && extra.guests) || stay.guests;
    if (checkIn) params.check_in = checkIn;
    if (checkOut) params.check_out = checkOut;
    if (guests) params.guests = guests;
    trackEvent('airbnb_click', params);
  }

  function airbnbPlacement(el) {
    if (el.closest('.mbar')) return 'mobile_bar';
    if (el.closest('.site-header')) return el.classList.contains('sm') ? 'header_mobile' : 'header_nav';
    if (el.closest('.bookbox')) return 'date_widget';
    if (el.closest('.stay-card')) return 'blog_stay_card';
    if (el.closest('article')) return 'blog_article';
    if (el.closest('.cta')) return 'page_cta';
    if (el.closest('.site-footer')) return 'footer';
    if (el.closest('.page-head')) return 'page_head';
    return 'other';
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="airbnb.com/rooms/' + LISTING_ID + '"]');
    if (!a) return;
    if ((a.getAttribute('href') || '').indexOf('#reviews') !== -1) return;
    trackAirbnbClick({ placement: airbnbPlacement(a), link_url: a.href });
  });

  /* Direct booking inquiry: compose a pre-filled mailto. No payment is taken on this site. */
  var inquiry = document.createElement('div');
  inquiry.className = 'inquiry';
  inquiry.setAttribute('role', 'dialog');
  inquiry.setAttribute('aria-modal', 'true');
  inquiry.setAttribute('aria-labelledby', 'inquiry-title');
  inquiry.innerHTML =
    '<div class="inquiry-card">' +
    '<button type="button" class="close" aria-label="Close inquiry">×</button>' +
    '<h2 id="inquiry-title">Direct booking inquiry</h2>' +
    '<p class="lead-in">Send your dates to the host. No platform service fees. This site does not take payment yet.</p>' +
    '<form id="inquiry-form" novalidate>' +
    '<div class="inquiry-grid">' +
    '<label class="full" for="inq-name">Name<input id="inq-name" name="name" autocomplete="name" required></label>' +
    '<label class="full" for="inq-email">Email<input id="inq-email" name="email" type="email" autocomplete="email" required></label>' +
    '<label for="inq-ci">Check-in<input id="inq-ci" name="ci" type="date"></label>' +
    '<label for="inq-co">Checkout<input id="inq-co" name="co" type="date"></label>' +
    '<label class="full" for="inq-g">Guests<select id="inq-g" name="g"><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4" selected>4 guests</option><option value="5">5 guests</option><option value="6">6 guests</option><option value="7">7 guests</option></select></label>' +
    '<label class="full" for="inq-msg">Message<textarea id="inq-msg" name="msg" placeholder="Anything the host should know about the stay"></textarea></label>' +
    '</div>' +
    '<p class="form-error" role="alert"></p>' +
    '<div class="actions"><button class="btn" type="submit">Open email inquiry</button>' +
    '<button class="btn ghost" type="button" data-copy-inquiry>Copy summary</button></div>' +
    '<pre class="inquiry-summary" hidden></pre>' +
    '<p class="fine">Your email app opens with this summary. If it does not, copy the summary and send it to ' + INQUIRY_EMAIL + '.</p>' +
    '</form></div>';
  document.body.appendChild(inquiry);

  var inquiryForm = inquiry.querySelector('#inquiry-form');
  var inquirySummary = inquiry.querySelector('.inquiry-summary');
  var inquiryError = inquiry.querySelector('.form-error');
  var inquiryLastFocus = null;

  function inquiryText() {
    var name = inquiryForm.elements.name.value.trim();
    var email = inquiryForm.elements.email.value.trim();
    var ci = inquiryForm.elements.ci.value;
    var co = inquiryForm.elements.co.value;
    var guests = inquiryForm.elements.g.value;
    var msg = inquiryForm.elements.msg.value.trim();
    var lines = [
      'Direct booking inquiry for Luxury HB Home',
      'Name: ' + (name || '(not given)'),
      'Email: ' + (email || '(not given)'),
      'Check-in: ' + (ci || '(not selected)'),
      'Checkout: ' + (co || '(not selected)'),
      'Guests: ' + guests,
      'Page: ' + location.href
    ];
    if (msg) lines.push('', msg);
    lines.push('', 'This is an inquiry only. Payment is not taken on hbvacationhome.com yet.');
    return lines.join('\n');
  }

  function mailtoHref() {
    var subject = 'Direct booking inquiry — Luxury HB Home';
    return 'mailto:' + INQUIRY_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(inquiryText());
  }

  function fillInquiryFromStay() {
    var stay = stayDetails();
    if (stay.check_in) inquiryForm.elements.ci.value = stay.check_in;
    if (stay.check_out) inquiryForm.elements.co.value = stay.check_out;
    if (stay.guests) inquiryForm.elements.g.value = stay.guests;
    var today = ymd(new Date());
    inquiryForm.elements.ci.min = today;
    inquiryForm.elements.co.min = stay.check_in ? addDays(stay.check_in, 1) : addDays(today, 1);
  }

  function openInquiry(placement) {
    inquiryLastFocus = document.activeElement;
    fillInquiryFromStay();
    inquiryError.textContent = '';
    inquirySummary.hidden = true;
    inquiry.classList.add('open');
    document.body.classList.add('no-scroll');
    inquiryForm.elements.name.focus();
    trackEvent('direct_inquiry_open', { placement: placement || 'other' });
  }

  function closeInquiry() {
    inquiry.classList.remove('open');
    document.body.classList.remove('no-scroll');
    if (inquiryLastFocus) inquiryLastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-direct-inquiry]');
    if (!btn) return;
    e.preventDefault();
    openInquiry(btn.getAttribute('data-placement') || airbnbPlacement(btn));
  });

  inquiry.querySelector('.close').addEventListener('click', closeInquiry);
  inquiry.addEventListener('click', function (e) { if (e.target === inquiry) closeInquiry(); });
  document.addEventListener('keydown', function (e) {
    if (!inquiry.classList.contains('open')) return;
    if (e.key === 'Escape') closeInquiry();
    else if (e.key === 'Tab') {
      var f = inquiry.querySelectorAll('button, input, select, textarea');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  inquiryForm.elements.ci.addEventListener('change', function () {
    if (!inquiryForm.elements.ci.value) return;
    inquiryForm.elements.co.min = addDays(inquiryForm.elements.ci.value, 1);
    if (!inquiryForm.elements.co.value || inquiryForm.elements.co.value <= inquiryForm.elements.ci.value) {
      inquiryForm.elements.co.value = addDays(inquiryForm.elements.ci.value, 3);
    }
  });

  inquiryForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = inquiryForm.elements.name.value.trim();
    var email = inquiryForm.elements.email.value.trim();
    if (!name) { inquiryError.textContent = 'Add your name.'; inquiryForm.elements.name.focus(); return; }
    if (!email || email.indexOf('@') < 1) { inquiryError.textContent = 'Add a valid email.'; inquiryForm.elements.email.focus(); return; }
    if (inquiryForm.elements.ci.value && inquiryForm.elements.co.value && inquiryForm.elements.co.value <= inquiryForm.elements.ci.value) {
      inquiryError.textContent = 'Checkout needs to be after check-in.'; inquiryForm.elements.co.focus(); return;
    }
    inquiryError.textContent = '';
    var summary = inquiryText();
    inquirySummary.hidden = false;
    inquirySummary.textContent = summary;
    trackEvent('direct_inquiry_submit', {
      check_in: inquiryForm.elements.ci.value || undefined,
      check_out: inquiryForm.elements.co.value || undefined,
      guests: inquiryForm.elements.g.value
    });
    window.location.href = mailtoHref();
  });

  inquiry.querySelector('[data-copy-inquiry]').addEventListener('click', function () {
    var summary = inquiryText();
    inquirySummary.hidden = false;
    inquirySummary.textContent = summary;
    if (navigator.clipboard) navigator.clipboard.writeText(summary).then(function () { toast('Inquiry copied'); }, function () { toast('Copy the summary below'); });
    else toast('Copy the summary below');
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
