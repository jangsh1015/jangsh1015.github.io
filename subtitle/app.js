/* 간편 자막기 — 모든 처리는 이 브라우저 안에서만. 영상은 어디로도 올라가지 않습니다. */
(function () {
  'use strict';

  /* ---------------- constants ---------------- */
  var BASE_W = 360;          // design reference width: '글자 크기 28' = 28px on a 360px-wide frame
  var DEFAULT_DUR = 3;       // new subtitle lasts 3 seconds
  var MAX_LONG_EDGE = 1920;  // export resolution cap (long edge)
  var FPS = 30;
  var MIME_ORDER = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm'
  ];
  var STYLE_KEY = 'subtitler.style.v1';

  var PRESETS = {
    outline: { fill: '#ffffff', stroke: '#000000', strokeW: 0.11, shadow: 'rgba(0,0,0,0.65)', shadowBlur: 0.09, shadowY: 0.04 },
    yellow:  { fill: '#ffe81a', stroke: '#141414', strokeW: 0.14, shadow: 'rgba(0,0,0,0.55)', shadowBlur: 0.08, shadowY: 0.035 },
    box:     { fill: '#ffffff', boxColor: 'rgba(0,0,0,0.66)', boxPadX: 0.55, boxPadY: 0.30 },
    cyan:    { fill: '#86f9ff', stroke: '#00303a', strokeW: 0.07, shadow: '#19e3ff', shadowBlur: 0.50, shadowY: 0 }
  };
  var FONTS = {
    gothic:  { family: "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif", weight: 700 },
    bold:    { family: "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif", weight: 900 },
    myungjo: { family: "'AppleMyungjo','Nanum Myeongjo','Noto Serif KR',Batang,serif", weight: 700 },
    mono:    { family: "'D2Coding','Menlo','SFMono-Regular','Courier New',monospace", weight: 700 },
    webfont: { family: "'Black Han Sans','Apple SD Gothic Neo',sans-serif", weight: 400 }
  };
  var POS_BASE = { top: 0.16, mid: 0.50, bot: 0.84 };
  var DEFAULT_STYLE = { preset: 'outline', pos: 'bot', fine: 0, size: 28, font: 'gothic' };

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  // 0.1s 단위로 내림 — 누른 그 순간의 프레임에서 바로 보이도록(올림하면 현재 시각보다 뒤에서 시작함)
  function snap(t) { return Math.floor(Math.max(0, Number(t) || 0) * 10 + 1e-6) / 10; }
  function fmtTime(t) {
    t = Math.max(0, Number(t) || 0);
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  // subtitle timings are shown rounded to the nearest second (0.6s -> 0:01)
  function fmtSec(t) {
    var r = Math.round(Math.max(0, Number(t) || 0));
    var m = Math.floor(r / 60), s = r % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtSize(bytes) {
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }

  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------------- state ---------------- */
  var player = $('player');
  var state = {
    url: null, file: null, dur: 0, vw: 0, vh: 0,
    items: [], nextId: 1,
    style: Object.assign({}, DEFAULT_STYLE),
    exporting: false, finishing: false,
    exp: null, out: null, audio: null,
    previewRaf: 0, exportRaf: 0, lastNowSig: ''
  };

  /* ================= canvas text drawing ================= */
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    var lines = [];
    var paras = String(text).split(/\r?\n/);
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p].replace(/\t/g, ' ');
      var words = para.split(' ');
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width <= maxW || (w === '' && line)) { line = test; continue; }
        if (line) { lines.push(line); line = ''; }
        if (w === '') continue;
        if (ctx.measureText(w).width <= maxW) { line = w; continue; }
        var chars = Array.from(w);
        var cur = '';
        for (var k = 0; k < chars.length; k++) {
          var ch = chars[k];
          if (cur === '' || ctx.measureText(cur + ch).width <= maxW) { cur += ch; }
          else { lines.push(cur); cur = ch; }
        }
        line = cur;
      }
      lines.push(line);
    }
    while (lines.length > 1 && lines[0] === '') lines.shift();
    while (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }

  // Draw one subtitle text block on a W x H context. Position & size scale with W.
  function drawSubtitle(ctx, W, H, text, st) {
    text = String(text == null ? '' : text).replace(/\s+$/, '');
    if (!text.trim()) return;
    var font = FONTS[st.font] || FONTS.gothic;
    var u = W / BASE_W;
    var px = Math.max(9, st.size * u);
    ctx.save();
    ctx.font = font.weight + ' ' + px + 'px ' + font.family;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    var lines = wrapLines(ctx, text, W * 0.88);
    var lineH = px * 1.28;
    var base = (POS_BASE[st.pos] != null) ? POS_BASE[st.pos] : POS_BASE.bot;
    var cy = H * base + H * (st.fine / 100);
    var blockH = lines.length * lineH;
    var minCy = blockH / 2 + H * 0.02;
    var maxCy = H - blockH / 2 - H * 0.02;
    if (maxCy < minCy) maxCy = minCy;
    cy = clamp(cy, minCy, maxCy);
    var y0 = cy - (lines.length - 1) * lineH / 2;

    var preset = PRESETS[st.preset] || PRESETS.outline;
    var x = W / 2, i, yy;
    if (preset.box) {
      var wmax = 0;
      for (i = 0; i < lines.length; i++) wmax = Math.max(wmax, ctx.measureText(lines[i]).width);
      var padX = px * preset.boxPadX, padY = px * preset.boxPadY;
      var bw = Math.min(W * 0.98, wmax + padX * 2);
      var bh = (lines.length - 1) * lineH + px * 1.12 + padY * 2;
      ctx.fillStyle = preset.boxColor;
      roundRectPath(ctx, (W - bw) / 2, cy - bh / 2, bw, bh, px * 0.24);
      ctx.fill();
      ctx.fillStyle = preset.fill;
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = px * 0.06;
      ctx.shadowOffsetY = px * 0.02;
      for (i = 0; i < lines.length; i++) { yy = y0 + i * lineH; ctx.fillText(lines[i], x, yy); }
    } else {
      ctx.shadowColor = preset.shadow || 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = (preset.shadowBlur || 0) * px;
      ctx.shadowOffsetY = (preset.shadowY || 0) * px;
      ctx.lineWidth = Math.max(1, preset.strokeW * px);
      ctx.strokeStyle = preset.stroke || '#000';
      for (i = 0; i < lines.length; i++) { yy = y0 + i * lineH; ctx.strokeText(lines[i], x, yy); }
      if (st.preset === 'cyan') {
        ctx.shadowBlur = px * 0.9;
      } else {
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      }
      ctx.fillStyle = preset.fill;
      for (i = 0; i < lines.length; i++) { yy = y0 + i * lineH; ctx.fillText(lines[i], x, yy); }
    }
    ctx.restore();
  }

  function activeAt(t) {
    var out = [];
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (it.text.trim() && t >= it.start - 0.0001 && t <= it.end + 0.0001) out.push(it);
    }
    return out;
  }

  function renderOverlay(t) {
    var c = $('overlay');
    if (!c.width || !c.height) return;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    var act = activeAt(t);
    for (var i = 0; i < act.length; i++) drawSubtitle(ctx, c.width, c.height, act[i].text, state.style);
  }

  /* ================= player / preview ================= */
  function layoutFrame() {
    if (!state.vw || !state.vh) return;
    var box = $('frameBox');
    var maxW = (box.clientWidth || 340) - 16;
    var maxH = Math.max(240, Math.min(window.innerHeight * 0.46, 440));
    var s = Math.min(maxW / state.vw, maxH / state.vh);
    var fw = Math.max(90, Math.floor(state.vw * s));
    var fh = Math.max(90, Math.floor(state.vh * s));
    var frame = $('frame');
    frame.style.width = fw + 'px';
    frame.style.height = fh + 'px';
    var ps = Math.min(1, 1100 / Math.max(state.vw, state.vh));
    var cw = Math.max(2, Math.round(state.vw * ps));
    var ch = Math.max(2, Math.round(state.vh * ps));
    var c = $('overlay');
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    renderOverlay(player.currentTime || 0);
  }

  function togglePlay() {
    if (!state.url || state.exporting) return;
    if (state.audio && state.audio.ac && state.audio.ac.state === 'suspended') {
      try { state.audio.ac.resume(); } catch (e) {}
    }
    if (player.paused || player.ended) {
      if (player.ended) { try { player.currentTime = 0; } catch (e) {} }
      var pr = player.play();
      if (pr && pr.catch) pr.catch(function () {});
    } else {
      player.pause();
    }
  }

  function setFill(el, centered) {
    var min = parseFloat(el.min) || 0, max = parseFloat(el.max) || 100, v = parseFloat(el.value) || 0;
    var pct = max > min ? ((v - min) / (max - min)) * 100 : 0;
    if (centered) {
      el.style.setProperty('--a', Math.min(50, pct) + '%');
      el.style.setProperty('--b', Math.max(50, pct) + '%');
    } else {
      el.style.setProperty('--p', pct + '%');
    }
  }

  function tick() {
    state.previewRaf = requestAnimationFrame(tick);
    if (!state.url) return;
    if (state.exporting) return;
    var t = player.currentTime || 0;
    if (!player.paused && !player.ended) { var sk = $('seek'); sk.value = t; setFill(sk); }
    setText($('timeNow'), fmtTime(t));
    setText($('curTime'), fmtTime(t));
    renderOverlay(t);
    markNow(t);
  }

  function markNow(t) {
    if (!state.items.length) { state.lastNowSig = ''; return; }
    var ids = {};
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (it.text.trim() && t >= it.start - 0.0001 && t <= it.end + 0.0001) ids[it.id] = 1;
    }
    var sig = Object.keys(ids).join(',');
    if (sig === state.lastNowSig) return;
    state.lastNowSig = sig;
    var kids = $('subList').children;
    for (var k = 0; k < kids.length; k++) kids[k].classList.toggle('now', !!ids[kids[k].dataset.id]);
  }

  /* ================= file loading ================= */
  function resetOutput() {
    hideResult();
    $('progressWrap').hidden = true;
    if (state.out) { try { URL.revokeObjectURL(state.out.url); } catch (e) {} state.out = null; }
  }

  function loadFile(file) {
    if (!file) return;
    if (state.exporting) return;
    if (state.items.length && !window.confirm('새 영상을 불러오면 지금 만든 자막이 모두 지워집니다. 계속할까요?')) {
      $('fileInput').value = '';
      return;
    }
    resetOutput();
    if (state.url) { try { URL.revokeObjectURL(state.url); } catch (e) {} }
    state.file = file;
    state.url = URL.createObjectURL(file);
    state.items = [];
    state.nextId = 1;
    state.dur = 0; state.vw = 0; state.vh = 0;
    state.lastNowSig = '';
    player.pause();
    player.src = state.url;
    try { player.load(); } catch (e) {}
    $('stage').hidden = false;
    $('pickBtn').classList.add('ghost');
    $('pickIc').textContent = '↺';
    $('pickT').textContent = '다른 영상 선택';
    setUnlocked(false);
    renderList();
  }

  function onMeta() {
    var p = player;
    state.dur = isFinite(p.duration) ? p.duration : 0;
    state.vw = p.videoWidth || 0;
    state.vh = p.videoHeight || 0;
    $('fileInput').value = '';
    if (!state.vw || !state.vh || !state.dur) {
      toast('이 영상 파일을 읽지 못했어요. 다른 영상을 골라 주세요.');
      return;
    }
    var sk = $('seek');
    sk.min = 0; sk.max = state.dur; sk.step = 0.01; sk.value = 0;
    setFill(sk);
    $('timeNow').textContent = '0:00';
    $('timeDur').textContent = fmtTime(state.dur);
    try { p.currentTime = 0.001; } catch (e) {}
    layoutFrame();
    setUnlocked(true);
    updateExportEnabled();
    renderOverlay(0);
  }

  function setUnlocked(ready) {
    $('step2').classList.toggle('locked', !ready);
    $('step3').classList.toggle('locked', !ready);
  }

  /* ================= subtitle list ================= */
  function makeChip(cls, label, time) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tchip ' + cls;
    var s = document.createElement('small');
    s.textContent = label;
    var v = document.createElement('span');
    v.className = 'tv';
    v.textContent = fmtSec(time);
    b.appendChild(s);
    b.appendChild(v);
    return b;
  }

  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.max(48, Math.min(190, ta.scrollHeight + 2)) + 'px';
  }

  function renderList() {
    var ul = $('subList');
    ul.innerHTML = '';
    state.items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'subcard';
      li.dataset.id = String(it.id);
      var top = document.createElement('div');
      top.className = 'top';
      var idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);
      var bS = makeChip('start', '시작', it.start);
      var tilde = document.createElement('span');
      tilde.className = 'tilde';
      tilde.textContent = '~';
      var bE = makeChip('end', '끝', it.end);
      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.setAttribute('aria-label', '이 자막 삭제');
      del.textContent = '✕';
      top.appendChild(idx); top.appendChild(bS); top.appendChild(tilde); top.appendChild(bE); top.appendChild(del);
      var ta = document.createElement('textarea');
      ta.className = 'subedit';
      ta.rows = 1;
      ta.value = it.text;
      ta.placeholder = '자막 글자';
      ta.setAttribute('aria-label', '자막 글자');
      ta.setAttribute('enterkeyhint', 'enter');
      li.appendChild(top);
      li.appendChild(ta);
      ul.appendChild(li);
    });
    state.lastNowSig = '';
    $('emptyList').hidden = state.items.length > 0;
    var tas = ul.querySelectorAll('.subedit');
    for (var i = 0; i < tas.length; i++) autoGrow(tas[i]);
    markNow(player.currentTime || 0);
    updateExportEnabled();
  }

  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (String(state.items[i].id) === String(id)) return state.items[i];
    return null;
  }

  function updateCardTimes(it) {
    var li = $('subList').querySelector('[data-id="' + it.id + '"]');
    if (!li) return;
    var s = li.querySelector('.tchip.start .tv'), e = li.querySelector('.tchip.end .tv');
    if (s) s.textContent = fmtSec(it.start);
    if (e) e.textContent = fmtSec(it.end);
  }

  function addSubtitle() {
    if (!state.url || !state.dur) return;
    var inp = $('subText');
    var text = inp.value.trim();
    if (!text) { toast('자막 글자를 먼저 입력하세요.'); inp.focus(); return; }
    var t = snap(player.currentTime || 0);
    var start = clamp(t, 0, Math.max(0, state.dur - 0.2));
    var end = Math.min(state.dur, start + DEFAULT_DUR);
    if (end - start < 0.2) { start = Math.max(0, state.dur - 0.2); end = state.dur; }
    start = snap(start); end = snap(end);
    state.items.push({ id: state.nextId++, text: text, start: start, end: end });
    inp.value = '';
    renderList();
    renderOverlay(player.currentTime || 0);
    var last = $('subList').lastElementChild;
    if (last && last.scrollIntoView) { try { last.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
    toast('자막 추가 · ' + fmtSec(start) + ' ~ ' + fmtSec(end) + ' (3초)');
  }

  function setTime(id, which) {
    var it = findItem(id);
    if (!it) return;
    var t = snap(player.currentTime || 0);
    if (which === 'start') {
      it.start = clamp(t, 0, Math.max(0, state.dur - 0.1));
      if (it.end <= it.start) it.end = snap(Math.min(state.dur, it.start + DEFAULT_DUR));
      if (it.end <= it.start) it.start = Math.max(0, snap(it.end - 0.5));
    } else {
      it.end = clamp(t, 0.05, state.dur);
      if (it.end <= it.start) it.start = Math.max(0, snap(it.end - 0.5));
    }
    updateCardTimes(it);
    renderOverlay(player.currentTime || 0);
    markNow(player.currentTime || 0);
    toast((which === 'start' ? '시작' : '끝') + ' → ' + fmtSec(which === 'start' ? it.start : it.end));
  }

  function removeItem(id) {
    state.items = state.items.filter(function (it) { return String(it.id) !== String(id); });
    renderList();
    renderOverlay(player.currentTime || 0);
  }

  function updateExportEnabled() {
    var n = 0;
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (it.text.trim() && it.end > it.start) n++;
    }
    var ready = !!(state.url && state.dur > 0);
    $('exportBtn').disabled = !(ready && n > 0) || state.exporting;
  }

  /* ================= style controls ================= */
  function saveStyle() {
    try { localStorage.setItem(STYLE_KEY, JSON.stringify(state.style)); } catch (e) {}
  }
  function loadStyle() {
    try {
      var raw = localStorage.getItem(STYLE_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      var st = Object.assign({}, DEFAULT_STYLE);
      if (PRESETS[o.preset]) st.preset = o.preset;
      if (POS_BASE[o.pos] != null) st.pos = o.pos;
      if (FONTS[o.font]) st.font = o.font;
      if (isFinite(o.fine)) st.fine = clamp(Math.round(o.fine), -15, 15);
      if (isFinite(o.size)) st.size = clamp(Math.round(o.size), 16, 56);
      state.style = st;
    } catch (e) {}
  }
  function applyStyleToUI() {
    var st = state.style;
    var sOpts = $('styleGrid').querySelectorAll('.style-opt');
    for (var i = 0; i < sOpts.length; i++) sOpts[i].classList.toggle('sel', sOpts[i].dataset.style === st.preset);
    var pOpts = $('posSeg').querySelectorAll('button');
    for (var j = 0; j < pOpts.length; j++) pOpts[j].classList.toggle('sel', pOpts[j].dataset.pos === st.pos);
    var fine = $('fine'); fine.value = st.fine; $('fineOut').textContent = (st.fine > 0 ? '+' : '') + st.fine; setFill(fine, true);
    var size = $('size'); size.value = st.size; $('sizeOut').textContent = String(st.size); setFill(size);
    $('fontSel').value = st.font;
  }
  function ensureWebfont() {
    if (!document.fonts || !document.fonts.load) return;
    try { document.fonts.load('40px "Black Han Sans"', '가나다 ABC').then(function () { renderOverlay(player.currentTime || 0); }).catch(function () {}); } catch (e) {}
  }
  function afterStyleChange() {
    saveStyle();
    renderOverlay(player.currentTime || 0);
  }

  /* ================= export ================= */
  function hasCapture() {
    return typeof HTMLCanvasElement !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function';
  }
  function supportedMimes() {
    if (typeof MediaRecorder === 'undefined') return [];
    var out = [];
    for (var i = 0; i < MIME_ORDER.length; i++) {
      try { if (MediaRecorder.isTypeSupported(MIME_ORDER[i])) out.push(MIME_ORDER[i]); } catch (e) {}
    }
    return out;
  }

  // Route the preview player's audio into a Web Audio graph once; returns destination audio track.
  function ensureAudio() {
    if (state.audio) return state.audio.track;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { state.audio = { ac: null, track: null }; return null; }
    try {
      var ac = new AC();
      var src = ac.createMediaElementSource(player);
      var dest = ac.createMediaStreamDestination();
      src.connect(dest);
      src.connect(ac.destination);
      var track = dest.stream.getAudioTracks()[0] || null;
      state.audio = { ac: ac, src: src, dest: dest, track: track };
      return track;
    } catch (e) {
      state.audio = { ac: null, track: null, failed: true };
      return null;
    }
  }

  function drawExportFrame(t) {
    var e = state.exp;
    if (!e) return;
    var ctx = e.ctx;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, e.W, e.H);
    var p = player;
    if (p.readyState >= 2 && !(p.seeking && (p.currentTime || 0) < 0.05)) {
      try { ctx.drawImage(p, 0, 0, e.W, e.H); } catch (err) {}
    }
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (it.text.trim() && t >= it.start - 0.0001 && t <= it.end + 0.0001) drawSubtitle(ctx, e.W, e.H, it.text, state.style);
    }
  }

  function setProgress(pct, label) {
    pct = clamp(Math.round(pct), 0, 100);
    $('barFill').style.width = pct + '%';
    $('progPct').textContent = pct + '%';
    if (label != null) $('progText').textContent = label;
  }

  function makeName(ext) {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return '자막_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()) + '.' + ext;
  }

  function exportVideo() {
    if (state.exporting || !state.url || !state.dur) return;
    if (typeof MediaRecorder === 'undefined' || !hasCapture()) {
      toast('이 사파리 버전에서는 영상 저장 기능을 쓸 수 없어요.');
      return;
    }
    var mimes = supportedMimes();
    if (!mimes.length) { toast('이 브라우저는 영상 저장 형식을 지원하지 않아요.'); return; }
    var hasSub = false;
    for (var i = 0; i < state.items.length; i++) {
      var it = state.items[i];
      if (it.text.trim() && it.end > it.start) { hasSub = true; break; }
    }
    if (!hasSub) { toast('먼저 자막을 하나 이상 추가해 주세요.'); return; }

    state.exporting = true;
    state.finishing = false;
    document.body.classList.add('exporting');
    hideResult();
    $('exportBtn').disabled = true;
    $('progressWrap').hidden = false;
    setProgress(0, '준비 중…');
    try { $('progressWrap').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}

    var p = player;
    p.pause();

    // output canvas
    var k = Math.min(1, MAX_LONG_EDGE / Math.max(state.vw, state.vh));
    var W = Math.max(2, Math.round(state.vw * k / 2) * 2);
    var H = Math.max(2, Math.round(state.vh * k / 2) * 2);
    var canvas = $('exportCanvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { alpha: false });
    state.exp = { ctx: ctx, W: W, H: H, rec: null, chunks: [], mime: null, error: null };

    // audio (created synchronously inside the tap, so iOS lets it start)
    var track = null;
    try { track = ensureAudio(); } catch (e) { track = null; }
    if (state.audio && state.audio.ac && state.audio.ac.state === 'suspended') {
      try { state.audio.ac.resume(); } catch (e) {}
    }

    var stream = canvas.captureStream(FPS);
    if (track) { try { stream.addTrack(track); } catch (e) {} }

    var rec = null, usedMime = null;
    var bitrate = Math.round(Math.min(12000000, Math.max(2500000, W * H * FPS * 0.13)));
    for (var a = 0; a < mimes.length && !rec; a++) {
      try { rec = new MediaRecorder(stream, { mimeType: mimes[a], videoBitsPerSecond: bitrate, audioBitsPerSecond: 128000 }); usedMime = mimes[a]; }
      catch (e) { rec = null; }
    }
    for (var b = 0; b < mimes.length && !rec; b++) {
      try { rec = new MediaRecorder(stream, { mimeType: mimes[b] }); usedMime = mimes[b]; }
      catch (e) { rec = null; }
    }
    if (!rec) { failExport('녹화기를 시작하지 못했어요.'); return; }
    state.exp.rec = rec;
    state.exp.mime = usedMime;

    rec.ondataavailable = function (e) { if (e.data && e.data.size) state.exp && state.exp.chunks.push(e.data); };
    rec.onerror = function (e) { if (state.exp) state.exp.error = (e && e.error) || new Error('record error'); };
    rec.onstop = function () { finalizeExport(); };

    drawExportFrame(0);
    try { rec.start(500); } catch (e) { failExport('녹화를 시작하지 못했어요.'); return; }

    try { p.currentTime = 0; } catch (e) {}
    var pp = null;
    try { pp = p.play(); } catch (e) {}
    if (pp && pp.then) {
      pp.then(function () {}, function () { if (state.exporting) failExport('영상을 재생하지 못했어요. 화면을 한 번 누른 뒤 다시 시도해 주세요.'); });
    }
    startExportLoop();
  }

  function startExportLoop() {
    cancelAnimationFrame(state.exportRaf);
    var t0 = performance.now();
    var dur = state.dur;
    function step() {
      if (!state.exporting || state.finishing) return;
      var exp = state.exp;
      if (!exp) return;
      if (exp.error) { failExport('녹화 중 문제가 생겼어요.'); return; }
      var p = player;
      var t = Math.min(p.currentTime || 0, dur);
      drawExportFrame(t);
      setProgress(Math.min(99, Math.round(t / dur * 100)), '저장 중… 화면을 끄지 마세요');
      if (p.ended || t >= dur - 0.03) { finishExport(); return; }
      if (performance.now() - t0 > (dur + 25) * 1000) { failExport('시간이 너무 오래 걸려 멈췄어요.'); return; }
      state.exportRaf = requestAnimationFrame(step);
    }
    state.exportRaf = requestAnimationFrame(step);
  }

  function finishExport() {
    if (!state.exporting || state.finishing) return;
    state.finishing = true;
    cancelAnimationFrame(state.exportRaf);
    drawExportFrame(state.dur);
    setProgress(100, '마무리 중…');
    setTimeout(function () {
      var e = state.exp;
      if (!state.exporting) return;
      if (e && e.rec && e.rec.state !== 'inactive') {
        try { e.rec.stop(); } catch (err) { finalizeExport(); }
      } else {
        finalizeExport();
      }
    }, 220);
  }

  function finalizeExport() {
    if (!state.exporting) return;
    var e = state.exp;
    var chunks = e ? e.chunks : [];
    var mime = e ? e.mime : '';
    state.exp = null;
    state.exporting = false;
    state.finishing = false;
    document.body.classList.remove('exporting');
    try { player.pause(); } catch (e2) {}
    try { player.currentTime = 0; } catch (e3) {}
    $('progressWrap').hidden = true;
    updateExportEnabled();
    if (!chunks.length) { toast('저장된 영상이 비어 있어요. 다시 시도해 주세요.'); return; }
    var base = String(mime || 'video/mp4').split(';')[0].trim();
    var ext = base.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    var blob = new Blob(chunks, { type: base });
    if (state.out) { try { URL.revokeObjectURL(state.out.url); } catch (e4) {} }
    state.out = { blob: blob, name: makeName(ext), mime: base, url: URL.createObjectURL(blob), ext: ext, file: null };
    showResult();
  }

  function failExport(msg) {
    cancelAnimationFrame(state.exportRaf);
    var e = state.exp;
    state.exp = null;
    state.exporting = false;
    state.finishing = false;
    if (e && e.rec) { try { if (e.rec.state !== 'inactive') e.rec.stop(); } catch (err) {} }
    try { player.pause(); } catch (err2) {}
    document.body.classList.remove('exporting');
    $('progressWrap').hidden = true;
    updateExportEnabled();
    toast(msg || '저장에 실패했어요. 다시 시도해 주세요.');
  }

  function hideResult() {
    $('result').hidden = true;
    var rv = $('resultVideo');
    try { rv.pause(); } catch (e) {}
    rv.removeAttribute('src');
    try { rv.load(); } catch (e2) {}
    $('shareHint').textContent = '';
  }

  function showResult() {
    var o = state.out;
    if (!o) return;
    $('result').hidden = false;
    $('resultVideo').src = o.url;
    $('fileInfo').textContent = o.ext.toUpperCase() + ' · ' + fmtSize(o.blob.size) + ' · ' + fmtTime(state.dur);
    var file = null;
    try { file = new File([o.blob], o.name, { type: o.mime }); } catch (e) { file = null; }
    o.file = file;
    var canShare = false;
    if (file && navigator.share && navigator.canShare) {
      try { canShare = !!navigator.canShare({ files: [file] }); } catch (e2) { canShare = false; }
    }
    var shareBtn = $('shareBtn'), dl = $('downloadBtn');
    if (canShare) {
      shareBtn.hidden = false;
      shareBtn.className = 'btn big primary';
      shareBtn.textContent = '📤 공유 · 사진 앱에 저장';
      dl.className = 'btn big secondary';
      dl.textContent = '⬇︎ 파일로 저장';
      $('shareHint').textContent = '‘공유’를 누르고 메뉴에서 ‘비디오 저장’을 고르면 사진 앱에 들어갑니다.';
    } else {
      shareBtn.hidden = true;
      dl.className = 'btn big primary';
      dl.textContent = '⬇︎ 기기에 저장';
      $('shareHint').textContent = '누르면 영상 파일이 저장됩니다. 사진 앱에 넣으려면 저장한 파일을 사진 앱에서 열거나, 사파리의 공유 메뉴에서 ‘비디오 저장’을 고르세요.';
    }
    dl.href = o.url;
    dl.download = o.name;
    try { $('result').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e3) {}
  }

  function shareOut() {
    var o = state.out;
    if (!o || !o.file || !navigator.share) return;
    try {
      var pr = navigator.share({ files: [o.file], title: o.name });
      if (pr && pr.catch) pr.catch(function (err) {
        if (err && err.name === 'AbortError') return;
        toast('공유 창을 열지 못했어요. ‘파일로 저장’을 눌러 주세요.');
      });
    } catch (e) {
      toast('공유 창을 열지 못했어요. ‘파일로 저장’을 눌러 주세요.');
    }
  }

  /* ================= wiring ================= */
  function bind() {
    $('fileInput').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (f) loadFile(f);
    });

    player.addEventListener('loadedmetadata', onMeta);
    player.addEventListener('play', function () {
      if (state.audio && state.audio.ac && state.audio.ac.state === 'suspended') {
        try { state.audio.ac.resume(); } catch (e) {}
      }
      $('playBtn').textContent = '❚❚';
      $('playBtn').setAttribute('aria-label', '일시정지');
    });
    player.addEventListener('pause', function () {
      $('playBtn').textContent = '▶';
      $('playBtn').setAttribute('aria-label', '재생');
    });
    player.addEventListener('ended', function () {
      if (state.exporting && !state.finishing) finishExport();
    });
    player.addEventListener('seeked', function () {
      if (!state.exporting) renderOverlay(player.currentTime || 0);
    });

    $('playBtn').addEventListener('click', function (e) { e.stopPropagation(); togglePlay(); });
    $('frame').addEventListener('click', togglePlay);

    $('seek').addEventListener('input', function () {
      if (state.exporting) return;
      var t = parseFloat(this.value) || 0;
      try { player.currentTime = t; } catch (e) {}
      setText($('timeNow'), fmtTime(t));
      setText($('curTime'), fmtTime(t));
      setFill(this);
      renderOverlay(t);
      markNow(t);
    });

    $('addBtn').addEventListener('click', addSubtitle);
    $('subText').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addSubtitle(); }
    });

    $('subList').addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.tchip') : null;
      var card = e.target.closest ? e.target.closest('.subcard') : null;
      if (!card) return;
      var id = card.dataset.id;
      if (chip) {
        if (chip.classList.contains('start')) setTime(id, 'start');
        else if (chip.classList.contains('end')) setTime(id, 'end');
        return;
      }
      if (e.target.closest && e.target.closest('.del')) removeItem(id);
    });
    $('subList').addEventListener('input', function (e) {
      if (!e.target.classList || !e.target.classList.contains('subedit')) return;
      var card = e.target.closest('.subcard');
      if (!card) return;
      var it = findItem(card.dataset.id);
      if (!it) return;
      it.text = e.target.value;
      autoGrow(e.target);
      renderOverlay(player.currentTime || 0);
      updateExportEnabled();
    });

    $('styleGrid').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.style-opt') : null;
      if (!b) return;
      state.style.preset = b.dataset.style;
      var opts = this.querySelectorAll('.style-opt');
      for (var i = 0; i < opts.length; i++) opts[i].classList.toggle('sel', opts[i] === b);
      afterStyleChange();
    });
    $('posSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b || !b.dataset.pos) return;
      state.style.pos = b.dataset.pos;
      var opts = this.querySelectorAll('button');
      for (var i = 0; i < opts.length; i++) opts[i].classList.toggle('sel', opts[i] === b);
      afterStyleChange();
    });
    $('fine').addEventListener('input', function () {
      state.style.fine = parseInt(this.value, 10) || 0;
      $('fineOut').textContent = (state.style.fine > 0 ? '+' : '') + state.style.fine;
      setFill(this, true);
      afterStyleChange();
    });
    $('size').addEventListener('input', function () {
      state.style.size = parseInt(this.value, 10) || 28;
      $('sizeOut').textContent = String(state.style.size);
      setFill(this);
      afterStyleChange();
    });
    $('fontSel').addEventListener('change', function () {
      state.style.font = FONTS[this.value] ? this.value : 'gothic';
      afterStyleChange();
      ensureWebfont();
    });

    $('exportBtn').addEventListener('click', exportVideo);
    $('shareBtn').addEventListener('click', shareOut);

    window.addEventListener('resize', layoutFrame);
    window.addEventListener('orientationchange', function () { setTimeout(layoutFrame, 250); });
  }

  function init() {
    loadStyle();
    applyStyleToUI();
    bind();
    ensureWebfont();
    updateExportEnabled();
    state.previewRaf = requestAnimationFrame(tick);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
