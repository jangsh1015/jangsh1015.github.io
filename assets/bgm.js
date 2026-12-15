/* ── 장별 배경음악 — 한국어 서정 보컬 여섯 곡 ──────────────────────────
   · 01 무선 · 02 교신 일지 · 03 별빛교신 · 04 프로젝트 · 05 갤러리 · 07 게시판
     여섯 장에는 각각 그 장에 어울리는 노래가 한 곡씩 있습니다.
   · 장을 열면 그 장의 노래가 조용히(1.8초) 올라오며 흐르고,
     그 장에 머무는 동안 곡이 끝나면 처음부터 다시 이어집니다.
   · 다른 장으로 옮기면 지금 곡을 짧게(0.9초) 줄인 뒤 새 장의 노래로 바뀝니다.
   · 첫 화면(COCKPIT)과 06 음악에서는 저절로 흐르지 않고,
     그 화면으로 나가면 서서히 멈춥니다.
   · 06 음악의 유튜브 영상이 흐르는 동안에는 어느 장에서도 BGM을 켜지 않습니다.
     영상이 멈추거나 일시정지되면 그 장의 노래가 다시 흐르고,
     ♪ BGM 단추를 직접 누르면 그 영상을 멈춘 뒤 배경음악을 켭니다.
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
  var MUSIC_STOP_MS = 450; /* 06 음악으로 들어오거나 영상이 시작될 때 */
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
    music: '06 음악이 흐르는 중 — 누르면 그 음악을 멈추고 배경음악을 켭니다',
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

  /* ── 06 음악 유튜브 플레이어 ───────────────────────────── */
  /* 유튜브 iframe은 부모 화면과 postMessage로 이야기한다.
     iframe 주소에 enablejsapi=1이 붙어 있어야 하고(index.html),
     'listening'을 보내면 플레이어가 재생 상태(playerState)를 알려 준다.
       1 재생 · 3 버퍼링 · 2 일시정지 · 0 끝 · 5/–1 시작 전
     하나라도 1·3이면 음악이 흐르는 중으로 본다. */
  var YT_ORIGINS = { 'https://www.youtube-nocookie.com': 1, 'https://www.youtube.com': 1 };
  var YT_POKE_MS = [700, 1600, 3200, 6000, 11000];   /* 플레이어가 늦게 뜨는 경우를 위해 몇 번 더 */
  var ytFrames = [];
  var musicPlaying = false;

  function ytPost(rec, msg) {
    try { rec.el.contentWindow.postMessage(JSON.stringify(msg), '*'); } catch (e) { /* 아직 창이 없다 */ }
  }
  function ytPoke(rec) {   /* 상태 알림을 걸어 둔다 (여러 번 보내도 무해하다) */
    ytPost(rec, { event: 'listening', id: rec.id, channel: 'widget' });
    ytPost(rec, { event: 'command', func: 'addEventListener', args: ['onStateChange'], id: rec.id });
  }
  function ytWatch(el) {
    if (el._bgmYt) return;
    el._bgmYt = true;
    var rec = { el: el, id: 'bgmyt' + (ytFrames.length + 1), state: -1, ct: null, movedAt: 0 };
    ytFrames.push(rec);
    ytPoke(rec);
    el.addEventListener('load', function () {
      /* 새 영상으로 갈아 끼우는 중이면 재생이 이어지는 것으로 본다 */
      rec.state = (rec.state === 1 || rec.state === 3) ? 3 : -1;
      rec.ct = null;
      ytPoke(rec);
      for (var i = 0; i < YT_POKE_MS.length; i++) {
        window.setTimeout((function (r) { return function () { ytPoke(r); }; })(rec), YT_POKE_MS[i]);
      }
    });
  }
  function ytSet(rec, st) {
    if (st === rec.state || st === null) return;
    rec.state = st;
    ytApply();
  }
  /* 플레이어가 보내오는 상태 — playerState가 있으면 그대로 쓰고,
     없으면 재생 위치(currentTime)가 나아가는지로 판단한다.
     유튜브는 재생 위치를 0.25초 간격으로 보내 주므로,
     2.2초 넘게 같은 자리에 멈춰 있으면 멈춘 것으로 본다(버퍼링과 구분). */
  function ytInfo(rec, info) {
    var now = Date.now();
    var st = (typeof info.playerState === 'number') ? info.playerState : null;
    if (typeof info.currentTime === 'number') {
      var ct = info.currentTime;
      if (rec.ct === null || ct > rec.ct + 0.12) {
        if (rec.ct !== null && st === null) st = 1;   /* 앞으로 나아갔다 — 재생 중 */
        rec.ct = ct;
        rec.movedAt = now;
      } else if (Math.abs(ct - rec.ct) <= 0.12) {
        rec.ct = ct;
        if (st === null && rec.state === 1 && now - rec.movedAt > 2200) st = 2;
      } else {
        rec.ct = ct;                                  /* 되감거나 다른 영상으로 */
        rec.movedAt = now;
      }
    }
    ytSet(rec, st);
  }
  function ytScan() {
    var list = document.querySelectorAll('iframe[src*="youtube"]');
    for (var i = 0; i < list.length; i++) ytWatch(list[i]);
  }
  function ytPauseAll() {
    for (var i = 0; i < ytFrames.length; i++) {
      var s = ytFrames[i].state;
      if (s === 1 || s === 3) {
        ytPost(ytFrames[i], { event: 'command', func: 'pauseVideo', args: [], id: ytFrames[i].id });
        ytFrames[i].state = 2;
      }
    }
    ytApply();
  }
  function ytFrameOf(src) {
    for (var i = 0; i < ytFrames.length; i++) if (ytFrames[i].el.contentWindow === src) return ytFrames[i];
    return null;
  }
  /* 음악이 흐르는지 다시 판단해 BGM을 맞춘다 */
  function ytApply() {
    var any = false;
    for (var i = 0; i < ytFrames.length; i++) {
      var s = ytFrames[i].state;
      if (s === 1 || s === 3) { any = true; break; }
    }
    if (any === musicPlaying) { paint(); return; }
    musicPlaying = any;
    /* style.css — 음악이 흐르는 동안 06 장을 display:none 대신 화면 밖에 둔다 */
    document.documentElement.classList.toggle('music-playing', musicPlaying);
    if (musicPlaying) {
      if (!A.paused) stop(MUSIC_STOP_MS);
      else paint();
    } else {
      paint();
      sync();   /* 영상이 멈췄으니 이 장의 배경음악을 다시 올린다 */
    }
  }
  window.addEventListener('message', function (e) {
    if (!YT_ORIGINS[e.origin]) return;
    var rec = ytFrameOf(e.source);
    if (!rec) return;
    var d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d || typeof d !== 'object') return;
    if (d.event === 'onReady') { ytPoke(rec); return; }
    if (d.event === 'onStateChange' && typeof d.info === 'number') { ytSet(rec, d.info); return; }
    if (d.event === 'infoDelivery' && d.info && typeof d.info === 'object') ytInfo(rec, d.info);
  });

  /* ── 지금 장에 맞추기 ──────────────────────────────────── */
  /* 장이 바뀔 때마다 불린다. 그 장의 곡이 흐르게 하고,
     곡이 없는 장(첫 화면·음악)과 06 음악이 흐르는 동안에는 멈춘다. */
  function sync() {
    var i = viewTrack();
    var my = ++seq;

    if (musicPlaying) {                /* 06 음악이 흐르면 어느 장에서도 켜지 않는다 */
      if (!A.paused) stop(MUSIC_STOP_MS);
      else paint();
      return;
    }

    if (userOff || i < 0) {            /* 껐거나, 곡이 없는 장 */
      if (!A.paused) stop(viewName() === 'song' ? MUSIC_STOP_MS : FADE_OUT_MS);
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
    if (userOff || musicPlaying || viewTrack() < 0) {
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
    btn.classList.toggle('is-music', musicPlaying);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.setAttribute('data-bgm-track', String(labelIdx + 1));
    btn.setAttribute('aria-label',
      t(playing ? 'bgm.pause' : 'bgm.play', playing ? KO.pause : KO.play) + ' — ' + nameOf(labelIdx));
    var ko = (document.documentElement.getAttribute('lang') || 'ko').slice(0, 2) === 'ko';
    btn.setAttribute('title', (musicPlaying && ko)
      ? KO.music
      : t('bgm.title', KO.title) + ' · ' + nameOf(labelIdx));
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
      /* 겹치지 않게 영상을 먼저 멈추고, 그 뒤 이 장의 곡을 올린다 */
      if (musicPlaying) ytPauseAll();
      else playIndex(i);
    }
  });

  /* ── 자동재생이 막혔을 때 — 첫 터치·첫 키에서 이어서 ───── */
  function onFirstGesture(e) {
    if (e && e.target && btn.contains(e.target)) return;
    document.removeEventListener('pointerdown', onFirstGesture, true);
    document.removeEventListener('keydown', onFirstGesture, true);
    gestureBound = false;
    if (!userOff && !musicPlaying && viewTrack() >= 0 && A.paused) playIndex(curIdx);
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
    if (userOff || musicPlaying) return;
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
  window.addEventListener('load', function () { sync(); ytScan(); });

  /* ── 시작 ─────────────────────────────────────────────── */
  var first = viewTrack();
  curIdx = first >= 0 ? first : 0;
  ytScan();
  paint();
  sync();
})();
