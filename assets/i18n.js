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

    'qsl.note.chuncheon': '춘천 · 나와 같은 그리드',

    'ck.sat': '위성 통과',
    'ck.satSub': '5형제 · 48시간',
    'sp.back': '01 교신 일지',
    'sp.h2': '위성 5형제 통과 시간표 <span class="mono">SAT PASSES</span>',
    'sp.desc': 'ISS · RS-44 · AO-123 · SO-50 · SO-131 다섯 위성이 춘천 PM37(37.85°N, 127.73°E) 위로 최소 5° 이상 올라오는 패스를 앞으로 48시간치 KST로 계산합니다. 패스마다 최고 앙각·경사거리·통과 시간과 개활지 기준 수신 확률을 매기고, 한반도와 동북아를 지나는 궤적을 지도에 그립니다.',
    'sp.alertH': '사전 알림 <span class="mono">ALERT</span>',
    'sp.alertSub': '통과가 시작되기 몇 분 전에 이 페이지에서 소리·배너·브라우저 알림으로 미리 알려 줍니다. 브라우저를 닫으면 울리지 않습니다.',
    'sp.alertOn': '알림 켜기',
    'sp.alertAria': '사전 알림 켜기 또는 끄기',
    'sp.leadK': '사전 알림 시점 (여러 개 선택)',
    'sp.leadAria': '사전 알림 시점',
    'sp.min': '분 전',
    'sp.soundK': '소리 (짧은 차임)',
    'sp.test': '미리듣기 · 테스트',
    'sp.notifK': '브라우저 알림',
    'sp.notifBtn': '알림 권한 요청',
    'sp.alertFoot': '알림 대상은 아래에서 고른 위성과 \'최고 앙각 20°+만\' 토글을 따릅니다. 같은 패스·같은 시점은 한 번만 울립니다.',
    'sp.satAll': '전체',
    'sp.satAria': '위성 선택',
    'sp.el20': '최고 앙각 20°+만 보기',
    'sp.listH': '앞으로 48시간 통과 시간표 <span class="mono">KST</span>',
    'sp.colSat': '위성',
    'sp.colTime': 'AOS — TCA — LOS (KST)',
    'sp.colDur': '지속',
    'sp.colEl': '최고 앙각',
    'sp.colAz': '방위',
    'sp.colRange': '경사거리',
    'sp.colFreq': '다운링크',
    'sp.colProb': '개활지 수신 확률',
    'sp.empty': '조건에 맞는 패스가 없습니다.',
    'sp.mapH': '궤적 지도 <span class="mono">GROUND TRACK</span>',
    'sp.mapSub': '선택한 패스의 지상 궤적을 AOS 2분 전부터 LOS 2분 뒤까지 3초 간격으로 이어 그렸습니다. 궤적에 마우스를 올리거나 아래 막대를 움직이면 그 시점의 위도·경도·고도·앙각·방위·경사거리·도플러 보정 주파수가 바뀝니다.',
    'sp.zoomEa': '동북아',
    'sp.zoomKr': '한반도 근접',
    'sp.zoomIn': '확대',
    'sp.zoomOut': '축소',
    'sp.canvasAria': '위성 지상 궤적 지도 — 한반도와 동북아 해안선',
    'sp.rangeAria': '패스 시각 이동',
    'sp.playAria': '궤적 따라 재생',
    'sp.rTime': 'KST 시각',
    'sp.rLatLon': '위도 · 경도',
    'sp.rAlt': '고도 (km)',
    'sp.rEl': '앙각 (°)',
    'sp.rAz': '방위 (°)',
    'sp.rRange': '경사거리 (km)',
    'sp.rFreq': '도플러 보정 다운링크 (MHz)',
    'sp.multi': '다음 주요 5개 패스 동시 보기',
    'sp.mapTip': '궤적에 마우스를 올리면 그 시점을 읽습니다. 손가락으로는 아래 막대를 밀어 주세요.',
    'sp.lgAos': 'AOS 진입',
    'sp.lgTca': 'TCA 최고점',
    'sp.lgLos': 'LOS 이탈',
    'sp.lgNow': '현재 위치',
    'sp.lgFoot': '가시권',
    'sp.lgRing': '방위 링',
    'sp.model': '산정 기준(추정치) — 최고 앙각·최소 경사거리·통과 시간과 위성 특성(RS-44 리니어 고출력, FM 중계기 혼잡도, ISS 스케줄, SO-50 개통 톤, SO-131 텔레메트리·수요일 디지털)을 합성한 개활지(야외·고지대·이동 중) 기준 추정치입니다. 5° 근처는 지평선이라 낮고 30° 이상은 높게 봅니다. 실제 수신은 지형·건물·안테나 편파에 따라 달라지며, 수직 안테나는 80° 이상 천정 부근에서 이득이 꺾이고(null) FM 위성은 도플러(70cm에서 ±10 kHz 안팎)를 따라가야 들립니다.',
    'sp.toastsAria': '위성 통과 알림',
    'sp.loading': 'TLE 불러오는 중…',
    'sp.calcFail': '위성 궤도를 불러오지 못했습니다. 잠시 뒤 새로 고쳐 보세요.',
    'sp.stateOn': '켜짐',
    'sp.stateOff': '꺼짐',
    'sp.soundOn': '소리 켜짐',
    'sp.soundOff': '소리 꺼짐',
    'sp.passCount': '앞으로 48시간 · 패스 {n}개',
    'sp.dayN': '{n}개',
    'sp.srcLive': '실시간 TLE 반영 · {t} KST · CelesTrak + SatNOGS (SO-131) · 춘천 PM37 {lat} {lon}',
    'sp.srcBundle': '내장 TLE · {t} KST · CelesTrak + SatNOGS (SO-131) · 춘천 PM37 {lat} {lon}',
    'sp.nextAlert': '다음 알림: <b>{sat}</b> ({lead}분 전) · <span class="sp-next-cd">{when}</span>',
    'sp.nextOff': '알림이 꺼져 있습니다 — [알림 켜기]를 누르면 다음 통과를 미리 알려 드립니다.',
    'sp.nextNone': '예정된 알림이 없습니다 (조건에 맞는 패스가 없음)',
    'sp.whenH': '{h}시간 {m}분 후',
    'sp.whenM': '{m}분 {s}초 후',
    'sp.whenS': '{s}초 후',
    'sp.live': '지금 통과 중',
    'sp.durMS': '{m}분 {s}초',
    'sp.durS': '{s}초',
    'sp.pVeryHigh': '매우 높음',
    'sp.pHigh': '높음',
    'sp.pMid': '보통',
    'sp.pLow': '낮음',
    'sp.pVeryLow': '매우 낮음',
    'sp.cTop': '개활지 최적 · 지향성 유리',
    'sp.cHigh': '개활지 유리 · 핸디도 양호',
    'sp.cMid': '개활지 · 핸디/수직 양호',
    'sp.cLow': '낮은 고도 · 창이 짧음',
    'sp.cHor': '지평선 근처 · 지형 차폐 주의',
    'sp.cZen': '천정 통과 · 수직 안테나 null 주의',
    'sp.tagISS': 'ISS 스케줄 변동',
    'sp.tagRS44': '리니어 고출력',
    'sp.tagAO123': '텔레메트리 끊김',
    'sp.tagSO50': '67 Hz 톤 개통',
    'sp.tagSO131': '수요일 디지털 · 텔레메트리',
    'sp.fqISS': 'SSTV 145.800 · APRS 145.825 · FM 437.800',
    'sp.fqRS44': '리니어 435.610–435.670 반전',
    'sp.fqAO123': 'FM · 업 145.850 · 67 Hz',
    'sp.fqSO50': 'FM · 업 145.850 · 67 Hz',
    'sp.fqSO131': 'FM · 업 145.925',
    'sp.rgKr': '한반도 상공',
    'sp.rgNear': '한반도 근접',
    'sp.rgOuter': '주변 지역',
    'sp.baseFreq': '기준 {f} MHz',
    'sp.probShort': '개활지',
    'sp.mFoot': '가시권 반경 {r} km',
    'sp.toastTitle': '{sat} · {left}분 후 진입',
    'sp.toastLive': '{sat} · 지금 통과 중',
    'sp.toastTestTitle': '{sat} 테스트 알림',
    'sp.toastBody': '최고 앙각 {el}° · 개활지 {p}% · 다운링크 {f} MHz',
    'sp.toastTestSub': '테스트 · 소리와 배너가 이렇게 뜹니다',
    'sp.toastMap': '지도 보기',
    'sp.toastClose': '알림 닫기',
    'sp.notifTitle': '{sat} · {left}분 후 진입',
    'sp.notifGranted': '허용됨',
    'sp.notifDenied': '거부됨 (배너·소리는 동작)',
    'sp.notifDefault': '아직 묻지 않음',
    'sp.notifUnsupported': '이 브라우저는 미지원',
    'sp.modelTip': '추정: 최고 앙각 {el}° · 최소 경사거리 {range} km · 통과 {dur}초 · {sat} 특성 반영 (개활지 기준)',
    'sp.autoLive': '실시간 자동',
    'sp.autoBack': '실시간 자동 복귀',
    'sp.autoTipOn': '지금 통과 중이거나 다음 패스를 자동으로 따라갑니다. 누르면 지금 패스로 바로 돌아갑니다.',
    'sp.autoTipOff': '직접 고른 패스를 보고 있습니다. 누르면 지금 통과 중이거나 다음 패스로 바로 돌아갑니다.'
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
