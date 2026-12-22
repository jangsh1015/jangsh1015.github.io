/* ── 03 구역 정복 (AREAS) ────────────────────────────────────────
   · 실시간 교신 일지(LOGBOOK API ?action=logbook)의 qsos 배열을 읽어
     일본(JA)·중국(BY) 0~9 구역과 나라별·그리드별 집계를 자동으로 그린다.
   · 새 교신이 들어오면 페이지를 열 때마다 다시 세므로 따로 손댈 것이 없다.
   · 구역 판정 — 일본: ^(?:J[A-S]|7[J-N]|8[J-N])([0-9]),
     중국: ^B[A-Z]{1,2}([0-9]). 휴대운용(/0~9)이 붙으면 끝자리 구역을 우선한다.
     타이완(BV·BU 등)은 나라 이름(ctry)으로 걸러 중국 구역에서 뺀다.
   · 화면 언어는 Lang5(ko·en·ja·zh·ru)를 따른다.
   ───────────────────────────────────────────────────────────── */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';
  var box = document.getElementById('areas');
  if (!box) return;

  var ZONES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

  var KO = {
    'areas.loading': '불러오는 중…',
    'areas.error': '지금은 교신 기록을 불러오지 못했습니다.',
    'areas.updated': '자동 집계 · {t} 갱신',
    'areas.unitQso': '건',
    'areas.meta': '콜사인 {c} · 그리드 {g}',
    'areas.recent': '최근 {d}',
    'areas.challenge': '도전 구역',
    'areas.progressDone': '{n} / {m} 올클리어!',
    'areas.progressLeft': '{n} / {m} · {z}구역 남음',
    'areas.jp.z0': '신에쓰',
    'areas.jp.z1': '간토',
    'areas.jp.z2': '도카이',
    'areas.jp.z3': '간사이',
    'areas.jp.z4': '주고쿠',
    'areas.jp.z5': '시코쿠',
    'areas.jp.z6': '규슈',
    'areas.jp.z7': '도호쿠',
    'areas.jp.z8': '홋카이도',
    'areas.jp.z9': '호쿠리쿠',
    'areas.cn.z0': '신장/티베트',
    'areas.cn.z1': '베이징',
    'areas.cn.z2': '동북',
    'areas.cn.z3': '화북',
    'areas.cn.z4': '화동',
    'areas.cn.z5': '저장/장시/푸젠',
    'areas.cn.z6': '화중',
    'areas.cn.z7': '화남',
    'areas.cn.z8': '서남',
    'areas.cn.z9': '서북',
    'areas.c.jp': '일본',
    'areas.c.cn': '중국',
    'areas.c.kr': '대한민국',
    'areas.c.ru': '러시아',
    'areas.c.tw': '대만',
    'areas.c.nr': '나우루'
  };

  var CTRY_KEY = {
    'Japan': 'areas.c.jp',
    'China': 'areas.c.cn',
    'South Korea': 'areas.c.kr',
    'Asiatic Russia': 'areas.c.ru',
    'European Russia': 'areas.c.ru',
    'Taiwan': 'areas.c.tw',
    'Nauru': 'areas.c.nr'
  };
  var CTRY_FLAG = {
    'Japan': '🇯🇵',
    'China': '🇨🇳',
    'South Korea': '🇰🇷',
    'Asiatic Russia': '🇷🇺',
    'European Russia': '🇷🇺',
    'Taiwan': '🇹🇼',
    'Nauru': '🇳🇷'
  };

  var state = { qsos: null, updated: '' };
  var seedTried = false;

  function lang() {
    return (window.Lang5 && window.Lang5.get()) ? window.Lang5.get() : 'ko';
  }

  function t(key) {
    var d = window.__i18nData || {};
    var l = lang();
    if (l !== 'ko' && d[l] && typeof d[l][key] === 'string') return d[l][key];
    return KO[key] != null ? KO[key] : key;
  }

  function fill(str, map) {
    return String(str).replace(/\{(\w+)\}/g, function (all, k) {
      return map[k] != null ? map[k] : all;
    });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function tidy(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* ── 나라·구역 판정 ─────────────────────────────────────── */

  function normCtry(q) {
    var c = q.ctry || '';
    if (c) return c;
    var call = String(q.call || '').toUpperCase();
    if (/^(?:J[A-S]|7[J-N]|8[J-N])[0-9]/.test(call)) return 'Japan';
    if (/^B[A-Z]{1,2}[0-9]/.test(call)) return 'China';
    if (/^(?:HL|DS|6K|6L)/.test(call)) return 'South Korea';
    if (/^(?:R0|R9|RA0|RA9|UA0|UA9)/.test(call)) return 'Asiatic Russia';
    return 'Other';
  }

  function portableZone(call) {
    return /\/[0-9]$/.test(call) ? call.slice(-1) : null;
  }

  function jpZone(call, ctry) {
    if (ctry && ctry !== 'Japan') return null;
    var p = portableZone(call);
    if (p) return p;
    var m = /^(?:J[A-S]|7[J-N]|8[J-N])([0-9])/.exec(call);
    return m ? m[1] : null;
  }

  function cnZone(call, ctry) {
    if (ctry && ctry !== 'China') return null;
    var p = portableZone(call);
    if (p) return p;
    var m = /^B[A-Z]{1,2}([0-9])/.exec(call);
    return m ? m[1] : null;
  }

  /* ── KST 날짜 (기록의 date·time 은 UTC) ─────────────────── */

  function kstDate(q) {
    var d = String(q.date || '');
    if (d.length !== 8) return '';
    var tm = String(q.time || '0000');
    while (tm.length < 4) tm = '0' + tm;
    var ms = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8),
      +tm.slice(0, 2), +tm.slice(2, 4)) + 9 * 3600 * 1000;
    var x = new Date(ms);
    return x.getUTCFullYear() + '.' + pad2(x.getUTCMonth() + 1) + '.' + pad2(x.getUTCDate());
  }

  /* ── 집계 ───────────────────────────────────────────────── */

  function bump(z, q, call, grid) {
    z.qso++;
    z.calls[call] = 1;
    if (grid) z.grids[grid] = 1;
    var d = kstDate(q);
    if (d > z.latest) z.latest = d;
  }

  function analyze(qsos) {
    var callSet = {}, ctrySet = {}, gridSet = {};
    var ctry = {}, jp = {}, cn = {};
    var grids = { jp: {}, cn: {}, etc: {} };
    var z;
    for (z = 0; z < 10; z++) {
      jp[z] = { qso: 0, calls: {}, grids: {}, latest: '' };
      cn[z] = { qso: 0, calls: {}, grids: {}, latest: '' };
    }

    for (var i = 0; i < qsos.length; i++) {
      var q = qsos[i];
      var call = String(q.call || '').toUpperCase();
      var grid = String(q.grid || '').toUpperCase().slice(0, 4);
      var c = normCtry(q);
      callSet[call] = 1;
      ctrySet[c] = 1;
      if (grid) gridSet[grid] = 1;

      var cc = ctry[c] || (ctry[c] = { qso: 0, calls: {}, grids: {} });
      cc.qso++;
      cc.calls[call] = 1;
      if (grid) cc.grids[grid] = 1;

      var jz = jpZone(call, q.ctry || '');
      if (jz != null) bump(jp[jz], q, call, grid);
      var cz = cnZone(call, q.ctry || '');
      if (cz != null) bump(cn[cz], q, call, grid);

      if (grid) {
        if (c === 'Japan') grids.jp[grid] = 1;
        else if (c === 'China') grids.cn[grid] = 1;
        else grids.etc[grid] = 1;
      }
    }

    return {
      total: qsos.length,
      calls: Object.keys(callSet).length,
      countries: Object.keys(ctrySet).length,
      grids: Object.keys(gridSet).length,
      ctry: ctry,
      jp: jp,
      cn: cn,
      gridGroups: grids
    };
  }

  /* ── 그리기 ─────────────────────────────────────────────── */

  function zoneCardHtml(z, no, base) {
    var st = z[no];
    var name = t('areas.' + base + '.z' + no);
    if (!st.qso) {
      return '<li class="area-card is-empty">'
        + '<span class="area-card-top"><span class="area-card-no mono">' + no + '</span>'
        + '<span class="area-card-name">' + esc(name) + '</span></span>'
        + '<span class="area-card-count mono">0<small>' + esc(t('areas.unitQso')) + '</small></span>'
        + '<span class="area-card-meta">—</span>'
        + '<span class="area-card-badge">' + esc(t('areas.challenge')) + '</span>'
        + '</li>';
    }
    var cN = Object.keys(st.calls).length;
    var gN = Object.keys(st.grids).length;
    return '<li class="area-card">'
      + '<span class="area-card-top"><span class="area-card-no mono">' + no + '</span>'
      + '<span class="area-card-name">' + esc(name) + '</span></span>'
      + '<span class="area-card-count mono">' + tidy(st.qso) + '<small>' + esc(t('areas.unitQso')) + '</small></span>'
      + '<span class="area-card-meta">' + esc(fill(t('areas.meta'), { c: cN, g: gN })) + '</span>'
      + '<span class="area-card-date">' + esc(fill(t('areas.recent'), { d: st.latest || '—' })) + '</span>'
      + '</li>';
  }

  function renderZones(prefix, base, z) {
    var grid = document.getElementById(prefix + '-grid');
    if (grid) {
      var html = '';
      for (var i = 0; i < ZONES.length; i++) html += zoneCardHtml(z, ZONES[i], base);
      grid.innerHTML = html;
    }
    var done = 0;
    for (var k = 0; k < 10; k++) if (z[k] && z[k].qso) done++;
    var left = 10 - done;
    var txt = document.getElementById(prefix + '-prog-text');
    if (txt) {
      txt.textContent = left === 0
        ? fill(t('areas.progressDone'), { n: done, m: 10 })
        : fill(t('areas.progressLeft'), { n: done, m: 10, z: left });
    }
    var wrap = document.getElementById(prefix + '-progwrap');
    if (wrap) wrap.classList.toggle('is-done', left === 0);
    var bar = document.getElementById(prefix + '-prog');
    if (bar) bar.setAttribute('aria-valuenow', String(done));
    var fillEl = document.getElementById(prefix + '-prog-fill');
    if (fillEl) fillEl.style.width = Math.round(done * 100 / 10) + '%';
  }

  function renderCountries(ctry) {
    var body = document.getElementById('areas-ctry-body');
    if (!body) return;
    var list = Object.keys(ctry).map(function (c) {
      var v = ctry[c];
      return {
        name: c,
        qso: v.qso,
        calls: Object.keys(v.calls).length,
        grids: Object.keys(v.grids).length
      };
    });
    list.sort(function (a, b) {
      return b.qso - a.qso || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    });
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var key = CTRY_KEY[r.name];
      var nm = key ? t(key) : r.name;
      var flag = CTRY_FLAG[r.name] || '';
      html += '<tr>'
        + '<td class="areas-ctry-name">' + (flag ? '<span class="areas-ctry-flag" aria-hidden="true">' + flag + '</span>' : '') + esc(nm) + '</td>'
        + '<td class="num">' + tidy(r.qso) + '</td>'
        + '<td class="num">' + tidy(r.calls) + '</td>'
        + '<td class="num">' + tidy(r.grids) + '</td>'
        + '</tr>';
    }
    body.innerHTML = html;
  }

  function renderGrids(groups) {
    var defs = [['areas-gjp', groups.jp], ['areas-gcn', groups.cn], ['areas-getc', groups.etc]];
    for (var i = 0; i < defs.length; i++) {
      var id = defs[i][0];
      var keys = Object.keys(defs[i][1]).sort();
      var ul = document.getElementById(id);
      if (ul) {
        var html = '';
        for (var j = 0; j < keys.length; j++) html += '<li class="area-chip">' + esc(keys[j]) + '</li>';
        ul.innerHTML = html;
      }
      var nEl = document.getElementById(id + '-n');
      if (nEl) nEl.textContent = String(keys.length);
    }
  }

  function fmtUpdated(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleString(window.Lang5 ? window.Lang5.locale() : 'ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false
      });
    } catch (e) {
      return d.toISOString().slice(5, 16).replace('T', ' ');
    }
  }

  function setFoot(text) {
    var foot = document.getElementById('areas-foot');
    if (foot) foot.textContent = text;
  }

  function render() {
    if (!state.qsos) return;
    var a = analyze(state.qsos);
    var set = function (id, val) {
      var e = document.getElementById(id);
      if (e) e.textContent = val;
    };
    set('area-total', tidy(a.total));
    set('area-calls', tidy(a.calls));
    set('area-countries', tidy(a.countries));
    set('area-grids', tidy(a.grids));
    renderZones('areas-jp', 'jp', a.jp);
    renderZones('areas-cn', 'cn', a.cn);
    renderCountries(a.ctry);
    renderGrids(a.gridGroups);
    var when = fmtUpdated(state.updated);
    setFoot(when ? fill(t('areas.updated'), { t: when }) : '');
  }

  /* ── 자료 읽기 ──────────────────────────────────────────── */

  function fail() {
    if (window.__LOGBOOK_SEED && window.__LOGBOOK_SEED.length) {
      state.qsos = window.__LOGBOOK_SEED.slice();
      state.updated = '';
      render();
      return;
    }
    if (seedTried) { setFoot(t('areas.error')); return; }
    seedTried = true;
    var s = document.createElement('script');
    s.src = 'assets/logbook-seed.js?v=seed1209';
    s.onload = function () {
      if (window.__LOGBOOK_SEED && window.__LOGBOOK_SEED.length) {
        state.qsos = window.__LOGBOOK_SEED.slice();
        state.updated = '';
        render();
      } else {
        setFoot(t('areas.error'));
      }
    };
    s.onerror = function () { setFoot(t('areas.error')); };
    document.head.appendChild(s);
  }

  function load() {
    setFoot(t('areas.loading'));
    fetch(ENDPOINT + '?action=logbook&t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.qsos) { fail(); return; }
        state.qsos = d.qsos;
        state.updated = d.updated || '';
        render();
      })
      .catch(fail);
  }

  document.addEventListener('langchange', function () {
    if (state.qsos) render();
    else setFoot(t('areas.loading'));
  });

  load();
})();
