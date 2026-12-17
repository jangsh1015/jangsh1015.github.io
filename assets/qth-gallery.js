/* 춘천 QTH & 섀크룸 사진 — 누르면 라이트박스로 크게 본다.
   사진 정보는 각 버튼의 data-* 속성에서 읽고, 제목·설명은 i18n 키(qth.*)로
   지금 언어에 맞춰 채운다. 언어를 바꾸면 열려 있는 사진도 다시 채운다. */
(function () {
  var wall = document.getElementById('qth-wall');
  var lb = document.getElementById('qth-lb');
  if (!wall || !lb) return;

  var cards = Array.prototype.slice.call(wall.querySelectorAll('.qth-card'));
  if (!cards.length) return;

  var imgEl = document.getElementById('qth-lb-img');
  var titleEl = document.getElementById('qth-lb-title');
  var metaEl = document.getElementById('qth-lb-meta');
  var descEl = document.getElementById('qth-lb-desc');
  var btnPrev = lb.querySelector('.lightbox-prev');
  var btnNext = lb.querySelector('.lightbox-next');

  var at = -1;
  var lastFocus = null;

  function t(key) {
    if (!key) return '';
    try {
      if (window.Lang5 && window.Lang5.t) {
        var v = window.Lang5.t(key);
        return (v && v !== key) ? v : '';
      }
    } catch (e) { /* 번역기를 못 쓰면 data 기본값 */ }
    return '';
  }

  function dz(btn, key, fallback) {
    return t(btn.getAttribute(key)) || fallback || '';
  }

  function fill(i) {
    var btn = cards[i];
    if (!btn) return;

    var img = btn.querySelector('img');
    var nameEl = btn.querySelector('.qth-name');
    var nameKo = nameEl ? (nameEl.textContent || '').trim() : '';
    var nameEn = dz(btn, 'data-title-i18n', '');

    if (img) {
      imgEl.src = img.getAttribute('src');
      imgEl.alt = img.getAttribute('alt') || '';
      if (img.naturalWidth) {
        imgEl.width = img.naturalWidth;
        imgEl.height = img.naturalHeight;
      }
    }

    /* 이름은 지금 언어의 제목을 쓰고, 없으면 화면에 보이는 이름을 그대로 */
    var current = nameEn || nameKo;
    titleEl.textContent = current;
    titleEl.lang = '';

    metaEl.textContent = btn.getAttribute('data-meta') || '';

    var note = dz(btn, 'data-note-i18n', btn.getAttribute('data-note') || '');
    descEl.textContent = note;
    descEl.hidden = !note;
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

  Array.prototype.forEach.call(lb.querySelectorAll('[data-qth-close]'), function (b) {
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
