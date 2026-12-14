/* ── 별빛교신 글 카드: 공감(하트) 버튼 · 최근 새 글 배지 ─────────────────
   · 글마다 하트 버튼과 숫자를 단다. 한 번 누르면 다시 누를 수 없고,
     누른 기록은 localStorage(sh_letter_likes)에 남아 새로고침해도 유지된다.
   · 글 식별자는 제목의 data-i18n 키(letter.m3.title → m3)에서 따온다.
   · 정렬이 끝난 목록의 맨 위 글(가장 최근 글)에 '🔥 최근 새 글' 배지를 붙인다.
   · 문구는 Lang5.t()로 가져오고, 언어를 바꾸면 함께 바뀐다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var list = document.getElementById('letters-list');
  if (!list) return;

  var STORE = 'sh_letter_likes';
  var t = function (k) { return window.Lang5 ? window.Lang5.t(k) : k; };

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function save(map) {
    try { localStorage.setItem(STORE, JSON.stringify(map)); } catch (e) { /* 저장이 막혀도 화면은 바뀐다 */ }
  }

  var likes = load();
  var letters = Array.prototype.slice.call(list.querySelectorAll('.letter'));
  var buttons = [];

  function letterId(el) {
    var title = el.querySelector('.letter-title[data-i18n]');
    var m = title ? title.getAttribute('data-i18n').match(/^letter\.(.+)\.title$/) : null;
    return m ? m[1] : null;
  }

  function paint(btn) {
    var on = !!likes[btn.getAttribute('data-like')];
    btn.classList.toggle('is-liked', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    // disabled 대신 aria-disabled: 눌러도 글이 펼쳐지지 않도록 클릭은 계속 받아서 막는다
    btn.setAttribute('aria-disabled', on ? 'true' : 'false');
    btn.setAttribute('aria-label', t(on ? 'letter.likedAria' : 'letter.likeAria'));
    btn.title = t('letter.like');
    btn.querySelector('.letter-like-count').textContent = on ? '1' : '0';
  }

  letters.forEach(function (el) {
    var id = letterId(el);
    var summary = el.querySelector('summary');
    if (!id || !summary) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'letter-like';
    btn.setAttribute('data-like', id);
    btn.innerHTML =
      '<span class="letter-like-heart" aria-hidden="true">❤️</span>' +
      '<span class="letter-like-count">0</span>';

    btn.addEventListener('click', function (e) {
      // summary 안에 있으므로 글이 펼쳐지거나 접히지 않게 막는다
      e.preventDefault();
      e.stopPropagation();
      if (likes[id]) return;
      likes[id] = Date.now();
      save(likes);
      paint(btn);
      btn.classList.remove('is-pop');
      void btn.offsetWidth; // 애니메이션 다시 시작
      btn.classList.add('is-pop');
    });
    btn.addEventListener('animationend', function () { btn.classList.remove('is-pop'); });

    var toggle = summary.querySelector('.letter-toggle');
    summary.insertBefore(btn, toggle || null);
    buttons.push(btn);
    paint(btn);
  });

  // 가장 최근 글 = 정렬이 끝난 목록의 첫 번째 글
  var newest = list.querySelector('.letter');
  var badge = null;
  if (newest) {
    var head = newest.querySelector('.letter-head');
    if (head) {
      newest.classList.add('letter-newest');
      badge = document.createElement('span');
      badge.className = 'letter-new';
      head.insertBefore(badge, head.firstChild);
    }
  }

  function render() {
    buttons.forEach(paint);
    if (badge) badge.textContent = t('letter.new');
  }
  document.addEventListener('langchange', render);
  render();
})();
