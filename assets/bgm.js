/* ── 별빛교신 배경음악 — 쇼팽 에튀드 Op.10 No.3 〈이별의 곡〉 앞부분 ──
   · 03 · WRITING(별빛교신 연재)을 열어 읽을 때만 흐른다.
     첫 화면(조종석)과 무선·교신 일지·프로젝트·갤러리·음악·게시판 화면에서는
     저절로 나오지 않고, 연재에서 다른 화면으로 나가면 페이드아웃 후 멈춘다.
   · 곡은 한 곡(쇼팽 에튀드 Op.10 No.3 〈이별의 곡〉)의 앞부분 약 27.6초뿐이고,
     켜 둔 동안에는 그 앞부분이 끝나면 다시 조용히 올라오며 계속 반복된다.
   · ♪ BGM 단추를 다시 누르면 그 앞부분을 처음부터 다시 들려준다.
   · 브라우저가 자동재생을 막으면(모바일) 화면을 처음 누를 때 시작한다.
   · ♪ BGM 단추로 한 번 끄면 그 브라우저에서는 다시 저절로 켜지지 않는다.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  var A = document.getElementById('bgm-audio');
  var btn = document.getElementById('bgm-btn');
  if (!A || !btn) return;

  var VOL = 0.35;          /* 잔잔한 배경 음량 */
  var FADE_IN_MS = 1800;   /* 곡을 시작할 때 */
  var FADE_OUT_MS = 1600;  /* 연재를 벗어나거나 단추로 끌 때 */
  var OFF_KEY = 'sh_bgm_off';
  var VER = '?v=2';

  var TRACKS = [
    { src: 'assets/bgm-01-chopin-etude-op10-no3.mp3', key: 'bgm.t1' }
  ];

  /* 한국어 기본 문구 (다른 언어는 assets/i18n-*.js) */
  var KO = {
    play: '배경음악 켜기 — 쇼팽 에튀드 3번 〈이별의 곡〉 앞부분',
    pause: '배경음악 끄기 — 쇼팽 에튀드 3번 〈이별의 곡〉 앞부분',
    title: '별빛교신 배경음악 · 쇼팽 에튀드 3번 〈이별의 곡〉 앞부분',
    t: [
      '쇼팽 · 에튀드 Op.10 No.3 〈이별의 곡〉 앞부분'
    ]
  };

  var curIdx = 0;
  var userOff = stored() === '1';
  var finished = false;    /* 앞부분이 끝까지 흘러 스스로 멈춘 상태 */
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
  function inWriting() {
    return (document.documentElement.getAttribute('data-view') || 'home') === 'story';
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
    var src = TRACKS[i].src + VER;
    if (A.getAttribute('data-bgm-src') === src) return;
    A.setAttribute('data-bgm-src', src);
    A.setAttribute('data-bgm-no', String(i + 1));
    A.src = src;
    try { A.load(); } catch (e) { /* 그래도 play()가 시도한다 */ }
  }

  /* 앞부분을 한 번, 처음(또는 이어서)부터 조용히 올리며 재생한다 */
  function playIndex(i, startAt) {
    i = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    prepare(i);
    A.volume = 0;
    finished = false;

    if (startAt > 0.2) {
      var seek = function () { try { A.currentTime = startAt; } catch (e) { /* 그냥 처음부터 */ } };
      if (A.readyState >= 1) seek();
      else A.addEventListener('loadedmetadata', seek, { once: true });
    } else {
      try { A.currentTime = 0; } catch (e) { /* 준비되면 0부터 */ }
    }

    curIdx = i;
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
    }
  }

  function stop(ms) {
    fade(0, (ms == null ? FADE_OUT_MS : ms), function () {
      try { A.pause(); } catch (e) { /* 이미 멈춤 */ }
      A.volume = 0;
      paint();
    });
  }

  /* ── 연재 화면과 맞추기 ────────────────────────────────── */
  function sync() {
    if (inWriting()) {
      if (userOff) { if (!A.paused) stop(FADE_OUT_MS); return; }
      if (finished) { paint(); return; }   /* 한 번 끝난 앞부분은 저절로 다시 틀지 않는다 */
      if (!A.paused) { paint(); return; }
      var at = A.currentTime || 0;
      var d = A.duration;
      if (d && at > d - 1) at = 0;
      playIndex(curIdx, at);               /* 연재로 돌아오면 멈춘 자리에서 이어서 */
    } else if (!A.paused) {
      stop(FADE_OUT_MS);                   /* 연재를 벗어나면 서서히 멈춘다 */
    }
  }

  /* ── 끝·오류 ───────────────────────────────────────────── */
  /* 앞부분이 끝나면 켜 둔 동안 다시 처음부터 조용히 올려 계속 반복한다 */
  function loopAgain() {
    try { A.currentTime = 0; } catch (e) { /* 다음 재생 때 0부터 */ }
    A.volume = 0;
    var p = null;
    try { p = A.play(); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') {
      p.then(function () {
        fade(VOL, FADE_IN_MS);
        paint();
      })['catch'](function () {
        paint();
        waitGesture();
      });
    } else {
      fade(VOL, FADE_IN_MS);
    }
  }

  function onEnded() {
    if (this !== A) return;
    if (!userOff && inWriting()) {          /* 연재 화면에서 켜 둔 동안은 계속 반복 */
      loopAgain();
      return;
    }
    finished = true;
    try { A.currentTime = 0; } catch (e) { /* 다음 재생 때 0부터 */ }
    A.volume = 0;
    paint();
  }

  function onError() {
    if (this !== A) return;
    finished = true;
    stop(0);
  }

  A.addEventListener('ended', onEnded);
  A.addEventListener('error', onError);

  /* ── 단추·표시 ─────────────────────────────────────────── */
  function paint() {
    var playing = !!(A.getAttribute('data-bgm-src') && !A.paused);
    btn.classList.toggle('is-on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('data-bgm-track', String(curIdx + 1));
    btn.setAttribute('aria-label', playing ? t('bgm.pause', KO.pause) : t('bgm.play', KO.play));
    btn.setAttribute('title', t('bgm.title', KO.title) + ' · ' + nameOf(curIdx));
  }

  A.addEventListener('play', paint);
  A.addEventListener('pause', paint);
  document.addEventListener('langchange', paint);

  btn.addEventListener('click', function () {
    if (!inWriting()) return;
    if (!A.paused) {
      userOff = true;
      remember('1');                 /* 끄면 다시 저절로 켜지 않는다 */
      stop(FADE_OUT_MS);
    } else {
      userOff = false;
      remember('0');
      finished = false;
      playIndex(curIdx, 0);          /* 단추를 다시 누르면 처음부터 한 번 더 */
    }
  });

  /* ── 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 ───── */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    gestureBound = false;
    if (inWriting() && !userOff && !finished && A.paused) {
      playIndex(curIdx, A.currentTime || 0);
    }
  }
  function waitGesture() {
    if (gestureBound) return;
    gestureBound = true;
    document.addEventListener('pointerdown', onFirstGesture, true);
    document.addEventListener('keydown', onFirstGesture, true);
  }

  /* 모바일에서 연재로 들어가는 누름 자체를 재생 시작 신호로 쓴다
     (해시 이동 뒤 play()를 부르면 사파리가 막는 경우가 있다) */
  document.addEventListener('click', function (e) {
    if (userOff || finished) return;
    var el = e.target;
    while (el && el !== document) {
      if (el.tagName === 'A') break;
      el = el.parentNode;
    }
    if (!el || el === document) return;
    var href = el.getAttribute('href') || '';
    var v = (el.getAttribute('data-view') || '').toLowerCase();
    if (!/(^#|#)(story|writing)$/.test(href) && v !== 'story') return;
    if (!A.paused) return;
    playIndex(curIdx, A.currentTime || 0);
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
  paint();
  if (inWriting()) sync();
})();
