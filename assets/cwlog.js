/* ── 04 CW 수신 (SWL) ─────────────────────────────────────────
   · DS2YTO CW DECODER 가 수신 전용(송신 없음)으로 실제로 들은 CW 호출을
     로그북 API(?action=cwlog)에서 읽어 표시한다. 교신 일지(2-way)와는 별개.
   · 0건이면 빈 상태 카드만 보여 준다(가짜·더미 행 없음).
   · 화면 언어는 Lang5(ko·en·ja·zh·ru)를 따른다. 5분마다 다시 읽는다.
   ───────────────────────────────────────────────────────────── */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';
  var box = document.getElementById('cwlog');
  if (!box) return;

  var KO = {
    'cw.loading': '불러오는 중…',
    'cw.error': '지금은 CW 수신 기록을 불러오지 못했습니다.',
    'cw.updated': '갱신 {t}',
    'cw.swlY': '보냄',
    'cw.swlN': '대기',
    'cw.swlDry': '시험',
    'cw.swlAria': 'SWL 카드 상태',
    'cw.koNone': '한글 풀이 없음'
  };

  var state = null;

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
    return String(Number(n) || 0).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
  }

  function fmtKst(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
    if (!m) return String(s || '');
    return m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5];
  }

  function fmtFreq(v) {
    var n = Number(v);
    if (!n) return '—';
    return n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  }

  function fmtSnr(v) {
    var n = Number(v);
    if (isNaN(n)) return '—';
    return (n > 0 ? '+' : '') + Math.round(n) + ' dB';
  }

  function swlKey(s) {
    if (s === 'Y') return 'cw.swlY';
    if (s === 'DRY') return 'cw.swlDry';
    return 'cw.swlN';
  }

  var listEl = document.getElementById('cw-list');
  var emptyEl = document.getElementById('cw-empty');
  var footEl = document.getElementById('cw-foot');
  var totalEl = document.getElementById('cw-total');
  var todayEl = document.getElementById('cw-today');
  var updEl = document.getElementById('cw-upd');

  function rowHTML(r) {
    var swl = String(r.swl_sent || 'N').toUpperCase();
    var cls = swl === 'Y' ? 'is-y' : (swl === 'DRY' ? 'is-dry' : 'is-n');
    var raw = r.raw_text ? esc(r.raw_text) : '—';
    var ko = r.ko_note ? esc(r.ko_note) : esc(t('cw.koNone'));
    return '<li class="cw-item">' +
      '<span class="cw-t mono">' + esc(fmtKst(r.ts_kst)) + '</span>' +
      '<span class="cw-c mono">' + esc(r.call || '—') + '</span>' +
      '<span class="cw-f mono">' + esc(fmtFreq(r.freq_mhz)) + '</span>' +
      '<span class="cw-w mono">' + (Number(r.wpm) ? Math.round(r.wpm) + ' WPM' : '—') + '</span>' +
      '<span class="cw-s mono">' + esc(fmtSnr(r.snr_db)) + '</span>' +
      '<span class="cw-x"><b class="cw-raw mono">' + raw + '</b><em class="cw-ko">' + ko + '</em></span>' +
      '<span class="cw-swl ' + cls + '" aria-label="' + esc(t('cw.swlAria')) + '">' + esc(t(swlKey(swl))) + '</span>' +
      '</li>';
  }

  function setFoot(s) {
    if (footEl) footEl.textContent = s || '';
  }

  function render() {
    if (!state) return;
    if (totalEl) totalEl.textContent = tidy(state.total);
    if (todayEl) todayEl.textContent = tidy(state.today);
    if (updEl) updEl.textContent = state.updated ? fmtKst(state.updated) : '—';
    var rows = state.rows || [];
    if (!rows.length) {
      if (listEl) listEl.innerHTML = '';
      if (emptyEl) emptyEl.hidden = false;
    } else {
      if (emptyEl) emptyEl.hidden = true;
      if (listEl) listEl.innerHTML = rows.map(rowHTML).join('');
    }
    setFoot(state.updated ? fill(t('cw.updated'), { t: fmtKst(state.updated) }) : '');
  }

  function load() {
    setFoot(t('cw.loading'));
    fetch(ENDPOINT + '?action=cwlog&t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error('bad');
        state = d;
        render();
      })
      .catch(function () {
        if (!state) setFoot(t('cw.error'));
      });
  }

  document.addEventListener('langchange', function () {
    if (state) render();
    else setFoot(t('cw.loading'));
  });

  load();
  window.setInterval(load, 300000);
})();
