/* ── 헤더 LIVE 배지 + 라이브 칸 전환 — 춘천 그레이라인 자동 ─────────────
   · 춘천(37.86°N, 127.74°E) 기준, 일출 −1시간 ~ 일출 +1시간과
     일몰 −1시간 ~ 일몰 +1시간, 두 구간 안이면 빨간 ● LIVE 그대로.
   · 두 구간 밖(휴식)이면
       1) 헤더 배지를 파란 배지(.is-off)로 바꾸고 다음 시작 시각(HH:MM, KST)을 보여 준다.
       2) #live-station 큰 영상 칸은 YouTube iframe(오프라인 오류 화면)을 숨기고
          그레이라인 휴식 안내 카드(#live-off)로 채운다 — 다음 방송 시각·일출/일몰
          두 구간·지난 방송 보기 버튼. 방송 시간이 되면 카드를 숨기고 iframe을 켠다.
   · 일출·일몰은 NOAA/USNO 식(태양 고도 −0.833°)을 브라우저 안에서
     직접 계산한다 — 외부 API 없음. 30초마다 다시 계산한다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var LAT = 37.8588, LNG = 127.7353;
  var KST_MS = 9 * 3600 * 1000;
  var MARGIN_MS = 60 * 60 * 1000;
  var TICK_MS = 30000;
  var RAD = Math.PI / 180;
  var J1970 = 2440588, J2000 = 2451545;
  var FALLBACK = {
    'live.obs': 'LIVE · 40m FT8 방송',
    'live.off': '휴식 중 · 다음 {t}'
  };

  function toJulian(ms) { return ms / 86400000 - 0.5 + J1970; }
  function fromJulian(j) { return (j + 0.5 - J1970) * 86400000; }

  /* 한 날의 정오(춘천 기준 낮 12시 무렵)를 넣으면 그날의 일출·일몰(ms) */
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

  /* KST 달력 날짜 + offset 일의 일출·일몰 */
  function sunTimesForKstDay(ms, offset) {
    var p = kstParts(ms);
    /* KST 12:00 = UTC 03:00 */
    var noonKstMs = Date.UTC(p.y, p.m, p.d + (offset || 0), 3, 0, 0);
    return sunTimes(noonKstMs);
  }

  function hhmmKst(ms) {
    var k = new Date(ms + KST_MS);
    var h = k.getUTCHours(), m = k.getUTCMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /* 지금이 그레이라인 구간 안이면 live, 아니면 다음 시작 시각 */
  function stateAt(nowMs) {
    if (typeof nowMs !== 'number') nowMs = Date.now();
    var windows = [];
    var off, t;
    for (off = -1; off <= 2; off++) {
      t = sunTimesForKstDay(nowMs, off);
      windows.push({ kind: 'sunrise', start: t.sunrise - MARGIN_MS, end: t.sunrise + MARGIN_MS });
      windows.push({ kind: 'sunset', start: t.sunset - MARGIN_MS, end: t.sunset + MARGIN_MS });
    }
    windows.sort(function (a, b) { return a.start - b.start; });
    var i;
    for (i = 0; i < windows.length; i++) {
      if (nowMs >= windows[i].start && nowMs < windows[i].end) {
        return {
          live: true, now: nowMs,
          window: windows[i].kind,
          windowStart: windows[i].start, windowEnd: windows[i].end,
          nextStart: windows[i].start
        };
      }
    }
    for (i = 0; i < windows.length; i++) {
      if (windows[i].start > nowMs) {
        var today = sunTimesForKstDay(nowMs, 0);
        return {
          live: false, now: nowMs,
          window: windows[i].kind,
          sunrise: today.sunrise, sunset: today.sunset,
          nextStart: windows[i].start
        };
      }
    }
    return { live: false, now: nowMs, nextStart: nowMs + 86400000 };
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

  /* 그레이라인 구간 시각 — 한국어는 '오전/오후 06:45 ~ 08:45', 그 밖은 '06:45–08:45' */
  function fmtWindow(startMs, endMs) {
    var a = hhmmKst(startMs), b = hhmmKst(endMs);
    var h = new Date(startMs + KST_MS).getUTCHours();
    var ap = h < 12 ? tr('live.off.am') : tr('live.off.pm');
    if (ap === 'live.off.am' || ap === 'live.off.pm') ap = '';
    return tr('live.off.win')
      .replace('{ap}', ap)
      .replace('{a}', a)
      .replace('{b}', b)
      .replace(/\s+/g, ' ')
      .trim();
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

    /* 안내 카드 내용 — 다음 방송 시각·종류와 그날의 일출·일몰 두 구간 */
    var nextDay = sunTimesForKstDay(state.nextStart, 0);
    var sP = kstParts(state.nextStart), nP = kstParts(nowMs);
    var sameDay = (sP.y === nP.y && sP.m === nP.m && sP.d === nP.d);
    var dayEl = document.getElementById('live-off-day');
    if (dayEl) dayEl.textContent = sameDay ? tr('live.off.today') : tr('live.off.tomorrow');

    var kindKey = state.window === 'sunset' ? 'live.off.kindSunset' : 'live.off.kindSunrise';
    var nextEl = document.getElementById('live-off-next');
    if (nextEl) {
      nextEl.innerHTML = esc(tr('live.off.next'))
        .replace('{t}', '<b class="live-off-time">' + hhmmKst(state.nextStart) + '</b>')
        .replace('{kind}', '<span class="live-off-kind">' + esc(tr(kindKey)) + '</span>');
    }

    var srEl = document.getElementById('live-off-win-sr');
    if (srEl) srEl.textContent = fmtWindow(nextDay.sunrise - MARGIN_MS, nextDay.sunrise + MARGIN_MS);
    var ssEl = document.getElementById('live-off-win-ss');
    if (ssEl) ssEl.textContent = fmtWindow(nextDay.sunset - MARGIN_MS, nextDay.sunset + MARGIN_MS);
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
