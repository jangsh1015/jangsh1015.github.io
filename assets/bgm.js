/* ── 상단 바 BGM — 쇼팽 에튀드 Op.10 No.3 〈이별의 곡〉 ──────────────────────
   · 음원: assets/bgm-chopin-op10-no3.mp3 (에드워드 니먼 피아노, 퍼블릭 도메인)
   · 페이지를 열면 조용히 재생을 시도하고, 브라우저가 막으면(자동재생 정책)
     방문자가 화면을 처음 누르거나 ♪ BGM 단추를 누를 때 시작한다.
   · 단추로 한 번 끄면 그 브라우저에서는 다시 저절로 켜지지 않는다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var audio = document.getElementById('bgm-audio');
  var btn = document.getElementById('bgm-btn');
  if (!audio || !btn) return;

  var OFF_KEY = 'sh_bgm_off';
  var VOL = 0.35;
  var FADE_MS = 1400;

  /* 한국어 기본 문구 (번역이 없는 경우) */
  var KO = {
    play: '배경음악 켜기 — 쇼팽 에튀드 Op.10 3번 〈이별의 곡〉',
    pause: '배경음악 끄기 — 쇼팽 에튀드 Op.10 3번 〈이별의 곡〉',
    title: '쇼팽 · 에튀드 Op.10 No.3 〈이별의 곡〉'
  };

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

  function paint() {
    var playing = !audio.paused;
    btn.classList.toggle('is-on', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('aria-label', playing ? t('bgm.pause', KO.pause) : t('bgm.play', KO.play));
    btn.setAttribute('title', t('bgm.title', KO.title));
  }

  var fadeTimer = null;
  function fadeTo(target, ms) {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    var from = audio.volume;
    if (Math.abs(from - target) < 0.01) { audio.volume = target; return; }
    var step = 40;
    var total = Math.max(1, Math.round(ms / step));
    var i = 0;
    fadeTimer = setInterval(function () {
      i += 1;
      var v = from + (target - from) * (i / total);
      audio.volume = Math.min(1, Math.max(0, v));
      if (i >= total) { clearInterval(fadeTimer); fadeTimer = null; }
    }, step);
  }

  function start() {
    if (!audio.paused) return;
    audio.volume = 0;
    var p;
    try { p = audio.play(); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') {
      p.then(function () {
        remember('0');
        paint();
        fadeTo(VOL, FADE_MS);
      })['catch'](function () {
        audio.volume = VOL;
        paint();
      });
    } else if (p === undefined) {
      remember('0');
      audio.volume = VOL;
      paint();
    } else {
      audio.volume = VOL;
      paint();
    }
  }

  function stop() {
    if (fadeTimer) { clearInterval(fadeTimer); fadeTimer = null; }
    audio.pause();
    audio.volume = VOL;
    remember('1');
    paint();
  }

  btn.addEventListener('click', function () {
    if (audio.paused) start(); else stop();
  });

  /* 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 시작한다 */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return; /* 단추는 스스로 처리한다 */
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    if (audio.paused) start();
  }
  function waitForGesture() {
    document.addEventListener('pointerdown', onFirstGesture, true);
    document.addEventListener('keydown', onFirstGesture, true);
  }

  /* 언어를 바꾸면 단추 설명도 그 언어로 */
  document.addEventListener('langchange', paint);

  audio.addEventListener('play', paint);
  audio.addEventListener('pause', paint);

  audio.volume = 0;

  if (stored() === '1') {
    /* 방문자가 일부러 꺼 둔 상태 — 저절로 켜지 않는다 */
    paint();
    return;
  }

  var attempt;
  try { attempt = audio.play(); } catch (e) { attempt = null; }
  if (attempt && typeof attempt.then === 'function') {
    attempt.then(function () {
      paint();
      fadeTo(VOL, 1800);
    })['catch'](function () {
      audio.volume = VOL;
      paint();
      waitForGesture();
    });
  } else if (attempt === undefined) {
    audio.volume = VOL;
    paint();
  } else {
    audio.volume = VOL;
    paint();
    waitForGesture();
  }
})();
