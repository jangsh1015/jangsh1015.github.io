/* ── 교신 일지 배경음악 — 한국어 서정 보컬 한 곡 ────────────────────────
   · 01 교신 일지(전파 지도 포함)에는 「먼 바다의 안부」가 조용히(1.8초) 올라와 흐르고,
     그 장에 머무는 동안 곡이 끝나면 처음부터 다시 이어집니다.
   · 첫 화면(COCKPIT)에서는 저절로 흐르지 않고, 그 화면으로 나가면 서서히 멈춥니다.
   · ♪ BGM 단추로 끄고 켤 수 있고, 한 번 끄면 localStorage('sh_bgm_off')에 기억해
     다시 들어와도 저절로 켜지지 않습니다.
   · 브라우저가 자동재생을 막으면(모바일) 화면을 처음 누를 때 시작합니다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var A = document.getElementById('bgm-audio');
  var btn = document.getElementById('bgm-btn');
  if (!A || !btn) return;

  var SRC = 'assets/bgm-02-logbook.mp3';
  var KEY = 'bgm.t2';
  var KO_NAME = '먼 바다의 안부';
  var VOL = 0.32;          /* 잔잔한 배경 음량 */
  var FADE_IN_MS = 1800;
  var FADE_OUT_MS = 1300;
  var LOOP_MS = 700;
  var OFF_KEY = 'sh_bgm_off';

  /* 이 곡이 흐르는 장(data-view) — 교신 일지와 그 안의 전파 지도 */
  var VIEWS = { logbook: 1, wmap: 1 };

  var KO = {
    play: '배경음악 켜기',
    pause: '배경음악 끄기',
    title: '배경음악'
  };

  var userOff = stored() === '1';
  var seq = 0;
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
  var curIdx = 0;
  function nameOf() { return t(KEY, KO_NAME); }

  /* ── 화면 상태 ─────────────────────────────────────────── */
  function viewName() {
    return (document.documentElement.getAttribute('data-view') || 'home').toLowerCase();
  }
  function inTrackView() {
    return VIEWS.hasOwnProperty(viewName());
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
  function prepare() {
    if (A.getAttribute('data-bgm-src') === SRC) return;
    A.setAttribute('data-bgm-src', SRC);
    A.src = SRC;
    try { A.load(); } catch (e) { /* 그래도 play()가 시도한다 */ }
  }

  function playFrom0() {
    prepare();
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
  function sync() {
    var my = ++seq;
    if (userOff || !inTrackView()) {
      if (!A.paused) stop(FADE_OUT_MS);
      else paint();
      return;
    }
    if (A.paused) {
      playFrom0();
      return;
    }
    if (my === seq) paint();
  }

  /* ── 끝·오류 ───────────────────────────────────────────── */
  function onEnded() {
    if (this !== A) return;
    if (userOff || !inTrackView()) {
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
    btn.classList.toggle('is-on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label',
      t(playing ? 'bgm.pause' : 'bgm.play', playing ? KO.pause : KO.play) + ' — ' + nameOf());
    btn.setAttribute('title', t('bgm.title', KO.title) + ' · ' + nameOf());
  }

  A.addEventListener('play', paint);
  A.addEventListener('pause', paint);
  document.addEventListener('langchange', paint);

  btn.addEventListener('click', function () {
    if (!A.paused) {
      userOff = true;
      remember('1');                 /* 끄면 다시 저절로 켜지지 않는다 */
      stop(FADE_OUT_MS);
    } else {
      userOff = false;
      remember('0');
      playFrom0();
    }
  });

  /* ── 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 ───── */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    gestureBound = false;
    if (!userOff && inTrackView() && A.paused) playFrom0();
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
    if (!VIEWS.hasOwnProperty(name)) return;
    if (!A.paused) return;
    playFrom0();
  }, true);

  /* ── 화면 전환 감시 ────────────────────────────────────── */
  if (window.MutationObserver) {
    new MutationObserver(sync).observe(document.documentElement, {
      attributes: true, attributeFilter: ['data-view']
    });
  }
  window.addEventListener('hashchange', function () { window.setTimeout(sync, 0); });
  window.addEventListener('load', function () { sync(); });

  /* ── 시작 ─────────────────────────────────────────────── */
  paint();
  sync();
})();
