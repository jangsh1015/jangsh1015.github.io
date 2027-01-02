/* 간편 자막기 — 오프라인에서도 열리도록 앱 껍데기만 캐시합니다. 영상·자막 데이터는 저장하지 않습니다. */
var CACHE = 'subtitle-shell-v3';
var SHELL = [
  './',
  './index.html',
  './style.css?v=2',
  './app.js?v=3',
  './manifest.webmanifest',
  './icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './fonts/BlackHanSans-Regular.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('subtitle-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function save(cacheKey, res) {
  return caches.open(CACHE).then(function (c) { return c.put(cacheKey, res); }).catch(function () {});
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;   // 조각(range) 요청은 가로채지 않는다

  if (req.mode === 'navigate') {
    // 페이지는 네트워크 우선(Http 캐시를 건너뛰고 새 HTML 확인), 안 되면 캐시
    e.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          save('./index.html', res.clone());
          save('./', res.clone());
        }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
      }).then(function (res) {
        return res || new Response('오프라인 상태예요.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      })
    );
    return;
  }

  // 나머지 파일도 네트워크 우선 — 새 ?v= 파일을 바로 받고, 오프라인일 때만 캐시를 쓴다
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') save(req, res.clone());
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true });
    }).then(function (res) {
      return res || new Response('', { status: 504, statusText: 'offline' });
    })
  );
});
