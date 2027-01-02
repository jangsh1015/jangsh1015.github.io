/* ── 조종석(cockpit) 화면 전환 ──────────────────────────────────────
   · 한 화면 홈(계기판)에서 실물 버튼을 누르면 그 장만 열린다.
   · 남은 장은 다섯 — 교신 일지(#logbook), 받은 QSL 카드(#qslbox),
     구역 정복(#areas), CW 수신(#cwlog), 위성 통과(#satpasses).
     교신 일지 맨 위에는 가끔 올리는 유튜브 영상(#live-station)이 있고,
     #live-station으로 바로 올 수도 있다.
     교신 일지 안에 전파 지도(#wmap)와 춘천 QTH(#qth-wall)가 있다.
   · #satpasses는 위성 통과 시간표·궤적 지도·사전 알림만 있는 독립된 전용 화면이다.
     주소 끝에 #satpasses를 붙이면 그 화면으로 바로 열린다(즐겨찾기용).
   · 폭 901px 이상(PC)에서는 왼쪽 조종석 + 오른쪽 교신 일지의 2단 대시보드로
     자동 전환되고, 처음 들어오면 교신 일지가 오른쪽에 떠 있다.
   ────────────────────────────────────────────────────────────────── */
(function () {
  var root = document.documentElement;
  var MQ = window.matchMedia('(min-width: 901px)');
  var ROUTES = {
    '': 'home', top: 'home', home: 'home',
    'live-station': 'live',
    logbook: 'logbook',
    qslbox: 'qslbox',
    areas: 'areas',
    cwlog: 'cwlog',
    satpasses: 'satpasses'
  };
  var TITLES = {
    home: 'COCKPIT',
    live: 'GRAYLINE · 40m FT8',
    logbook: '01 · LOGBOOK',
    qslbox: '02 · RECEIVED QSL',
    areas: '03 · ZONES',
    cwlog: '04 · CW RX',
    satpasses: '05 · SAT PASSES'
  };
  var nameEl = document.getElementById('ck-view-name');
  var navEl = document.querySelector('.nav');
  var btns = document.querySelectorAll('.ck-btn');
  var last = null;

  /* 헤더 높이를 CSS 변수로 넘겨 sticky 위치를 맞춘다 */
  function measureNav() {
    if (!navEl) return;
    var h = navEl.getBoundingClientRect().height;
    if (h > 0) root.style.setProperty('--navh', Math.round(h) + 'px');
  }

  function hashView() {
    var h = (location.hash || '').replace(/^#/, '').toLowerCase();
    return ROUTES.hasOwnProperty(h) ? ROUTES[h] : null;
  }

  function target() {
    var v = hashView();
    if (!v) v = MQ.matches ? 'logbook' : 'home';
    if (v === 'home' && MQ.matches) v = 'logbook'; // PC에는 빈 오른쪽 화면을 두지 않는다
    return v;
  }

  function mark(v) {
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-view') === v;
      btns[i].classList.toggle('is-on', on);
      if (on) btns[i].setAttribute('aria-current', 'page');
      else btns[i].removeAttribute('aria-current');
    }
    if (nameEl) nameEl.textContent = TITLES[v] || 'COCKPIT';
    root.setAttribute('data-view', v);
  }

  function show(scroll) {
    var v = target();
    var changed = v !== last;
    mark(v);
    if (scroll) {
      try { window.scrollTo({ top: 0, behavior: 'auto' }); }
      catch (e) { window.scrollTo(0, 0); }
    }
    if (changed) {
      // 지금 보이는 장의 등장 효과(reveal)를 확실히 켠다
      // (교신 일지 맨 위에는 라이브 관측소(#live-station)가 함께 떠 있다)
      var ids = (v === 'logbook' || v === 'live') ? [v, 'live-station'] : [v];
      for (var s = 0; s < ids.length; s++) {
        var sec = document.getElementById(ids[s]);
        if (!sec) continue;
        var rev = sec.querySelectorAll('.reveal');
        for (var j = 0; j < rev.length; j++) rev[j].classList.add('in');
      }
      // 숨겨진 동안 폭을 재지 못한 스크립트(전파 지도 등)를 다시 깨운다
      window.requestAnimationFrame(function () {
        window.dispatchEvent(new Event('resize'));
      });
    }
    last = v;
  }

  /* ── 조종석 시계 (KST · UTC) ──────────────────────────── */
  var kstEl = document.getElementById('ck-clock-kst');
  var utcEl = document.getElementById('ck-clock-utc');

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function clock() {
    if (!kstEl && !utcEl) return;
    var now = new Date();
    var kst = new Date(now.getTime() + 9 * 3600 * 1000);
    if (kstEl) kstEl.textContent = pad2(kst.getUTCHours()) + ':' + pad2(kst.getUTCMinutes());
    if (utcEl) utcEl.textContent = pad2(now.getUTCHours()) + ':' + pad2(now.getUTCMinutes());
  }
  clock();
  window.setInterval(clock, 1000);

  /* ── 시작 ─────────────────────────────────────────────── */
  measureNav();
  show(false);
  window.addEventListener('hashchange', function () { show(true); });
  if (MQ.addEventListener) MQ.addEventListener('change', function () { show(true); });
  else if (MQ.addListener) MQ.addListener(function () { show(true); });
  window.addEventListener('resize', measureNav);
  window.addEventListener('load', function () { measureNav(); show(false); });
})();
