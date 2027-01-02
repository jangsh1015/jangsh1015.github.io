/* 간편 자막기 — 모든 처리는 이 브라우저 안에서만. 영상은 어디로도 올라가지 않습니다. */
(function () {
  'use strict';

  /* ---------------- constants ---------------- */
  var BASE_W = 360;          // design reference width: '글자 크기 28' = 28px on a 360px-wide frame
  var DEFAULT_DUR = 3;       // new subtitle lasts 3 seconds
  var MAX_LONG_EDGE = 1920;  // export resolution cap (long edge)
  var FPS = 30;
  var META_TIMEOUT = 12000;  // 영상 정보(가로·세로·길이)를 기다리는 최대 시간(ms)
  var PICK_LABEL = '사진 앱에서 영상 고르기';
  var MIME_ORDER = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm'
  ];
  var STYLE_KEY = 'subtitler.style.v1';
  var AUDIO_BPS = 128000;              // MediaRecorder 오디오 비트레이트
  var AUDIO_DECODE_MAX_DUR = 120;      // 이보다 긴 영상은 통째로 풀지 않고 <video> 소리를 Web Audio로 직접 끌어온다 (메모리 절약)
  var AUDIO_DECODE_MAX_BYTES = 700 * 1024 * 1024;
  var AUDIO_DIRECT_MAX_BYTES = 120 * 1024 * 1024;  // 이보다 큰 파일은 통째로 읽지 않고 소리 트랙만 뽑아서 푼다
  var AUDIO_SILENT_PEAK = 0.0005;      // 파형이 이보다 작으면 무음으로 본다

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
    bytes = Number(bytes) || 0;
    if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    if (bytes >= 1024) return Math.round(bytes / 1024) + ' KB';
    return Math.max(0, Math.round(bytes)) + ' B';
  }
  function extOf(name) {
    var m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
    return m ? m[1].toLowerCase() : '';
  }
  // 파일 형식 정보(file.type)가 비어 있을 때 파일 이름으로 영상 MIME을 짐작한다
  function mimeFromName(name) {
    var e = extOf(name);
    if (e === 'mov' || e === 'qt') return 'video/quicktime';
    if (e === 'm4v') return 'video/x-m4v';
    if (e === 'webm') return 'video/webm';
    if (e === '3gp' || e === '3g2') return 'video/3gpp';
    if (e === 'mkv') return 'video/x-matroska';
    if (e === 'avi') return 'video/x-msvideo';
    return 'video/mp4';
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
  var metaTimer = 0;
  var state = {
    url: null, file: null, dur: 0, vw: 0, vh: 0,
    items: [], nextId: 1,
    style: Object.assign({}, DEFAULT_STYLE),
    exporting: false, finishing: false,
    loadToken: 0, loading: false, metaOk: false, durFix: false,
    exp: null, out: null, audio: null,
    audioBuf: null, audioBufState: '', audioBufDur: 0, audioPeak: 0, audioFirst: -1,
    audioDiag: null,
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
    if (state.audio) warmAudio();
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

  var CLOUD_HINT = 'iCloud에만 있는 영상이면 사진 앱에서 그 영상을 한 번 열어 원본을 내려받은 뒤 다시 골라 주세요.';
  var META_ERR_WHY = {
    empty: '고른 파일이 0바이트라서 열 수 없어요. 파일이 아직 내려받아지지 않았을 수 있어요.',
    timeout: META_TIMEOUT / 1000 + '초가 지나도 영상 정보를 읽지 못했어요. iCloud에서 원본을 내려받는 중이거나 파일이 너무 클 수 있어요.',
    nodims: '영상의 가로·세로 크기를 읽지 못했어요. 파일이 손상됐거나 영상이 아닌 파일일 수 있어요.',
    nodur: '영상의 길이를 읽지 못했어요. 사파리가 이 파일 형식을 끝까지 알아보지 못한 경우예요.'
  };
  var ERR_CODE = {
    1: { name: '중단됨', why: '불러오기가 중단됐어요. 같은 영상을 한 번 더 골라 주세요.', hint: '' },
    2: { name: '읽기 실패', why: '파일을 읽는 중에 끊겼어요.', hint: '' },
    3: { name: '해독 실패', why: '영상 데이터를 풀어내지 못했어요. 파일이 손상됐거나 해상도·용량이 이 기기에 너무 클 수 있어요.', hint: '' },
    4: { name: '지원하지 않는 형식', why: '이 영상의 형식·코덱을 사파리가 열 수 없어요. 사파리가 지원하지 않는 코덱(예: ProRes)이거나 파일이 손상된 경우예요.', hint: '사진 앱에서 영상을 ‘복제’해 다시 저장한 파일이나 다른 영상으로 한 번 시험해 보세요.' }
  };
  var ERR_STEP = { empty: '파일 확인', timeout: '응답 없음 ' + (META_TIMEOUT / 1000) + '초', nodims: '크기 정보', nodur: '길이 정보', error: '영상 오류' };

  function clearMetaTimer() {
    if (metaTimer) { clearTimeout(metaTimer); metaTimer = 0; }
  }

  function showLoadError(why, hint, detail) {
    $('leWhy').textContent = why;
    $('leHint').textContent = hint || '';
    $('leHint').hidden = !hint;
    $('leDetail').textContent = detail || '';
    $('leDetail').hidden = !detail;
    $('loadErr').hidden = false;
  }
  function hideLoadError() { $('loadErr').hidden = true; }

  function resetPick() {
    $('pickBtn').classList.remove('ghost');
    $('pickIc').textContent = '📹';
    $('pickT').textContent = PICK_LABEL;
  }

  // 영상을 불러오지 못했을 때: 왜 안 됐는지(파일명·형식·크기·오류 코드·단계)를 화면에 남긴다
  function failLoad(kind, err, token) {
    if (token != null && token !== state.loadToken) return;
    if (state.metaOk) return;
    clearMetaTimer();
    resetAudioBuf();
    var f = state.file;
    var code = (err && typeof err.code === 'number') ? err.code : 0;
    var why, hint = '';
    if (kind === 'error') {
      var m = ERR_CODE[code] || { why: '영상을 읽는 중에 알 수 없는 문제가 생겼어요.', hint: '' };
      why = m.why; hint = m.hint || '';
    } else {
      why = META_ERR_WHY[kind] || META_ERR_WHY.nodur;
    }
    if (kind !== 'empty') hint = hint ? (hint + ' ' + CLOUD_HINT) : CLOUD_HINT;

    var detail = '';
    if (f) {
      var ext = extOf(f.name);
      detail = '파일 ' + (f.name || '(이름 없음)') + ' · ' + (ext ? '.' + ext : '확장자 없음') + ' · ' + (f.type || '형식 정보 없음') + ' · ' + fmtSize(f.size || 0);
    }
    if (code) detail += ' · 오류 ' + code + (ERR_CODE[code] ? ' ' + ERR_CODE[code].name : '');
    detail += ' · 단계: ' + (ERR_STEP[kind] || kind);

    state.loading = false;
    state.metaOk = false;
    state.durFix = false;
    state.dur = 0; state.vw = 0; state.vh = 0;
    state.items = []; state.nextId = 1; state.lastNowSig = '';
    $('loadingNote').hidden = true;
    $('stage').hidden = true;
    if (state.url) { try { URL.revokeObjectURL(state.url); } catch (e1) {} state.url = null; }
    state.file = null;
    try { player.pause(); } catch (e2) {}
    try { player.removeAttribute('src'); player.load(); } catch (e3) {}
    setUnlocked(false);
    renderList();
    resetPick();
    showLoadError(why, hint, detail);
    toast('영상을 불러오지 못했어요');
  }

  function loadFile(file) {
    if (!file) return;
    if (state.exporting) return;
    if (state.items.length && !window.confirm('새 영상을 불러오면 지금 만든 자막이 모두 지워집니다. 계속할까요?')) {
      return;
    }
    resetOutput();
    hideLoadError();
    clearMetaTimer();
    resetAudioBuf();
    if (state.url) { try { URL.revokeObjectURL(state.url); } catch (e) {} state.url = null; }
    var token = ++state.loadToken;
    state.metaOk = false;
    state.loading = true;
    state.durFix = false;
    state.file = file;
    state.items = [];
    state.nextId = 1;
    state.dur = 0; state.vw = 0; state.vh = 0;
    state.lastNowSig = '';

    // <video>가 화면에 보이는 상태에서 소스를 준다 (숨김 상태에서 load()하면 iOS가 메타데이터를 미루는 경우가 있음)
    $('stage').hidden = false;
    $('loadingNote').hidden = false;
    $('pickBtn').classList.add('ghost');
    $('pickIc').textContent = '↺';
    $('pickT').textContent = '다른 영상 선택';
    setUnlocked(false);
    renderList();

    if (!file.size) { failLoad('empty', null, token); return; }

    // 형식 정보가 비어 있으면 사파리(AVFoundation)가 코덱을 알아보지 못해 '지원하지 않는 형식'으로 거절하므로 영상 MIME을 붙여 준다
    var ftype = String(file.type || '').toLowerCase();
    var blob = file;
    if (ftype.indexOf('video/') !== 0) blob = new Blob([file], { type: mimeFromName(file.name) });
    state.url = URL.createObjectURL(blob);

    try { player.pause(); } catch (e) {}
    player.playsInline = true;
    // iOS Safari는 blob URL에 preload="auto"를 주면 첫 프레임 데이터를 읽지 않는다 — metadata로 두고 loadedmetadata 뒤 0.001초로 seek 해야 첫 화면이 뜬다
    player.preload = 'metadata';
    player.src = state.url;
    try { player.load(); } catch (e) {}

    metaTimer = setTimeout(function () {
      if (token !== state.loadToken || state.metaOk) return;
      failLoad(player.error ? 'error' : 'timeout', player.error || null, token);
    }, META_TIMEOUT);
  }

  function onMeta() {
    var p = player;
    if (state.metaOk || !state.url) return;
    var tok = state.loadToken;
    state.vw = p.videoWidth || 0;
    state.vh = p.videoHeight || 0;
    var d = p.duration;
    if (isFinite(d) && d > 0) { applyMeta(d, tok); return; }

    // 사파리·크롬 모두 녹화(MediaRecorder)로 만든 영상은 길이가 Infinity/NaN으로 나온다 — 끝 너머로 한 번 seek하면 전체 길이가 채워진다
    state.durFix = true;
    var settled = false;
    var cleanup = function () {
      p.removeEventListener('durationchange', onDur);
      p.removeEventListener('timeupdate', onDur);
      p.removeEventListener('seeked', onDur);
    };
    var onDur = function () {
      if (settled || tok !== state.loadToken) return;
      var d2 = p.duration;
      if (!isFinite(d2) || d2 <= 0) return;
      settled = true;
      cleanup();
      if (tok === state.loadToken) state.durFix = false;
      applyMeta(d2, tok);
    };
    p.addEventListener('durationchange', onDur);
    p.addEventListener('timeupdate', onDur);
    p.addEventListener('seeked', onDur);
    try { p.currentTime = 1e7; } catch (e) {
      settled = true; cleanup();
      if (tok === state.loadToken) state.durFix = false;
      failLoad('nodur', null, tok); return;
    }
    setTimeout(function () {
      if (settled || state.metaOk || tok !== state.loadToken) return;
      settled = true;
      cleanup();
      state.durFix = false;
      failLoad('nodur', null, tok);
    }, 2500);
  }

  function applyMeta(d, tok) {
    var p = player;
    if (tok != null && tok !== state.loadToken) return;
    if (state.metaOk || !state.url) return;
    state.vw = state.vw || p.videoWidth || 0;
    state.vh = state.vh || p.videoHeight || 0;
    if (!state.vw || !state.vh) { failLoad('nodims', null, state.loadToken); return; }
    if (!isFinite(d) || !(d > 0)) { failLoad('nodur', null, state.loadToken); return; }
    state.dur = d;
    state.metaOk = true;
    state.loading = false;
    clearMetaTimer();
    $('loadingNote').hidden = true;
    var sk = $('seek');
    sk.min = 0; sk.max = d; sk.step = 0.01; sk.value = 0;
    setFill(sk);
    $('timeNow').textContent = '0:00';
    $('timeDur').textContent = fmtTime(d);
    try { p.currentTime = 0.001; } catch (e) {}
    layoutFrame();
    setUnlocked(true);
    updateExportEnabled();
    renderOverlay(0);
    // 소리 트랙을 미리 풀어 둔다 — 내보내기에서 <video>를 거치지 않고 이 소리를 바로 녹음하기 위해
    prepareAudioBuffer(state.file, state.loadToken);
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

  // [🕒 지금 날짜·시각] — 입력칸 맨 앞에 'YYYY-MM-DD HH:MM '을 넣고 커서를 맨 뒤로 보낸다 (이미 붙어 있으면 또 넣지 않음)
  function stampNow() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    var stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ' ';
    var inp = $('subText');
    var v = inp.value;
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v)) inp.value = stamp + v;
    try { inp.focus(); } catch (e) {}
    try { var n = inp.value.length; inp.setSelectionRange(n, n); } catch (e2) {}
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

  /* ================= audio ================= */
  // iOS Safari 메모:
  //  · Web Audio의 기본 오디오 세션(ambient)은 무음(링거) 스위치에 막힌다 → 저장하는 동안 'playback'으로 올린다.
  //  · AudioContext.resume()은 사용자 제스처(save 버튼의 pointerdown/touchstart/click) 콜스택 안에서 동기로 불러야 한다.
  //    await 뒤에서 부르면 iOS는 suspended로 남겨 두고, 그 상태의 MediaRecorder에는 무음이 들어간다.
  //  · <video> → MediaElementAudioSourceNode는 iOS에서 무음이 되는 사례가 있어(플레이백 탭·세션 상태),
  //    영상을 불러올 때 소리 트랙을 미리 decodeAudioData로 풀어 두고 AudioBufferSourceNode로 바로 녹음한다.
  //    풀지 못한 영상(길거나 디코딩 실패)만 <video> 오디오를 Web Audio로 연결하는 예전 방식을 쓴다.
  function audioCtor() { return window.AudioContext || window.webkitAudioContext; }

  function setAudioSessionPlayback(on) {
    try {
      var s = navigator.audioSession;
      if (!s) return;
      var want = on ? 'playback' : 'auto';
      if (s.type !== want) s.type = want;
    } catch (e) {}
  }

  function onAudioState() {
    var a = state.audio;
    if (!a || !a.ac) return;
    if (a.ac.state !== 'running' && a.ac.state !== 'closed') {
      try { var pr = a.ac.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
    if (state.audioDiag) { state.audioDiag.ctxState = a.ac.state; updateAudioUI(); }
  }

  function getAudioCtx() {
    if (state.audio && state.audio.ac) return state.audio.ac;
    var AC = audioCtor();
    if (!AC) return null;
    try {
      var ac = new AC();
      var bus = ac.createGain();        // 녹음으로 가는 길 (볼륨 1.0)
      bus.gain.value = 1;
      var speaker = ac.createGain();    // 폰 스피커로 나가는 길
      speaker.gain.value = 1;
      var analyser = ac.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      var dest = ac.createMediaStreamDestination();
      bus.connect(analyser);
      analyser.connect(dest);
      bus.connect(speaker);
      speaker.connect(ac.destination);
      state.audio = {
        ac: ac, bus: bus, speaker: speaker, analyser: analyser, dest: dest,
        track: dest.stream.getAudioTracks()[0] || null, meSrc: null, meGain: null
      };
      if (ac.addEventListener) ac.addEventListener('statechange', onAudioState);
      return ac;
    } catch (e) {
      state.audio = { ac: null, err: String(e) };
      return null;
    }
  }

  // 사용자 제스처 안에서만 부른다 (저장 버튼 pointerdown/touchstart/click, 미리보기 재생 버튼)
  function warmAudio() {
    setAudioSessionPlayback(true);
    var ac = getAudioCtx();
    if (!ac) return null;
    if (ac.state !== 'running') {
      try { var pr = ac.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    }
    return ac;
  }

  function resetAudioBuf() {
    state.audioBuf = null;
    state.audioBufState = '';
    state.audioBufDur = 0;
    state.audioPeak = 0;
    state.audioFirst = -1;
  }

  function decodeAudioBytes(ab) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var dctx = null;
    try { if (OAC) dctx = new OAC(2, 1, 48000); } catch (e) { dctx = null; }
    if (!dctx) {
      var AC = audioCtor();
      if (!AC) return Promise.reject(new Error('no AudioContext'));
      try { dctx = new AC(); } catch (e2) { return Promise.reject(e2); }
    }
    return new Promise(function (resolve, reject) {
      var settled = false;
      function ok(b) { if (!settled) { settled = true; resolve(b); } }
      function no(err) { if (!settled) { settled = true; reject(err || new Error('decode failed')); } }
      try {
        // 사파리 옛 버전은 콜백만, 새 버전은 Promise도 돌려준다 — 둘 다 받아 둔다
        var pr = dctx.decodeAudioData(ab, ok, no);
        if (pr && pr.then) pr.then(ok, no);
      } catch (e) { no(e); }
    });
  }

  // 파형의 최대 진폭과 '처음 소리가 나는 시각(초)'
  function scanBuffer(buf) {
    var pk = 0, first = -1;
    var chs = buf.numberOfChannels || 1;
    var sr = buf.sampleRate || 48000;
    for (var c = 0; c < chs; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < d.length; i++) {
        var v = d[i];
        if (v < 0) v = -v;
        if (v > pk) pk = v;
        if (first < 0 && v > AUDIO_SILENT_PEAK) first = i / sr;
        if (pk > 0.02 && first >= 0) return { peak: pk, first: first };
      }
    }
    return { peak: pk, first: first };
  }

  /* ---- iPhone 카메라 .mov(QuickTime)는 iOS Safari의 decodeAudioData가 소리 트랙을 거부한다(EncodingError).
     오디오 샘플 바이트는 그대로 두고, 껍데기만 표준 MP4(version 0 mp4a) 오디오 전용 파일로 다시 싸서 풀게 한다. ---- */
  function rd16(b, o) { return (b[o] << 8) | b[o + 1]; }
  function rd32(b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; }
  function rd64(b, o) { return rd32(b, o) * 4294967296 + rd32(b, o + 4); }
  function wr16(b, o, x) { b[o] = (x >>> 8) & 255; b[o + 1] = x & 255; }
  function wr32(b, o, x) { b[o] = (x >>> 24) & 255; b[o + 1] = (x >>> 16) & 255; b[o + 2] = (x >>> 8) & 255; b[o + 3] = x & 255; }
  function boxText(b, o) { return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]); }

  function mkBox(type, parts) {
    var len = 8, i;
    for (i = 0; i < parts.length; i++) len += parts[i].length;
    var out = new Uint8Array(len);
    wr32(out, 0, len);
    for (i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    var p = 8;
    for (i = 0; i < parts.length; i++) { out.set(parts[i], p); p += parts[i].length; }
    return out;
  }
  function u32bytes(x) { var b = new Uint8Array(4); wr32(b, 0, x); return b; }

  // b[start..end) 안에서 type 박스를 찾는다 (start는 부모 박스 헤더 다음 구역)
  function findBox(b, start, end, type) {
    var o = start;
    while (o + 8 <= end) {
      var sz = rd32(b, o), hdr = 8;
      if (sz === 1) { if (o + 16 > end) break; sz = rd64(b, o + 8); hdr = 16; }
      else if (sz === 0) sz = end - o;
      if (sz < hdr || o + sz > end) break;
      if (boxText(b, o + 4) === type) return { start: o, end: o + sz, data: o + hdr, size: sz };
      o += sz;
    }
    return null;
  }

  // AAC AudioSpecificConfig(esds 안 05 태그)에서 채널 수·샘플레이트를 읽는다 (샘플 엔트리에 0xFFFE 같은 값이 들어올 때 대비)
  function ascInfo(esds) {
    var rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    for (var i = 12; i + 4 <= esds.length; i++) {
      if (esds[i] !== 0x05) continue;
      var len = esds[i + 1];
      if (len < 2 || len > 8) continue;
      var v = (esds[i + 2] << 8) | esds[i + 3];
      var aot = (v >>> 11) & 31;
      if (aot === 0 || aot === 31) continue;
      var sfi = (v >>> 7) & 15, chc = (v >>> 3) & 15;
      if (sfi > 12) continue;
      return { ch: (chc >= 1 && chc <= 6) ? chc : 0, sr: rates[sfi] || 0 };
    }
    return null;
  }

  // moov 내용(m)에서 소리(soun) 트랙만 뽑아 오디오 전용 MP4 바이트로 다시 싸서 돌려준다. 하나라도 예상과 다르면 null.
  function buildAudioOnlyMp4(m, blob) {
    try {
      var mvhd = findBox(m, 0, m.length, 'mvhd');
      var trak = null, o = 0;
      while (o + 8 <= m.length) {
        var sz = rd32(m, o);
        if (sz < 8 || o + sz > m.length) break;
        if (boxText(m, o + 4) === 'trak') {
          var tMdia = findBox(m, o + 8, o + sz, 'mdia');
          var tHdlr = tMdia && findBox(m, tMdia.data, tMdia.end, 'hdlr');
          if (tHdlr && boxText(m, tHdlr.data + 8) === 'soun') { trak = { start: o, end: o + sz }; break; }
        }
        o += sz;
      }
      if (!mvhd || !trak) return Promise.resolve(null);
      var tkhd = findBox(m, trak.start + 8, trak.end, 'tkhd');
      var mdia = findBox(m, trak.start + 8, trak.end, 'mdia');
      if (!tkhd || !mdia) return Promise.resolve(null);
      var mdhd = findBox(m, mdia.data, mdia.end, 'mdhd');
      var hdlr = findBox(m, mdia.data, mdia.end, 'hdlr');
      var minf = findBox(m, mdia.data, mdia.end, 'minf');
      if (!mdhd || !hdlr || !minf) return Promise.resolve(null);
      var smhd = findBox(m, minf.data, minf.end, 'smhd');
      var dinf = findBox(m, minf.data, minf.end, 'dinf');
      var stbl = findBox(m, minf.data, minf.end, 'stbl');
      if (!smhd || !dinf || !stbl) return Promise.resolve(null);
      var stsd = findBox(m, stbl.data, stbl.end, 'stsd');
      var stts = findBox(m, stbl.data, stbl.end, 'stts');
      var stsc = findBox(m, stbl.data, stbl.end, 'stsc');
      var stsz = findBox(m, stbl.data, stbl.end, 'stsz');
      var stco = findBox(m, stbl.data, stbl.end, 'stco');
      var co64 = stco ? null : findBox(m, stbl.data, stbl.end, 'co64');
      var co = stco || co64;
      if (!stsd || !stts || !stsc || !stsz || !co) return Promise.resolve(null);

      // stsd 안의 mp4a 샘플 엔트리 해부 (v0/v1/v2)
      var eo = stsd.data + 8, eEnd = stsd.end;
      var ch = 0, sr = 44100, esds = null;
      while (eo + 8 <= eEnd) {
        var esz = rd32(m, eo), efmt = boxText(m, eo + 4);
        if (esz < 8 || eo + esz > eEnd) break;
        if (efmt === 'mp4a') {
          var base = eo + 8;
          var ver = rd16(m, base + 8);
          ch = rd16(m, base + 16);
          sr = rd32(m, base + 24) >>> 16;
          var cstart = base + 28;
          if (ver === 1) cstart = base + 28 + 16;
          else if (ver === 2) {
            cstart = base + 64;
            try { sr = Math.round(new DataView(m.buffer, m.byteOffset + base + 32, 8).getFloat64(0)); } catch (e0) {}
            ch = rd32(m, base + 40);
          }
          esds = findBox(m, cstart, eo + esz, 'esds');
          if (!esds) {
            var wave = findBox(m, cstart, eo + esz, 'wave');
            if (wave) esds = findBox(m, wave.data, wave.end, 'esds');
          }
          break;
        }
        eo += esz;
      }
      if (!esds) return Promise.resolve(null);
      var asc = ascInfo(m.subarray(esds.start, esds.end));
      if (!ch || ch > 8) ch = (asc && asc.ch) || 2;
      if (!sr || sr < 8000 || sr > 96000) sr = (asc && asc.sr) || 44100;

      // stsc / stsz / stco(또는 co64)
      var nStsc = rd32(m, stsc.data + 4), i, q;
      var stscA = [];
      for (i = 0; i < nStsc; i++) { q = stsc.data + 8 + i * 12; stscA.push({ first: rd32(m, q), spc: rd32(m, q + 4) }); }
      var uni = rd32(m, stsz.data + 4), nSamp = rd32(m, stsz.data + 8);
      var szA = null;
      if (uni === 0) { szA = new Uint32Array(nSamp); for (i = 0; i < nSamp; i++) szA[i] = rd32(m, stsz.data + 12 + i * 4); }
      var nChunk = rd32(m, co.data + 4);
      if (!nStsc || !nSamp || !nChunk || nChunk > 400000) return Promise.resolve(null);
      var offA = new Array(nChunk);
      for (i = 0; i < nChunk; i++) offA[i] = stco ? rd32(m, co.data + 8 + i * 4) : rd64(m, co.data + 8 + i * 8);
      var chunkBytes = new Array(nChunk), total = 0, si = 0;
      for (var c = 0; c < nChunk; c++) {
        var chunkNo = c + 1, spc = 0;
        for (i = 0; i < stscA.length; i++) if (stscA[i].first <= chunkNo) spc = stscA[i].spc;
        if (!spc) return Promise.resolve(null);
        var cnt = Math.min(spc, nSamp - si);
        if (cnt <= 0) return Promise.resolve(null);
        var cb = 0;
        if (szA) { for (var k = 0; k < cnt; k++) cb += szA[si + k]; } else cb = cnt * uni;
        chunkBytes[c] = cb; total += cb; si += cnt;
      }
      if (!total) return Promise.resolve(null);

      // 표준 mp4a 샘플 엔트리 (version 0, compressionID 0, esds는 바로 아래 자식)
      var body = new Uint8Array(28);
      wr16(body, 6, 1);
      wr16(body, 16, ch || 2);
      wr16(body, 18, 16);
      wr32(body, 24, Math.min(sr || 44100, 65535) * 65536);
      var mp4aEntry = mkBox('mp4a', [body, m.subarray(esds.start, esds.end)]);
      var stsdNew = mkBox('stsd', [new Uint8Array(4), u32bytes(1), mp4aEntry]);
      var stcoNew = mkBox('stco', [new Uint8Array(4), u32bytes(nChunk), new Uint8Array(nChunk * 4)]);
      var moovNew = mkBox('moov', [
        m.subarray(mvhd.start, mvhd.end),
        mkBox('trak', [
          m.subarray(tkhd.start, tkhd.end),
          mkBox('mdia', [
            m.subarray(mdhd.start, mdhd.end),
            m.subarray(hdlr.start, hdlr.end),
            mkBox('minf', [
              m.subarray(smhd.start, smhd.end),
              m.subarray(dinf.start, dinf.end),
              mkBox('stbl', [stsdNew, m.subarray(stts.start, stts.end), m.subarray(stsc.start, stsc.end), m.subarray(stsz.start, stsz.end), stcoNew])
            ])
          ])
        ])
      ]);
      var ftypBody = new Uint8Array(16);
      ftypBody[0] = 105; ftypBody[1] = 115; ftypBody[2] = 111; ftypBody[3] = 109; // isom
      wr32(ftypBody, 4, 512);
      ftypBody[8] = 105; ftypBody[9] = 115; ftypBody[10] = 111; ftypBody[11] = 109; // isom
      ftypBody[12] = 105; ftypBody[13] = 115; ftypBody[14] = 111; ftypBody[15] = 50; // iso2
      var ftyp = mkBox('ftyp', [ftypBody]);

      var out = new Uint8Array(ftyp.length + moovNew.length + 8 + total);
      out.set(ftyp, 0);
      out.set(moovNew, ftyp.length);
      var mdatStart = ftyp.length + moovNew.length;
      wr32(out, mdatStart, 8 + total);
      out[mdatStart + 4] = 109; out[mdatStart + 5] = 100; out[mdatStart + 6] = 97; out[mdatStart + 7] = 116; // mdat
      var dataStart = mdatStart + 8;
      // stcoNew는 moovNew의 맨 끝에 있다 → 첫 엔트리 위치 = ftyp 끝 + (moov 끝 - 4*nChunk)
      var entryPos = ftyp.length + moovNew.length - 4 * nChunk;
      var writePos = dataStart;

      var cc = 0;
      function nextBatch() {
        if (cc >= nChunk) return Promise.resolve(out);
        var startOff = offA[cc], endOff = offA[cc] + chunkBytes[cc], c2 = cc + 1;
        // 붙어 있는(사이 간격이 작은) 청크는 한 번에 읽어 읽기 횟수를 줄인다
        while (c2 < nChunk && offA[c2] >= endOff && offA[c2] + chunkBytes[c2] <= startOff + 4 * 1024 * 1024) {
          endOff = offA[c2] + chunkBytes[c2]; c2++;
        }
        if (startOff < 0 || endOff > blob.size) return Promise.resolve(null);
        return blob.slice(startOff, endOff).arrayBuffer().then(function (ab) {
          var win = new Uint8Array(ab);
          for (var j = cc; j < c2; j++) {
            var rel = offA[j] - startOff;
            if (rel < 0 || rel + chunkBytes[j] > win.length) return null;
            out.set(win.subarray(rel, rel + chunkBytes[j]), writePos);
            wr32(out, entryPos, writePos);
            entryPos += 4; writePos += chunkBytes[j];
          }
          cc = c2;
          return nextBatch();
        });
      }
      return nextBatch();
    } catch (e) { return Promise.resolve(null); }
  }

  // blob(영상 파일)에서 moov만 읽어 소리 트랙을 오디오 전용 MP4로 다시 싼다. 실패하면 null.
  function extractAudioMp4(blob) {
    try {
      if (!blob || typeof blob.slice !== 'function' || !blob.size || blob.size < 16) return Promise.resolve(null);
      var size = blob.size, pos = 0, moov = null, hasMoof = false, guard = 0;
      function step() {
        if (pos + 8 > size || guard++ > 20000) return Promise.resolve();
        return blob.slice(pos, pos + 16).arrayBuffer().then(function (h16) {
          var h = new Uint8Array(h16);
          if (h.length < 8) return;
          var sz = rd32(h, 0), ty = boxText(h, 4), hdr = 8;
          if (sz === 1) { if (h.length < 16) return; sz = rd64(h, 8); hdr = 16; }
          else if (sz === 0) sz = size - pos;
          if (sz < hdr || pos + sz > size) return;
          if (ty === 'moov') moov = { start: pos + hdr, len: sz - hdr };
          if (ty === 'moof') hasMoof = true;
          pos += sz;
          return step();
        });
      }
      return step().then(function () {
        if (!moov || hasMoof || !moov.len || moov.len > 8 * 1024 * 1024) return null;
        return blob.slice(moov.start, moov.start + moov.len).arrayBuffer().then(function (mb) {
          return buildAudioOnlyMp4(new Uint8Array(mb), blob);
        });
      }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  function prepareAudioBuffer(file, token) {
    resetAudioBuf();
    if (!file || typeof file.arrayBuffer !== 'function') { state.audioBufState = 'skip'; return; }
    if (state.dur > AUDIO_DECODE_MAX_DUR || file.size > AUDIO_DECODE_MAX_BYTES) { state.audioBufState = 'skip'; return; }
    state.audioBufState = 'decoding';
    var direct = (file.size <= AUDIO_DIRECT_MAX_BYTES);
    var p = Promise.resolve(null);
    if (direct) {
      // 1차: 파일을 그대로 풀어 본다 (mp4는 iOS Safari에서도 대개 바로 된다)
      p = file.arrayBuffer().then(function (ab) {
        if (token !== state.loadToken) return null;
        return decodeAudioBytes(ab);
      }).catch(function () { return null; });
    }
    p.then(function (buf) {
      if (buf || token !== state.loadToken) return buf;
      // 2차: iPhone 카메라 .mov는 iOS Safari가 바로 못 푼다 — 소리 트랙만 다시 싸서 풀어 본다
      return extractAudioMp4(file).then(function (bytes) {
        if (!bytes || token !== state.loadToken) return null;
        return decodeAudioBytes(bytes.buffer);
      }).catch(function () { return null; });
    }).then(function (buf) {
      if (token !== state.loadToken) return;
      if (!buf) { state.audioBufState = 'failed'; return; }
      var sc = scanBuffer(buf);
      state.audioBuf = buf;
      state.audioBufDur = buf.duration || 0;
      state.audioPeak = sc.peak;
      state.audioFirst = sc.first;
      state.audioBufState = 'ready';
    }).catch(function () {
      if (token !== state.loadToken) return;
      state.audioBufState = 'failed';
    });
  }

  function stopExportAudio() {
    var e = state.exp;
    if (!e) return;
    if (e.audioSrc && e.audioMode === 'decoded') {
      try { e.audioSrc.stop(); } catch (err) {}
      try { e.audioSrc.disconnect(); } catch (err2) {}
    }
    e.audioSrc = null;
    e.audioStarted = true;
  }

  function restoreAudioAfterExport() {
    setAudioSessionPlayback(false);
    var a = state.audio;
    if (!a || !a.ac) return;
    // <video>를 Web Audio로 끌어온 경우(폴백)에는 미리보기 소리도 그래프를 지나야 하므로 스피커 길을 열어 둔다
    if (a.meSrc) {
      if (a.meGain) a.meGain.gain.value = 1;
      a.speaker.gain.value = 1;
    } else {
      a.speaker.gain.value = 0;
    }
  }

  // 내보내기 직전에 한 번 — 오디오 그래프의 어느 길로 녹음할지 정하고 오디오 트랙을 스트림에 붙인다
  function setupExportAudio(stream) {
    var a = state.audio;
    var diag = {
      mode: 'none', trackAttached: false, trackState: '', trackEnabled: false,
      ctxState: a && a.ac ? a.ac.state : '', sampleRate: a && a.ac ? (a.ac.sampleRate || 0) : 0,
      muted: !!player.muted, volume: Number(player.volume) || 0,
      bufferDur: state.audioBufDur || 0, bufferPeak: state.audioPeak || 0, bufferFirst: state.audioFirst,
      heard: false, peakSeen: 0, played: 0
    };
    state.audioDiag = diag;
    if (!a || !a.ac) { updateAudioUI(); return false; }
    var ac = a.ac;
    var src = null, mode = 'none';

    if (state.audioBuf && state.audioBufState === 'ready') {
      try {
        src = ac.createBufferSource();
        src.buffer = state.audioBuf;
        src.connect(a.bus);
        mode = 'decoded';
      } catch (e) { src = null; mode = 'none'; }
    }
    if (!src) {
      try {
        if (!a.meSrc) {
          a.meSrc = ac.createMediaElementSource(player);   // 한 번만 만들어 계속 재사용
          a.meGain = ac.createGain();
          a.meGain.gain.value = 1;
          a.meSrc.connect(a.meGain);
          a.meGain.connect(a.bus);
        }
        src = a.meSrc;
        mode = 'media';
      } catch (e2) { src = null; mode = 'none'; }
    }

    if (mode === 'decoded') {
      // <video> 소리는 스피커로 직접 나가므로 녹음 버스에는 디코딩한 소리만 흐르게 한다 (이중 재생 방지)
      if (a.meGain) a.meGain.gain.value = 0;
      a.speaker.gain.value = 0;
    } else if (mode === 'media') {
      // <video> 소리가 Web Audio로 옮겨졌으므로 스피커로는 그래프를 지나야 들린다 (볼륨 1.0)
      if (a.meGain) a.meGain.gain.value = 1;
      a.speaker.gain.value = 1;
    }

    var track = a.track;
    if (track) {
      try { stream.addTrack(track); } catch (e3) {}
      var got = stream.getAudioTracks ? stream.getAudioTracks() : null;
      diag.trackAttached = !!(got && got.length > 0);
      diag.trackState = track.readyState || '';
      diag.trackEnabled = track.enabled !== false;
    }
    diag.mode = mode;
    diag.ctxState = ac.state;
    diag.muted = !!player.muted;
    diag.volume = Number(player.volume) || 0;
    if (state.exp) {
      state.exp.audioSrc = (mode === 'decoded') ? src : null;
      state.exp.audioMode = mode;
      state.exp.audioStarted = (mode !== 'decoded');
      state.exp.lastProbe = 0;
      state.exp.probe = null;
    }
    updateAudioUI();
    return diag.trackAttached;
  }

  // 디코딩한 소리는 <video>가 실제로 재생을 시작한 순간(playing)에 같이 출발시킨다
  function startExportAudioPlayback() {
    var e = state.exp;
    if (!e || !state.exporting || e.audioStarted) return;
    if (e.audioMode !== 'decoded' || !e.audioSrc) { e.audioStarted = true; return; }
    var buf = state.audioBuf;
    var t = Math.max(0, Math.min(player.currentTime || 0, buf ? Math.max(0, buf.duration - 0.05) : 0));
    e.audioStarted = true;
    try { e.audioSrc.start(0, t); } catch (err) {}
  }

  // 녹음 버스에 실제로 소리가 흐르는지 분석기로 확인한다 (무음으로 기록되는 사고를 화면에 바로 알리기 위해)
  function probeAudio(t) {
    var a = state.audio, e = state.exp, d = state.audioDiag;
    if (!a || !a.analyser || !e || !d) return;
    var now = performance.now();
    if (e.lastProbe && now - e.lastProbe < 180) return;
    e.lastProbe = now;
    if (t > d.played) d.played = t;
    if (d.mode === 'none' || typeof a.analyser.getFloatTimeDomainData !== 'function') return;
    try {
      var arr = e.probe || (e.probe = new Float32Array(a.analyser.fftSize));
      a.analyser.getFloatTimeDomainData(arr);
      var pk = 0;
      for (var i = 0; i < arr.length; i++) { var v = arr[i] < 0 ? -arr[i] : arr[i]; if (v > pk) pk = v; }
      if (pk > d.peakSeen) d.peakSeen = pk;
      if (pk > AUDIO_SILENT_PEAK) d.heard = true;
    } catch (err) {}
    updateAudioUI();
  }

  function audioStatus(d) {
    if (!d) return null;
    if (!d.trackAttached) return { cls: 'bad', text: '🔇 소리 없음 · 오디오 트랙 없음' };
    var running = d.ctxState === 'running';
    if (d.mode === 'decoded' && !(d.bufferPeak > AUDIO_SILENT_PEAK)) return { cls: 'warn', text: '🔇 소리 없음 · 원본이 무음' };
    if (d.finished) {
      if (d.heard) return { cls: 'ok', text: '🔊 소리 포함됨' };
      if (d.mode === 'decoded' && running) return { cls: 'ok', text: '🔊 소리 포함됨' };
      if (!running) return { cls: 'bad', text: '🔇 소리 없음 · 오디오 멈춤(' + (d.ctxState || '?') + ')' };
      return { cls: 'bad', text: '🔇 소리 없음 · 무음으로 기록됨' };
    }
    if (d.played > 1.2 && !running) return { cls: 'bad', text: '🔇 소리 없음 · 오디오 멈춤(' + (d.ctxState || '?') + ')' };
    if (d.mode === 'decoded') {
      if (d.bufferFirst >= 0 && running && d.played > d.bufferFirst + 1.0 && !d.heard) return { cls: 'bad', text: '🔇 소리 없음 · 녹음에 소리가 안 실림' };
      return { cls: 'ok', text: '🔊 소리 포함됨' };
    }
    if (d.mode === 'media') {
      if (d.played > 2.5 && running && !d.heard) return { cls: 'bad', text: '🔇 소리 없음 · 녹음에 소리가 안 실림' };
      return { cls: 'ok', text: '🔊 소리 포함됨' };
    }
    return { cls: 'bad', text: '🔇 소리 없음' };
  }

  function updateAudioUI() {
    var d = state.audioDiag;
    var st = audioStatus(d);
    var badge = $('audioBadge'), detail = $('audioDetail'), ra = $('resultAudio');
    if (badge) {
      if (!st || !state.exporting) {
        badge.hidden = true;
        badge.textContent = '';
        badge.className = 'audio-badge';
      } else {
        badge.hidden = false;
        badge.textContent = st.text;
        badge.className = 'audio-badge ' + st.cls;
      }
    }
    if (detail) {
      if (!d || !state.exporting) detail.textContent = '';
      else {
        var bits = [];
        bits.push(d.mode === 'decoded' ? '방식: 소리 트랙 디코딩' : (d.mode === 'media' ? '방식: 비디오 오디오 연결' : '방식: 없음'));
        bits.push('오디오 상태 ' + (d.ctxState || '?'));
        if (d.trackAttached) bits.push('트랙 ' + (d.trackState || '?') + (d.trackEnabled ? ' · 켜짐' : ' · 꺼짐'));
        detail.textContent = bits.join(' · ');
      }
    }
    if (ra) {
      if (!st || state.exporting) { ra.hidden = true; ra.textContent = ''; }
      else {
        ra.hidden = false;
        ra.textContent = st.text;
        ra.className = 'result-audio ' + st.cls;
      }
    }
  }

  function makeRecorder(stream, mimes, bitrate) {
    var rec = null, used = null;
    for (var a = 0; a < mimes.length && !rec; a++) {
      try { rec = new MediaRecorder(stream, { mimeType: mimes[a], videoBitsPerSecond: bitrate, audioBitsPerSecond: AUDIO_BPS }); used = mimes[a]; }
      catch (e) { rec = null; }
    }
    for (var b = 0; b < mimes.length && !rec; b++) {
      try { rec = new MediaRecorder(stream, { mimeType: mimes[b], audioBitsPerSecond: AUDIO_BPS }); used = mimes[b]; }
      catch (e2) { rec = null; }
    }
    if (!rec) { try { rec = new MediaRecorder(stream); used = rec.mimeType || ''; } catch (e3) { rec = null; } }
    return rec ? { rec: rec, mime: used || rec.mimeType || '' } : null;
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
    // ① 사용자 제스처 콜스택 안에서, 무슨 일보다 먼저 오디오를 깨워 둔다 (iOS Safari)
    warmAudio();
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
    // <video>가 무음이면 Web Audio로 넘어오는 소리도 0이 된다 — muted는 확실히 끈다 (iOS의 volume은 읽기 전용)
    p.muted = false;
    try { p.volume = 1; } catch (e0) {}
    p.playsInline = true;

    // output canvas
    var k = Math.min(1, MAX_LONG_EDGE / Math.max(state.vw, state.vh));
    var W = Math.max(2, Math.round(state.vw * k / 2) * 2);
    var H = Math.max(2, Math.round(state.vh * k / 2) * 2);
    var canvas = $('exportCanvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d', { alpha: false });
    state.exp = { ctx: ctx, W: W, H: H, rec: null, chunks: [], mime: null, error: null, audioSrc: null, audioMode: 'none', audioStarted: true, lastProbe: 0, probe: null };

    var stream = canvas.captureStream(FPS);
    var bitrate = Math.round(Math.min(12000000, Math.max(2500000, W * H * FPS * 0.13)));
    // 만든 스트림에 소리 트랙을 붙이고, 화면에 '소리 포함됨/없음'과 오디오 상태를 띄운다
    try { setupExportAudio(stream); } catch (e) { state.audioDiag = null; updateAudioUI(); }

    var made = makeRecorder(stream, mimes, bitrate);
    if (!made) { failExport('녹화기를 시작하지 못했어요.'); return; }
    var rec = made.rec, usedMime = made.mime;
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
      // 디코딩한 소리는 <video>가 실제로 출발한 뒤에 맞춰 출발시킨다
      if (!exp.audioStarted) startExportAudioPlayback();
      if (exp.audioStarted) probeAudio(t);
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
    stopExportAudio();
    state.exp = null;
    state.exporting = false;
    state.finishing = false;
    if (state.audioDiag) state.audioDiag.finished = true;
    document.body.classList.remove('exporting');
    try { player.pause(); } catch (e2) {}
    try { player.currentTime = 0; } catch (e3) {}
    $('progressWrap').hidden = true;
    updateExportEnabled();
    restoreAudioAfterExport();
    if (!chunks.length) { state.audioDiag = null; updateAudioUI(); toast('저장된 영상이 비어 있어요. 다시 시도해 주세요.'); return; }
    var base = String(mime || 'video/mp4').split(';')[0].trim();
    var ext = base.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    var blob = new Blob(chunks, { type: base });
    if (state.out) { try { URL.revokeObjectURL(state.out.url); } catch (e4) {} }
    state.out = { blob: blob, name: makeName(ext), mime: base, url: URL.createObjectURL(blob), ext: ext, file: null };
    showResult();
    updateAudioUI();
  }

  function failExport(msg) {
    cancelAnimationFrame(state.exportRaf);
    var e = state.exp;
    stopExportAudio();
    state.exp = null;
    state.exporting = false;
    state.finishing = false;
    if (e && e.rec) { try { if (e.rec.state !== 'inactive') e.rec.stop(); } catch (err) {} }
    try { player.pause(); } catch (err2) {}
    document.body.classList.remove('exporting');
    $('progressWrap').hidden = true;
    restoreAudioAfterExport();
    state.audioDiag = null;
    updateAudioUI();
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
    var ra = $('resultAudio');
    if (ra) { ra.hidden = true; ra.textContent = ''; }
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
    // 같은 영상을 다시 골라도 change 이벤트가 오도록, 고르기 직전에 입력값을 비운다
    $('pickBtn').addEventListener('click', function () {
      setTimeout(function () { try { $('fileInput').value = ''; } catch (e) {} }, 0);
    });

    player.addEventListener('loadedmetadata', onMeta);
    player.addEventListener('error', function () {
      if (!state.url) return;
      if (state.metaOk) { toast('재생 중에 문제가 생겼어요.'); return; }
      failLoad('error', player.error || null, state.loadToken);
    });
    player.addEventListener('play', function () {
      if (state.audio) warmAudio();
      $('playBtn').textContent = '❚❚';
      $('playBtn').setAttribute('aria-label', '일시정지');
    });
    // <video>가 실제로 재생을 시작한 순간, 디코딩해 둔 소리도 같이 출발시킨다
    player.addEventListener('playing', function () {
      if (state.exporting && !state.finishing) startExportAudioPlayback();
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

    $('stampBtn').addEventListener('click', stampNow);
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
    // iOS Safari: 손가락이 닿는 순간(pointerdown/touchstart)에 오디오를 미리 깨워 두면 click 시점엔 이미 running이다
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) {
      try { $('exportBtn').addEventListener(ev, function () { if (state.url && state.dur) warmAudio(); }, { passive: true }); } catch (e) {}
    });
    // 화면이 다시 앞으로 나오면(통화·시리 등으로 끊겼던 오디오) 다시 깨운다
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.audio) warmAudio();
    });
    $('shareBtn').addEventListener('click', shareOut);

    window.addEventListener('resize', layoutFrame);
    window.addEventListener('orientationchange', function () { setTimeout(layoutFrame, 250); });
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      // 새 버전 서비스워커가 자리를 잡으면, 이전에 서비스워커가 있던 탭만 한 번 새로고침해 새 app.js를 쓰게 한다 (작업 중이면 건너뜀)
      if (!hadController || reloaded) return;
      if (state.url || state.exporting || state.items.length) return;
      reloaded = true;
      try { location.reload(); } catch (e) {}
    });
    function reg() {
      var pr;
      try { pr = navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); }
      catch (e) { try { pr = navigator.serviceWorker.register('./sw.js'); } catch (e2) { return; } }
      if (!pr || !pr.then) return;
      pr.catch(function () { try { return navigator.serviceWorker.register('./sw.js'); } catch (e) { return null; } })
        .then(function (r) { if (r && r.update) { try { r.update(); } catch (e) {} } })
        .catch(function () {});
    }
    if (document.readyState === 'complete') reg();
    else window.addEventListener('load', reg);
  }

  function init() {
    loadStyle();
    applyStyleToUI();
    bind();
    ensureWebfont();
    updateExportEnabled();
    state.previewRaf = requestAnimationFrame(tick);
    initServiceWorker();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
