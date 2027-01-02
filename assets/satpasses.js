/* ── 05 위성 통과 (51× ...) ─────────────────────────────────────
   · ISS(25544) · RS-44(44909) · AO-123(61781) · SO-50(27607) · SO-131(101101)
     다섯 위성의 통과 시간표를 춘천 PM37(37.85°N, 127.73°E, 0.1 km) 기준으로
     앞으로 48시간치 KST로 계산한다. (최소 가시 앙각 5°)
   · 궤도 계산은 assets/vendor/satellite.min.js(SGP4)로 페이지 안에서 직접 한다.
     TLE는 assets/sat-tle.json 번들로 먼저 읽고, CelesTrak 실시간 조회가 되면
     조용히 최신 값으로 바꾼다. (SO-131은 6자리 카탈로그 번호라 CelesTrak GP에
     없어 SatNOGS/Space-Track TLE를 번들에 담는다)
   · 개활지(1층 아파트 차폐 없는 야외·고지대) 기준 수신 확률은 최고 앙각,
     경사거리, 통과 시간, 위성 특성을 합성한 추정치다.
   · 지도는 assets/sat-geo.js의 Natural Earth 10m 해안선을 캔버스에 그린다.
   · 사전 알림: 소리(Web Audio 차임) · 페이지 배너 · 브라우저 Notification.
   화면 언어는 Lang5(ko·en·ja·zh·ru)를 따른다.
   ────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var SEC = document.getElementById('satpasses');
  if (!SEC) return;
  var SL = window.satellite || window.satellitejs;
  var GEO = window.__SAT_GEO;
  if (!SL || !GEO) return;

  /* ── 기본값 ─────────────────────────────────────────────── */
  var OBS = { lat: 37.85, lon: 127.73, alt: 0.1 };
  var OBSRAD = { latitude: OBS.lat * Math.PI / 180, longitude: OBS.lon * Math.PI / 180, height: OBS.alt };
  var KOREA = { latMin: 33.0, latMax: 39.5, lonMin: 124.0, lonMax: 131.5 };
  var MIN_EL = 5;
  var HOURS = 48;
  var C_LIGHT = 299792.458;
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var RE = 6371.0088;
  var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
  var SANS = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Segoe UI", Roboto, sans-serif';
  var COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  var SATELLITES = [
    { id: 'ISS',    label: 'ISS',    color: '#58c7ff', rgb: '88, 199, 255',  down: 145.800, factor: 0.92, fqKey: 'sp.fqISS',   tagKey: 'sp.tagISS' },
    { id: 'RS-44',  label: 'RS-44',  color: '#b58cff', rgb: '181, 140, 255', down: 435.640, factor: 1.08, fqKey: 'sp.fqRS44',  tagKey: 'sp.tagRS44' },
    { id: 'AO-123', label: 'AO-123', color: '#ffb454', rgb: '255, 180, 84',  down: 435.400, factor: 0.90, fqKey: 'sp.fqAO123', tagKey: 'sp.tagAO123' },
    { id: 'SO-50',  label: 'SO-50',  color: '#4ade80', rgb: '74, 222, 128',  down: 436.795, factor: 0.86, fqKey: 'sp.fqSO50',  tagKey: 'sp.tagSO50' },
    { id: 'SO-131', label: 'SO-131', color: '#ff6b9d', rgb: '255, 107, 157', down: 436.888, factor: 0.90, fqKey: 'sp.fqSO131', tagKey: 'sp.tagSO131' }
  ];
  var SAT_BY_ID = {};
  SATELLITES.forEach(function (s) { SAT_BY_ID[s.id] = s; });

  var CITIES = [
    { ko: '서울', cjk: 'ソウル', en: 'Seoul', lat: 37.5665, lon: 126.9780, t: 0 },
    { ko: '부산', cjk: '釜山', en: 'Busan', lat: 35.1796, lon: 129.0756, t: 0 },
    { ko: '제주', cjk: '済州', en: 'Jeju', lat: 33.4996, lon: 126.5312, t: 0 },
    { ko: '도쿄', cjk: '東京', en: 'Tokyo', lat: 35.6762, lon: 139.6503, t: 0 },
    { ko: '상하이', cjk: '上海', en: 'Shanghai', lat: 31.2304, lon: 121.4737, t: 0 },
    { ko: '베이징', cjk: '北京', en: 'Beijing', lat: 39.9042, lon: 116.4074, t: 0 },

    { ko: '인천', cjk: '仁川', en: 'Incheon', lat: 37.4563, lon: 126.7052, t: 1 },
    { ko: '대전', cjk: '大田', en: 'Daejeon', lat: 36.3504, lon: 127.3845, t: 1 },
    { ko: '대구', cjk: '大邱', en: 'Daegu', lat: 35.8714, lon: 128.6014, t: 1 },
    { ko: '광주', cjk: '光州', en: 'Gwangju', lat: 35.1595, lon: 126.8526, t: 1 },
    { ko: '강릉', cjk: '江陵', en: 'Gangneung', lat: 37.7519, lon: 128.8761, t: 1 },
    { ko: '평양', cjk: '平壌', en: 'Pyongyang', lat: 39.0392, lon: 125.7625, t: 1 },
    { ko: '울릉도', cjk: '鬱陵島', en: 'Ulleungdo', lat: 37.5000, lon: 130.9000, t: 1 },
    { ko: '독도', cjk: '独島', en: 'Dokdo', lat: 37.2420, lon: 131.8680, t: 1 },
    { ko: '오사카', cjk: '大阪', en: 'Osaka', lat: 34.6937, lon: 135.5023, t: 1 },
    { ko: '후쿠오카', cjk: '福岡', en: 'Fukuoka', lat: 33.5902, lon: 130.4017, t: 1 },
    { ko: '삿포로', cjk: '札幌', en: 'Sapporo', lat: 43.0618, lon: 141.3545, t: 1 },
    { ko: '칭다오', cjk: '青島', en: 'Qingdao', lat: 36.0671, lon: 120.3826, t: 1 },
    { ko: '선양', cjk: '瀋陽', en: 'Shenyang', lat: 41.8057, lon: 123.4315, t: 1 },
    { ko: '하얼빈', cjk: '哈爾濱', en: 'Harbin', lat: 45.8038, lon: 126.5349, t: 1 },
    { ko: '타이베이', cjk: '台北', en: 'Taipei', lat: 25.0330, lon: 121.5654, t: 1 },
    { ko: '블라디보스토크', cjk: 'ウラジオストク', en: 'Vladivostok', lat: 43.1155, lon: 131.8855, t: 1 },

    { ko: '수원', cjk: '水原', en: 'Suwon', lat: 37.2636, lon: 127.0286, t: 2 },
    { ko: '원주', cjk: '原州', en: 'Wonju', lat: 37.3422, lon: 127.9202, t: 2 },
    { ko: '속초', cjk: '束草', en: 'Sokcho', lat: 38.2070, lon: 128.5918, t: 2 },
    { ko: '청주', cjk: '清州', en: 'Cheongju', lat: 36.6424, lon: 127.4890, t: 2 },
    { ko: '전주', cjk: '全州', en: 'Jeonju', lat: 35.8242, lon: 127.1480, t: 2 },
    { ko: '포항', cjk: '浦項', en: 'Pohang', lat: 36.0190, lon: 129.3435, t: 2 },
    { ko: '목포', cjk: '木浦', en: 'Mokpo', lat: 34.8118, lon: 126.3922, t: 2 }
  ];

  var STORE = 'sh_sat_alert';
  var FIRED = 'sh_sat_fired';

  var st = {
    ready: false,
    satrecs: {},
    passes: [],
    srcLive: false,
    srcDoc: null,
    filterSat: '',
    el20: false,
    selected: null,
    scrubT: 0,
    scrubFree: false,   // 사용자가 막대·지도를 직접 만져 시각을 고정했는지
    pinUntil: 0,        // 표에서 패스를 직접 골라 자동 전환을 잠시 멈춘 만료 시각
    zoom: 'auto',
    multi: false,
    view: { lon0: 127.0, y0: mercY(36.2), span: 46 },
    winStart: 0,
    winEnd: 0
  };

  /* ── DOM ────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  var el = {
    src: $('sp-src'),
    alert: $('sp-alert'),
    alertOn: $('sp-alert-on'),
    alertState: $('sp-alert-state'),
    next: $('sp-next'),
    leads: $('sp-leads'),
    sound: $('sp-sound'),
    test: $('sp-test'),
    notif: $('sp-notif'),
    notifState: $('sp-notif-state'),
    sats: $('sp-sats'),
    el20: $('sp-el20'),
    count: $('sp-count'),
    list: $('sp-list'),
    empty: $('sp-empty'),
    badge: $('sp-map-badge'),
    auto: $('sp-auto'),
    autoK: $('sp-auto-k'),
    canvas: $('sp-canvas'),
    zEa: $('sp-z-ea'),
    zKr: $('sp-z-kr'),
    zIn: $('sp-z-in'),
    zOut: $('sp-z-out'),
    play: $('sp-play'),
    range: $('sp-range'),
    rangeK: $('sp-range-k'),
    rTime: $('sp-r-time'),
    rLatLon: $('sp-r-latlon'),
    rAlt: $('sp-r-alt'),
    rEl: $('sp-r-el'),
    rAz: $('sp-r-az'),
    rRange: $('sp-r-range'),
    rFreq: $('sp-r-freq'),
    multi: $('sp-multi'),
    toasts: $('sp-toasts')
  };

  /* ── 언어 도우미 ────────────────────────────────────────── */
  function lang() { return window.Lang5 ? window.Lang5.get() : 'ko'; }
  function t(k) { return window.Lang5 ? window.Lang5.t(k) : k; }
  function fill(str, map) {
    var out = String(str);
    for (var k in map) { if (Object.prototype.hasOwnProperty.call(map, k)) out = out.split('{' + k + '}').join(map[k]); }
    return out;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ── 시각·숫자 도우미 ───────────────────────────────────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function kp(ms) {
    var d = new Date(ms + 9 * 3600 * 1000);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), hh: d.getUTCHours(), mm: d.getUTCMinutes(), ss: d.getUTCSeconds() };
  }
  function hms(ms) { var p = kp(ms); return pad2(p.hh) + ':' + pad2(p.mm) + ':' + pad2(p.ss); }
  function hm(ms) { var p = kp(ms); return pad2(p.hh) + ':' + pad2(p.mm); }
  function md(ms) { var p = kp(ms); return p.m + '/' + p.d; }
  function dayKey(ms) { var p = kp(ms); return p.y * 10000 + p.m * 100 + p.d; }
  var WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
  function dayLabel(ms) {
    var p = kp(ms);
    if (lang() === 'ko') {
      var wd = WD_KO[new Date(ms + 9 * 3600 * 1000).getUTCDay()];
      return p.m + '월 ' + p.d + '일 (' + wd + ')';
    }
    var loc = window.Lang5 ? window.Lang5.locale() : 'en-US';
    try {
      return new Intl.DateTimeFormat(loc, { timeZone: 'Asia/Seoul', month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(ms));
    } catch (e) { return p.m + '/' + p.d; }
  }
  function fromIsoKst(iso) {
    var ms = Date.parse(iso);
    if (isNaN(ms)) return '—';
    var p = kp(ms);
    return p.y + '-' + pad2(p.m) + '-' + pad2(p.d) + ' ' + pad2(p.hh) + ':' + pad2(p.mm);
  }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function compass(az) { return COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; }
  function fmtDur(sec) {
    var s = Math.round(sec), m = Math.floor(s / 60);
    s = s % 60;
    if (m <= 0) return fill(t('sp.durS'), { s: s });
    return fill(t('sp.durMS'), { m: m, s: pad2(s) });
  }
  function whenText(ms) {
    var d = Math.max(0, Math.round(ms / 1000));
    if (d < 60) return fill(t('sp.whenS'), { s: d });
    var m = Math.floor(d / 60), s = d % 60;
    if (m < 60) return fill(t('sp.whenM'), { m: m, s: s });
    var h = Math.floor(m / 60); m = m % 60;
    return fill(t('sp.whenH'), { h: h, m: m });
  }

  /* ── 궤도 계산 ──────────────────────────────────────────── */
  function lookAt(sr, ms) {
    var d = new Date(ms);
    var pv;
    try { pv = SL.propagate(sr, d); } catch (e) { return null; }
    if (!pv || !pv.position || !pv.velocity) return null;
    var gmst = SL.gstime(d);
    var pos = SL.eciToEcf(pv.position, gmst);
    var la = SL.ecfToLookAngles(OBSRAD, pos);
    var geo = SL.eciToGeodetic(pv.position, gmst);
    return {
      el: la.elevation * R2D,
      az: ((la.azimuth * R2D) + 360) % 360,
      range: la.rangeSat,
      lat: geo.latitude * R2D,
      lon: geo.longitude * R2D,
      alt: geo.height
    };
  }

  function bsearchUp(sr, lo, hi) {           // el(lo)<5 <= el(hi)
    for (var i = 0; i < 22; i++) {
      var m = (lo + hi) / 2;
      var l = lookAt(sr, m);
      if (l && l.el >= MIN_EL) hi = m; else lo = m;
    }
    return Math.round(hi);
  }
  function bsearchDown(sr, lo, hi) {         // el(lo)>=5 > el(hi)
    for (var i = 0; i < 22; i++) {
      var m = (lo + hi) / 2;
      var l = lookAt(sr, m);
      if (l && l.el >= MIN_EL) lo = m; else hi = m;
    }
    return Math.round(hi);
  }

  function kmBetween(lat1, lon1, lat2, lon2) {
    var p1 = lat1 * D2R, p2 = lat2 * D2R, dp = (lat2 - lat1) * D2R, dl = (lon2 - lon1) * D2R;
    var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
    return 2 * RE * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function findPasses(sr, sat, t0, t1, now) {
    var out = [], step = 10000;
    var prev = lookAt(sr, t0);
    if (!prev) return out;
    var tPrev = t0, t, cur;
    for (t = t0 + step; t <= t1 + step; t += step) {
      cur = lookAt(sr, t);
      if (!cur) { prev = cur; tPrev = t; continue; }
      if (prev.el < MIN_EL && cur.el >= MIN_EL) {
        var aos = bsearchUp(sr, tPrev, t);
        var bestEl = -999, bestT = aos, los = null, u, tU, lu;
        for (u = aos + 1000; u <= t1 + 180000; u += 2000) {
          tU = Math.min(u, t1 + 180000);
          lu = lookAt(sr, tU);
          if (!lu) break;
          if (lu.el > bestEl) { bestEl = lu.el; bestT = tU; }
          if (lu.el < MIN_EL) { los = bsearchDown(sr, Math.min(u - 2000, t1 + 180000), tU); break; }
        }
        if (los == null) los = t1 + 180000;

        if (los > now && aos <= t1) {
          // TCA: 황금분할로 앙각 정점을 다듬는다
          var lo = Math.max(aos, bestT - 3000), hi = Math.min(los, bestT + 3000);
          for (var i = 0; i < 24; i++) {
            var m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
            var l1 = lookAt(sr, m1), l2 = lookAt(sr, m2);
            if (!l1 || !l2) break;
            if (l1.el < l2.el) lo = m1; else hi = m2;
          }
          var tca = Math.round((lo + hi) / 2);
          var pk = lookAt(sr, tca), la = lookAt(sr, aos), ll = lookAt(sr, los);
          if (pk && la && ll) {
            // 한반도 상공/근접/주변 구분: 패스 동안 위성 직하점이 한반도 상자를 지나는지
            var region = 'outer';
            for (var uu = aos; uu <= los; uu += 10000) {
              var s = lookAt(sr, uu);
              if (!s) continue;
              if (s.lat >= KOREA.latMin && s.lat <= KOREA.latMax && s.lon >= KOREA.lonMin && s.lon <= KOREA.lonMax) { region = 'kr'; break; }
              if (region !== 'near' && kmBetween(s.lat, s.lon, OBS.lat, OBS.lon) <= 1000) region = 'near';
            }
            out.push({
              id: sat.id + '|' + aos,
              sat: sat.id,
              aos: aos, tca: tca, los: los,
              dur: (los - aos) / 1000,
              maxEl: pk.el, minRange: pk.range, tcaAz: pk.az,
              aosAz: la.az, losAz: ll.az,
              subLat: pk.lat, subLon: pk.lon, alt: pk.alt,
              region: region
            });
          }
        }
        // 패스 뒤로 건너뛴다
        t = Math.floor(los / step) * step;
        prev = lookAt(sr, t); tPrev = t;
        continue;
      }
      prev = cur; tPrev = t;
    }
    return out;
  }

  /* ── 개활지 수신 확률 추정 ─────────────────────────────── */
  function probOf(p) {
    var sat = SAT_BY_ID[p.sat];
    if (!sat) return 50;
    var base = 100 * (1 - Math.exp(-Math.max(0, p.maxEl - 2) / 14));
    var fac = sat.factor;
    if (p.maxEl >= 80) fac *= 0.95;                     // 수직 안테나 천정 null
    var durF = 0.82 + 0.18 * Math.min(1, p.dur / 300);  // 아주 짧은 스침 패스
    var v = base * fac * durF;
    if (v > 97) v = 97;
    if (v < 3) v = 3;
    return Math.round(v);
  }
  function probClass(v) {
    if (v >= 75) return { cls: 'sp-p5', key: 'sp.pVeryHigh' };
    if (v >= 55) return { cls: 'sp-p4', key: 'sp.pHigh' };
    if (v >= 35) return { cls: 'sp-p3', key: 'sp.pMid' };
    if (v >= 20) return { cls: 'sp-p2', key: 'sp.pLow' };
    return { cls: 'sp-p1', key: 'sp.pVeryLow' };
  }
  function probComment(p) {
    var v = p.prob || probOf(p);
    var ck = 'sp.cMid';
    if (v >= 75) ck = p.maxEl >= 80 ? 'sp.cZen' : 'sp.cTop';
    else if (v >= 55) ck = p.maxEl >= 80 ? 'sp.cZen' : 'sp.cHigh';
    else if (v >= 35) ck = 'sp.cMid';
    else if (v >= 20) ck = 'sp.cLow';
    else ck = 'sp.cHor';
    var sat = SAT_BY_ID[p.sat];
    return t(ck) + ' · ' + t(sat.tagKey);
  }

  function rangeRate(sr, t) {
    var a = lookAt(sr, t - 350), b = lookAt(sr, t + 350);
    if (!a || !b) return null;
    return (b.range - a.range) / 0.7;   // km/s, 멀어지면 +
  }
  function dopplerFreq(sat, sr, t) {
    var vr = rangeRate(sr, t);
    if (vr == null) return null;
    return sat.down * (1 - vr / C_LIGHT);
  }

  function compute() {
    var now = Date.now();
    st.winStart = now;
    st.winEnd = now + HOURS * 3600 * 1000;
    var t0 = now - 30 * 60000, t1 = st.winEnd;
    var all = [];
    SATELLITES.forEach(function (s) {
      var sr = st.satrecs[s.id];
      if (!sr) return;
      var ps = findPasses(sr, s, t0, t1, now);
      for (var i = 0; i < ps.length; i++) all.push(ps[i]);
    });
    all.sort(function (a, b) { return a.aos - b.aos || (a.sat < b.sat ? -1 : 1); });
    for (var j = 0; j < all.length; j++) { all[j].prob = probOf(all[j]); all[j]._track = null; all[j]._mins = null; }
    st.passes = all;
  }

  function byId(id) {
    for (var i = 0; i < st.passes.length; i++) if (st.passes[i].id === id) return st.passes[i];
    return null;
  }
  function visiblePasses() {
    var now = Date.now();
    var out = [];
    for (var i = 0; i < st.passes.length; i++) {
      var p = st.passes[i];
      if (st.filterSat && p.sat !== st.filterSat) continue;
      if (st.el20 && p.maxEl < 20) continue;
      if (p.los < now - 15000) continue;
      out.push(p);
    }
    return out;
  }
  function selectedPass() { return st.selected ? byId(st.selected) : null; }

  function trackOf(p) {
    if (p._track) return p._track;
    var sr = st.satrecs[p.sat];
    if (!sr) return [];
    var t0 = p.aos - 120000, t1 = p.los + 120000, step = 3000;
    var pts = [], tt = t0, x;
    while (tt < t1) {
      x = lookAt(sr, tt);
      if (x) pts.push({ t: tt, lat: x.lat, lon: x.lon, alt: x.alt, el: x.el, az: x.az, range: x.range });
      tt += step;
    }
    x = lookAt(sr, t1);
    if (x) pts.push({ t: t1, lat: x.lat, lon: x.lon, alt: x.alt, el: x.el, az: x.az, range: x.range });
    p._track = pts;
    return pts;
  }

  /* ── TLE 읽기 ───────────────────────────────────────────── */
  function fetchText(url, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var ctrl = null;
      var timer = setTimeout(function () { if (!done) { done = true; try { if (ctrl) ctrl.abort(); } catch (e) {} reject(new Error('timeout')); } }, ms);
      try { if (window.AbortController) ctrl = new AbortController(); } catch (e) { ctrl = null; }
      fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
        .then(function (txt) {
          if (done) return;
          done = true; clearTimeout(timer);
          resolve(txt);
        })
        .catch(function (er) { if (done) return; done = true; clearTimeout(timer); reject(er); });
    });
  }
  function fetchJson(url, ms) {
    return fetchText(url, ms).then(function (txt) { return JSON.parse(txt); });
  }

  function parseCelesTrak(text, id, name, norad) {
    var lines = String(text).replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
    if (lines.length < 3) return null;
    var l1 = null, l2 = null;
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].indexOf('1 ') === 0) l1 = lines[i];
      else if (lines[i].indexOf('2 ') === 0 && l1) { l2 = lines[i]; break; }
    }
    if (!l1 || !l2) return null;
    return { id: id, name: name, norad: norad, tle1: l1, tle2: l2, epoch: tleEpochIso(l1), source: 'CelesTrak' };
  }
  function tleEpochIso(l1) {
    var yy = parseInt(l1.substring(18, 20), 10);
    var doy = parseFloat(l1.substring(20, 32));
    if (isNaN(yy) || isNaN(doy)) return '';
    var year = yy < 57 ? 2000 + yy : 1900 + yy;
    var ms = Date.UTC(year, 0, 1) + (doy - 1) * 86400000;
    return new Date(Math.round(ms / 1000) * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
  }

  var LIVE_TARGETS = [
    { id: 'ISS', name: 'ISS (ZARYA)', norad: '25544' },
    { id: 'RS-44', name: 'RS-44', norad: '44909' },
    { id: 'AO-123', name: 'AO-123 (ASRTU-1)', norad: '61781' },
    { id: 'SO-50', name: 'SO-50 (SAUDISAT 1C)', norad: '27607' }
  ];

  function liveRefresh(bundle) {
    var jobs = LIVE_TARGETS.map(function (tg) {
      var url = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=' + tg.norad + '&FORMAT=TLE';
      return fetchText(url, 4500).then(function (txt) { return parseCelesTrak(txt, tg.id, tg.name, tg.norad); }).catch(function () { return null; });
    });
    return Promise.all(jobs).then(function (got) {
      var byLive = {};
      var n = 0;
      got.forEach(function (g) { if (g) { byLive[g.id] = g; n++; } });
      if (n < 3) return false;
      // SO-131은 CelesTrak GP에 없어 번들(SatNOGS·AMSAT) 값을 그대로 둔다
      var sats = (bundle && bundle.sats ? bundle.sats : []).map(function (s) { return byLive[s.id] || s; });
      // 번들에 없는 위성이 실시간으로 왔으면 더한다
      Object.keys(byLive).forEach(function (id) {
        var has = sats.some(function (s) { return s.id === id; });
        if (!has) sats.push(byLive[id]);
      });
      applyTle({ fetched: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), source: 'CelesTrak + SatNOGS (SO-131)', sats: sats }, true);
      return true;
    });
  }

  function applyTle(doc, live) {
    var prev = selectedPass();
    var prevSel = prev ? { sat: prev.sat, aos: prev.aos } : null;
    st.srcDoc = doc;
    st.srcLive = !!live;
    st.satrecs = {};
    (doc.sats || []).forEach(function (s) {
      try {
        var sr = SL.twoline2satrec(s.tle1, s.tle2);
        if (sr && !sr.error) st.satrecs[s.id] = sr;
      } catch (e) { /* 이 위성은 건너뛴다 */ }
    });
    compute();
    st.ready = true;
    SEC.setAttribute('data-ready', '1');
    renderSourceLine();
    // 선택했던 패스를 새 TLE에서 가장 가까운 시각으로 다시 찾는다
    if (prevSel) {
      var best = null, bd = 1e12;
      for (var i = 0; i < st.passes.length; i++) {
        var p = st.passes[i];
        if (p.sat !== prevSel.sat) continue;
        var d = Math.abs(p.aos - prevSel.aos);
        if (d < bd) { bd = d; best = p; }
      }
      st.selected = (best && bd < 180000) ? best.id : null;
    }
    renderList();
    if (!st.selected || !byId(st.selected)) {
      var d0 = defaultSelect();
      if (d0) pickPass(d0, { fit: true, silent: true });
      else { st.selected = null; renderList(); draw(); }
    } else {
      var sp = selectedPass();
      if (sp) { var sb = scrubBounds(sp); st.scrubT = clamp(st.scrubT, sb.t0, sb.t1); }
      markRows();
      updateBadge();
      syncRange();
      renderReadout();
      draw();
    }
    if (st.zoom === 'auto') ensureMap(true);
    updateNext();
  }

  function renderSourceLine() {
    if (!el.src) return;
    var doc = st.srcDoc;
    if (!doc) { el.src.textContent = t('sp.loading'); return; }
    var e0 = null, e1 = null;
    (doc.sats || []).forEach(function (s) {
      var ms = Date.parse(s.epoch || '');
      if (isNaN(ms)) return;
      if (e0 == null || ms < e0) e0 = ms;
      if (e1 == null || ms > e1) e1 = ms;
    });
    var range = (e0 && e1) ? (fromIsoKst(new Date(e0).toISOString()).slice(5) + ' ~ ' + fromIsoKst(new Date(e1).toISOString()).slice(5)) : '—';
    var key = st.srcLive ? 'sp.srcLive' : 'sp.srcBundle';
    var txt = fill(t(key), { t: range, src: 'CelesTrak + SatNOGS (SO-131)', lat: OBS.lat.toFixed(2) + '°N', lon: OBS.lon.toFixed(2) + '°E' });
    el.src.innerHTML = '<span class="sp-src-dot" aria-hidden="true">●</span> ' + esc(txt);
  }

  /* ── 시간표 그리기 ──────────────────────────────────────── */
  var rowEls = [];

  function defaultSelect() {
    var list = visiblePasses();
    var now = Date.now(), i, best = null;
    // 지금 지나고 있거나 1분 안에 시작하는 패스가 쓸 만하면 그중 앙각이 가장 높은 것을,
    // 아니면 곧 올 '제대로 보이는' 패스(20°+)를 고른다
    for (i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.aos - 60000 <= now && p.los >= now && p.maxEl >= 15 && (!best || p.maxEl > best.maxEl)) best = p;
    }
    if (best) return best.id;
    for (i = 0; i < list.length; i++) if (list[i].los >= now && list[i].maxEl >= 20) return list[i].id;
    for (i = 0; i < list.length; i++) if (list[i].los >= now) return list[i].id;
    return list.length ? list[0].id : null;
  }

  function rowHtml(p) {
    var sat = SAT_BY_ID[p.sat];
    var pc = probClass(p.prob);
    var now = Date.now();
    var live = now >= p.aos && now <= p.los;
    var rgKey = p.region === 'kr' ? 'sp.rgKr' : (p.region === 'near' ? 'sp.rgNear' : 'sp.rgOuter');
    var rgCls = p.region === 'kr' ? ' is-kr' : (p.region === 'near' ? ' is-near' : '');
    var azTxt = compass(p.aosAz) + '→' + compass(p.losAz);
    var title = t('sp.modelTip')
      .replace('{el}', p.maxEl.toFixed(1)).replace('{range}', Math.round(p.minRange)).replace('{dur}', Math.round(p.dur)).replace('{sat}', sat.label);
    var h = '';
    h += '<button class="sp-row' + (live ? ' is-live' : '') + (st.selected === p.id ? ' is-on' : '') + '" type="button" data-id="' + esc(p.id) + '" aria-pressed="' + (st.selected === p.id ? 'true' : 'false') + '" style="--sc:' + sat.color + ';--sc-rgb:' + sat.rgb + '" title="' + esc(title) + '">';
    h += '<span class="sp-c-sat">';
    h += '<span class="sp-satbadge" style="--sc:' + sat.color + ';--sc-rgb:' + sat.rgb + '">' + esc(sat.label) + '</span>';
    h += '<span class="sp-rg' + rgCls + '">' + esc(t(rgKey)) + '</span>';
    h += '</span>';
    h += '<span class="sp-c-when">';
    h += '<span class="sp-livepill"' + (live ? '' : ' hidden') + '>' + esc(t('sp.live')) + '</span>';
    h += '<span class="sp-wline">';
    h += '<span class="sp-w"><i>AOS</i><b>' + hms(p.aos) + '</b></span><span class="sp-arr" aria-hidden="true">→</span>';
    h += '<span class="sp-w is-tca"><i>TCA</i><b>' + hms(p.tca) + '</b></span><span class="sp-arr" aria-hidden="true">→</span>';
    h += '<span class="sp-w"><i>LOS</i><b>' + hms(p.los) + '</b></span>';
    h += '</span></span>';
    h += '<span class="sp-c-dur"><span class="sp-k">' + esc(t('sp.colDur')) + '</span>' + esc(fmtDur(p.dur)) + '</span>';
    h += '<span class="sp-c-el"><span class="sp-k">' + esc(t('sp.colEl')) + '</span><b>' + p.maxEl.toFixed(1) + '°</b></span>';
    h += '<span class="sp-c-az"><span class="sp-k">' + esc(t('sp.colAz')) + '</span><b>' + azTxt + '</b><span>' + Math.round(p.aosAz) + '°→' + Math.round(p.losAz) + '°</span></span>';
    h += '<span class="sp-c-range"><span class="sp-k">' + esc(t('sp.colRange')) + '</span>' + num(Math.round(p.minRange)) + ' km</span>';
    h += '<span class="sp-c-freq"><span class="sp-k">' + esc(t('sp.colFreq')) + '</span><b>' + sat.down.toFixed(3) + ' MHz</b><span>' + esc(t(sat.fqKey)) + '</span></span>';
    h += '<span class="sp-c-prob ' + pc.cls + '"><span class="sp-prob-top"><span class="sp-prob-n">' + p.prob + '%</span><span class="sp-prob-b">' + esc(t(pc.key)) + '</span></span>';
    h += '<span class="sp-prob-bar" aria-hidden="true"><i style="width:' + p.prob + '%"></i></span>';
    h += '<span class="sp-prob-c">' + esc(probComment(p)) + '</span></span>';
    h += '<span class="sp-prob-c2 ' + pc.cls + '"><b style="color:rgb(var(--pc-rgb));font-weight:700">' + esc(t(pc.key)) + ' ' + p.prob + '%</b> · ' + esc(probComment(p)) + '</span>';
    h += '</button>';
    return h;
  }

  function renderList() {
    if (!el.list) return;
    var list = visiblePasses();
    var html = '', i, lastDay = null;
    for (i = 0; i < list.length; i++) {
      var p = list[i];
      var dk = dayKey(p.aos);
      if (dk !== lastDay) {
        var n = 0;
        for (var k = i; k < list.length && dayKey(list[k].aos) === dk; k++) n++;
        html += '<li class="sp-dayrow" role="presentation">' + esc(dayLabel(p.aos)) + '<span>' + fill(t('sp.dayN'), { n: n }) + '</span></li>';
        lastDay = dk;
      }
      html += '<li class="sp-item">' + rowHtml(p) + '</li>';
    }
    el.list.innerHTML = html;
    if (el.empty) el.empty.hidden = list.length > 0;
    if (el.count) {
      var c = fill(t('sp.passCount'), { n: list.length });
      if (st.filterSat) c += ' · ' + st.filterSat;
      if (st.el20) c += ' · 20°+';
      el.count.textContent = c;
    }
    rowEls = Array.prototype.slice.call(el.list.querySelectorAll('.sp-row'));
    markRows();
  }

  function markRows() {
    for (var i = 0; i < rowEls.length; i++) {
      var on = rowEls[i].getAttribute('data-id') === st.selected;
      rowEls[i].classList.toggle('is-on', on);
      rowEls[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function liveRowTick() {
    var now = Date.now();
    for (var i = 0; i < rowEls.length; i++) {
      var r = rowEls[i];
      var id = r.getAttribute('data-id');
      var p = byId(id);
      if (!p) continue;
      var live = now >= p.aos && now <= p.los;
      var pill = r.querySelector('.sp-livepill');
      if (r.classList.contains('is-live') !== live) {
        r.classList.toggle('is-live', live);
        if (pill) pill.hidden = !live;
      }
    }
  }

  /* ── 선택 · 스크럽 ──────────────────────────────────────── */
  function pickPass(id, opts) {
    opts = opts || {};
    var p = byId(id);
    if (!p) return;
    st.selected = id;
    st.scrubFree = false;
    var now = Date.now();
    if (now >= p.aos - 120000 && now <= p.los + 120000) st.scrubT = now; else st.scrubT = p.tca;
    if (opts.fit !== false) { st.zoom = 'auto'; applyView('auto'); }
    markRows();
    updateBadge();
    syncRange();
    renderReadout();
    draw();
  }

  function scrubBounds(p) { return { t0: p.aos - 120000, t1: p.los + 120000 }; }

  function setScrub(tv) {
    var p = selectedPass(); if (!p) return;
    var b = scrubBounds(p);
    st.scrubFree = true;
    st.scrubT = clamp(tv, b.t0, b.t1);
    syncAutoUi();
    if (el.range) el.range.value = String(Math.round((st.scrubT - b.t0) / (b.t1 - b.t0) * 1000));
    renderReadout();
    draw();
  }

  function syncRange() {
    var p = selectedPass(); if (!p || !el.range) return;
    var b = scrubBounds(p);
    el.range.value = String(Math.round((st.scrubT - b.t0) / (b.t1 - b.t0) * 1000));
    if (el.rangeK) el.rangeK.textContent = hms(p.aos) + ' → ' + hms(p.los);
  }

  function renderReadout() {
    var p = selectedPass();
    if (!p) return;
    var sr = st.satrecs[p.sat];
    var sat = SAT_BY_ID[p.sat];
    var b = scrubBounds(p);
    var tv = clamp(st.scrubT, b.t0, b.t1);
    var x = sr ? lookAt(sr, tv) : null;
    if (!x) return;
    var dk = dayKey(tv) !== dayKey(Date.now());
    if (el.rTime) el.rTime.innerHTML = hms(tv) + (dk ? '<small>' + esc(dayLabel(tv)) + '</small>' : '');
    if (el.rLatLon) el.rLatLon.textContent = x.lat.toFixed(2) + '°N ' + x.lon.toFixed(2) + '°E';
    if (el.rAlt) el.rAlt.textContent = x.alt.toFixed(0);
    if (el.rEl) el.rEl.textContent = x.el.toFixed(1) + '°';
    if (el.rAz) el.rAz.textContent = x.az.toFixed(0) + '° ' + compass(x.az);
    if (el.rRange) el.rRange.textContent = num(Math.round(x.range));
    if (el.rFreq) {
      var f = sr ? dopplerFreq(sat, sr, tv) : null;
      if (f == null) el.rFreq.textContent = '—';
      else el.rFreq.innerHTML = f.toFixed(3) + '<small>' + esc(fill(t('sp.baseFreq'), { f: sat.down.toFixed(3) })) + '</small>';
    }
  }

  function updateBadge() {
    var p = selectedPass();
    if (!el.badge) return;
    if (!p) { el.badge.textContent = '—'; return; }
    var sat = SAT_BY_ID[p.sat];
    el.badge.style.setProperty('--sc-rgb', sat.rgb);
    el.badge.innerHTML = '<b>' + esc(sat.label) + '</b> · ' + hms(p.aos) + ' → ' + hms(p.los) + ' · ' + esc(t('sp.colEl')) + ' ' + p.maxEl.toFixed(1) + '° · ' + esc(t('sp.probShort')) + ' ' + p.prob + '%';
  }

  /* ── 지도 (LIVE MAP 스타일) ─────────────────────────────── */
  var MAP = { W: 0, H: 0, dpr: 1, ctx: null, base: null, baseKey: '' };
  var PAL = {
    ocean0: '#0a162c', ocean1: '#071226', ocean2: '#050b18',
    land: '#0e2a46',
    grid: 'rgba(96,158,228,0.10)',
    gridMinor: 'rgba(96,158,228,0.045)',
    border: 'rgba(120,190,240,0.38)',
    gold: '#ffd166',
    home: '#8fe2ff'
  };
  /* 나라 이름 워터마크 — LIVE MAP처럼 크게 볼 때만 은은하게 */
  var COUNTRIES = [
    { ko: '중국', en: 'China', ja: '中国', zh: '中国', lat: 35.0, lon: 111.2, size: 17 },
    { ko: '러시아', en: 'Russia', ja: 'ロシア', zh: '俄罗斯', lat: 52.4, lon: 123.0, size: 16 },
    { ko: '일본', en: 'Japan', ja: '日本', zh: '日本', lat: 42.4, lon: 142.8, size: 15 }
  ];
  function countryName(c) {
    var l = lang();
    if (l === 'ko') return c.ko;
    if (l === 'ja') return c.ja;
    if (l === 'zh') return c.zh;
    return c.en;
  }

  function mercY(lat) { var r = lat * D2R; return Math.log(Math.tan(Math.PI / 4 + r / 2)) * R2D; }
  function invMercY(y) { var r = y * D2R; return (2 * Math.atan(Math.exp(r)) - Math.PI / 2) * R2D; }
  function kscale() { return MAP.W / st.view.span; }
  function px(lon) { return MAP.W / 2 + (lon - st.view.lon0) * kscale(); }
  function py(lat) { return MAP.H / 2 - (mercY(lat) - st.view.y0) * kscale(); }
  function unpx(x) { return st.view.lon0 + (x - MAP.W / 2) / kscale(); }
  function unpy(y) { return invMercY(st.view.y0 - (y - MAP.H / 2) / kscale()); }

  function fitCanvas() {
    if (!el.canvas) return false;
    var w = el.canvas.clientWidth, h = el.canvas.clientHeight;
    if (!w || !h) return false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (el.canvas.width !== pw || el.canvas.height !== ph) { el.canvas.width = pw; el.canvas.height = ph; }
    MAP.W = w; MAP.H = h; MAP.dpr = dpr; MAP.ctx = el.canvas.getContext('2d');
    return true;
  }

  var BOUND = { lonMin: 88, lonMax: 162, latMin: 3, latMax: 66 };
  function clampView() {
    if (!MAP.W) return;
    st.view.span = clamp(st.view.span, 4, 60);
    var halfLon = st.view.span / 2;
    var lo = st.view.lon0 - halfLon, hi = st.view.lon0 + halfLon;
    if (lo < BOUND.lonMin) st.view.lon0 += (BOUND.lonMin - lo);
    if (hi > BOUND.lonMax) st.view.lon0 -= (hi - BOUND.lonMax);
    var halfY = st.view.span * (MAP.H / MAP.W) / 2;
    var yLo = st.view.y0 - halfY, yHi = st.view.y0 + halfY;
    var minY = mercY(BOUND.latMin), maxY = mercY(BOUND.latMax);
    if (yLo < minY) st.view.y0 += (minY - yLo);
    if (yHi > maxY) st.view.y0 -= (yHi - maxY);
  }

  function fitPassView() {
    var p = selectedPass();
    if (!p || !MAP.W) { st.view = { lon0: 127.0, y0: mercY(36.2), span: 46 }; fitPassView.fallback = true; return; }
    var tr = trackOf(p);
    // 보이는 구간(앙각 5° 이상)만 화면에 담고, 춘천은 늘 화면 안에 둔다
    var lonMin = OBS.lon - 0.6, lonMax = OBS.lon + 0.6;
    var yMin = mercY(OBS.lat) - 0.8, yMax = mercY(OBS.lat) + 0.8;
    for (var i = 0; i < tr.length; i++) {
      var q = tr[i];
      if (q.el < MIN_EL) continue;
      if (q.lon < lonMin) lonMin = q.lon;
      if (q.lon > lonMax) lonMax = q.lon;
      var y = mercY(q.lat);
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    var cLon = (lonMin + lonMax) / 2, cY = (yMin + yMax) / 2;
    var spanLon = (lonMax - lonMin) * 1.12 + 0.6;
    var spanLat = (yMax - yMin) * 1.12 * (MAP.W / MAP.H) + 0.6;
    var span = Math.max(spanLon, spanLat, 9);
    fitPassView.fallback = span > 46;
    st.view = { lon0: cLon, y0: cY, span: Math.min(span, 46) };
  }

  function applyView(mode) {
    if (mode === 'ea') st.view = { lon0: 127.0, y0: mercY(36.2), span: 46 };
    else if (mode === 'kr') st.view = { lon0: 127.55, y0: mercY(36.25), span: 9.6 };
    else if (mode === 'auto' && MAP.W) fitPassView();
    var hi = mode;
    if (mode === 'auto' && fitPassView.fallback) hi = 'ea';
    if (el.zEa) el.zEa.classList.toggle('is-on', hi === 'ea');
    if (el.zKr) el.zKr.classList.toggle('is-on', hi === 'kr');
    if (!MAP.W) return;
    clampView();
    MAP.baseKey = '';
    draw();
  }

  function geoCities(span) {
    var out = [];
    for (var i = 0; i < CITIES.length; i++) {
      var c = CITIES[i];
      if (c.t === 0) out.push(c);
      else if (c.t === 1 && span < 30) out.push(c);
      else if (c.t === 2 && span < 13) out.push(c);
    }
    return out;
  }
  function cityName(c) {
    var l = lang();
    if (l === 'ko') return c.ko;
    if (l === 'ja' || l === 'zh') return c.cjk;
    return c.en;
  }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function hexMix(hex, hex2, t) {
    function pp(h) {
      h = h.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.substring(0, 2), 16), parseInt(h.substring(2, 4), 16), parseInt(h.substring(4, 6), 16)];
    }
    var a = pp(hex), b = pp(hex2);
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function haloText(g, txt, x, y, color, font, align, baseline, lw, stroke) {
    g.font = font;
    g.textAlign = align || 'left';
    g.textBaseline = baseline || 'middle';
    g.lineJoin = 'round';
    g.lineWidth = lw || 3.4;
    g.strokeStyle = stroke || 'rgba(3,8,18,0.92)';
    g.strokeText(txt, x, y);
    g.fillStyle = color;
    g.fillText(txt, x, y);
  }
  function fs(px) { return (px * (MAP.fs || 1)).toFixed(1); }
  function chipBox(g, txt, x, y, border, color, align, font, opt) {
    opt = opt || {};
    g.font = font || ('700 ' + fs(11) + 'px ' + MONO);
    var padX = opt.padX != null ? opt.padX : 7;
    var h = opt.h != null ? opt.h : Math.round(20 * (MAP.fs || 1));
    var w = g.measureText(txt).width + padX * 2;
    var bx = align === 'right' ? x - w : (align === 'center' ? x - w / 2 : x);
    var by = y - h / 2;
    rrect(g, bx, by, w, h, 6);
    g.fillStyle = opt.bg || 'rgba(4,10,22,0.86)';
    if (opt.glow) {
      g.save();
      g.shadowColor = opt.glow; g.shadowBlur = 10;
      g.fill();
      g.restore();
    } else {
      g.fill();
    }
    g.strokeStyle = border; g.lineWidth = opt.lw || 1.1; g.stroke();
    g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(txt, bx + padX, by + h / 2 + 0.5);
    return { x: bx, y: by, w: w, h: h };
  }

  function drawGraticule(g) {
    var lonMin = unpx(0), lonMax = unpx(MAP.W), latMax = unpy(0), latMin = unpy(MAP.H);
    var spanLon = lonMax - lonMin;
    var gstep = spanLon > 30 ? 5 : (spanLon > 12 ? 2 : 1);
    var minor = spanLon > 12 ? gstep / 5 : gstep / 2;
    var i, v, X, Y;
    g.lineWidth = 1;
    // 잔눈금 (1° 안팎) — 아주 은은하게
    g.strokeStyle = PAL.gridMinor;
    g.beginPath();
    for (v = Math.ceil(lonMin / minor) * minor; v <= lonMax; v += minor) { X = Math.round(px(v)) + 0.5; g.moveTo(X, 0); g.lineTo(X, MAP.H); }
    for (v = Math.ceil(latMin / minor) * minor; v <= latMax; v += minor) { Y = Math.round(py(v)) + 0.5; g.moveTo(0, Y); g.lineTo(MAP.W, Y); }
    g.stroke();
    // 주눈금
    g.strokeStyle = PAL.grid;
    g.beginPath();
    for (v = Math.ceil(lonMin / gstep) * gstep; v <= lonMax; v += gstep) { X = Math.round(px(v)) + 0.5; g.moveTo(X, 0); g.lineTo(X, MAP.H); }
    for (v = Math.ceil(latMin / gstep) * gstep; v <= latMax; v += gstep) { Y = Math.round(py(v)) + 0.5; g.moveTo(0, Y); g.lineTo(MAP.W, Y); }
    g.stroke();
    g.font = '600 ' + fs(10.5) + 'px ' + MONO;
    g.fillStyle = 'rgba(170,206,240,0.68)';
    g.textBaseline = 'top'; g.textAlign = 'center';
    for (v = Math.ceil(lonMin / gstep) * gstep; v <= lonMax; v += gstep) {
      X = px(v);
      if (X < 16 || X > MAP.W - 16) continue;
      g.fillText(v + '°', X, 5);
    }
    g.textAlign = 'left'; g.textBaseline = 'middle';
    for (v = Math.ceil(latMin / gstep) * gstep; v <= latMax; v += gstep) {
      Y = py(v);
      if (Y < 20 || Y > MAP.H - 14) continue;
      g.fillText(v + '°', 5, Y);
    }
  }

  function drawLand(g) {
    var SC = GEO.scale, land = GEO.land;
    if (!land || !land.length) return;
    var i, j, r;
    g.beginPath();
    for (i = 0; i < land.length; i++) {
      r = land[i];
      g.moveTo(px(r[0] / SC), py(r[1] / SC));
      for (j = 2; j < r.length; j += 2) g.lineTo(px(r[j] / SC), py(r[j + 1] / SC));
      g.closePath();
    }
    g.fillStyle = PAL.land;
    g.fill();
    g.lineJoin = 'round';
    // 해안선 바깥의 부드러운 시안 발광
    g.lineWidth = 5.5;
    g.strokeStyle = 'rgba(85,190,255,0.13)';
    g.stroke();
    // 선명한 시안 해안선
    g.lineWidth = 1.1;
    g.strokeStyle = 'rgba(85,190,255,0.55)';
    g.stroke();
    // 국경 (가는 점선)
    var b = GEO.borders || [];
    g.beginPath();
    for (i = 0; i < b.length; i++) {
      r = b[i];
      g.moveTo(px(r[0] / SC), py(r[1] / SC));
      for (j = 2; j < r.length; j += 2) g.lineTo(px(r[j] / SC), py(r[j + 1] / SC));
    }
    g.setLineDash([3, 3]);
    g.lineWidth = 0.8;
    g.strokeStyle = PAL.border;
    g.stroke();
    g.setLineDash([]);
  }

  function drawCountryWatermarks(g) {
    if (st.view.span < 16) return;
    for (var i = 0; i < COUNTRIES.length; i++) {
      var c = COUNTRIES[i];
      var X = px(c.lon), Y = py(c.lat);
      if (X < 20 || X > MAP.W - 20 || Y < 24 || Y > MAP.H - 16) continue;
      haloText(g, countryName(c), X, Y, 'rgba(150,205,245,0.26)', '800 ' + fs(c.size) + 'px ' + SANS, 'center', 'middle', 3.6, 'rgba(4,12,26,0.45)');
    }
  }

  function drawCitiesBase(g) {
    var cities = geoCities(st.view.span);
    var i, c, X, Y, k = MAP.fs || 1;
    drawCountryWatermarks(g);
    for (i = 0; i < cities.length; i++) {
      c = cities[i];
      X = px(c.lon); Y = py(c.lat);
      if (X < -20 || X > MAP.W + 20 || Y < -10 || Y > MAP.H + 10) continue;
      if (Math.hypot(X - px(OBS.lon), Y - py(OBS.lat)) < (k < 1 ? 58 : 46)) continue;   // 춘천 표시·배지와 겹치는 도시는 생략
      g.save();
      g.shadowColor = 'rgba(120,205,255,0.95)'; g.shadowBlur = 5;
      g.beginPath();
      g.arc(X, Y, 2.4 * k, 0, Math.PI * 2);
      g.fillStyle = 'rgba(215,236,255,0.95)';
      g.fill();
      g.restore();
      haloText(g, cityName(c), X + 6, Y - 7, 'rgba(232,244,255,0.96)', '700 ' + fs(11) + 'px ' + SANS, 'left', 'middle', 3.4);
    }
  }

  function drawBase() {
    if (!MAP.W || !MAP.ctx) return;
    if (!MAP.base) MAP.base = document.createElement('canvas');
    var bw = Math.round(MAP.W * MAP.dpr), bh = Math.round(MAP.H * MAP.dpr);
    if (MAP.base.width !== bw || MAP.base.height !== bh) { MAP.base.width = bw; MAP.base.height = bh; }
    var g = MAP.base.getContext('2d');
    g.setTransform(MAP.dpr, 0, 0, MAP.dpr, 0, 0);
    g.clearRect(0, 0, MAP.W, MAP.H);

    // 딥 네이비/미드나잇 오션
    var og = g.createLinearGradient(0, 0, 0, MAP.H);
    og.addColorStop(0, PAL.ocean0);
    og.addColorStop(0.55, PAL.ocean1);
    og.addColorStop(1, PAL.ocean2);
    g.fillStyle = og;
    g.fillRect(0, 0, MAP.W, MAP.H);
    // 동북아 중심의 은은한 푸른 빛 (깊이감)
    var cg = g.createRadialGradient(MAP.W * 0.5, MAP.H * 0.52, 10, MAP.W * 0.5, MAP.H * 0.52, Math.max(MAP.W, MAP.H) * 0.62);
    cg.addColorStop(0, 'rgba(38,104,180,0.20)');
    cg.addColorStop(0.55, 'rgba(24,70,130,0.08)');
    cg.addColorStop(1, 'rgba(10,30,60,0)');
    g.fillStyle = cg;
    g.fillRect(0, 0, MAP.W, MAP.H);

    drawGraticule(g);
    drawLand(g);
    drawCitiesBase(g);

    // 가장자리 비네트
    var vg = g.createRadialGradient(MAP.W * 0.5, MAP.H * 0.5, Math.min(MAP.W, MAP.H) * 0.42, MAP.W * 0.5, MAP.H * 0.5, Math.max(MAP.W, MAP.H) * 0.74);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.26)');
    g.fillStyle = vg;
    g.fillRect(0, 0, MAP.W, MAP.H);

    MAP.baseKey = baseKey();
  }
  function baseKey() {
    return [Math.round(MAP.W), Math.round(MAP.H), MAP.dpr, st.view.lon0.toFixed(3), st.view.y0.toFixed(3), st.view.span.toFixed(3), lang()].join('|');
  }

  function destPoint(lat, lon, brg, distKm) {
    var d = distKm / RE, b = brg * D2R, p1 = lat * D2R, l1 = lon * D2R;
    var p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    var l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 * R2D, lon: ((l2 * R2D + 540) % 360) - 180 };
  }

  function drawRings(g) {
    var rings = [500, 1000, 1500], i, b, p, X, Y;
    g.save();
    for (i = 0; i < rings.length; i++) {
      g.beginPath();
      for (b = 0; b <= 360; b += 3) {
        p = destPoint(OBS.lat, OBS.lon, b, rings[i]);
        X = px(p.lon); Y = py(p.lat);
        if (b === 0) g.moveTo(X, Y); else g.lineTo(X, Y);
      }
      g.closePath();
      // 부드러운 발광 테두리 + 가는 점선
      g.setLineDash([]);
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(110,200,255,0.05)';
      g.stroke();
      g.setLineDash([5, 6]);
      g.lineWidth = 1.05;
      g.strokeStyle = 'rgba(127,216,255,0.30)';
      g.stroke();
      g.setLineDash([]);
      var lp = destPoint(OBS.lat, OBS.lon, 322, rings[i]);
      var lx = px(lp.lon), ly = py(lp.lat);
      if (lx > 34 && lx < MAP.W - 60 && ly > 24 && ly < MAP.H - 14) {
        haloText(g, num(rings[i]) + ' km', lx, ly, 'rgba(155,222,255,0.86)', '700 ' + fs(10) + 'px ' + MONO, 'center', 'middle', 3.2);
      }
    }
    g.restore();
  }

  function drawHome(g) {
    var X = px(OBS.lon), Y = py(OBS.lat);
    if (X < -30 || X > MAP.W + 30 || Y < -30 || Y > MAP.H + 30) return;
    var k = MAP.fs || 1;
    g.save();
    // 부드러운 푸른 발광
    var hg = g.createRadialGradient(X, Y, 1, X, Y, 20 * k);
    hg.addColorStop(0, 'rgba(127,216,255,0.42)');
    hg.addColorStop(1, 'rgba(127,216,255,0)');
    g.fillStyle = hg;
    g.beginPath(); g.arc(X, Y, 20 * k, 0, Math.PI * 2); g.fill();
    // 십자 조준선
    g.strokeStyle = 'rgba(127,216,255,0.95)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(X - 10 * k, Y); g.lineTo(X - 4 * k, Y);
    g.moveTo(X + 4 * k, Y); g.lineTo(X + 10 * k, Y);
    g.moveTo(X, Y - 10 * k); g.lineTo(X, Y - 4 * k);
    g.moveTo(X, Y + 4 * k); g.lineTo(X, Y + 10 * k);
    g.stroke();
    g.beginPath(); g.arc(X, Y, 4 * k, 0, Math.PI * 2);
    g.fillStyle = PAL.home; g.fill();
    g.beginPath(); g.arc(X, Y, 9 * k, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(127,216,255,0.4)'; g.lineWidth = 1; g.stroke();
    // 금빛 배지 '춘천 DS2YTO · PM37'
    var lbl = '춘천 DS2YTO · PM37';
    g.font = '700 ' + fs(11.5) + 'px ' + MONO;
    var lw = g.measureText(lbl).width + 16;
    var bx = clamp(X + 13 * k, 4, Math.max(4, MAP.W - lw - 4));
    var byy = clamp(Y + 21 * k, 14, MAP.H - 14);
    chipBox(g, lbl, bx, byy, 'rgba(255,209,102,0.92)', '#ffe9a8', 'left', '700 ' + fs(11.5) + 'px ' + MONO, { bg: 'rgba(24,17,3,0.84)', glow: 'rgba(255,209,102,0.5)', padX: 8 });
    g.restore();
  }

  function marker(g, X, Y, color, txt, align, dx, dy) {
    // 화면 밖(또는 가장자리 밖)의 마커는 그리지 않는다
    if (X < -3 || X > MAP.W + 3 || Y < -3 || Y > MAP.H + 3) return;
    g.save();
    var k = MAP.fs || 1;
    g.shadowColor = color; g.shadowBlur = 8;
    g.beginPath(); g.arc(X, Y, 5.4 * k, 0, Math.PI * 2);
    g.fillStyle = 'rgba(4,10,22,0.92)'; g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 2.2; g.strokeStyle = color; g.stroke();
    g.beginPath(); g.arc(X, Y, 2.2 * k, 0, Math.PI * 2);
    g.fillStyle = color; g.fill();
    var lx = clamp(X + dx * k, 4, MAP.W - 4), ly = clamp(Y + dy * k, 12, MAP.H - 12);
    chipBox(g, txt, lx, ly, hexA(color, 0.82), '#f4f8ff', align || 'left', null, { glow: color });
    g.restore();
  }

  function drawTrack(g, p) {
    var tr = trackOf(p);
    if (!tr.length) return;
    var sat = SAT_BY_ID[p.sat];
    var sr = st.satrecs[p.sat];
    var i, q;
    var pts = [];
    for (i = 0; i < tr.length; i++) { q = tr[i]; pts.push({ x: px(q.lon), y: py(q.lat), el: q.el, t: q.t }); }

    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    // ±2분 확장 구간 (연한 점선)
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.setLineDash([5, 6]);
    g.lineWidth = 1.6;
    g.strokeStyle = hexA(sat.color, 0.42);
    g.stroke();
    g.setLineDash([]);

    // 5° 이상 본 구간 경로 (여러 겹으로 그려 야광 궤적)
    function mainPath() {
      g.beginPath();
      var started = false;
      for (var j = 0; j < pts.length; j++) {
        if (pts[j].el >= MIN_EL) {
          if (!started) { g.moveTo(pts[j].x, pts[j].y); started = true; } else g.lineTo(pts[j].x, pts[j].y);
        } else started = false;
      }
    }
    // 넓은 halo
    mainPath();
    g.shadowColor = sat.color; g.shadowBlur = 20;
    g.lineWidth = 9;
    g.strokeStyle = hexA(sat.color, 0.20);
    g.stroke();
    // 중간 발광
    mainPath();
    g.shadowBlur = 12;
    g.lineWidth = 4.4;
    g.strokeStyle = hexA(sat.color, 0.55);
    g.stroke();
    g.shadowBlur = 0;
    // 밝은 심선
    mainPath();
    g.lineWidth = 2.2;
    g.strokeStyle = hexMix(sat.color, '#ffffff', 0.42);
    g.stroke();
    // 궤적 위를 따라 흐르는 빛살
    mainPath();
    g.setLineDash([16, 116]);
    g.lineDashOffset = -((performance.now() / 1000 * 46) % 132);
    g.lineWidth = 2.4;
    g.strokeStyle = 'rgba(255,255,255,0.88)';
    g.shadowColor = '#ffffff'; g.shadowBlur = 8;
    g.stroke();
    g.setLineDash([]); g.lineDashOffset = 0; g.shadowBlur = 0;

    // 1분 눈금 (한 번 계산해 캐시)
    var mins = p._mins;
    if (!mins) {
      mins = [];
      var first = Math.ceil(p.aos / 60000) * 60000;
      for (var tmin = first; tmin <= p.los; tmin += 60000) {
        var x = sr ? lookAt(sr, tmin) : null;
        if (!x) continue;
        mins.push({ t: tmin, x: px(x.lon), y: py(x.lat) });
      }
      p._mins = mins;
    }
    var avg = 0;
    for (i = 1; i < mins.length; i++) avg += Math.hypot(mins[i].x - mins[i - 1].x, mins[i].y - mins[i - 1].y);
    if (mins.length > 1) avg /= (mins.length - 1);
    var every = 1;
    while (avg * every < (MAP.gap || 30) && every < 8) every++;

    // 눈금 점
    for (i = 0; i < mins.length; i++) {
      g.save();
      g.shadowColor = sat.color; g.shadowBlur = 7;
      g.beginPath();
      g.arc(mins[i].x, mins[i].y, 2.1, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,0.96)';
      g.fill();
      g.restore();
    }
    var lk = MAP.fs || 1;
    // 시각 라벨
    for (i = 0; i < mins.length; i += every) {
      var m = mins[i];
      var above = (i / every) % 2 === 0;
      haloText(g, hm(m.t), m.x, m.y + (above ? -13 : 14) * lk, 'rgba(238,247,255,0.97)', '700 ' + fs(10.5) + 'px ' + MONO, 'center', 'middle', 3.6);
    }
    // 방향 화살표
    var aEvery = Math.max(1, every);
    for (i = aEvery; i < mins.length - 1; i += aEvery) {
      var a = mins[i - 1], b = mins[i + 1], c0 = mins[i];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.hypot(dx, dy);
      if (len < 8) continue;
      dx /= len; dy /= len;
      var sz = 6.8 * lk;
      g.beginPath();
      g.moveTo(c0.x + dx * sz, c0.y + dy * sz);
      g.lineTo(c0.x - dx * sz - dy * sz * 0.62, c0.y - dy * sz + dx * sz * 0.62);
      g.lineTo(c0.x - dx * sz + dy * sz * 0.62, c0.y - dy * sz - dx * sz * 0.62);
      g.closePath();
      g.save();
      g.shadowColor = sat.color; g.shadowBlur = 6;
      g.fillStyle = '#ffffff';
      g.fill();
      g.restore();
      g.strokeStyle = sat.color;
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.restore();

    // AOS · TCA · LOS 마커 (AOS/LOS가 화면 밖이면 궤적이 화면을 드나드는 가장자리에 표시)
    var la = sr ? lookAt(sr, p.aos) : null, lt = sr ? lookAt(sr, p.tca) : null, ll = sr ? lookAt(sr, p.los) : null;
    if (la) {
      var ax = px(la.lon), ay = py(la.lat);
      if (ax < -3 || ax > MAP.W + 3 || ay < -3 || ay > MAP.H + 3) edgePin(g, pts, true, '#6ef0a8', 'AOS ' + hms(p.aos));
      else marker(g, ax, ay, '#6ef0a8', 'AOS ' + hms(p.aos), 'right', -12, 18);
    }
    if (ll) {
      var lx2 = px(ll.lon), ly2 = py(ll.lat);
      if (lx2 < -3 || lx2 > MAP.W + 3 || ly2 < -3 || ly2 > MAP.H + 3) edgePin(g, pts, false, '#ff6b7a', 'LOS ' + hms(p.los));
      else marker(g, lx2, ly2, '#ff6b7a', 'LOS ' + hms(p.los), 'left', 12, 18);
    }
    if (lt) marker(g, px(lt.lon), py(lt.lat), '#ffd166', 'TCA ' + hms(p.tca) + ' · ' + p.maxEl.toFixed(1) + '°', 'center', 0, -22);
  }

  // 궤적이 화면을 드나드는 가장자리 지점에 AOS/LOS 안내를 그린다
  function edgePin(g, pts, fromStart, color, txt) {
    function inside(q) { return q.x >= 6 && q.x <= MAP.W - 6 && q.y >= 6 && q.y <= MAP.H - 6; }
    var n = pts.length, idx = -1, i;
    if (fromStart) { for (i = 0; i < n; i++) { if (inside(pts[i])) { idx = i; break; } } }
    else { for (i = n - 1; i >= 0; i--) { if (inside(pts[i])) { idx = i; break; } } }
    if (idx < 0) return;
    var q = pts[idx], o = pts[Math.max(0, Math.min(n - 1, idx + (fromStart ? -1 : 1)))];
    var k = MAP.fs || 1;
    // 화면 안쪽을 가리키는 단위벡터 (q – o)
    var dx = q.x - o.x, dy = q.y - o.y, L = Math.hypot(dx, dy) || 1;
    dx /= L; dy /= L;
    // 가장자리 점은 살짝 안쪽으로 당겨 그린다
    var X = clamp(q.x, 12, MAP.W - 12), Y = clamp(q.y, 16, MAP.H - 16);
    g.save();
    // 진행 방향 삼각형(화면 안쪽을 향함)
    var sz = 6.8 * k;
    g.shadowColor = color; g.shadowBlur = 7;
    g.beginPath();
    g.moveTo(X + dx * sz * 1.3, Y + dy * sz * 1.3);
    g.lineTo(X - dx * sz - dy * sz * 0.7, Y - dy * sz + dx * sz * 0.7);
    g.lineTo(X - dx * sz + dy * sz * 0.7, Y - dy * sz - dx * sz * 0.7);
    g.closePath();
    g.fillStyle = color; g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(4,9,18,0.85)'; g.lineWidth = 1; g.stroke();
    // 라벨은 안쪽으로 조금 띄워 놓는다
    var lx = clamp(X + dx * (24 * k), 4, MAP.W - 4);
    var ly = clamp(Y + dy * (22 * k), 12, MAP.H - 12);
    var align = dx < -0.25 ? 'right' : (dx > 0.25 ? 'left' : 'center');
    chipBox(g, txt, lx, ly, hexA(color, 0.82), '#f4f8ff', align, null, { glow: color });
    g.restore();
  }

  function drawMultiTracks(g) {
    var now = Date.now();
    var seen = {};
    for (var i = 0; i < st.passes.length; i++) {
      var p = st.passes[i];
      if (seen[p.sat]) continue;
      if (p.los < now) continue;
      seen[p.sat] = p;
      var sat = SAT_BY_ID[p.sat];
      var tr = trackOf(p);
      if (!tr.length) continue;
      g.save();
      g.beginPath();
      var started = false;
      for (var j = 0; j < tr.length; j++) {
        var q = tr[j];
        var X = px(q.lon), Y = py(q.lat);
        if (q.el >= MIN_EL) {
          if (!started) { g.moveTo(X, Y); started = true; } else g.lineTo(X, Y);
        } else started = false;
      }
      g.setLineDash([3, 4]);
      g.lineWidth = 2;
      g.shadowColor = sat.color; g.shadowBlur = 7;
      g.strokeStyle = hexA(sat.color, 0.86);
      g.stroke();
      g.shadowBlur = 0;
      g.setLineDash([]);
      g.restore();
      if (st.selected !== p.id) {
        var lt = st.satrecs[p.sat] ? lookAt(st.satrecs[p.sat], p.tca) : null;
        if (lt) {
          var tx = px(lt.lon), ty = py(lt.lat);
          if (tx > 0 && tx < MAP.W && ty > 0 && ty < MAP.H) {
            chipBox(g, sat.label + ' ' + hms(p.aos).slice(0, 5), tx, ty - 15, hexA(sat.color, 0.82), sat.color, 'center', '700 ' + fs(10.5) + 'px ' + MONO);
          }
        }
      }
    }
  }

  function drawLive(g) {
    var now = Date.now();
    var selP = selectedPass();
    for (var i = 0; i < SATELLITES.length; i++) {
      var s = SATELLITES[i];
      var sr = st.satrecs[s.id];
      if (!sr) continue;
      // 지금 따라가고 있는 그 위성은 커서가 아이콘으로 그리므로 중복해서 그리지 않는다
      if (selP && selP.sat === s.id && Math.abs(st.scrubT - now) < 90000) continue;
      var x = lookAt(sr, now);
      if (!x || x.el < 0) continue;
      var X = px(x.lon), Y = py(x.lat);
      if (X < -20 || X > MAP.W + 20 || Y < -20 || Y > MAP.H + 20) continue;
      var k = MAP.fs || 1;
      g.save();
      var gr = g.createRadialGradient(X, Y, 0.5, X, Y, 16 * k);
      gr.addColorStop(0, hexA(s.color, 0.5));
      gr.addColorStop(1, hexA(s.color, 0));
      g.fillStyle = gr;
      g.beginPath(); g.arc(X, Y, 16 * k, 0, Math.PI * 2); g.fill();
      g.beginPath();
      g.moveTo(X, Y - 5.5 * k); g.lineTo(X + 5.5 * k, Y); g.lineTo(X, Y + 5.5 * k); g.lineTo(X - 5.5 * k, Y); g.closePath();
      g.fillStyle = s.color; g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = 1.1; g.stroke();
      haloText(g, s.label + ' ' + Math.round(x.el) + '°', X + 9 * k, Y - 9 * k, hexA(s.color, 0.98), '700 ' + fs(10.5) + 'px ' + MONO, 'left', 'middle', 3.4);
      g.restore();
    }
  }

  function drawCursor(g, p) {
    var sr = st.satrecs[p.sat];
    if (!sr) return;
    var sat = SAT_BY_ID[p.sat];
    var b = scrubBounds(p);
    var tv = clamp(st.scrubT, b.t0, b.t1);
    var x = lookAt(sr, tv);
    if (!x) return;
    var X = px(x.lon), Y = py(x.lat);
    var fk = MAP.fs || 1;
    var tnow = performance.now() / 1000;
    // 가시권(Footprint) 원: 지평선 0°까지 보이는 지상 반경
    var rho = Math.acos(Math.min(1, RE / (RE + Math.max(50, x.alt)))) * R2D;
    g.save();
    g.beginPath();
    for (var brg = 0; brg <= 360; brg += 4) {
      var dp = destPoint(x.lat, x.lon, brg, rho * 111.195);
      var fx = px(dp.lon), fy = py(dp.lat);
      if (brg === 0) g.moveTo(fx, fy); else g.lineTo(fx, fy);
    }
    g.closePath();
    g.fillStyle = hexA(sat.color, 0.075);
    g.fill();
    g.lineWidth = 4.5;
    g.strokeStyle = hexA(sat.color, 0.10);
    g.stroke();
    g.setLineDash([7, 6]);
    g.lineWidth = 1.5;
    g.strokeStyle = hexA(sat.color, 0.62);
    g.stroke();
    g.setLineDash([]);

    // 춘천에서 위성 직하점까지의 선
    g.beginPath();
    g.moveTo(px(OBS.lon), py(OBS.lat));
    g.lineTo(X, Y);
    g.setLineDash([2, 4]);
    g.lineWidth = 1;
    g.strokeStyle = hexA(sat.color, 0.5);
    g.stroke();
    g.setLineDash([]);
    g.restore();

    // 위성 직하점 마커 (화면 안에 있을 때만)
    var onMap = !(X < -3 || X > MAP.W + 3 || Y < -3 || Y > MAP.H + 3);
    if (!onMap) return;

    g.save();
    // 1) 퍼져 나가는 펄스 링
    for (var pr = 0; pr < 2; pr++) {
      var ph = ((tnow / 2.6) + pr * 0.5) % 1;
      var prR = (11 + ph * 30) * fk;
      g.beginPath();
      g.arc(X, Y, prR, 0, Math.PI * 2);
      g.strokeStyle = hexA(sat.color, (1 - ph) * (1 - ph) * 0.55);
      g.lineWidth = 1.6;
      g.stroke();
    }
    // 2) 부드러운 발광
    var glow = g.createRadialGradient(X, Y, 1, X, Y, 34 * fk);
    glow.addColorStop(0, hexA(sat.color, 0.50));
    glow.addColorStop(0.45, hexA(sat.color, 0.18));
    glow.addColorStop(1, hexA(sat.color, 0));
    g.fillStyle = glow;
    g.beginPath(); g.arc(X, Y, 34 * fk, 0, Math.PI * 2); g.fill();

    // 3) 빛나는 위성 아이콘 (진행 방향으로 회전)
    var hd = 0;
    var xa = lookAt(sr, tv - 4000), xb = lookAt(sr, tv + 4000);
    if (xa && xb) hd = Math.atan2(py(xb.lat) - py(xa.lat), px(xb.lon) - px(xa.lon));
    g.translate(X, Y);
    g.rotate(hd);
    var gw = 30 * fk, gh = gw * 0.5;
    // 태양전지판 팔
    g.strokeStyle = sat.color; g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-gw * 0.16, 0); g.lineTo(-gw * 0.47, 0);
    g.moveTo(gw * 0.16, 0); g.lineTo(gw * 0.47, 0);
    g.stroke();
    // 태양전지판
    g.fillStyle = 'rgba(206,236,255,0.92)';
    g.fillRect(-gw * 0.47, -gh * 0.36, gw * 0.31, gh * 0.72);
    g.fillRect(gw * 0.16, -gh * 0.36, gw * 0.31, gh * 0.72);
    g.strokeStyle = 'rgba(4,12,26,0.8)'; g.lineWidth = 0.9;
    g.strokeRect(-gw * 0.47, -gh * 0.36, gw * 0.31, gh * 0.72);
    g.strokeRect(gw * 0.16, -gh * 0.36, gw * 0.31, gh * 0.72);
    // 몸체
    g.shadowColor = sat.color; g.shadowBlur = 14;
    g.fillStyle = sat.color;
    rrect(g, -gw * 0.18, -gh * 0.36, gw * 0.36, gh * 0.72, 2.5 * fk);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(0, 0, 1.7 * fk, 0, Math.PI * 2); g.fill();
    g.restore();

    // 4) 가시권 반경 라벨 (아래가 막히면 위로 올려 그린다)
    var rtxt = fill(t('sp.mFoot'), { r: num(Math.round(rho * 111.195)) });
    g.font = '700 ' + fs(11) + 'px ' + MONO;
    var cw = g.measureText(rtxt).width + 16;
    var lx = clamp(X + 14 * fk, 4, MAP.W - cw);
    var ly = (Y + 44 * fk > MAP.H - 14) ? clamp(Y - 32 * fk, 14, MAP.H - 14) : clamp(Y + 24 * fk, 14, MAP.H - 14);
    chipBox(g, rtxt, lx, ly, hexA(sat.color, 0.6), 'rgba(228,238,252,0.95)', 'left', null);
  }

  function draw() {
    if (!MAP.ctx || !MAP.W) return;
    // 작은 화면(폰)에서는 글자·마커를 조금 줄여 겹침을 줄인다
    MAP.fs = MAP.W < 520 ? 0.84 : 1;
    MAP.gap = MAP.W < 520 ? 50 : 30;
    var key = baseKey();
    if (MAP.baseKey !== key) drawBase();
    var g = MAP.ctx;
    g.setTransform(MAP.dpr, 0, 0, MAP.dpr, 0, 0);
    g.clearRect(0, 0, MAP.W, MAP.H);
    if (MAP.base) g.drawImage(MAP.base, 0, 0, MAP.W, MAP.H);
    drawRings(g);
    if (st.multi) drawMultiTracks(g);
    var p = selectedPass();
    if (p) drawTrack(g, p);
    drawHome(g);
    drawLive(g);
    if (p) drawCursor(g, p);
  }

  /* ── 펄스·흐름 애니메이션 (지도 화면이 보일 때만 가볍게) ── */
  var animRAF = 0, animLast = 0;
  function animLoop(ts) {
    animRAF = 0;
    var view = document.documentElement.getAttribute('data-view');
    if (view !== 'satpasses' || document.hidden || !st.ready || !MAP.W) return;
    if (ts - animLast >= 70) { animLast = ts; draw(); }
    animRAF = requestAnimationFrame(animLoop);
  }
  function startAnim() {
    if (animRAF || document.hidden) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    animLast = 0;
    animRAF = requestAnimationFrame(animLoop);
  }

  /* ── 지도 여백·크기 ─────────────────────────────────────── */
  function ensureMap(refit) {
    var had = MAP.W > 0;
    if (!fitCanvas()) return;
    if (!had || refit) { clampView(); if (st.zoom === 'auto') fitPassView(); }
    clampView();
    MAP.baseKey = '';
    draw();
  }

  if (el.canvas) {
    el.canvas.addEventListener('mousemove', function (ev) {
      var p = selectedPass();
      if (!p || !MAP.W) return;
      var ppos = trackOf(p);
      if (!ppos.length) return;
      var r = el.canvas.getBoundingClientRect();
      var mx = ev.clientX - r.left, my = ev.clientY - r.top;
      var best = -1, bd = 1e12;
      for (var i = 0; i < ppos.length; i++) {
        var dx = px(ppos[i].lon) - mx, dy = py(ppos[i].lat) - my;
        var d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0 && bd <= 46 * 46) {
        var q = ppos[best];
        // 가까운 두 점 사이를 선형 보간해 더 촘촘히 따라간다
        var t = q.t;
        var step = ppos.length > 1 ? (ppos[1].t - ppos[0].t) : 3000;
        if (best < ppos.length - 1) {
          var n1 = ppos[best], n2 = ppos[best + 1];
          var x1 = px(n1.lon), y1 = py(n1.lat), x2 = px(n2.lon), y2 = py(n2.lat);
          var vx = x2 - x1, vy = y2 - y1, vl = vx * vx + vy * vy;
          if (vl > 0.0001) {
            var pr = clamp(((mx - x1) * vx + (my - y1) * vy) / vl, 0, 1);
            t = n1.t + (n2.t - n1.t) * pr;
          }
        }
        setScrub(t);
      }
    });
    el.canvas.addEventListener('click', function (ev) {
      var p = selectedPass(); if (!p) return;
      var ppos = trackOf(p); if (!ppos.length) return;
      var r = el.canvas.getBoundingClientRect();
      var mx = ev.clientX - r.left, my = ev.clientY - r.top;
      var best = -1, bd = 1e12;
      for (var i = 0; i < ppos.length; i++) {
        var dx = px(ppos[i].lon) - mx, dy = py(ppos[i].lat) - my;
        var d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0 && bd <= 46 * 46) setScrub(ppos[best].t);
    });
  }

  if (window.ResizeObserver && el.canvas) {
    var ro = new ResizeObserver(function () {
      if (document.documentElement.getAttribute('data-view') === 'satpasses') ensureMap(false);
    });
    ro.observe(el.canvas);
  }
  window.addEventListener('resize', function () {
    if (document.documentElement.getAttribute('data-view') === 'satpasses') ensureMap(false);
  });
  window.addEventListener('hashchange', function () {
    if ((location.hash || '').replace('#', '') === 'satpasses') window.setTimeout(function () { ensureMap(true); }, 30);
  });

  /* ── 컨트롤 ─────────────────────────────────────────────── */
  if (el.zEa) el.zEa.addEventListener('click', function () { st.zoom = 'ea'; applyView('ea'); });
  if (el.zKr) el.zKr.addEventListener('click', function () { st.zoom = 'kr'; applyView('kr'); });
  if (el.zIn) el.zIn.addEventListener('click', function () { st.zoom = 'free'; st.view.span /= 1.45; clampView(); MAP.baseKey = ''; if (el.zEa) el.zEa.classList.remove('is-on'); if (el.zKr) el.zKr.classList.remove('is-on'); draw(); });
  if (el.zOut) el.zOut.addEventListener('click', function () { st.zoom = 'free'; st.view.span *= 1.45; clampView(); MAP.baseKey = ''; if (el.zEa) el.zEa.classList.remove('is-on'); if (el.zKr) el.zKr.classList.remove('is-on'); draw(); });

  if (el.multi) el.multi.addEventListener('change', function () { st.multi = !!el.multi.checked; draw(); });

  if (el.sats) {
    el.sats.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.sp-satchip') : null;
      if (!b) return;
      st.filterSat = b.getAttribute('data-sat') || '';
      var chips = el.sats.querySelectorAll('.sp-satchip');
      for (var i = 0; i < chips.length; i++) chips[i].classList.toggle('is-on', chips[i] === b);
      afterFilter();
    });
  }
  if (el.el20) el.el20.addEventListener('change', function () { st.el20 = !!el.el20.checked; afterFilter(); });

  function afterFilter() {
    renderList();
    var vis = visiblePasses();
    var still = false;
    for (var i = 0; i < vis.length; i++) if (vis[i].id === st.selected) still = true;
    if (!still) {
      var d = vis.length ? vis[0].id : null;
      if (d) pickPass(d, { fit: true });
      else { st.selected = null; markRows(); if (el.badge) el.badge.textContent = '—'; draw(); }
    }
    updateNext();
  }

  if (el.list) {
    el.list.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.sp-row') : null;
      if (!b) return;
      // 표에서 직접 고른 패스는 3분 동안 수동 고정(그 패스가 끝나면 곧바로 자동으로 돌아간다)
      st.pinUntil = Date.now() + PIN_MS;
      pickPass(b.getAttribute('data-id'), { fit: true });
      syncAutoUi();
      if (MAP.W === 0) return;
      var card = document.getElementById('sp-map-card');
      if (card && card.scrollIntoView) {
        try { card.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { card.scrollIntoView(false); }
      }
    });
  }

  if (el.auto) {
    el.auto.addEventListener('click', function () {
      // 누르면 언제든 지금 통과 중이거나 다음 패스로 즉시 복귀
      st.pinUntil = 0;
      st.scrubFree = false;
      var tgt = defaultSelect();
      if (tgt) pickPass(tgt, { fit: true });
      syncAutoUi();
      if (MAP.W) draw();
    });
  }

  if (el.range) {
    el.range.addEventListener('input', function () {
      var p = selectedPass(); if (!p) return;
      var b = scrubBounds(p);
      var v = Number(el.range.value) / 1000;
      setScrub(b.t0 + (b.t1 - b.t0) * v);
    });
  }

  var playRAF = 0, playFrom = 0, playStart = 0;
  function stopPlay() { if (playRAF) { cancelAnimationFrame(playRAF); playRAF = 0; } if (el.play) el.play.textContent = '▶'; }
  if (el.play) {
    el.play.addEventListener('click', function () {
      if (playRAF) { stopPlay(); return; }
      var p = selectedPass(); if (!p) return;
      var b = scrubBounds(p);
      if (st.scrubT >= b.t1 - 1500) st.scrubT = b.t0;
      playFrom = st.scrubT; playStart = performance.now();
      el.play.textContent = '❚❚';
      var step = function (now) {
        var el2 = (now - playStart) / 1000;
        var tv = playFrom + el2 * 120000;  // 1초에 위성 시각 2분
        if (tv >= b.t1) { setScrub(b.t1); stopPlay(); return; }
        setScrub(tv);
        playRAF = requestAnimationFrame(step);
      };
      playRAF = requestAnimationFrame(step);
    });
  }

  /* ── 사전 알림 ──────────────────────────────────────────── */
  var alertCfg = { on: false, leads: [5], sound: true };
  var fired = {};
  try {
    var raw = localStorage.getItem(STORE);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        alertCfg.on = !!o.on;
        if (Object.prototype.toString.call(o.leads) === '[object Array]') {
          var ls = o.leads.filter(function (n) { return n === 1 || n === 5 || n === 10; });
          alertCfg.leads = ls.length ? ls : [5];
        }
        alertCfg.sound = o.sound !== false;
      }
    }
  } catch (e) { /* 기본값 */ }
  try {
    var rf = JSON.parse(localStorage.getItem(FIRED) || '{}');
    if (rf && typeof rf === 'object') fired = rf;
  } catch (e) { fired = {}; }

  function saveCfg() { try { localStorage.setItem(STORE, JSON.stringify(alertCfg)); } catch (e) {} }
  function saveFired() {
    try {
      var now = Date.now(), out = {};
      for (var k in fired) { if (Object.prototype.hasOwnProperty.call(fired, k) && fired[k] > now - 86400000) out[k] = fired[k]; }
      fired = out;
      localStorage.setItem(FIRED, JSON.stringify(fired));
    } catch (e) {}
  }

  var audioCtx = null;
  function ensureAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended' && audioCtx.resume) { try { audioCtx.resume(); } catch (e) {} }
      return audioCtx;
    } catch (e) { return null; }
  }
  function chime() {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var t0 = (ctx.currentTime || 0) + 0.03;
      var notes = [[880.0, 0], [1174.66, 0.17], [880.0, 0.42]];
      for (var i = 0; i < notes.length; i++) {
        var osc = ctx.createOscillator(), gn = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = notes[i][0];
        var at = t0 + notes[i][1];
        gn.gain.setValueAtTime(0.0001, at);
        gn.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, at + 0.36);
        osc.connect(gn); gn.connect(ctx.destination);
        osc.start(at); osc.stop(at + 0.5);
      }
    } catch (e) { /* 소리가 안 나도 배너는 뜬다 */ }
  }

  function syncAlertUi() {
    if (el.alert) el.alert.classList.toggle('is-on', alertCfg.on);
    if (el.alertOn) el.alertOn.setAttribute('aria-pressed', alertCfg.on ? 'true' : 'false');
    if (el.alertState) el.alertState.textContent = alertCfg.on ? t('sp.stateOn') : t('sp.stateOff');
    if (el.sound) {
      el.sound.setAttribute('aria-pressed', alertCfg.sound ? 'true' : 'false');
      var sv = el.sound.querySelector('.sp-chip-label');
      if (sv) sv.textContent = alertCfg.sound ? t('sp.soundOn') : t('sp.soundOff');
    }
    if (el.leads) {
      var bs = el.leads.querySelectorAll('.sp-chip');
      for (var i = 0; i < bs.length; i++) {
        var lead = Number(bs[i].getAttribute('data-lead'));
        bs[i].setAttribute('aria-pressed', alertCfg.leads.indexOf(lead) >= 0 ? 'true' : 'false');
      }
    }
    updateNotifUi();
  }

  function notifPermission() {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission;
  }
  function updateNotifUi() {
    if (!el.notifState) return;
    var p = notifPermission();
    el.notifState.classList.remove('is-ok', 'is-bad');
    if (p === 'granted') { el.notifState.textContent = t('sp.notifGranted'); el.notifState.classList.add('is-ok'); }
    else if (p === 'denied') { el.notifState.textContent = t('sp.notifDenied'); el.notifState.classList.add('is-bad'); }
    else if (p === 'unsupported') { el.notifState.textContent = t('sp.notifUnsupported'); el.notifState.classList.add('is-bad'); }
    else { el.notifState.textContent = t('sp.notifDefault'); }
    if (el.notif) el.notif.disabled = (p === 'granted' || p === 'unsupported' || p === 'denied');
  }

  if (el.alertOn) {
    el.alertOn.addEventListener('click', function () {
      alertCfg.on = !alertCfg.on;
      if (alertCfg.on) ensureAudio();
      saveCfg();
      syncAlertUi();
      updateNext();
      if (alertCfg.on) alertTick();
    });
  }
  if (el.leads) {
    el.leads.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.sp-chip') : null;
      if (!b) return;
      var lead = Number(b.getAttribute('data-lead'));
      var at = alertCfg.leads.indexOf(lead);
      if (at >= 0) {
        if (alertCfg.leads.length <= 1) return;         // 최소 하나는 남긴다
        alertCfg.leads.splice(at, 1);
      } else alertCfg.leads.push(lead);
      alertCfg.leads.sort(function (a, b2) { return b2 - a; });
      saveCfg(); syncAlertUi(); updateNext();
    });
  }
  if (el.sound) {
    el.sound.addEventListener('click', function () {
      alertCfg.sound = !alertCfg.sound;
      if (alertCfg.sound) { ensureAudio(); chime(); }
      saveCfg(); syncAlertUi();
    });
  }
  if (el.notif) {
    el.notif.addEventListener('click', function () {
      if (!('Notification' in window)) { updateNotifUi(); return; }
      try {
        var pr = Notification.requestPermission(function () { updateNotifUi(); });
        if (pr && pr.then) pr.then(function () { updateNotifUi(); }, function () { updateNotifUi(); });
      } catch (e) { updateNotifUi(); }
    });
  }
  if (el.test) {
    el.test.addEventListener('click', function () {
      ensureAudio();
      var now = Date.now();
      // 다음에 올 패스(없으면 화면에서 고른 패스)로 미리보기 알림을 띄운다
      var list = visiblePasses();
      var p = null;
      for (var i = 0; i < list.length; i++) { if (list[i].los >= now) { p = list[i]; break; } }
      if (!p) p = selectedPass();
      if (alertCfg.sound) chime();
      if (p) fireToast(p, { test: true });
      else fireToast(null, { test: true });
    });
  }

  function alertTargets() {
    // 알림 대상은 화면의 위성 필터·20°+ 토글을 따른다
    var now = Date.now(), out = [];
    for (var i = 0; i < st.passes.length; i++) {
      var p = st.passes[i];
      if (st.filterSat && p.sat !== st.filterSat) continue;
      if (st.el20 && p.maxEl < 20) continue;
      if (p.aos < now - 120000) continue;
      out.push(p);
    }
    return out;
  }

  function nextAlarm() {
    var now = Date.now(), best = null;
    var list = alertTargets();
    var leads = alertCfg.leads.slice().sort(function (a, b) { return b - a; });
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      for (var j = 0; j < leads.length; j++) {
        var at = p.aos - leads[j] * 60000;
        if (at > now) {
          if (!best || at < best.at) best = { p: p, lead: leads[j], at: at };
        }
      }
    }
    return best;
  }

  function updateNext() {
    if (!el.next) return;
    if (!st.ready) { el.next.textContent = t('sp.loading'); el.next.classList.remove('is-off'); return; }
    if (!alertCfg.on) {
      el.next.classList.add('is-off');
      el.next.textContent = t('sp.nextOff');
      return;
    }
    var nx = nextAlarm();
    if (!nx) {
      el.next.classList.add('is-off');
      el.next.textContent = t('sp.nextNone');
      return;
    }
    var sat = SAT_BY_ID[nx.p.sat];
    el.next.classList.remove('is-off');
    var html = fill(t('sp.nextAlert'), { sat: sat.label, lead: nx.lead, when: whenText(nx.at - Date.now()) });
    el.next.innerHTML = html;
  }

  var toastTimers = [];
  function fireToast(p, opts) {
    opts = opts || {};
    if (!el.toasts) return;
    var box = document.createElement('div');
    box.className = 'sp-toast';
    box.setAttribute('role', opts.test ? 'status' : 'alert');
    var sat = p ? SAT_BY_ID[p.sat] : null;
    var rgb = sat ? sat.rgb : '167, 139, 250';
    box.style.setProperty('--sc-rgb', rgb);
    var now = Date.now();
    var title, detail;
    if (opts.test) {
      if (p) {
        title = fill(t('sp.toastTestTitle'), { sat: sat.label });
        detail = fill(t('sp.toastBody'), { el: p.maxEl.toFixed(1), p: p.prob, f: sat.down.toFixed(3) }) + ' — ' + t('sp.toastTestSub');
      } else {
        title = t('sp.toastTestTitle').replace('{sat}', 'DS2YTO');
        detail = t('sp.toastTestSub');
      }
    } else {
      var left = Math.max(0, Math.round((p.aos - now) / 60000));
      if (left <= 0) title = fill(t('sp.toastLive'), { sat: sat.label });
      else title = fill(t('sp.toastTitle'), { sat: sat.label, left: left });
      detail = fill(t('sp.toastBody'), { el: p.maxEl.toFixed(1), p: p.prob, f: sat.down.toFixed(3) }) + ' · ' + t(sat.fqKey);
    }
    box.innerHTML =
      '<span class="sp-toast-ico" aria-hidden="true">🛰</span>' +
      '<span class="sp-toast-b"><span class="sp-toast-t">' + esc(title) + '</span><span class="sp-toast-d">' + esc(detail) + '</span></span>' +
      '<span class="sp-toast-a">' +
      (p ? '<button class="sp-toast-map" type="button">' + esc(t('sp.toastMap')) + '</button>' : '') +
      '<button class="sp-toast-x" type="button" aria-label="' + esc(t('sp.toastClose')) + '">✕</button>' +
      '</span>';
    el.toasts.appendChild(box);
    while (el.toasts.children.length > 3) el.toasts.removeChild(el.toasts.firstChild);

    var close = function () { if (box.parentNode) box.parentNode.removeChild(box); };
    var xb = box.querySelector('.sp-toast-x');
    if (xb) xb.addEventListener('click', close);
    var mb = box.querySelector('.sp-toast-map');
    if (mb && p) mb.addEventListener('click', function () { close(); focusPassOnMap(p.id); });
    var tm = setTimeout(close, opts.test ? 12000 : 30000);
    toastTimers.push(tm);
    if (toastTimers.length > 12) toastTimers.shift();
  }

  function systemNotify(p, left) {
    if (notifPermission() !== 'granted') return;
    var sat = SAT_BY_ID[p.sat];
    try {
      var title = fill(t('sp.notifTitle'), { sat: sat.label, left: left });
      var body = fill(t('sp.toastBody'), { el: p.maxEl.toFixed(1), p: p.prob, f: sat.down.toFixed(3) }) + ' · ' + t(sat.fqKey);
      var n = new Notification(title, { body: body, tag: 'sat-' + p.id + '-' + left, icon: 'assets/ds2yto-sticker.png' });
      n.onclick = function () { try { window.focus(); } catch (e) {} focusPassOnMap(p.id); try { n.close(); } catch (e) {} };
    } catch (e) { /* 알림이 막혀도 배너·소리는 동작 */ }
  }

  function fireAlert(p, lead) {
    var now = Date.now();
    var left = Math.max(0, Math.round((p.aos - now) / 60000));
    if (alertCfg.sound) chime();
    fireToast(p, { test: false, lead: lead });
    systemNotify(p, left);
  }

  function alertTick() {
    if (!alertCfg.on || !st.ready) return;
    var now = Date.now();
    var list = alertTargets();
    var leads = alertCfg.leads.slice().sort(function (a, b) { return b - a; });
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      for (var j = 0; j < leads.length; j++) {
        var lead = leads[j];
        var at = p.aos - lead * 60000;
        if (now >= at && now < p.aos + 15000) {
          var key = p.id + '|' + lead;
          if (!fired[key]) {
            fired[key] = at;
            saveFired();
            fireAlert(p, lead);
          }
        }
      }
    }
  }

  function focusPassOnMap(id) {
    if ((location.hash || '').replace('#', '') !== 'satpasses') location.hash = 'satpasses';
    var tryFocus = function () {
      pickPass(id, { fit: true });
      var card = document.getElementById('sp-map-card');
      if (card && card.scrollIntoView) {
        try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { card.scrollIntoView(); }
      }
      window.setTimeout(function () { ensureMap(true); }, 120);
    };
    if (document.documentElement.getAttribute('data-view') === 'satpasses') tryFocus();
    else window.setTimeout(tryFocus, 120);
  }

  /* ── 실시간 자동 전환 ───────────────────────────────────
     · 선택한 패스가 끝났거나 새 패스가 문턱(1분 전)을 넘으면
       현재 진행 중인/다음 패스로 스스로 넘어간다.
     · 표에서 패스를 직접 누른 경우 3분 동안(또는 그 패스가 끝날 때까지) 고정.
     · 맨 위 [실시간 자동] 칩을 누르면 즉시 자동으로 복귀. */
  var PIN_MS = 180000;
  var autoUiState = null;
  function syncAutoUi() {
    if (!el.auto) return;
    var on = !st.pinUntil && !st.scrubFree;
    if (autoUiState === on) return;
    autoUiState = on;
    el.auto.classList.toggle('is-on', on);
    if (el.auto) { el.auto.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (el.autoK) el.autoK.textContent = t(on ? 'sp.autoLive' : 'sp.autoBack');
    el.auto.title = t(on ? 'sp.autoTipOn' : 'sp.autoTipOff');
  }
  function autoTick() {
    if (!st.ready) return;
    var now = Date.now();
    // 수동 고정 만료(시간이 지났거나, 고른 패스가 이미 끝났으면 해제)
    if (st.pinUntil) {
      var pp = selectedPass();
      if (now >= st.pinUntil || !pp || now > pp.los + 60000) st.pinUntil = 0;
    }
    if (!st.pinUntil) {
      var tgt = defaultSelect();
      if (tgt && tgt !== st.selected) {
        pickPass(tgt, { fit: true });
      }
    }
    // 선택한 패스가 지금 통과 범위 안이면 스크럽(현재 위치)을 시각에 맞춰 1초마다 옮긴다
    var p = selectedPass();
    if (p && !st.scrubFree && !playRAF) {
      var b = scrubBounds(p);
      if (now >= b.t0 && now <= b.t1) {
        if (Math.abs(st.scrubT - now) > 300) {
          st.scrubT = now;
          syncRange();
          renderReadout();
        }
      }
    }
    syncAutoUi();
  }

  /* ── 1초 시계 ───────────────────────────────────────────── */
  function tick() {
    var view = document.documentElement.getAttribute('data-view');
    alertTick();
    var nx = updateNext();
    if (!st.ready) return;
    if (view === 'satpasses') {
      autoTick();
      liveRowTick();
      draw();
      startAnim();
      var p = selectedPass();
      // 실시간으로 흐르는 동안에는 스크럽을 건드리지 않는다(정지 상태 그대로)
      if (p && Math.abs(st.scrubT - Date.now()) < 2500) { /* no-op */ }
    }
  }

  /* ── 언어 전환 ──────────────────────────────────────────── */
  document.addEventListener('langchange', function () {
    syncAlertUi();
    renderSourceLine();
    autoUiState = null;
    syncAutoUi();
    if (!st.ready) { if (el.next) el.next.textContent = t('sp.loading'); return; }
    renderList();
    updateBadge();
    syncRange();
    renderReadout();
    updateNext();
    MAP.baseKey = '';
    if (MAP.W) draw();
  });

  /* ── 시작 ───────────────────────────────────────────────── */
  function boot() {
    if (el.rangeK) el.rangeK.textContent = '—';
    syncAlertUi();
    syncAutoUi();
    fetchJson('assets/sat-tle.json?v=1', 7000)
      .then(function (bundle) {
        if (bundle && bundle.sats && bundle.sats.length) applyTle(bundle, false);
        else throw new Error('empty bundle');
        // 실시간 TLE 조회는 https(배포된 페이지)에서만 조용히 시도한다.
        // http 로컬에서 열었거나 막힌 환경이면 내장 TLE 그대로 계산한다.
        if (location.protocol !== 'https:') return false;
        return liveRefresh(bundle).catch(function () { return false; });
      })
      .catch(function () {
        if (location.protocol !== 'https:') { if (el.src) el.src.textContent = t('sp.calcFail'); return; }
        // 번들을 못 읽어도 실시간으로 한 번 더 시도한다
        liveRefresh(null).then(function (ok) {
          if (!ok && el.src) el.src.textContent = t('sp.calcFail');
        }).catch(function () { if (el.src) el.src.textContent = t('sp.calcFail'); });
      });
  }

  if (document.documentElement.getAttribute('data-view') === 'satpasses') {
    window.setTimeout(function () { ensureMap(true); }, 60);
  }
  window.addEventListener('load', function () {
    if (document.documentElement.getAttribute('data-view') === 'satpasses') ensureMap(true);
  });

  setInterval(tick, 1000);
  boot();
})();
