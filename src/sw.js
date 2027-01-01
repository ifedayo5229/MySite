// Lets the site be installed, open without a connection, and show goal notifications on phones.
const CACHE = 'site-1';
const HASHED = /\/([\w-]+)\.[0-9a-f]{16}\.\w+$/;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  const ours = url.origin === self.location.origin;
  // Every page is the same file, so the saved home page can open any of them.
  if (request.mode === 'navigate' && ours && !/\.\w+$|^\/api\//.test(url.pathname)) event.respondWith(newest(request, '/'));
  else if (ours && HASHED.test(url.pathname)) event.respondWith(saved(request, url));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) event.respondWith(newest(request, request));
  // Everything else, scores included, always comes from the network.
});

async function newest(request, key) {
  const cache = await caches.open(CACHE);
  try {
    const answer = await fetch(request);
    if ((answer.ok || answer.type === 'opaque') && !answer.redirected) await cache.put(key, answer.clone());
    return answer;
  } catch (error) {
    const copy = await cache.match(key);
    if (copy) return copy;
    throw error;
  }
}

/** A file with a hash in its name never changes. A new version replaces the old one. */
async function saved(request, url) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(request);
  if (copy) return copy;
  const answer = await fetch(request);
  // A missing file is answered with the home page.
  if (answer.ok && !/text\/html/.test(answer.headers.get('content-type'))) {
    const end = url.pathname.split('.').pop();
    const old = (await cache.keys()).filter(k => {
      const path = new URL(k.url).pathname;
      return HASHED.exec(path)?.[1] === HASHED.exec(url.pathname)[1] && path.endsWith(end);
    });
    await Promise.all(old.map(k => cache.delete(k)));
    await cache.put(request, answer.clone());
  }
  return answer;
}

// A goal, sent by the site once a minute. It arrives even when no page is open.
self.addEventListener('push', event => {
  const { title, body, tag, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, icon: '/assets/app/football-192.png', badge: '/assets/app/alert-96.png', data: { url } }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(pages => {
    const url = event.notification.data?.url ?? '/football';
    const open = pages.find(p => new URL(p.url).pathname === '/football');
    // A flier reminder needs its own address. For a goal, the page that is open will do.
    return open && !url.includes('flier=') ? open.focus() : self.clients.openWindow(url);
  }));
});
