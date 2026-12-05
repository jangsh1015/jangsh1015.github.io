/* ── 별빛교신 배경음악 — 조용한 피아노 5곡 ────────────────────────────────
   · 03 · WRITING(별빛교신 연재)을 열어 읽을 때만 흐른다.
     첫 화면(조종석)과 무선·교신 일지·프로젝트·갤러리·음악 화면에서는
     저절로 나오지 않고, 연재에서 다른 화면으로 나가면 페이드아웃 후 멈춘다.
   · 다섯 곡이 끝에서 다음 곡으로 부드럽게 이어지며(크로스페이드) 계속 돈다.
       01 쇼팽 에튀드 Op.10 No.3 〈이별의 곡〉(잔잔한 앞부분)
       02 사티 짐노페디 1번
       03 드뷔시 달빛
       04 쇼팽 녹턴 Op.9 No.2
       05 슈만 트로이메라이
     모두 퍼블릭 도메인 연주를 조용하게 다듬은 128kbps MP3.
   · 브라우저가 자동재생을 막으면(모바일) 화면을 처음 누를 때 시작한다.
   · ♪ BGM 단추로 한 번 끄면 그 브라우저에서는 다시 저절로 켜지 않는다.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  var A = document.getElementById('bgm-audio');
  var B = document.getElementById('bgm-audio-b');
  var btn = document.getElementById('bgm-btn');
  if (!A || !B || !btn) return;

  var VOL = 0.35;          /* 잔잔한 배경 음량 */
  var FADE_IN_MS = 1800;   /* 곡을 시작할 때 */
  var FADE_OUT_MS = 1600;  /* 연재를 벗어날 때 */
  var XFADE_S = 2.6;       /* 곡 끝에서 다음 곡으로 넘어가는 겹침(초) */
  var PRELOAD_S = 25;      /* 곡 끝 이만큼 전에 다음 곡을 미리 받아 둔다 */
  var OFF_KEY = 'sh_bgm_off';
  var VER = '?v=1';

  var TRACKS = [
    { src: 'assets/bgm-01-chopin-etude-op10-no3.mp3', key: 'bgm.t1' },
    { src: 'assets/bgm-02-satie-gymnopedie-1.mp3', key: 'bgm.t2' },
    { src: 'assets/bgm-03-debussy-clair-de-lune.mp3', key: 'bgm.t3' },
    { src: 'assets/bgm-04-chopin-nocturne-op9-no2.mp3', key: 'bgm.t4' },
    { src: 'assets/bgm-05-schumann-traumerei.mp3', key: 'bgm.t5' }
  ];

  /* 한국어 기본 문구 (다른 언어는 assets/i18n-*.js) */
  var KO = {
    play: '배경음악 켜기 — 별빛교신 배경음악 5곡',
    pause: '배경음악 끄기 — 별빛교신 배경음악 5곡',
    title: '별빛교신 배경음악 · 5곡',
    t: [
      '쇼팽 · 에튀드 Op.10 No.3 〈이별의 곡〉',
      '사티 · 짐노페디 1번',
      '드뷔시 · 달빛',
      '쇼팽 · 녹턴 Op.9 No.2',
      '슈만 · 트로이메라이'
    ]
  };

  var els = [A, B];
  var curIdx = 0;
  var curEl = A;
  var userOff = stored() === '1';
  var switching = false;
  var fails = 0;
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
  function fade(el, to, ms, done) {
    if (el._bgmFade) { clearInterval(el._bgmFade); el._bgmFade = null; }
    var from = el.volume;
    if (!(ms > 0)) {
      el.volume = Math.min(1, Math.max(0, to));
      if (done) done();
      return;
    }
    var t0 = Date.now();
    el._bgmFade = setInterval(function () {
      var k = Math.min(1, (Date.now() - t0) / ms);
      el.volume = Math.min(1, Math.max(0, from + (to - from) * k));
      if (k >= 1) {
        clearInterval(el._bgmFade);
        el._bgmFade = null;
        if (done) done();
      }
    }, 40);
  }

  /* ── 곡 준비·재생 ──────────────────────────────────────── */
  function prepare(el, i) {
    var src = TRACKS[i].src + VER;
    if (el.getAttribute('data-bgm-src') === src) return;
    el.setAttribute('data-bgm-src', src);
    el.setAttribute('data-bgm-no', String(i + 1));
    el.src = src;
    try { el.load(); } catch (e) { /* 그래도 play()가 시도한다 */ }
  }

  function playIndex(i, startAt, crossMs) {
    i = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    var el = els[i % 2];
    var old = els[(i + 1) % 2];

    if (old !== el && !old.paused) {
      /* 이전 곡은 겹쳐 두고 서서히 지운다 */
      fade(old, 0, (crossMs == null ? FADE_OUT_MS : crossMs), function () {
        if (old !== curEl) { try { old.pause(); } catch (e) { /* 이미 멈춤 */ } }
      });
    }

    prepare(el, i);
    el.volume = 0;

    if (startAt > 0.2) {
      var seek = function () { try { el.currentTime = startAt; } catch (e) { /* 그냥 처음부터 */ } };
      if (el.readyState >= 1) seek();
      else el.addEventListener('loadedmetadata', seek, { once: true });
    } else {
      try { el.currentTime = 0; } catch (e) { /* 준비되면 0부터 */ }
    }

    curIdx = i;
    curEl = el;
    paint();

    var p = null;
    try { p = el.play(); } catch (e) { p = null; }

    if (p && typeof p.then === 'function') {
      p.then(function () {
        fails = 0;
        fade(el, VOL, crossMs == null ? FADE_IN_MS : Math.min(crossMs, FADE_IN_MS));
        paint();
      })['catch'](function () {
        /* 자동재생이 막혔다 — 화면을 처음 누를 때 이어서 시작한다 */
        paint();
        waitGesture();
      });
    } else {
      fade(el, VOL, (crossMs == null ? FADE_IN_MS : Math.min(crossMs, FADE_IN_MS)));
    }
  }

  function stop(ms) {
    if (!curEl) return;
    var el = curEl;
    fade(el, 0, (ms == null ? FADE_OUT_MS : ms), function () {
      try { el.pause(); } catch (e) { /* 이미 멈춤 */ }
      el.volume = 0;
      paint();
    });
  }

  /* ── 연재 화면과 맞추기 ────────────────────────────────── */
  function sync() {
    if (inWriting()) {
      if (userOff) { if (curEl && !curEl.paused) stop(FADE_OUT_MS); return; }
      if (curEl && !curEl.paused) { paint(); return; }
      var at = curEl ? (curEl.currentTime || 0) : 0;
      var d = curEl ? curEl.duration : 0;
      if (d && at > d - 4) at = 0;   /* 곡 끝에서 멈춰 있었으면 처음부터 */
      playIndex(curIdx, at, FADE_OUT_MS);
    } else if (curEl && !curEl.paused) {
      stop(FADE_OUT_MS);             /* 연재를 벗어나면 서서히 멈춘다 */
    }
  }

  /* ── 곡 넘김 ───────────────────────────────────────────── */
  function onTime() {
    var el = this;
    if (el !== curEl || switching || el.paused) return;
    var d = el.duration;
    if (!d || !isFinite(d)) return;
    var left = d - el.currentTime;
    if (left <= XFADE_S) {
      switching = true;
      playIndex(curIdx + 1, 0, XFADE_S * 1000);
      window.setTimeout(function () { switching = false; }, XFADE_S * 1000 + 400);
    } else if (left <= PRELOAD_S) {
      prepare(els[(curIdx + 1) % 2], curIdx + 1);
    }
  }

  function onError() {
    if (this !== curEl) return;
    fails += 1;
    if (fails >= TRACKS.length) { stop(0); return; }
    playIndex(curIdx + 1, 0, 0);     /* 이 곡이 안 열리면 다음 곡으로 */
  }

  function onEnded() {
    if (this !== curEl || switching) return;
    playIndex(curIdx + 1, 0, 0);     /* 크로스페이드가 못 잡았을 때의 안전장치 */
  }

  A.addEventListener('timeupdate', onTime);
  B.addEventListener('timeupdate', onTime);
  A.addEventListener('ended', onEnded);
  B.addEventListener('ended', onEnded);
  A.addEventListener('error', onError);
  B.addEventListener('error', onError);

  /* ── 단추·표시 ─────────────────────────────────────────── */
  function paint() {
    var playing = !!(curEl && !curEl.paused && curEl.getAttribute('data-bgm-src'));
    btn.classList.toggle('is-on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('data-bgm-track', String(curIdx + 1));
    btn.setAttribute('aria-label', playing ? t('bgm.pause', KO.pause) : t('bgm.play', KO.play));
    btn.setAttribute('title', t('bgm.title', KO.title) + ' · ' + nameOf(curIdx));
  }

  A.addEventListener('play', paint);
  A.addEventListener('pause', paint);
  B.addEventListener('play', paint);
  B.addEventListener('pause', paint);
  document.addEventListener('langchange', paint);

  btn.addEventListener('click', function () {
    if (!inWriting()) return;
    if (curEl && !curEl.paused) {
      userOff = true;
      remember('1');                 /* 끄면 다시 저절로 켜지 않는다 */
      stop(FADE_OUT_MS);
    } else {
      userOff = false;
      remember('0');
      sync();
    }
  });

  /* ── 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 ───── */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    gestureBound = false;
    if (inWriting() && !userOff && curEl && curEl.paused) {
      playIndex(curIdx, curEl.currentTime || 0, 0);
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
    if (userOff) return;
    var el = e.target;
    while (el && el !== document) {
      if (el.tagName === 'A') break;
      el = el.parentNode;
    }
    if (!el || el === document) return;
    var href = el.getAttribute('href') || '';
    var v = (el.getAttribute('data-view') || '').toLowerCase();
    if (!/(^#|#)(story|writing)$/.test(href) && v !== 'story') return;
    if (curEl && !curEl.paused) return;
    playIndex(curIdx, curEl ? (curEl.currentTime || 0) : 0, 0);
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
