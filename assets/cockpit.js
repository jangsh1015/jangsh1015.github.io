/* ── 조종석(cockpit) 화면 전환 ──────────────────────────────────────
   · 한 화면 홈(계기판)에서 실물 버튼을 누르면 그 섹션만 열린다.
   · 주소 해시(#radio #logbook #story #projects #gallery #song)로 바로 열린다.
   · 폭 901px 이상(PC)에서는 왼쪽 조종석 + 오른쪽 내용의 2단 대시보드로
     자동 전환되고, 처음 들어오면 무선(RADIO) 뷰가 오른쪽에 떠 있다.
   ────────────────────────────────────────────────────────────────── */
(function () {
  var root = document.documentElement;
  var MQ = window.matchMedia('(min-width: 901px)');
  var ROUTES = {
    '': 'home', top: 'home', home: 'home',
    radio: 'radio', logbook: 'logbook', story: 'story', writing: 'story',
    projects: 'projects', gallery: 'gallery', song: 'song', music: 'song'
  };
  var TITLES = {
    home: 'COCKPIT',
    radio: '01 · RADIO', logbook: '02 · LOGBOOK', story: '03 · WRITING',
    projects: '04 · PROJECTS', gallery: '05 · GALLERY', song: '06 · MUSIC'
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
    if (!v) v = MQ.matches ? 'radio' : 'home';
    if (v === 'home' && MQ.matches) v = 'radio'; // PC에는 빈 오른쪽 화면을 두지 않는다
    return v;
  }

  function closeOverlays() {
    var lb = document.getElementById('lightbox');
    if (lb && !lb.hidden) {
      var c = lb.querySelector('.lightbox-close');
      if (c) c.click();
    }
    var vm = document.getElementById('ck-video-modal');
    if (vm && !vm.hidden) closeVideo();
    var dm = document.getElementById('ck-demo-modal');
    if (dm && !dm.hidden) closeDemo();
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
      closeOverlays();
      // 지금 보이는 섹션의 등장 효과(reveal)를 확실히 켠다
      var sec = document.getElementById(v);
      if (sec) {
        var rev = sec.querySelectorAll('.reveal');
        for (var j = 0; j < rev.length; j++) rev[j].classList.add('in');
      }
      // 숨겨진 동안 폭을 재지 못한 스크립트(갤러리 좌우 넘김 등)를 다시 깨운다
      window.requestAnimationFrame(function () {
        window.dispatchEvent(new Event('resize'));
      });
    }
    last = v;
  }

  /* ── 소개 영상 창 ─────────────────────────────────────── */
  var modal = document.getElementById('ck-video-modal');
  var video = document.getElementById('ck-video');
  var openBtn = document.getElementById('ck-video-btn');
  var closeBtn = document.getElementById('ck-video-close');
  var lastFocus = null;

  function openVideo() {
    if (!modal || !video) return;
    lastFocus = document.activeElement;
    modal.hidden = false;
    root.classList.add('ck-modal-open');
    try { video.load(); } catch (e) { /* 그래도 열린다 */ }
    var p = video.play();
    if (p && p.catch) p.catch(function () { /* 자동 재생이 막히면 단추로 재생 */ });
    if (closeBtn) closeBtn.focus();
  }

  function closeVideo() {
    if (!modal) return;
    modal.hidden = true;
    root.classList.remove('ck-modal-open');
    if (video) {
      try { video.pause(); } catch (e) { /* 이미 멈춤 */ }
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (openBtn) openBtn.addEventListener('click', openVideo);
  if (closeBtn) closeBtn.addEventListener('click', closeVideo);
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeVideo();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal && !modal.hidden) closeVideo();
  });

  /* ── 시연 영상 창 (자작 원격조종 리모컨 실기 시연) ────────── */
  var demoModal = document.getElementById('ck-demo-modal');
  var demoVideo = document.getElementById('ck-demo-video');
  var demoClose = document.getElementById('ck-demo-close');
  var demoBtns = [
    document.getElementById('ck-demo-btn'),
    document.getElementById('ck-demo-card')
  ];
  var demoLastFocus = null;

  function openDemo() {
    if (!demoModal || !demoVideo) return;
    demoLastFocus = document.activeElement;
    demoModal.hidden = false;
    root.classList.add('ck-modal-open');
    try { demoVideo.load(); } catch (e) { /* 그래도 열린다 */ }
    var p = demoVideo.play();
    if (p && p.catch) p.catch(function () { /* 자동 재생이 막히면 단추로 재생 */ });
    if (demoClose) demoClose.focus();
  }

  function closeDemo() {
    if (!demoModal) return;
    demoModal.hidden = true;
    root.classList.remove('ck-modal-open');
    if (demoVideo) {
      try { demoVideo.pause(); } catch (e) { /* 이미 멈춤 */ }
    }
    if (demoLastFocus && demoLastFocus.focus) demoLastFocus.focus();
  }

  for (var di = 0; di < demoBtns.length; di++) {
    if (demoBtns[di]) demoBtns[di].addEventListener('click', openDemo);
  }
  if (demoClose) demoClose.addEventListener('click', closeDemo);
  if (demoModal) {
    demoModal.addEventListener('click', function (e) {
      if (e.target === demoModal) closeDemo();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && demoModal && !demoModal.hidden) closeDemo();
  });
  if (demoVideo) {
    demoVideo.addEventListener('ended', function () {
      try { demoVideo.pause(); } catch (e) { /* 끝남 */ }
    });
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
