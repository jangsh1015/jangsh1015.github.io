/* ── 장별 배경음악 — 한국어 서정 보컬 여섯 곡 ──────────────────────────
   · 01 무선 · 02 교신 일지 · 03 별빛교신 · 04 프로젝트 · 05 갤러리 · 07 게시판
     여섯 장에는 각각 그 장에 어울리는 노래가 한 곡씩 있습니다.
   · 장을 열면 그 장의 노래가 조용히(1.8초) 올라오며 흐르고,
     그 장에 머무는 동안 곡이 끝나면 처음부터 다시 이어집니다.
   · 다른 장으로 옮기면 지금 곡을 짧게(0.9초) 줄인 뒤 새 장의 노래로 바뀝니다.
   · 첫 화면(COCKPIT)과 06 음악에서는 저절로 흐르지 않고,
     그 화면으로 나가면 서서히 멈춥니다.
   · ♪ BGM 단추는 여섯 장 모두에서 보이고, 그 장의 곡을 끄고 켤 수 있습니다.
     한 번 끄면 localStorage('sh_bgm_off')에 기억해 다른 장으로 옮겨도 다시 켜지지 않습니다.
   · 브라우저가 자동재생을 막으면(모바일) 화면을 처음 누르거나 장 링크를 누를 때 시작합니다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var A = document.getElementById('bgm-audio');
  var btn = document.getElementById('bgm-btn');
  if (!A || !btn) return;

  var VOL = 0.35;          /* 잔잔한 배경 음량 */
  var FADE_IN_MS = 1800;   /* 곡을 시작할 때 */
  var FADE_OUT_MS = 1600;  /* 장을 벗어나거나 단추로 끌 때 */
  var SWAP_MS = 900;       /* 다른 장의 곡으로 바꿀 때 */
  var LOOP_MS = 700;       /* 곡이 끝나 처음부터 다시 올라올 때 */
  var OFF_KEY = 'sh_bgm_off';

  /* 장 이름(data-view) → 곡 번호 */
  var VIEWS = {
    radio: 0, logbook: 1, story: 2, projects: 3, gallery: 4, board: 5
  };

  var TRACKS = [
    { src: 'assets/bgm-01-radio.mp3',    key: 'bgm.t1' },
    { src: 'assets/bgm-02-logbook.mp3',  key: 'bgm.t2' },
    { src: 'assets/bgm-03-story.mp3',    key: 'bgm.t3' },
    { src: 'assets/bgm-04-projects.mp3', key: 'bgm.t4' },
    { src: 'assets/bgm-05-gallery.mp3',  key: 'bgm.t5' },
    { src: 'assets/bgm-07-board.mp3',    key: 'bgm.t6' }
  ];

  /* 한국어 기본 문구 (다른 언어는 assets/i18n-*.js) */
  var KO = {
    play: '배경음악 켜기',
    pause: '배경음악 끄기',
    title: '배경음악',
    t: [
      '전파와 별빛',
      '먼 바다의 안부',
      '별빛으로 쓴 편지',
      '밤을 새워 만든 작은 별',
      '섀크룸의 불빛',
      '잠깐 들렀다 가는 사람'
    ]
  };

  var curIdx = 0;                  /* 지금 걸려 있는 곡 번호 */
  var userOff = stored() === '1';
  var seq = 0;                     /* 곡 바꾸기 순서 — 늦게 도착한 예약을 버리는 데 쓴다 */
  var gestureBound = false;

  /* ── 저장·번역 ─────────────────────────────────────────── */
  function stored() {
    try { return localStorage.getItem(OFF_KEY); } catch (e) { return null; }
  }
  function remember(v) {
    try { localStorage.setItem(OFF_KEY, v); } catch (e) { /* 저장이 막혀도 재생은 한다 */ }
  }
  function t(key, fallback) {
    var L = window.Lang5;
    if (L && L.t) {
      var v = L.t(key);
      if (v && v !== key) return v;
    }
    return fallback;
  }
  function nameOf(i) {
    i = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    return t(TRACKS[i].key, KO.t[i]);
  }

  /* ── 화면 상태 ─────────────────────────────────────────── */
  function viewName() {
    return (document.documentElement.getAttribute('data-view') || 'home').toLowerCase();
  }
  function viewTrack() {
    var v = viewName();
    return VIEWS.hasOwnProperty(v) ? VIEWS[v] : -1;
  }
  function loadedIdx() {
    var n = parseInt(A.getAttribute('data-bgm-no'), 10);
    return isNaN(n) ? -1 : n - 1;
  }

  /* ── 음량 페이드 ───────────────────────────────────────── */
  function fade(to, ms, done) {
    if (A._bgmFade) { clearInterval(A._bgmFade); A._bgmFade = null; }
    var from = A.volume;
    if (!(ms > 0)) {
      A.volume = Math.min(1, Math.max(0, to));
      if (done) done();
      return;
    }
    var t0 = Date.now();
    A._bgmFade = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms);
      A.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k >= 1) {
        clearInterval(A._bgmFade);
        A._bgmFade = null;
        if (done) done();
      }
    }, 40);
  }

  /* ── 곡 준비·재생 ──────────────────────────────────────── */
  function prepare(i) {
    var src = TRACKS[i].src;
    if (A.getAttribute('data-bgm-src') === src) return;
    A.setAttribute('data-bgm-src', src);
    A.setAttribute('data-bgm-no', String(i + 1));
    A.src = src;
    try { A.load(); } catch (e) { /* 그래도 play()가 시도한다 */ }
  }

  /* 그 장의 곡을 처음부터 조용히 올리며 재생한다 */
  function playIndex(i) {
    i = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    prepare(i);
    curIdx = i;
    A.volume = 0;
    try { A.currentTime = 0; } catch (e) { /* 준비되면 0부터 */ }
    paint();

    var p = null;
    try { p = A.play(); } catch (e) { p = null; }

    if (p && typeof p.then === 'function') {
      p.then(function () {
        fade(VOL, FADE_IN_MS);
        paint();
      })['catch'](function () {
        /* 자동재생이 막혔다 — 화면을 처음 누를 때 이어서 시작한다 */
        paint();
        waitGesture();
      });
    } else {
      fade(VOL, FADE_IN_MS);
      paint();
    }
  }

  function stop(ms) {
    fade(0, (ms == null ? FADE_OUT_MS : ms), function () {
      try { A.pause(); } catch (e) { /* 이미 멈춤 */ }
      A.volume = 0;
      paint();
    });
  }

  /* ── 지금 장에 맞추기 ──────────────────────────────────── */
  /* 장이 바뀔 때마다 불린다. 그 장의 곡이 흐르게 하고,
     곡이 없는 장(첫 화면·음악)에서는 멈춘다. */
  function sync() {
    var i = viewTrack();
    var my = ++seq;

    if (userOff || i < 0) {            /* 껐거나, 곡이 없는 장 */
      if (!A.paused) stop(FADE_OUT_MS);
      else paint();
      return;
    }

    if (A.paused) {                    /* 멈춰 있으면 그 장의 곡을 새로 올린다 */
      playIndex(i);
      return;
    }

    if (loadedIdx() === i) {           /* 그 장의 곡이 이미 흐르고 있다 */
      paint();
      return;
    }

    /* 다른 장의 곡이 흐르는 중 — 짧게 줄인 뒤 새 장의 곡으로 바꾼다 */
    fade(0, SWAP_MS, function () {
      if (my !== seq) return;          /* 그사이 또 다른 장으로 옮겼다 */
      try { A.pause(); } catch (e) { /* 이미 멈춤 */ }
      playIndex(i);
    });
  }

  /* ── 끝·오류 ───────────────────────────────────────────── */
  /* 머무는 동안 곡이 끝나면 처음부터 다시 조용히 올려 계속 반복한다 */
  function onEnded() {
    if (this !== A) return;
    if (userOff || viewTrack() < 0) {
      A.volume = 0;
      paint();
      return;
    }
    try { A.currentTime = 0; } catch (e) { /* 다음 재생 때 0부터 */ }
    A.volume = 0;
    var p = null;
    try { p = A.play(); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') {
      p.then(function () { fade(VOL, LOOP_MS); paint(); })
       ['catch'](function () { paint(); waitGesture(); });
    } else {
      fade(VOL, LOOP_MS);
      paint();
    }
  }

  function onError() {
    if (this !== A) return;
    stop(0);
  }

  A.addEventListener('ended', onEnded);
  A.addEventListener('error', onError);

  /* ── 단추·표시 ─────────────────────────────────────────── */
  function paint() {
    var playing = !!(A.getAttribute('data-bgm-src') && !A.paused);
    var here = viewTrack();                 /* 이 장의 곡 — 꺼 둔 상태에서도 그 장의 곡명을 보여 준다 */
    var labelIdx = here >= 0 ? here : curIdx;
    btn.classList.toggle('is-on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('data-bgm-track', String(labelIdx + 1));
    btn.setAttribute('aria-label',
      t(playing ? 'bgm.pause' : 'bgm.play', playing ? KO.pause : KO.play) + ' — ' + nameOf(labelIdx));
    btn.setAttribute('title', t('bgm.title', KO.title) + ' · ' + nameOf(labelIdx));
  }

  A.addEventListener('play', paint);
  A.addEventListener('pause', paint);
  document.addEventListener('langchange', paint);

  btn.addEventListener('click', function () {
    var i = viewTrack();
    if (i < 0) return;
    if (!A.paused) {
      userOff = true;
      remember('1');                 /* 끄면 다시 저절로 켜지지 않는다 */
      stop(FADE_OUT_MS);
    } else {
      userOff = false;
      remember('0');
      playIndex(i);                  /* 그 장의 곡을 처음부터 다시 */
    }
  });

  /* ── 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 ───── */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    gestureBound = false;
    if (!userOff && viewTrack() >= 0 && A.paused) playIndex(curIdx);
  }
  function waitGesture() {
    if (gestureBound) return;
    gestureBound = true;
    document.addEventListener('pointerdown', onFirstGesture, true);
    document.addEventListener('keydown', onFirstGesture, true);
  }

  /* 모바일에서 장으로 들어가는 누름 자체를 재생 시작 신호로 쓴다
     (해시 이동 뒤 play()를 부르면 사파리가 막는 경우가 있다) */
  document.addEventListener('click', function (e) {
    if (userOff) return;
    var el = e.target;
    while (el && el !== document) {
      if (el.tagName === 'A') break;
      el = el.parentNode;
    }
    if (!el || el === document) return;
    var href = el.getAttribute('href') || '';
    var v = (el.getAttribute('data-view') || '').toLowerCase();
    var m = /#([a-z]+)\s*$/.exec(href);
    var name = VIEWS.hasOwnProperty(v) ? v : (m ? m[1] : '');
    if (name === 'writing') name = 'story';
    if (name === 'music') name = 'song';
    if (!VIEWS.hasOwnProperty(name)) return;
    if (!A.paused && loadedIdx() === VIEWS[name]) return;
    playIndex(VIEWS[name]);
  }, true);

  /* ── 화면 전환 감시 ────────────────────────────────────── */
  if (window.MutationObserver) {
    new MutationObserver(sync).observe(document.documentElement, {
      attributes: true, attributeFilter: ['data-view']
    });
  }
  window.addEventListener('hashchange', function () { window.setTimeout(sync, 0); });
  window.addEventListener('load', sync);

  /* ── 시작 ─────────────────────────────────────────────── */
  var first = viewTrack();
  curIdx = first >= 0 ? first : 0;
  paint();
  sync();
})();
