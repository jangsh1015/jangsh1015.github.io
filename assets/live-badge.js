/* ── 헤더 LIVE 배지 + 라이브 칸 전환 — 매일 07:00~08:00 · 17:00~18:00 (KST) 방송 (2026-12-30) ──
   · 2026-12-30부터 매일 07:00~08:00, 17:00~18:00(KST) 두 시간대에만 정각 방송한다.
   · 헤더 배지는 항상 빨간 ● LIVE 상태이고,
     #live-station 영상 칸은 항상 YouTube iframe(현재 라이브 영상)을 켠다.
   · (과거 그레이라인 일출·일몰 계산 도우미는 호환용으로 남겨 둔다 — 화면에는 쓰지 않는다)
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var LAT = 37.8588, LNG = 127.7353;
  var KST_MS = 9 * 3600 * 1000;
  var MARGIN_MS = 60 * 60 * 1000;
  var TICK_MS = 60000;
  var RAD = Math.PI / 180;
  var J1970 = 2440588, J2000 = 2451545;
  var FALLBACK = {
    'live.obs': 'LIVE · 07–08 · 17–18 KST · 40m FT8 · 위성 TOP 5',
    'live.off': 'LIVE · 07–08 · 17–18 KST'
  };

  function toJulian(ms) { return ms / 86400000 - 0.5 + J1970; }
  function fromJulian(j) { return (j + 0.5 - J1970) * 86400000; }

  /* 한 날의 정오(춘천 기준 낮 12시 무렵)를 넣으면 그날의 일출·일몰(ms) — 호환용 */
  function sunTimes(noonKstMs) {
    var lw = RAD * -LNG;
    var phi = RAD * LAT;
    var d = toJulian(noonKstMs) - J2000;
    var n = Math.round(d - 0.0009 - lw / (2 * Math.PI));
    var ds = 0.0009 + lw / (2 * Math.PI) + n;
    var M = RAD * (357.5291 + 0.98560028 * ds);
    var C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    var L = M + C + RAD * 102.9372 + Math.PI;
    var dec = Math.asin(Math.sin(RAD * 23.4397) * Math.sin(L));
    var Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    var cosW = (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(dec)) /
               (Math.cos(phi) * Math.cos(dec));
    if (cosW > 1) cosW = 1; else if (cosW < -1) cosW = -1;
    var w = Math.acos(cosW);
    var a = 0.0009 + (w + lw) / (2 * Math.PI) + n;
    var Jset = J2000 + a + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    var Jrise = Jnoon - (Jset - Jnoon);
    return { sunrise: fromJulian(Jrise), sunset: fromJulian(Jset), noon: fromJulian(Jnoon) };
  }

  function kstParts(ms) {
    var k = new Date(ms + KST_MS);
    return { y: k.getUTCFullYear(), m: k.getUTCMonth(), d: k.getUTCDate() };
  }

  function sunTimesForKstDay(ms, offset) {
    var p = kstParts(ms);
    var noonKstMs = Date.UTC(p.y, p.m, p.d + (offset || 0), 3, 0, 0);
    return sunTimes(noonKstMs);
  }

  function hhmmKst(ms) {
    var k = new Date(ms + KST_MS);
    var h = k.getUTCHours(), m = k.getUTCMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* 하루 두 번 정각 방송 — 배지·영상 칸은 live 상태 유지 (2026-12-30 문구만 갱신) */
  function stateAt(nowMs) {
    if (typeof nowMs !== 'number') nowMs = Date.now();
    return { live: true, now: nowMs, window: '24h', always: true, nextStart: nowMs };
  }

  function tr(key) {
    if (window.Lang5 && typeof window.Lang5.t === 'function') {
      var v = window.Lang5.t(key);
      if (v != null && v !== key) return v;
    }
    return FALLBACK[key] || key;
  }

  /* 큰 영상 칸(#live-st-frame) — 항상 유튜브 iframe, 휴식 안내 카드는 숨김 */
  function renderStage(state, nowMs) {
    var frame = document.getElementById('live-st-frame');
    if (!frame) return;
    frame.setAttribute('data-state', 'live');
    var sec = document.getElementById('live-station');
    if (sec) sec.setAttribute('data-state', 'live');
    var iframe = frame.querySelector('iframe');
    if (iframe) {
      var src = iframe.getAttribute('data-src');
      if (src && iframe.getAttribute('src') !== src) iframe.setAttribute('src', src);
    }
    var overlay = document.getElementById('live-off');
    if (overlay) overlay.setAttribute('aria-hidden', 'true');
  }

  function renderAt(nowMs) {
    if (typeof nowMs !== 'number') nowMs = Date.now();
    var state = stateAt(nowMs);
    var link = document.getElementById('nav-live');
    var label = document.getElementById('nav-live-label');
    if (link && label) {
      link.classList.remove('is-off');
      link.setAttribute('data-state', 'live');
      label.textContent = tr('live.obs');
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
    latitude: LAT, longitude: LNG, marginMinutes: 60, tickMs: TICK_MS,
    sunTimesForKstDay: sunTimesForKstDay,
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
