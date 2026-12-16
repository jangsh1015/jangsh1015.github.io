/* ── 오늘의 태양 지수 · 밴드 상태 (SFI · K · 40m/15m/10m) ────────────────
   · 전파 상황 지도(#wmap) 제목 아래에 한 줄 칩으로 그린다.
       ☀️ 낮 · SFI 93 · K 2 · 40m 보통 · 15m 보통 · 10m 나쁨
   · 값은 두 갈래로 읽는다.
     1) 「DS2YTO 로그북 API」(Apps Script) ?action=solar — hamqsl.com 의
        밴드별 낮/밤 상태를 30분 캐시로 그대로 받는다. (있으면 이쪽을 쓴다)
     2) 없으면 NOAA SWPC 의 공개 JSON 두 개(10cm-flux · planetary K index)를
        브라우저에서 바로 읽어, SFI·K 로 세 밴드 상태를 계산한다.
   · 밴드 상태는 지금 시각(한국 06~18시 = 낮)에 맞춰 낮/밤 값을 고른다.
   · 못 읽으면 아무것도 그리지 않고 조용히 감춘다. 지도·배지는 건드리지 않는다.
   ───────────────────────────────────────────────────────────────────── */
(function () {
  var box = document.getElementById('solar-strip');
  if (!box) return;

  var API = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';
  var SFI_URL = 'https://services.swpc.noaa.gov/products/summary/10cm-flux.json';
  var KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json';
  var BANDS = ['40m', '15m', '10m'];
  var REFRESH = 30 * 60 * 1000; /* 30분 — 서버 캐시와 같은 주기 */
  var data = null;
  var timer = null;

  function t(k) { return window.Lang5 ? window.Lang5.t(k) : k; }

  function condKey(v) {
    var s = String(v || '').replace(/^\s+|\s+$/g, '').toLowerCase();
    if (s.indexOf('good') === 0) return 'good';
    if (s.indexOf('fair') === 0) return 'fair';
    if (s.indexOf('poor') === 0) return 'poor';
    return '';
  }
  function condLabel(v) {
    var k = condKey(v);
    return k ? t('sol.' + k) : '—';
  }
  var STEP = { '': 0, poor: 1, fair: 2, good: 3 };
  var WORD = { 1: 'poor', 2: 'fair', 3: 'good' };

  /* 한국 시각 기준 낮(06~18시)인지. 밤이면 밤 값을 쓴다. */
  function isDay() {
    var h = (new Date().getUTCHours() + 9) % 24;
    return h >= 6 && h < 18;
  }

  /* 태양 지수는 높을수록, K 지수는 낮을수록 좋다. */
  function sfiState(v) {
    var n = Number(v);
    if (!isFinite(n) || !n) return '';
    if (n >= 120) return 'good';
    if (n >= 90) return 'fair';
    return 'poor';
  }
  function kState(v) {
    var n = Number(v);
    if (!isFinite(n)) return '';
    if (n <= 2) return 'good';
    if (n <= 4) return 'fair';
    return 'poor';
  }

  /* SFI·K 로 보는 밴드 상태 — hamqsl.com 의 표와 같은 결론이 나오도록 맞춘 어림값.
     40m 은 밤에 대체로 좋고 낮에는 보통, 15m 은 SFI 85 아래면 나쁨, 10m 은 SFI 110 아래면 나쁨.
     지자기 폭풍(K 5 이상)이면 한 단계, K 7 이상이면 두 단계 낮춘다. */
  function guessBand(band, sfi, k, day) {
    var n = 0;
    if (band === '40m') {
      n = day ? (sfi >= 70 ? 2 : 1) : (sfi >= 70 ? 3 : 2);
    } else if (band === '15m') {
      n = day ? (sfi >= 140 ? 3 : sfi >= 85 ? 2 : 1) : (sfi >= 170 ? 3 : 2);
    } else {
      n = day ? (sfi >= 150 ? 3 : sfi >= 110 ? 2 : 1) : 1;
    }
    if (k >= 7) n -= 2; else if (k >= 5) n -= 1;
    if (n < 1) n = 1;
    if (n > 3) n = 3;
    return WORD[n];
  }

  function chip(label, value, state, aria) {
    var el = document.createElement('span');
    el.className = 'sol-chip' + (label === 'SFI' || label === 'K' ? '' : ' sol-part');
    if (state) el.setAttribute('data-state', state);
    if (label) {
      var l = document.createElement('span');
      l.className = 'sol-k';
      l.textContent = label;
      el.appendChild(l);
    }
    var v = document.createElement('span');
    v.className = 'sol-v';
    v.textContent = value;
    el.appendChild(v);
    if (aria) el.setAttribute('aria-label', aria);
    return el;
  }

  function render() {
    if (!data) { box.hidden = true; return; }
    var day = isDay();
    var part = day ? 'day' : 'night';
    var frag = document.createDocumentFragment();

    frag.appendChild(chip('', (day ? '☀️ ' : '🌙 ') + (day ? t('sol.day') : t('sol.night')), '', ''));
    frag.appendChild(chip('SFI', data.sfi ? String(data.sfi) : '—', sfiState(data.sfi), ''));
    frag.appendChild(chip('K', data.k == null || data.k === '' ? '—' : String(data.k), kState(data.k), ''));

    for (var i = 0; i < BANDS.length; i++) {
      var b = BANDS[i];
      var raw = (data.bands && data.bands[b] && data.bands[b][part]) || '';
      var lab = condLabel(raw);
      frag.appendChild(chip(b, lab, condKey(raw), b + ' ' + lab + ' · ' + (day ? t('sol.day') : t('sol.night'))));
    }

    box.textContent = '';
    box.appendChild(frag);
    box.hidden = false;
    var srcKey = data.source === 'hamqsl' ? 'sol.src' : 'sol.srcNoaa';
    box.setAttribute('title', t(srcKey).replace('{t}', data.updated || '—') + ' · ' + (day ? t('sol.day') : t('sol.night')));
  }

  function kstStamp(iso) {
    /* "2026-12-16T00:00:00" (UTC) → "2026-12-16 09:00" (KST) */
    var m = String(iso || '').match(/^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/);
    if (!m) return '';
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) + 9 * 3600 * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate()) + ' ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes());
  }

  function getJSON(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); reject(new Error('timeout')); }, ms || 8000);
      fetch(url, { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (d) { clearTimeout(to); resolve(d); })
        .catch(function (e) { clearTimeout(to); reject(e); });
    });
  }

  /* 1순위 — Apps Script 가 hamqsl 표를 그대로 넘겨 주면 그것을 쓴다. */
  function fromApi() {
    return getJSON(API + '?action=solar&t=' + Date.now(), 6000).then(function (d) {
      if (!d || !d.ok || !d.bands) throw new Error('no solar');
      return {
        source: 'hamqsl',
        sfi: d.sfi,
        k: d.k,
        updated: (d.updated || '').replace(/^\s+|\s+$/g, ''),
        bands: d.bands
      };
    });
  }

  /* 2순위 — NOAA SWPC 공개 JSON 두 개로 SFI·K 를 읽고 밴드 상태를 계산한다. */
  function fromNoaa() {
    return Promise.all([getJSON(SFI_URL, 10000), getJSON(KP_URL, 10000)]).then(function (res) {
      var flux = res[0] || [];
      var kp = res[1] || [];
      var lastFlux = flux[flux.length - 1] || {};
      var lastKp = kp[kp.length - 1] || {};
      var sfi = Number(lastFlux.flux) || 0;
      var k = Math.round(Number(lastKp.Kp));
      if (!sfi || !isFinite(k)) throw new Error('no data');
      var day = isDay();
      var bands = {};
      for (var i = 0; i < BANDS.length; i++) {
        var b = BANDS[i];
        bands[b] = { day: guessBand(b, sfi, k, true), night: guessBand(b, sfi, k, false) };
      }
      return { source: 'noaa', sfi: sfi, k: k, bands: bands, updated: kstStamp(lastKp.time_tag) };
    });
  }

  function load() {
    if (timer) { clearTimeout(timer); timer = null; }
    fromApi().catch(function () { return fromNoaa(); })
      .then(function (d) {
        data = d;
        render();
        timer = setTimeout(load, REFRESH);
      })
      .catch(function () {
        /* 지금은 값을 못 받았다 — 지도·배지는 그대로 두고 이 줄만 감춘다. */
        box.hidden = true;
        timer = setTimeout(load, 5 * 60 * 1000);
      });
  }

  document.addEventListener('langchange', render);

  load();
})();
