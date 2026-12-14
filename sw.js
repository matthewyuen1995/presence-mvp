const CACHE = 'presence-mvp-v4';
const FONT_CACHE = 'presence-fonts-v1';
const CORE_FILES = [
  '',
  'index.html',
  'styles.css',
  'aura.js',
  'sensors.js',
  'activities.js',
  'app.js',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

function baseScope() {
  return self.registration.scope;
}

self.addEventListener('install', event => {
  const base = baseScope();
  const urls = CORE_FILES.map(f => new URL(f, base).href);
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(urls))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(k => k !== CACHE && k !== FONT_CACHE)
            .map(k => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache Google Fonts stylesheets & font binaries for offline morning use
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async cache => {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then(res => {
            if (res && res.status === 200) cache.put(req, res.clone());
            return res;
          })
          .catch(() => null);
        return cached || (await netPromise) || new Response('', { status: 204 });
      })
    );
    return;
  }

  // Same-origin app shell (works at both root '/' and subpath '/presence-mvp/')
  const base = baseScope();
  if (req.url.startsWith(base)) {
    const indexUrl = new URL('index.html', base).href;
    const cleanUrl = req.mode === 'navigate' ? indexUrl : (url.origin + url.pathname);

    event.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = (await cache.match(cleanUrl)) || (await cache.match(req));
        const refresh = fetch(req)
          .then(res => {
            if (res && res.status === 200) {
              cache.put(cleanUrl, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(refresh);
          return cached;
        }
        const live = await refresh;
        if (live && live.status === 200) return live;
        return (await cache.match(indexUrl)) || new Response('Offline', { status: 503 });
      })
    );
  }
});
