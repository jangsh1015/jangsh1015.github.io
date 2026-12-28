/* ── 5개국어 전환 (한국어 · English · 日本語 · 中文 · Русский) ──────────────
   · 외부 번역 서비스(구글 번역 위젯)를 쓰지 않고, 페이지 안에 담아 둔
     번역문(assets/i18n-*.js)만으로 전환한다.
   · 한국어 원문은 HTML에 그대로 두고, 처음 불릴 때 읽어서 보관했다가
     한국어로 되돌릴 때 되쓴다. (원문을 복제하지 않으므로 어긋날 일이 없다)
   · 선택한 언어는 localStorage 에 저장하고, 주소에 ?lang=en 처럼 붙여도 된다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var LANGS = ['ko', 'en', 'ja', 'zh', 'ru'];
  var CODE = { ko: 'KO', en: 'EN', ja: 'JA', zh: 'ZH', ru: 'RU' };
  var HTMLLANG = { ko: 'ko', en: 'en', ja: 'ja', zh: 'zh-Hans', ru: 'ru' };
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', ru: 'ru-RU' };
  var ARIA_SUFFIX = {
    ko: ' 사진 크게 보기', en: ' — view photo', ja: ' 写真を大きく見る',
    zh: ' 查看大图', ru: ' — открыть фото'
  };
  var STORE = 'sh_lang5';
  var data = window.__i18nData || {};
  var lang = 'ko';

  /* JS가 직접 쓰는 문구의 한국어 기본값 (HTML에 없는 것) */
  var JSKO = {
    'bgm.play': '배경음악 켜기',
    'bgm.pause': '배경음악 끄기',
    'bgm.title': '배경음악',
    'bgm.t1': '전파와 별빛',
    'bgm.t2': '먼 바다의 안부',
    'bgm.t3': '별빛으로 쓴 편지',
    'bgm.t4': '밤을 새워 만든 작은 별',
    'bgm.t5': '섀크룸의 불빛',
    'bgm.t6': '잠깐 들렀다 가는 사람',
    'letters.more': '지난 글 더 보기',
    'letters.less': '접기',
    'letters.moreCount': '({n}편)',
    'letter.new': '🔥 최근 새 글',
    'letter.like': '공감',
    'letter.likeAria': '이 글에 공감하기',
    'letter.likedAria': '이 글에 공감했습니다',
    'vstats.loading': '불러오는 중…',
    'vstats.error': '방문 기록을 불러오지 못했습니다.',
    'vstats.updated': '마지막 기록 {time}',
    'vstats.recent': '최근 7일',
    'vstats.hits': '{date} · {n}회',
    'vstats.dlToday': '오늘 +{n}',
    'live.off': '휴식 중 · 다음 {t}',
    'live.off.next': '다음 방송 {t} ({kind})',
    'live.off.kindSunrise': '일출 그레이라인',
    'live.off.kindSunset': '일몰 그레이라인',
    'live.off.today': '오늘',
    'live.off.tomorrow': '내일',
    'live.off.am': '오전',
    'live.off.pm': '오후',
    'live.off.win': '{ap} {a} ~ {b}',
    'wm.live': '🟢 {band} 수신 중 · {n}개국 청취',
    'wm.rest': '💤 무전기 휴식 중',
    'wm.restLast': '마지막 수신 {t}',
    'wm.updated': '지도 갱신 {t}',
    'wm.hours': '최근 {h}시간',
    'wm.stations': '{n}국 수신',
    'wm.loading': '불러오는 중…',
    'wm.error': '지금은 전파 지도를 불러오지 못했습니다.',
    'wm.empty': '최근 12시간 동안 들린 나라가 없습니다.',
    'wm.tier0': '희귀',
    'wm.tier1': '드묾',
    'wm.tier2': '보통',
    'wm.tier3': '근거리',
    'sol.aria': '오늘의 태양 지수와 밴드 상태',
    'sol.good': '좋음',
    'sol.fair': '보통',
    'sol.poor': '나쁨',
    'sol.day': '낮',
    'sol.night': '밤',
    'sol.src': 'hamqsl.com · {t} 갱신',
    'sol.srcNoaa': 'NOAA SWPC · {t} 기준 · 밴드 상태는 SFI·K로 계산',

    'dxs.h3': '📡 DX 보드 — 최장거리 수신 Top 5 · 시간대별 전파 열림',
    'dxs.sub': '춘천 PM37uu에서 실제로 들은 40m 전파를 데스크탑 DX 보드가 집계합니다. 15분마다 자동으로 갱신됩니다.',
    'dxs.topH': '최장거리 수신 Top 5',
    'dxs.tabsAria': '최장거리 수신 기준',
    'dxs.today': '오늘',
    'dxs.all': '누적',
    'dxs.heatH': '시간대별 전파 열림 (KST)',
    'dxs.heatSub': '2시간 단위 · 누적 수신 건수',
    'dxs.heatAria': '시간대별 전파 열림 히트맵',
    'dxs.loading': '불러오는 중…',
    'dxs.error': '지금은 DX 보드 기록을 불러오지 못했습니다.',
    'dxs.empty': '아직 집계된 기록이 없습니다.',
    'dxs.todayNone': '오늘은 아직 기록이 없습니다.',
    'dxs.allNone': '누적 기록이 없습니다.',
    'dxs.updated': '갱신 {t}',
    'dxs.footRx': '누적 수신 {n}건',
    'dxs.footC': '{c}개국',
    'dxs.footLast': '마지막 디코드 {t}',
    'dxs.cellTip': '{r} · {h}시 · {n}건',
    'dxs.r0': '일본',
    'dxs.r1': '중국·대만',
    'dxs.r2': '호주권',
    'dxs.r3': '북미',
    'dxs.r4': '유럽·러시아',
    'dxs.r5': '기타',
    'dxs.dailyH': '일별 전파 기록',
    'dxs.dailySub': '날짜별 최장거리 · 수신 · 피크 권역 (KST)',
    'dxs.dailyAria': '일별 전파 기록',
    'dxs.dailyNone': '아직 일별 기록이 없습니다.',
    'dxs.dailyMore': '더 보기 ({n}일)',
    'dxs.dailyLess': '접기',
    'dxs.dailyRxCum': '누적 {n}건 · {c}개국',
    'dxs.dailyRxInc': '+{n}건 · {c}개국',
    'dxs.dailyCumTip': '누적 수신 {n}건',
    'dxs.dailyHour': '{h}시',

    'qsl.note.chuncheon': '춘천 · 나와 같은 그리드'
  };

  /* 한국어 원문 보관 */
  var ko = { html: {}, aria: {}, card: {} };
  var koTitle = document.title;

  function capture() {
    var i, el, k;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      k = el.getAttribute('data-i18n');
      if (!(k in ko.html)) ko.html[k] = el.innerHTML;
    }
    nodes = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      k = el.getAttribute('data-i18n-aria');
      if (!(k in ko.aria)) ko.aria[k] = el.getAttribute('aria-label') || '';
    }
    nodes = document.querySelectorAll('[data-i18n-card]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      var n = el.getAttribute('data-i18n-card');
      var tEl = el.querySelector('.gallery-title');
      var dEl = el.querySelector('.gallery-desc');
      var dtEl = el.querySelector('.gallery-date');
      ko.card[n] = {
        title: el.getAttribute('data-title') || '',
        cap: el.getAttribute('data-caption') || '',
        long: el.getAttribute('data-long') || '',
        aria: el.getAttribute('aria-label') || '',
        titleText: tEl ? tEl.textContent : '',
        descText: dEl ? dEl.textContent : '',
        date: dtEl ? dtEl.textContent : ''
      };
    }
  }

  function tr(key) {
    if (lang !== 'ko' && data[lang] && typeof data[lang][key] === 'string') return data[lang][key];
    return null;
  }

  /* 다른 스크립트에서 쓰는 번역 함수 */
  function t(key) {
    var v = tr(key);
    if (v != null) return v;
    if (key in JSKO) return JSKO[key];
    if (ko.html[key] != null) return ko.html[key].replace(/<[^>]*>/g, '');
    if (ko.aria[key] != null) return ko.aria[key];
    return key;
  }

  function applyLang(next) {
    if (LANGS.indexOf(next) < 0) next = 'ko';
    lang = next;

    var i, el, k, v;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      k = el.getAttribute('data-i18n');
      v = tr(k);
      el.innerHTML = (v == null) ? ko.html[k] : v;
    }
    nodes = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      k = el.getAttribute('data-i18n-aria');
      v = tr(k);
      el.setAttribute('aria-label', (v == null) ? ko.aria[k] : v);
    }
    nodes = document.querySelectorAll('[data-i18n-card]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      var n = el.getAttribute('data-i18n-card');
      var c = ko.card[n] || {};
      var title = tr('gal.' + n + '.title');
      var cap = tr('gal.' + n + '.cap');
      var date = tr('gal.' + n + '.date');
      var aria = tr('gal.' + n + '.aria');
      var longText = tr('gal.' + n + '.long');
      var tEl = el.querySelector('.gallery-title');
      var dEl = el.querySelector('.gallery-desc');
      var dtEl = el.querySelector('.gallery-date');
      if (tEl) tEl.textContent = (title == null) ? c.titleText : title;
      if (dEl) dEl.textContent = (cap == null) ? c.descText : cap;
      if (dtEl && (date != null || c.date)) dtEl.textContent = (date == null) ? c.date : date;
      el.setAttribute('data-date', (date == null) ? (c.date || '') : date);
      el.setAttribute('data-title', (title == null) ? c.title : title);
      el.setAttribute('data-caption', (cap == null) ? c.cap : cap);
      el.setAttribute('data-long', (longText == null) ? (c.long || '') : longText);
      el.setAttribute('aria-label', (aria == null) ? c.aria : ((title == null) ? c.titleText : title) + ARIA_SUFFIX[lang]);
    }

    document.documentElement.lang = HTMLLANG[lang] || 'ko';
    document.title = (lang === 'ko' || !tr('meta.title')) ? koTitle : tr('meta.title');

    var code = document.getElementById('lang-code');
    if (code) code.textContent = CODE[lang];

    var opts = document.querySelectorAll('#lang-menu button[data-lang]');
    for (i = 0; i < opts.length; i++) {
      opts[i].setAttribute('aria-selected', opts[i].getAttribute('data-lang') === lang ? 'true' : 'false');
    }

    try { localStorage.setItem(STORE, lang); } catch (e) { /* 저장이 막혀도 전환은 한다 */ }

    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  /* ── 버튼·메뉴 ─────────────────────────────────────────── */
  function initUI() {
    var btn = document.getElementById('lang-btn');
    var menu = document.getElementById('lang-menu');
    if (!btn || !menu) return;
    var wrap = document.getElementById('lang');

    function open() {
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      var sel = menu.querySelector('button[aria-selected="true"]') || menu.querySelector('button');
      if (sel) sel.focus();
    }
    function close(focusBtn) {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (focusBtn) btn.focus();
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close(false);
    });
    menu.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-lang]') : null;
      if (!b) return;
      applyLang(b.getAttribute('data-lang'));
      close(true);
    });
    document.addEventListener('click', function (e) {
      if (!menu.hidden && wrap && !wrap.contains(e.target)) close(false);
    });
    document.addEventListener('keydown', function (e) {
      if (menu.hidden) return;
      if (e.key === 'Escape') { close(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var items = Array.prototype.slice.call(menu.querySelectorAll('button'));
        var at = items.indexOf(document.activeElement);
        if (at < 0) at = 0;
        var to = e.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
        items[to].focus();
        e.preventDefault();
      }
    });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function detect() {
    var n = (navigator.language || 'en').toLowerCase();
    if (n.indexOf('ko') === 0) return 'ko';
    if (n.indexOf('ja') === 0) return 'ja';
    if (n.indexOf('zh') === 0) return 'zh';
    if (n.indexOf('ru') === 0) return 'ru';
    if (n.indexOf('en') === 0) return 'en';
    return 'en';
  }

  var stored = null;
  try { stored = localStorage.getItem(STORE); } catch (e) { stored = null; }
  var forced = (location.search.match(/[?&]lang=(ko|en|ja|zh|ru)\b/) || [])[1] || null;
  var start = forced || (LANGS.indexOf(stored) >= 0 ? stored : detect());

  capture();
  initUI();

  window.Lang5 = {
    get: function () { return lang; },
    set: applyLang,
    t: t,
    locale: function () { return LOCALE[lang] || 'ko-KR'; }
  };

  applyLang(start);
})();
