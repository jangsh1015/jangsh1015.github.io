/* ── 방문자 게시판 ──────────────────────────────────────────────
   · 글은 구글 Apps Script(DS2YTO 로그북 API)의 board 탭에 쌓이고,
     이 스크립트가 그 목록을 읽어 화면에 그린다. 새로고침해도 남는다.
   · 글은 모두 textContent로만 넣는다(HTML로 해석하지 않는다).
   · 서버가 길이·도배·허니팟을 막고, 관리자는 ?stats 창에서 PIN으로 지운다.
   ───────────────────────────────────────────────────────────── */
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxFXHI-Ivzpr4R6j69l4hF6t1KoVoDBs-JHCORfVoM2mnL4DQBrc9wQxAhEltvdXadO/exec';
  var BODY_MAX = 1200;
  var FOLD_AT = 240;         /* 이보다 긴 글은 접어 두고 '더 보기'로 편다 */

  /* 한국어 기본 문구 — 다른 언어는 assets/i18n-*.js */
  var KO = {
    'board.loading': '불러오는 중…',
    'board.loadFail': '글을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.',
    'board.empty': '아직 남긴 글이 없습니다. 첫 글의 주인이 되어 주세요.',
    'board.msgOk': '남겼습니다. 고맙습니다.',
    'board.msgFail': '남기지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
    'board.msgSlow': '조금 전에 남기셨습니다. 잠시 뒤 다시 남겨 주세요.',
    'board.msgNeed': '닉네임·제목·본문을 모두 채워 주세요.',
    'board.msgSending': '남기는 중…',
    'board.phNick': 'DS2YTO',
    'board.phTitle': '짧게 한 줄',
    'board.phBody': '하고 싶은 말을 남겨 주세요',
    'board.more': '더 보기',
    'board.less': '접기',
    'board.adminDel': '삭제',
    'board.adminOk': '지웠습니다.',
    'board.adminDeleting': '지우는 중…',
    'board.adminFail': 'PIN이 맞지 않거나 지우지 못했습니다.',
    'board.adminPinFirst': '관리자 PIN을 먼저 넣어 주세요.',
    'board.adminConfirm': '이 글을 지울까요? 되돌릴 수 없습니다.',
    'board.adminEmpty': '지울 글이 없습니다.',
    'board.adminLoading': '불러오는 중…',
    'board.adminLoadFail': '글 목록을 불러오지 못했습니다.'
  };

  function t(key) {
    var L = window.Lang5;
    if (L && L.t) {
      var v = L.t(key);
      if (v && v !== key) return v;
    }
    return KO[key] != null ? KO[key] : key;
  }

  function $(id) { return document.getElementById(id); }

  var form = $('board-form');
  var listEl = $('board-list');
  var totalEl = $('board-total');
  var statusEl = $('board-status');
  var emptyEl = $('board-empty');
  var refreshBtn = $('board-refresh');
  var nickEl = $('board-nick');
  var titleEl = $('board-title');
  var bodyEl = $('board-body');
  var hpEl = $('board-site');
  var submitBtn = $('board-submit');
  var nickCount = $('board-nick-count');
  var titleCount = $('board-title-count');
  var bodyCount = $('board-body-count');

  var posts = [];
  var sending = false;

  /* ── 자리 표시 문구·글자 수 ─────────────────────────────── */
  function paintPlaceholders() {
    var nodes = document.querySelectorAll('[data-ph]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].setAttribute('placeholder', t(nodes[i].getAttribute('data-ph')));
    }
  }

  function counter(input, out, max) {
    if (!input || !out) return;
    function draw() {
      out.textContent = input.value.length + '/' + max;
      out.classList.toggle('is-full', input.value.length >= max);
    }
    input.addEventListener('input', draw);
    draw();
  }

  function setStatus(key, kind) {
    if (!statusEl) return;
    statusEl.textContent = key ? t(key) : '';
    statusEl.className = 'board-status' + (kind ? ' is-' + kind : '');
  }

  /* ── 목록 그리기 ───────────────────────────────────────── */
  function stamp(at) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(at || '');
    return m ? m[1] + '.' + m[2] + '.' + m[3] + ' ' + m[4] + ':' + m[5] : (at || '');
  }

  function postNode(p) {
    var li = document.createElement('li');
    li.className = 'board-item';

    var head = document.createElement('div');
    head.className = 'board-item-head';

    var nick = document.createElement('span');
    nick.className = 'board-item-nick mono';
    nick.textContent = p.nick;
    head.appendChild(nick);

    var at = document.createElement('time');
    at.className = 'board-item-time mono';
    at.textContent = stamp(p.at);
    if (p.at) at.setAttribute('datetime', p.at.replace(' ', 'T') + ':00+09:00');
    head.appendChild(at);
    li.appendChild(head);

    var title = document.createElement('h3');
    title.className = 'board-item-title';
    title.textContent = p.title;
    li.appendChild(title);

    var body = document.createElement('p');
    body.className = 'board-item-body';
    var text = p.body;
    if (text.length > FOLD_AT) {
      body.textContent = text.slice(0, FOLD_AT).replace(/\s+$/, '') + '…';
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'board-more';
      more.textContent = t('board.more');
      more.addEventListener('click', function () {
        var open = more.getAttribute('data-open') === '1';
        if (open) {
          body.textContent = text.slice(0, FOLD_AT).replace(/\s+$/, '') + '…';
          more.textContent = t('board.more');
          more.setAttribute('data-open', '0');
        } else {
          body.textContent = text;
          more.textContent = t('board.less');
          more.setAttribute('data-open', '1');
        }
      });
      more.setAttribute('data-open', '0');
      li.appendChild(body);
      li.appendChild(more);
    } else {
      body.textContent = text;
      li.appendChild(body);
    }
    return li;
  }

  function render(d) {
    if (!listEl) return;
    posts = (d && d.posts) || [];
    listEl.innerHTML = '';
    for (var i = 0; i < posts.length; i++) listEl.appendChild(postNode(posts[i]));
    if (totalEl) totalEl.textContent = String(posts.length);
    if (emptyEl) emptyEl.hidden = posts.length > 0;
    if (statusEl && statusEl.classList.contains('is-loading')) setStatus('');
  }

  function load(quiet) {
    if (!listEl) return Promise.resolve(null);
    if (!quiet) setStatus('board.loading', 'loading');
    return fetch(ENDPOINT + '?action=board&t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error('bad');
        render(d);
        setStatus('');
        return d;
      })
      .catch(function () {
        setStatus('board.loadFail', 'error');
        return null;
      });
  }

  /* ── 남기기 ────────────────────────────────────────────── */
  function post(payload) {
    /* 응답을 읽지 않고 보낸다(보낸 뒤 목록을 다시 읽어 확인한다). */
    return fetch(ENDPOINT, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
  }

  function waitFound(nick, title, body, tries) {
    return load(true).then(function (d) {
      if (!d) return false;
      for (var i = 0; i < d.posts.length; i++) {
        var p = d.posts[i];
        if (p.nick === nick && p.title === title && p.body === body) return true;
      }
      if (tries <= 1) return false;
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(waitFound(nick, title, body, tries - 1)); }, 900);
      });
    });
  }

  /* 보낸 그대로 남아 있는 칸만 비운다(보내는 사이 새로 쓴 글은 건드리지 않는다) */
  function clearForm(nick, title, body) {
    if (nickEl) { try { localStorage.setItem('sh_board_nick', nick); } catch (e) {} }
    if (titleEl && titleEl.value.trim() === title) { titleEl.value = ''; titleEl.dispatchEvent(new Event('input')); }
    if (bodyEl && bodyEl.value.trim() === body) { bodyEl.value = ''; bodyEl.dispatchEvent(new Event('input')); }
  }

  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      var nick = (nickEl.value || '').trim();
      var title = (titleEl.value || '').trim();
      var body = (bodyEl.value || '').trim();
      var hp = hpEl ? hpEl.value : '';
      if (!nick || !title || !body) {
        setStatus('board.msgNeed', 'warn');
        (nick ? (title ? bodyEl : titleEl) : nickEl).focus();
        return;
      }
      sending = true;
      if (submitBtn) submitBtn.disabled = true;
      setStatus('board.msgSending', 'loading');
      post({ board: { nick: nick, title: title, body: body, hp: hp } })
        .then(function () { return waitFound(nick, title, body, 6); })
        .then(function (ok) {
          if (ok) {
            setStatus('board.msgOk', 'ok');
            clearForm(nick, title, body);
            if (titleEl) titleEl.focus();
          } else {
            setStatus('board.msgFail', 'error');
          }
        })
        .catch(function () { setStatus('board.msgFail', 'error'); })
        .then(function () {
          sending = false;
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', function () {
      refreshBtn.classList.add('is-busy');
      load(false).then(function () { refreshBtn.classList.remove('is-busy'); });
    });
  }

  /* ── 관리자 (?stats 창) ─────────────────────────────────── */
  var adminBox = $('vboard');
  var adminList = $('vboard-list');
  var adminFoot = $('vboard-foot');
  var adminPin = $('vboard-pin');
  var pin = '';

  function adminRender(d) {
    if (!adminList) return;
    adminList.innerHTML = '';
    var list = (d && d.posts) || [];
    if (!list.length) {
      adminFoot.textContent = t('board.adminEmpty');
      return;
    }
    for (var i = 0; i < list.length; i++) {
      (function (p) {
        var li = document.createElement('li');
        li.className = 'vboard-row';

        var meta = document.createElement('div');
        meta.className = 'vboard-meta';
        var nick = document.createElement('b');
        nick.className = 'mono';
        nick.textContent = p.nick;
        var at = document.createElement('span');
        at.className = 'vboard-at mono';
        at.textContent = stamp(p.at);
        meta.appendChild(nick);
        meta.appendChild(at);

        var title = document.createElement('span');
        title.className = 'vboard-title';
        title.textContent = p.title;

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'vboard-del';
        del.textContent = t('board.adminDel');
        del.addEventListener('click', function () {
          if (!pin) { adminFoot.textContent = t('board.adminPinFirst'); if (adminPin) adminPin.focus(); return; }
          if (!window.confirm(t('board.adminConfirm'))) return;
          del.disabled = true;
          adminFoot.textContent = t('board.adminDeleting');
          post({ board_del: { id: p.id, pin: pin } })
            .then(function () { return load(true); })
            .then(function (d2) {
              var still = false;
              if (d2) for (var j = 0; j < d2.posts.length; j++) if (d2.posts[j].id === p.id) still = true;
              if (still) {
                adminFoot.textContent = t('board.adminFail');
                del.disabled = false;
              } else {
                if (d2) adminRender(d2);
                else window.setTimeout(function () { loadAdmin(true); }, 400);
                adminFoot.textContent = t('board.adminOk');
              }
            })
            .catch(function () {
              adminFoot.textContent = t('board.adminFail');
              del.disabled = false;
            });
        });

        li.appendChild(meta);
        li.appendChild(title);
        li.appendChild(del);
        adminList.appendChild(li);
      })(list[i]);
    }
  }

  function loadAdmin(quiet) {
    if (!adminBox) return;
    if (!quiet && adminFoot) adminFoot.textContent = t('board.adminLoading');
    fetch(ENDPOINT + '?action=board&t=' + Date.now(), { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(adminRender)
      .catch(function () {
        if (adminFoot) adminFoot.textContent = t('board.adminLoadFail');
      });
  }

  if (adminPin) {
    adminPin.addEventListener('input', function () {
      pin = adminPin.value.replace(/\s+/g, '');
    });
  }

  window.BoardAdmin = { load: loadAdmin };

  /* ?stats 창이 열리면 관리자 목록을 새로 읽는다 */
  document.addEventListener('statsopen', function () { loadAdmin(); });
  /* ?stats 로 바로 들어와 창이 이미 열려 있으면 지금 읽는다 */
  var statsBox = $('vstats');
  if (statsBox && !statsBox.hidden) loadAdmin();
  document.addEventListener('langchange', function () {
    paintPlaceholders();
    if (posts.length) render({ posts: posts });
    if (adminBox && !adminBox.hidden) loadAdmin(true);
  });

  /* ── 시작 ──────────────────────────────────────────────── */
  paintPlaceholders();
  counter(nickEl, nickCount, 20);
  counter(titleEl, titleCount, 80);
  counter(bodyEl, bodyCount, BODY_MAX);
  try {
    var savedNick = localStorage.getItem('sh_board_nick');
    if (savedNick && nickEl && !nickEl.value) {
      nickEl.value = savedNick;
      nickEl.dispatchEvent(new Event('input'));
    }
  } catch (e) { /* 저장이 막혀도 그대로 쓴다 */ }
  load(false);

  /* 게시판 화면으로 들어오면 한 번 더 읽는다(다른 곳에서 남긴 글이 보이도록) */
  document.addEventListener('click', function (e) {
    var el = e.target;
    while (el && el !== document) {
      if (el.tagName === 'A' && (el.getAttribute('data-view') === 'board' ||
          /#board\b/.test(el.getAttribute('href') || ''))) {
        window.setTimeout(function () { load(true); }, 300);
        return;
      }
      el = el.parentNode;
    }
  }, true);
  window.addEventListener('hashchange', function () {
    if ((location.hash || '').replace('#', '') === 'board') load(true);
  });
})();
