/* ── 헤더 LIVE 배지 + 라이브 칸 전환 — 매일 07:00~08:00 · 17:00~18:00 (KST) 방송 ──
   · 매일 한국 시간 07:00~08:00, 17:00~18:00 두 시간대에만 정각 방송한다.
   · 방송 시간대 안이면 헤더 배지는 빨간 ● LIVE, #live-station 영상 칸은
     YouTube iframe(현재 라이브 영상)을 켠다.
   · 시간대 밖(휴식)이면
       1) 헤더 배지를 파란 배지(.is-off)로 바꾸고 다음 방송 시각(HH:MM, KST)을 보여 준다.
       2) #live-station 큰 영상 칸은 YouTube iframe(지난 방송)을 내리고
          휴식 안내 카드(#live-off)로 채운다 — 다음 방송 시각·두 방송 시간대·
          지난 방송 보기 버튼. 방송 시간이 되면 카드를 숨기고 iframe을 켠다.
   · 시각은 모두 한국 시간(KST = UTC+9) 기준이며, 30초마다 다시 계산한다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var KST_MS = 9 * 3600 * 1000;
  var HOUR_MS = 3600 * 1000;
  var TICK_MS = 30000;
  /* 매일 방송 시간대 (KST) — 시작 시각 포함, 끝 시각 미포함 */
  var WINDOWS = [
    { kind: 'morning', startH: 7, endH: 8 },
    { kind: 'evening', startH: 17, endH: 18 }
  ];
  var FALLBACK = {
    'live.obs': 'LIVE · 07–08 · 17–18 KST · 40m FT8 · 위성 TOP 5',
    'live.off': '휴식 중 · 다음 {t}',
    'live.off.next': '다음 방송 {t} ({kind})',
    'live.off.kindMorning': '아침',
    'live.off.kindEvening': '저녁',
    'live.off.today': '오늘',
    'live.off.tomorrow': '내일'
  };

  function hhmmKst(ms) {
    var k = new Date(ms + KST_MS);
    var h = k.getUTCHours(), m = k.getUTCMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function kstParts(ms) {
    var k = new Date(ms + KST_MS);
    return { y: k.getUTCFullYear(), m: k.getUTCMonth(), d: k.getUTCDate() };
  }

  /* KST 기준 그날 0시의 epoch ms */
  function kstDayStart(ms) {
    var p = kstParts(ms);
    return Date.UTC(p.y, p.m, p.d) - KST_MS;
  }

  /* 지금이 두 방송 시간대 안이면 live, 밖이면 다음 방송 시각 */
  function stateAt(nowMs) {
    if (typeof nowMs !== 'number') nowMs = Date.now();
    var day0 = kstDayStart(nowMs);
    var i, w, start, end;
    for (i = 0; i < WINDOWS.length; i++) {
      w = WINDOWS[i];
      start = day0 + w.startH * HOUR_MS;
      end = day0 + w.endH * HOUR_MS;
      if (nowMs >= start && nowMs < end) {
        return {
          live: true, now: nowMs,
          window: w.kind,
          windowStart: start, windowEnd: end,
          nextStart: start
        };
      }
    }
    for (i = 0; i < WINDOWS.length; i++) {
      w = WINDOWS[i];
      start = day0 + w.startH * HOUR_MS;
      if (start > nowMs) {
        return { live: false, now: nowMs, window: w.kind, nextStart: start };
      }
    }
    return {
      live: false, now: nowMs, window: WINDOWS[0].kind,
      nextStart: day0 + 24 * HOUR_MS + WINDOWS[0].startH * HOUR_MS
    };
  }

  function tr(key) {
    if (window.Lang5 && typeof window.Lang5.t === 'function') {
      var v = window.Lang5.t(key);
      if (v != null && v !== key) return v;
    }
    return FALLBACK[key] || key;
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* 큰 영상 칸(#live-st-frame) — LIVE면 유튜브 iframe, 휴식이면 안내 카드 */
  function renderStage(state, nowMs) {
    var frame = document.getElementById('live-st-frame');
    if (!frame) return;
    var live = !!state.live;
    frame.setAttribute('data-state', live ? 'live' : 'off');

    var sec = document.getElementById('live-station');
    if (sec) sec.setAttribute('data-state', live ? 'live' : 'off');

    var iframe = frame.querySelector('iframe');
    if (iframe) {
      var src = iframe.getAttribute('data-src');
      if (live) {
        if (src && iframe.getAttribute('src') !== src) iframe.setAttribute('src', src);
      } else if (iframe.hasAttribute('src')) {
        iframe.removeAttribute('src');
      }
    }

    var overlay = document.getElementById('live-off');
    if (overlay) overlay.setAttribute('aria-hidden', live ? 'true' : 'false');
    if (live) return;

    /* 안내 카드 내용 — 다음 방송 시각·종류, 오늘/내일, 다음 시간대 강조 */
    var sP = kstParts(state.nextStart), nP = kstParts(nowMs);
    var sameDay = (sP.y === nP.y && sP.m === nP.m && sP.d === nP.d);
    var dayEl = document.getElementById('live-off-day');
    if (dayEl) dayEl.textContent = sameDay ? tr('live.off.today') : tr('live.off.tomorrow');

    var kindKey = state.window === 'evening' ? 'live.off.kindEvening' : 'live.off.kindMorning';
    var nextEl = document.getElementById('live-off-next');
    if (nextEl) {
      nextEl.innerHTML = esc(tr('live.off.next'))
        .replace('{t}', '<b class="live-off-time">' + hhmmKst(state.nextStart) + '</b>')
        .replace('{kind}', '<span class="live-off-kind">' + esc(tr(kindKey)) + '</span>');
    }

    var winAm = document.getElementById('live-off-win-am');
    var winPm = document.getElementById('live-off-win-pm');
    if (winAm) winAm.classList.toggle('is-next', state.window !== 'evening');
    if (winPm) winPm.classList.toggle('is-next', state.window === 'evening');
  }

  function renderAt(nowMs) {
    if (typeof nowMs !== 'number') nowMs = Date.now();
    var state = stateAt(nowMs);
    var link = document.getElementById('nav-live');
    var label = document.getElementById('nav-live-label');
    if (link && label) {
      if (state.live) {
        link.classList.remove('is-off');
        link.setAttribute('data-state', 'live');
        label.textContent = tr('live.obs');
      } else {
        link.classList.add('is-off');
        link.setAttribute('data-state', 'off');
        label.textContent = tr('live.off').replace('{t}', hhmmKst(state.nextStart));
      }
    }
    renderStage(state, nowMs);
    return state;
  }

  function tick() { renderAt(Date.now()); }

  function start() {
    tick();
    setInterval(tick, TICK_MS);
    document.addEventListener('langchange', tick);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
  }

  window.GraylineBadge = {
    tickMs: TICK_MS,
    windows: WINDOWS.map(function (w) { return { kind: w.kind, start: w.startH, end: w.endH }; }),
    stateAt: stateAt,
    hhmmKst: hhmmKst,
    renderAt: renderAt
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
