/* 받은 QSL 카드 (eQSL) — 「02 받은 QSL 카드」 화면.
   · 카드를 누르면 라이트박스로 크게 본다. 카드 정보는 각 버튼의 data-* 속성에서 읽고,
     나라 이름은 i18n이 이미 바꿔 둔 .qsl-place 글자를 그대로 쓴다.
   · 나라별 칩(전체·대한민국·일본·중국·러시아·그 밖)으로 골라 볼 수 있다.
   · 안내 문구의 {date}는 아래 UPDATED_DATE 하나로 채운다 — 카드를 더 올린 날
     이 값만 고치면 다섯 언어 안내문이 한꺼번에 바뀐다.
   언어를 바꾸면 열려 있는 카드와 날짜도 다시 채운다. */
(function () {
  var UPDATED_DATE = '2026-12-26';

  var box = document.getElementById('qslbox');
  var lb = document.getElementById('qsl-lb');
  if (!box || !lb) return;

  var cards = Array.prototype.slice.call(box.querySelectorAll('.qsl-card'));
  if (!cards.length) return;

  var imgEl = document.getElementById('qsl-lb-img');
  var titleEl = document.getElementById('qsl-lb-title');
  var dateEl = document.getElementById('qsl-lb-date');
  var descEl = document.getElementById('qsl-lb-desc');
  var btnPrev = lb.querySelector('.lightbox-prev');
  var btnNext = lb.querySelector('.lightbox-next');

  var at = -1;
  var lastFocus = null;
  var shown = cards.slice(); // 지금 화면에 보이는 카드 순서 (라이트박스 이전/다음용)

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

  /* 안내문의 {date} 채우기 — i18n이 다시 그린 뒤에 부른다 */
  function stampDate() {
    var stamp = UPDATED_DATE.replace(/-/g, '.');
    var nodes = box.querySelectorAll('[data-i18n="qslbox.thanks"]');
    for (var i = 0; i < nodes.length; i++) {
      var s = (nodes[i].textContent || '').replace(/\{date\}/g, stamp);
      if (s !== nodes[i].textContent) nodes[i].textContent = s;
    }
  }

  function fill(i) {
    var btn = shown[i];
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
    if (i < 0 || i >= shown.length) return;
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
    if (at < 0 || !shown.length) return;
    at = (at + dir + shown.length) % shown.length;
    fill(at);
  }

  for (var i = 0; i < cards.length; i++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        var idx = shown.indexOf(btn);
        open(idx < 0 ? 0 : idx, btn);
      });
    })(cards[i]);
  }

  /* ── 나라별 칩 ─────────────────────────────────────────── */
  var chips = Array.prototype.slice.call(box.querySelectorAll('.qsl-chip'));
  var items = Array.prototype.slice.call(box.querySelectorAll('.qsl-item'));

  function applyFilter(kind) {
    shown = [];
    for (var i = 0; i < items.length; i++) {
      var btn = items[i].querySelector('.qsl-card');
      if (!btn) continue;
      var c = btn.getAttribute('data-country') || 'etc';
      var show = kind === 'all' || (kind === 'etc' ? (c !== 'kr' && c !== 'jp' && c !== 'cn' && c !== 'ru') : c === kind);
      items[i].hidden = !show;
      if (show) shown.push(btn);
    }
    if (!lb.hidden) close();
  }

  function setChip(kind) {
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute('data-filter') === kind;
      chips[i].classList.toggle('is-on', on);
      chips[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    applyFilter(kind);
  }

  for (var c = 0; c < chips.length; c++) {
    (function (chip) {
      chip.addEventListener('click', function () {
        setChip(chip.getAttribute('data-filter') || 'all');
      });
    })(chips[c]);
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
    stampDate();
    if (!lb.hidden && at >= 0) fill(at);
  });

  stampDate();
})();
