/* 받은 QSL 카드 (eQSL) — 카드를 누르면 라이트박스로 크게 본다.
   카드 정보는 각 버튼의 data-* 속성에서 읽고, 나라 이름은 i18n이 이미 바꿔 둔
   .qsl-place 글자를 그대로 쓴다. 언어를 바꾸면 열려 있는 카드도 다시 채운다. */
(function () {
  var wall = document.getElementById('qsl-wall');
  var lb = document.getElementById('qsl-lb');
  if (!wall || !lb) return;

  var cards = Array.prototype.slice.call(wall.querySelectorAll('.qsl-card'));
  if (!cards.length) return;

  var imgEl = document.getElementById('qsl-lb-img');
  var titleEl = document.getElementById('qsl-lb-title');
  var dateEl = document.getElementById('qsl-lb-date');
  var descEl = document.getElementById('qsl-lb-desc');
  var btnPrev = lb.querySelector('.lightbox-prev');
  var btnNext = lb.querySelector('.lightbox-next');

  var at = -1;
  var lastFocus = null;

  function t(key) {
    try {
      if (window.Lang5 && window.Lang5.t) return window.Lang5.t(key);
    } catch (e) { /* 번역기를 못 쓰면 한국어 그대로 */ }
    return '';
  }

  function text(btn, sel) {
    var el = btn.querySelector(sel);
    return el ? (el.textContent || '').trim() : '';
  }

  function fill(i) {
    var btn = cards[i];
    if (!btn) return;
    var d = btn.getAttribute.bind(btn);
    var call = d('data-call') || '';
    var place = text(btn, '.qsl-place');
    var img = btn.querySelector('img');
    var tag = d('data-tag');

    if (img) {
      imgEl.src = img.getAttribute('src');
      imgEl.alt = call + ' eQSL';
    }

    titleEl.textContent = call + (place ? ' · ' + place : '') + (tag ? ' · ' + tag : '');

    var line = [d('data-date') + ' UTC', d('data-band'), d('data-mode')];
    if (d('data-snr')) line.push(d('data-snr'));
    dateEl.textContent = line.join(' · ');

    var note = d('data-note-i18n') ? t(d('data-note-i18n')) : '';
    if (!note) note = d('data-note') || '';
    var bits = [];
    if (d('data-grid')) bits.push(d('data-grid'));
    if (note) bits.push(note);
    descEl.textContent = bits.join(' · ');
    descEl.hidden = !bits.length;
  }

  function open(i, from) {
    if (i < 0 || i >= cards.length) return;
    at = i;
    lastFocus = from || document.activeElement;
    fill(at);
    lb.hidden = false;
    document.documentElement.classList.add('lb-open');
    if (lb.focus) lb.focus({ preventScroll: true });
  }

  function close() {
    if (lb.hidden) return;
    lb.hidden = true;
    document.documentElement.classList.remove('lb-open');
    at = -1;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }

  function step(dir) {
    if (at < 0) return;
    at = (at + dir + cards.length) % cards.length;
    fill(at);
  }

  for (var i = 0; i < cards.length; i++) {
    (function (idx, btn) {
      btn.addEventListener('click', function () { open(idx, btn); });
    })(i, cards[i]);
  }

  Array.prototype.forEach.call(lb.querySelectorAll('[data-qsl-close]'), function (b) {
    b.addEventListener('click', close);
  });

  lb.addEventListener('click', function (e) {
    if (e.target === lb) close();
  });

  if (btnPrev) btnPrev.addEventListener('click', function () { step(-1); });
  if (btnNext) btnNext.addEventListener('click', function () { step(1); });

  document.addEventListener('keydown', function (e) {
    if (lb.hidden) return;
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
  });

  document.addEventListener('langchange', function () {
    if (!lb.hidden && at >= 0) fill(at);
  });
})();
