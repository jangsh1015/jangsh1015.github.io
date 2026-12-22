/* ── DX 보드 (최장거리 수신 Top 5 · 시간대별 전파 열림 히트맵) ────────────
   · DS2YTO 로그북 API(GET ?action=dxstats)의 마지막 요약을 읽어
     데스크탑 DX 보드가 집계한 최장거리 수신 5위(오늘/누적)와
     6권역 × 12칸(00~22시, 2시간 단위 KST) 열림 히트맵을 그린다.
   · 15분마다 데스크탑이 새 요약을 밀어 넣는다.
   · 화면 언어는 Lang5(ko·en·ja·zh·ru)를 따른다.
   ─────────────────────────────────────────────────────────────── */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';

  var box = document.getElementById('dxstats');
  if (!box) return;

  var el = {
    upd: document.getElementById('dxs-upd'),
    list: document.getElementById('dxs-list'),
    heat: document.getElementById('dxs-heat'),
    foot: document.getElementById('dxs-foot'),
    daily: document.getElementById('dxd-list'),
    more: document.getElementById('dxd-more'),
    tToday: document.getElementById('dxs-tab-today'),
    tAll: document.getElementById('dxs-tab-all')
  };

  var state = { data: null, tab: 'today', dailyOpen: false };
  var DAILY_DAYS = 7;
  var REG = ['dxs.r0', 'dxs.r1', 'dxs.r2', 'dxs.r3', 'dxs.r4', 'dxs.r5'];
  var DARK = [14, 26, 36], MID = [16, 86, 100], CYAN = [56, 232, 255];

  function t(k) { return window.Lang5 ? window.Lang5.t(k) : k; }
  function lang() { return window.Lang5 ? window.Lang5.get() : 'ko'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function num(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* 나라 이름(한국어) → [English, 국기] */
  var CTRY = {
    '대한민국': ['South Korea', '🇰🇷'], '북한': ['North Korea', '🇰🇵'], '일본': ['Japan', '🇯🇵'],
    '중국': ['China', '🇨🇳'], '대만': ['Taiwan', '🇹🇼'], '홍콩': ['Hong Kong', '🇭🇰'], '마카오': ['Macao', '🇲🇴'],
    '몽골': ['Mongolia', '🇲🇳'], '러시아': ['Russia', '🇷🇺'], '카자흐스탄': ['Kazakhstan', '🇰🇿'],
    '우즈베키스탄': ['Uzbekistan', '🇺🇿'], '키르기스스탄': ['Kyrgyzstan', '🇰🇬'], '타지키스탄': ['Tajikistan', '🇹🇯'],
    '투르크메니스탄': ['Turkmenistan', '🇹🇲'], '아제르바이잔': ['Azerbaijan', '🇦🇿'], '조지아': ['Georgia', '🇬🇪'],
    '아르메니아': ['Armenia', '🇦🇲'], '인도': ['India', '🇮🇳'], '파키스탄': ['Pakistan', '🇵🇰'],
    '방글라데시': ['Bangladesh', '🇧🇩'], '스리랑카': ['Sri Lanka', '🇱🇰'], '네팔': ['Nepal', '🇳🇵'],
    '아프가니스탄': ['Afghanistan', '🇦🇫'], '미얀마': ['Myanmar', '🇲🇲'], '태국': ['Thailand', '🇹🇭'],
    '라오스': ['Laos', '🇱🇦'], '캄보디아': ['Cambodia', '🇰🇭'], '베트남': ['Vietnam', '🇻🇳'],
    '말레이시아': ['Malaysia', '🇲🇾'], '싱가포르': ['Singapore', '🇸🇬'], '인도네시아': ['Indonesia', '🇮🇩'],
    '브루나이': ['Brunei', '🇧🇳'], '필리핀': ['Philippines', '🇵🇭'], '동티모르': ['Timor-Leste', '🇹🇱'],
    '괌': ['Guam', '🇬🇺'], '호주': ['Australia', '🇦🇺'], '뉴질랜드': ['New Zealand', '🇳🇿'],
    '피지': ['Fiji', '🇫🇯'], '파푸아뉴기니': ['Papua New Guinea', '🇵🇬'], '프랑스령폴리네시아': ['French Polynesia', '🇵🇫'],
    '뉴칼레도니아': ['New Caledonia', '🇳🇨'], '통가': ['Tonga', '🇹🇴'], '사모아': ['Samoa', '🇼🇸'],
    '미국': ['United States', '🇺🇸'], '캐나다': ['Canada', '🇨🇦'], '멕시코': ['Mexico', '🇲🇽'],
    '하와이': ['Hawaii', '🇺🇸'], '알래스카': ['Alaska', '🇺🇸'], '브라질': ['Brazil', '🇧🇷'],
    '아르헨티나': ['Argentina', '🇦🇷'], '칠레': ['Chile', '🇨🇱'], '페루': ['Peru', '🇵🇪'],
    '콜롬비아': ['Colombia', '🇨🇴'], '베네수엘라': ['Venezuela', '🇻🇪'], '에콰도르': ['Ecuador', '🇪🇨'],
    '우루과이': ['Uruguay', '🇺🇾'], '파라과이': ['Paraguay', '🇵🇾'], '볼리비아': ['Bolivia', '🇧🇴'],
    '코스타리카': ['Costa Rica', '🇨🇷'], '파나마': ['Panama', '🇵🇦'], '쿠바': ['Cuba', '🇨🇺'],
    '도미니카공화국': ['Dominican Rep.', '🇩🇴'], '영국': ['United Kingdom', '🇬🇧'], '아일랜드': ['Ireland', '🇮🇪'],
    '프랑스': ['France', '🇫🇷'], '코르시카': ['Corsica (France)', '🇫🇷'], '독일': ['Germany', '🇩🇪'],
    '이탈리아': ['Italy', '🇮🇹'], '스페인': ['Spain', '🇪🇸'], '포르투갈': ['Portugal', '🇵🇹'],
    '네덜란드': ['Netherlands', '🇳🇱'], '벨기에': ['Belgium', '🇧🇪'], '룩셈부르크': ['Luxembourg', '🇱🇺'],
    '스위스': ['Switzerland', '🇨🇭'], '오스트리아': ['Austria', '🇦🇹'], '덴마크': ['Denmark', '🇩🇰'],
    '스웨덴': ['Sweden', '🇸🇪'], '노르웨이': ['Norway', '🇳🇴'], '핀란드': ['Finland', '🇫🇮'],
    '아이슬란드': ['Iceland', '🇮🇸'], '폴란드': ['Poland', '🇵🇱'], '체코': ['Czechia', '🇨🇿'],
    '슬로바키아': ['Slovakia', '🇸🇰'], '헝가리': ['Hungary', '🇭🇺'], '루마니아': ['Romania', '🇷🇴'],
    '불가리아': ['Bulgaria', '🇧🇬'], '그리스': ['Greece', '🇬🇷'], '크로아티아': ['Croatia', '🇭🇷'],
    '슬로베니아': ['Slovenia', '🇸🇮'], '세르비아': ['Serbia', '🇷🇸'], '보스니아': ['Bosnia & Herzegovina', '🇧🇦'],
    '북마케도니아': ['North Macedonia', '🇲🇰'], '몬테네그로': ['Montenegro', '🇲🇪'], '알바니아': ['Albania', '🇦🇱'],
    '몰타': ['Malta', '🇲🇹'], '키프로스': ['Cyprus', '🇨🇾'], '우크라이나': ['Ukraine', '🇺🇦'],
    '벨라루스': ['Belarus', '🇧🇾'], '몰도바': ['Moldova', '🇲🇩'], '리투아니아': ['Lithuania', '🇱🇹'],
    '라트비아': ['Latvia', '🇱🇻'], '에스토니아': ['Estonia', '🇪🇪'], '터키': ['Turkey', '🇹🇷'],
    '이스라엘': ['Israel', '🇮🇱'], '레바논': ['Lebanon', '🇱🇧'], '시리아': ['Syria', '🇸🇾'],
    '요르단': ['Jordan', '🇯🇴'], '이라크': ['Iraq', '🇮🇶'], '이란': ['Iran', '🇮🇷'],
    '사우디': ['Saudi Arabia', '🇸🇦'], '아랍에미리트': ['United Arab Emirates', '🇦🇪'], '카타르': ['Qatar', '🇶🇦'],
    '오만': ['Oman', '🇴🇲'], '바레인': ['Bahrain', '🇧🇭'], '쿠웨이트': ['Kuwait', '🇰🇼'],
    '예멘': ['Yemen', '🇾🇪'], '이집트': ['Egypt', '🇪🇬'], '리비아': ['Libya', '🇱🇾'],
    '튀니지': ['Tunisia', '🇹🇳'], '알제리': ['Algeria', '🇩🇿'], '모로코': ['Morocco', '🇲🇦'],
    '수단': ['Sudan', '🇸🇩'], '에티오피아': ['Ethiopia', '🇪🇹'], '케냐': ['Kenya', '🇰🇪'],
    '탄자니아': ['Tanzania', '🇹🇿'], '우간다': ['Uganda', '🇺🇬'], '나이지리아': ['Nigeria', '🇳🇬'],
    '가나': ['Ghana', '🇬🇭'], '세네갈': ['Senegal', '🇸🇳'], '카메룬': ['Cameroon', '🇨🇲'],
    '앙골라': ['Angola', '🇦🇴'], '짐바브웨': ['Zimbabwe', '🇿🇼'], '모잠비크': ['Mozambique', '🇲🇿'],
    '남아프리카': ['South Africa', '🇿🇦'], '나미비아': ['Namibia', '🇳🇦'], '보츠와나': ['Botswana', '🇧🇼'],
    '마다가스카르': ['Madagascar', '🇲🇬'], '모리셔스': ['Mauritius', '🇲🇺'], '레위니옹': ['Reunion', '🇷🇪']
  };

  function ctryName(ko) {
    var c = CTRY[ko];
    if (!c) return ko || '';
    return lang() === 'ko' ? ko : c[0];
  }
  function ctryFlag(ko) {
    var c = CTRY[ko];
    return c ? c[1] : '';
  }

  function kst(ts) { return new Date((Number(ts) + 9 * 3600) * 1000); }
  function fmtTime(ts, day, alwaysDate) {
    var tsn = Number(ts) || 0;
    if (tsn <= 0) return '—';
    var d = kst(tsn);
    var date = d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
    var hm = pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes());
    if (!alwaysDate && day && date === day) return hm;
    return pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate()) + ' ' + hm;
  }

  function mix(a, b, f) {
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }

  /* ── 그리기 ─────────────────────────────────────────────── */
  function paintTabs() {
    var on = state.tab;
    if (el.tToday) {
      el.tToday.classList.toggle('is-on', on === 'today');
      el.tToday.setAttribute('aria-selected', on === 'today' ? 'true' : 'false');
    }
    if (el.tAll) {
      el.tAll.classList.toggle('is-on', on === 'all');
      el.tAll.setAttribute('aria-selected', on === 'all' ? 'true' : 'false');
    }
    if (el.list) el.list.setAttribute('aria-labelledby', on === 'today' ? 'dxs-tab-today' : 'dxs-tab-all');
  }

  function paintUpd(d) {
    if (!el.upd) return;
    var u = String(d.updated || '');
    if (u.length >= 16) u = u.slice(5, 16);   /* '2026-12-22 08:57' → '12-22 08:57' */
    el.upd.textContent = u ? t('dxs.updated').replace('{t}', u) : '';
  }

  function paintList(d) {
    if (!el.list) return;
    var list = state.tab === 'today' ? (d.today || []) : (d.all || []);
    if (!list.length) {
      el.list.innerHTML = '<li class="dxs-empty">' +
        esc(t(state.tab === 'today' ? 'dxs.todayNone' : 'dxs.allNone')) + '</li>';
      return;
    }
    var h = '';
    for (var i = 0; i < list.length && i < 5; i++) {
      var r = list[i] || {};
      var flag = ctryFlag(r.country);
      var km = r.km > 0 ? (r.approx ? '~' : '') + num(r.km) + ' km' : '— km';
      var snr = (r.snr > 0 ? '+' : '') + (Math.round(Number(r.snr)) || 0) + ' dB';
      h += '<li class="dxs-item">' +
        '<span class="dxs-rk">' + (i + 1) + '</span>' +
        '<span class="dxs-call">' + esc(r.call || '—') + '</span>' +
        '<span class="dxs-ctry">' + (flag ? '<span class="dxs-flag" aria-hidden="true">' + flag + '</span> ' : '') + esc(ctryName(r.country)) + '</span>' +
        '<span class="dxs-grid">' + esc(r.grid || '—') + '</span>' +
        '<span class="dxs-km">' + km + '</span>' +
        '<span class="dxs-snr">' + snr + '</span>' +
        '<span class="dxs-t">' + fmtTime(r.ts, d.day, state.tab === 'all') + '</span>' +
        '</li>';
    }
    el.list.innerHTML = h;
  }

  function paintHeat(d) {
    if (!el.heat) return;
    var heat = d.heat || [];
    if (!heat.length) { el.heat.innerHTML = ''; return; }
    var narrow = (window.innerWidth || 0) < 760;
    var h = '<div class="dxs-hrow is-hd" role="row"><span class="dxs-hlab"></span>';
    for (var c = 0; c < 12; c++) h += '<span role="columnheader">' + pad2(c * 2) + '</span>';
    h += '</div>';
    for (var r = 0; r < 6; r++) {
      var row = heat[r] || [];
      var max = 1;
      for (c = 0; c < 12; c++) {
        var mv = Number(row[c]) || 0;
        if (mv > max) max = mv;
      }
      var rlab = t(REG[r]);
      h += '<div class="dxs-hrow" role="row"><span class="dxs-hlab dxs-rg' + r + '" title="' + esc(rlab) + '">' + esc(rlab) + '</span>';
      for (c = 0; c < 12; c++) {
        var v = Math.max(0, Math.round(Number(row[c]) || 0));
        var k = v > 0 ? Math.sqrt(v / max) : 0;
        var bg = '';
        if (v > 0) bg = k <= 0.5 ? mix(DARK, MID, k * 2) : mix(MID, CYAN, (k - 0.5) * 2);
        var txt = '';
        if (v > 0) {
          txt = (narrow && v >= 1000) ? ((v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k') : num(v);
        }
        var tip = t('dxs.cellTip').replace('{r}', rlab).replace('{h}', pad2(c * 2) + '–' + pad2(c * 2 + 2)).replace('{n}', num(v));
        h += '<span class="dxs-cell' + (v > 0 ? (k > 0.58 ? ' is-hot' : '') : ' is-zero') + '" role="cell"' +
          (bg ? ' style="background:' + bg + '"' : '') +
          ' title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + txt + '</span>';
      }
      h += '</div>';
    }
    el.heat.innerHTML = h;
  }

  function paintFoot(d) {
    if (!el.foot) return;
    var bits = [];
    if (d.total_rx) bits.push(t('dxs.footRx').replace('{n}', num(d.total_rx)));
    if (d.total_countries) bits.push(t('dxs.footC').replace('{c}', d.total_countries));
    if (d.last_ts) bits.push(t('dxs.footLast').replace('{t}', fmtTime(d.last_ts, d.day)));
    el.foot.textContent = bits.join(' · ');
  }

  /* 일별 전파 기록 — 최신 7일, 나머지는 '더 보기' 토글 */
  function paintDaily(d) {
    if (!el.daily) return;
    var list = (d && d.daily) || [];
    if (!list.length) {
      el.daily.innerHTML = '<li class="dxd-empty">' + esc(t('dxs.dailyNone')) + '</li>';
      if (el.more) el.more.hidden = true;
      return;
    }
    var show = state.dailyOpen ? list.length : Math.min(list.length, DAILY_DAYS);
    var h = '';
    for (var i = 0; i < show; i++) {
      var r = list[i] || {};
      var day = String(r.day || '');
      var md = day.length === 10 ? day.slice(5) : day;
      var flag = ctryFlag(r.top_country);
      var top = r.top_call ? (esc(r.top_call) + ' · ' +
        (flag ? '<span class="dxd-flag" aria-hidden="true">' + flag + '</span> ' : '') +
        esc(ctryName(r.top_country)) + ' · ' + num(r.top_km) + ' km') : '—';
      var rx, rxTip;
      if (r.day_rx == null) {
        rx = t('dxs.dailyRxCum').replace('{n}', num(r.total_rx)).replace('{c}', r.countries || 0);
        rxTip = '';
      } else {
        rx = t('dxs.dailyRxInc').replace('{n}', num(r.day_rx)).replace('{c}', r.countries || 0);
        rxTip = t('dxs.dailyCumTip').replace('{n}', num(r.total_rx));
      }
      var pi = Number(r.peak_region), ph = Number(r.peak_hour);
      var peak = (pi >= 0 && pi <= 5 && ph >= 0) ?
        ('<span class="dxd-rg dxs-rg' + pi + '">' + esc(t(REG[pi])) + '</span> ' +
          '<span class="dxd-hh">' + esc(t('dxs.dailyHour').replace('{h}', pad2(ph))) + '</span>') : '—';
      h += '<li class="dxd-item">' +
        '<span class="dxd-day">' + esc(md) + '</span>' +
        '<span class="dxd-top">' + top + '</span>' +
        '<span class="dxd-rx"' + (rxTip ? ' title="' + esc(rxTip) + '"' : '') + '>' + esc(rx) + '</span>' +
        '<span class="dxd-peak">' + peak + '</span>' +
        '</li>';
    }
    el.daily.innerHTML = h;
    if (el.more) {
      if (list.length > DAILY_DAYS) {
        el.more.hidden = false;
        el.more.textContent = state.dailyOpen ? t('dxs.dailyLess')
          : t('dxs.dailyMore').replace('{n}', list.length - DAILY_DAYS);
        el.more.setAttribute('aria-expanded', state.dailyOpen ? 'true' : 'false');
      } else {
        el.more.hidden = true;
      }
    }
  }

  function render() {
    paintTabs();
    var d = state.data;
    if (!d) return;
    paintUpd(d);
    if (d.empty || ((!d.today || !d.today.length) && (!d.all || !d.all.length))) {
      if (el.list) el.list.innerHTML = '<li class="dxs-empty">' + esc(t('dxs.empty')) + '</li>';
      if (el.heat) el.heat.innerHTML = '';
      if (el.foot) el.foot.textContent = '';
      paintDaily(d);
      return;
    }
    paintList(d);
    paintHeat(d);
    paintFoot(d);
    paintDaily(d);
  }

  function load() {
    if (!state.data && el.upd) el.upd.textContent = t('dxs.loading');
    fetch(ENDPOINT + '?action=dxstats&t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error('bad');
        state.data = d;
        render();
      })
      .catch(function () {
        if (state.data) return;
        if (el.upd) el.upd.textContent = '';
        if (el.list) el.list.innerHTML = '<li class="dxs-empty">' + esc(t('dxs.error')) + '</li>';
      });
  }

  function wire() {
    [el.tToday, el.tAll].forEach(function (b) {
      if (!b) return;
      b.addEventListener('click', function () {
        var tb = b.getAttribute('data-tab');
        if (!tb || tb === state.tab) return;
        state.tab = tb;
        paintTabs();
        if (state.data) paintList(state.data);
      });
    });
    if (el.more) {
      el.more.addEventListener('click', function () {
        state.dailyOpen = !state.dailyOpen;
        if (state.data) paintDaily(state.data);
      });
    }
  }

  wire();
  paintTabs();
  load();

  window.addEventListener('resize', function () { if (state.data) paintHeat(state.data); });
  document.addEventListener('langchange', render);
  setInterval(load, 300000);
})();
