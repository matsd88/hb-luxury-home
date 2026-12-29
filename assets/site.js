/* Luxury HB Home — shared behaviour: header, mobile menu, booking form, GA4 outbound clicks, direct inquiry, lightbox. */
(function () {
  var AIRBNB = 'https://www.airbnb.com/rooms/1303252032926840956';
  /* Inquiry inbox: not published in site HTML. Uses the repository owner's commit email.
     Confirm or replace this address before relying on it in production. */
  var INQUIRY_EMAIL = 'matsdegerstedt@gmail.com';
  var LISTING_ID = '1303252032926840956';
  var MIN_NIGHTS = 3;
  var MAX_NIGHTS = 30;
  var QUOTE_LINE = 'Send your dates for a quote. Your stay is confirmed only after you and Mats agree.';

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
  function nightsBetween(ci, co) { return Math.round((parse(co) - parse(ci)) / 86400000); }

  function stayLengthError(ci, co) {
    if (!ci || !co) return '';
    if (co <= ci) return 'Checkout needs to be after check-in.';
    var n = nightsBetween(ci, co);
    if (n < MIN_NIGHTS) return 'Stays are at least 3 nights. Choose a later checkout.';
    if (n > MAX_NIGHTS) return 'Stays can be up to 30 nights. Choose an earlier checkout.';
    return '';
  }

  function applyStayBounds(ciEl, coEl) {
    var today = ymd(new Date());
    ciEl.min = today;
    if (ciEl.value) {
      coEl.min = addDays(ciEl.value, MIN_NIGHTS);
      coEl.max = addDays(ciEl.value, MAX_NIGHTS);
    } else {
      coEl.min = addDays(today, MIN_NIGHTS);
      coEl.removeAttribute('max');
    }
  }

  function bindStayFields(ciEl, coEl, errEl) {
    applyStayBounds(ciEl, coEl);
    ciEl.addEventListener('change', function () {
      applyStayBounds(ciEl, coEl);
      if (ciEl.value && (!coEl.value || stayLengthError(ciEl.value, coEl.value))) {
        coEl.value = addDays(ciEl.value, MIN_NIGHTS);
      }
      if (errEl) errEl.textContent = stayLengthError(ciEl.value, coEl.value);
    });
    coEl.addEventListener('change', function () {
      if (errEl) errEl.textContent = stayLengthError(ciEl.value, coEl.value);
    });
  }

  function failField(errEl, msg, field) {
    if (errEl) errEl.textContent = msg;
    if (field) field.focus();
  }

  function validateStay(ciEl, coEl, errEl, requireDates) {
    var today = ymd(new Date());
    if (requireDates && !ciEl.value) { failField(errEl, 'Add a check-in date.', ciEl); return false; }
    if (requireDates && !coEl.value) { failField(errEl, 'Add a checkout date.', coEl); return false; }
    if (coEl.value && !ciEl.value) { failField(errEl, 'Add a check-in date too.', ciEl); return false; }
    if (ciEl.value && ciEl.value < today) { failField(errEl, 'Check-in can\'t be in the past.', ciEl); return false; }
    var lengthErr = stayLengthError(ciEl.value, coEl.value);
    if (lengthErr) { failField(errEl, lengthErr, coEl); return false; }
    if (errEl) errEl.textContent = '';
    return true;
  }

  function airbnbUrl(ci, co, guests) {
    var u = new URL(AIRBNB);
    if (ci) u.searchParams.set('check_in', ci);
    if (co) u.searchParams.set('check_out', co);
    if (guests) u.searchParams.set('adults', guests);
    return u.toString();
  }

  function openAirbnb(url) {
    var w = window.open(url, '_blank', 'noopener');
    if (!w) window.location.href = url;
  }

  document.querySelectorAll('form.bookbox').forEach(function (f) {
    var ci = f.elements.ci, co = f.elements.co, err = f.querySelector('.form-error');
    bindStayFields(ci, co, err);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validateStay(ci, co, err, true)) return;
      var guests = f.elements.g && f.elements.g.value ? f.elements.g.value : '';
      var url = airbnbUrl(ci.value, co.value, guests);
      trackAirbnbClick({
        placement: f.id === 'date-sheet-form' ? 'date_sheet' : 'date_widget',
        check_in: ci.value,
        check_out: co.value,
        guests: guests || undefined,
        link_url: url
      });
      openAirbnb(url);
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
    if (el.closest('.date-sheet')) return 'date_sheet';
    if (el.closest('.bookbox')) return 'date_widget';
    if (el.closest('.stay-inline')) return 'blog_inline_card';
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

  /* Compact date sheet for the mobile Check dates button */
  var dateSheet = document.createElement('div');
  dateSheet.className = 'date-sheet';
  dateSheet.setAttribute('role', 'dialog');
  dateSheet.setAttribute('aria-modal', 'true');
  dateSheet.setAttribute('aria-labelledby', 'date-sheet-title');
  dateSheet.innerHTML =
    '<div class="date-sheet-card">' +
    '<button type="button" class="close" aria-label="Close date picker">×</button>' +
    '<h2 id="date-sheet-title">Check your dates</h2>' +
    '<p class="lead-in">Stays of 3 to 30 nights. Pick dates, then check Airbnb or ask for a direct quote.</p>' +
    '<form class="bookbox" id="date-sheet-form" novalidate>' +
    '<div class="fields">' +
    '<div class="row2">' +
    '<label for="sheet-ci">Check-in<input type="date" id="sheet-ci" name="ci"></label>' +
    '<label for="sheet-co">Checkout<input type="date" id="sheet-co" name="co"></label>' +
    '</div>' +
    '<label for="sheet-g">Guests<select id="sheet-g" name="g"><option value="1">1 guest</option><option value="2">2 guests</option><option value="3">3 guests</option><option value="4" selected>4 guests</option><option value="5">5 guests</option><option value="6">6 guests</option><option value="7">7 guests</option></select></label>' +
    '</div>' +
    '<div class="cta-pair">' +
    '<button class="btn" type="submit">Check availability on Airbnb</button>' +
    '<button class="btn ghost" type="button" data-direct-inquiry data-placement="date_sheet">Book direct / Ask for a quote</button>' +
    '</div>' +
    '<p class="form-error" role="alert"></p>' +
    '<p class="note">' + QUOTE_LINE + '</p>' +
    '</form></div>';
  document.body.appendChild(dateSheet);

  var dateSheetForm = dateSheet.querySelector('#date-sheet-form');
  var dateSheetError = dateSheet.querySelector('.form-error');
  var dateSheetLastFocus = null;
  bindStayFields(dateSheetForm.elements.ci, dateSheetForm.elements.co, dateSheetError);
  dateSheetForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var ci = dateSheetForm.elements.ci, co = dateSheetForm.elements.co;
    if (!validateStay(ci, co, dateSheetError, true)) return;
    var guests = dateSheetForm.elements.g.value;
    var url = airbnbUrl(ci.value, co.value, guests);
    var homeForm = document.getElementById('book');
    if (homeForm) {
      homeForm.elements.ci.value = ci.value;
      homeForm.elements.co.value = co.value;
      if (homeForm.elements.g) homeForm.elements.g.value = guests;
    }
    trackAirbnbClick({
      placement: 'date_sheet',
      check_in: ci.value,
      check_out: co.value,
      guests: guests,
      link_url: url
    });
    openAirbnb(url);
  });

  function fillDateSheet() {
    var stay = stayDetails();
    if (stay.check_in) dateSheetForm.elements.ci.value = stay.check_in;
    if (stay.check_out) dateSheetForm.elements.co.value = stay.check_out;
    if (stay.guests) dateSheetForm.elements.g.value = stay.guests;
    applyStayBounds(dateSheetForm.elements.ci, dateSheetForm.elements.co);
  }

  function openDateSheet() {
    dateSheetLastFocus = document.activeElement;
    fillDateSheet();
    dateSheetError.textContent = '';
    dateSheet.classList.add('open');
    document.body.classList.add('no-scroll');
    dateSheetForm.elements.ci.focus();
  }

  function closeDateSheet() {
    dateSheet.classList.remove('open');
    if (!inquiry.classList.contains('open')) document.body.classList.remove('no-scroll');
    if (dateSheetLastFocus) dateSheetLastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-open-dates]');
    if (!btn) return;
    e.preventDefault();
    openDateSheet();
  });

  dateSheet.querySelector('.close').addEventListener('click', closeDateSheet);
  dateSheet.addEventListener('click', function (e) { if (e.target === dateSheet) closeDateSheet(); });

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
    '<p class="lead-in">' + QUOTE_LINE + '</p>' +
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
  bindStayFields(inquiryForm.elements.ci, inquiryForm.elements.co, inquiryError);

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
    lines.push('', QUOTE_LINE);
    return lines.join('\n');
  }

  function mailtoHref() {
    var subject = 'Direct booking inquiry — Luxury HB Home';
    return 'mailto:' + INQUIRY_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(inquiryText());
  }

  function fillInquiryFromStay(btn) {
    var stay = stayDetails();
    if (dateSheet.classList.contains('open')) {
      stay = {
        check_in: dateSheetForm.elements.ci.value,
        check_out: dateSheetForm.elements.co.value,
        guests: dateSheetForm.elements.g.value
      };
    }
    if (btn) {
      var presetIn = btn.getAttribute('data-check-in');
      var presetOut = btn.getAttribute('data-check-out');
      if (presetIn) stay.check_in = presetIn;
      if (presetOut) stay.check_out = presetOut;
    }
    if (stay.check_in) inquiryForm.elements.ci.value = stay.check_in;
    if (stay.check_out) inquiryForm.elements.co.value = stay.check_out;
    if (stay.guests) inquiryForm.elements.g.value = stay.guests;
    applyStayBounds(inquiryForm.elements.ci, inquiryForm.elements.co);
  }

  function openInquiry(placement, btn) {
    inquiryLastFocus = document.activeElement;
    fillInquiryFromStay(btn);
    inquiryError.textContent = '';
    inquirySummary.hidden = true;
    inquiry.classList.add('open');
    document.body.classList.add('no-scroll');
    inquiryForm.elements.name.focus();
    trackEvent('direct_inquiry_open', { placement: placement || 'other' });
  }

  function closeInquiry() {
    inquiry.classList.remove('open');
    if (!dateSheet.classList.contains('open')) document.body.classList.remove('no-scroll');
    if (inquiryLastFocus) inquiryLastFocus.focus();
  }

  function validateInquiry() {
    var name = inquiryForm.elements.name.value.trim();
    var email = inquiryForm.elements.email.value.trim();
    if (!name) { inquiryError.textContent = 'Add your name.'; inquiryForm.elements.name.focus(); return false; }
    if (!email || email.indexOf('@') < 1) { inquiryError.textContent = 'Add a valid email.'; inquiryForm.elements.email.focus(); return false; }
    if (!validateStay(inquiryForm.elements.ci, inquiryForm.elements.co, inquiryError, true)) return false;
    inquiryError.textContent = '';
    return true;
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-direct-inquiry]');
    if (!btn) return;
    e.preventDefault();
    openInquiry(btn.getAttribute('data-placement') || airbnbPlacement(btn), btn);
  });

  inquiry.querySelector('.close').addEventListener('click', closeInquiry);
  inquiry.addEventListener('click', function (e) { if (e.target === inquiry) closeInquiry(); });
  document.addEventListener('keydown', function (e) {
    if (inquiry.classList.contains('open')) {
      if (e.key === 'Escape') closeInquiry();
      else if (e.key === 'Tab') {
        var f = inquiry.querySelectorAll('button, input, select, textarea');
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      return;
    }
    if (!dateSheet.classList.contains('open')) return;
    if (e.key === 'Escape') closeDateSheet();
    else if (e.key === 'Tab') {
      var d = dateSheet.querySelectorAll('button, input, select, textarea');
      var firstD = d[0], lastD = d[d.length - 1];
      if (e.shiftKey && document.activeElement === firstD) { e.preventDefault(); lastD.focus(); }
      else if (!e.shiftKey && document.activeElement === lastD) { e.preventDefault(); firstD.focus(); }
    }
  });

  inquiryForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateInquiry()) return;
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
    if (!validateInquiry()) return;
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
