/* Service worker : rend le site installable et affiche les pages déjà vues sans réseau.
   Les données (Supabase) ne sont jamais mises en cache. */
const CACHE = 'kad-v16';
const PAGES = ['./', 'index.html', 'connexion.html', 'espace.html', 'cours.html', 'contact.html', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGES)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // Supabase, polices : réseau direct
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});

/* Notifications push */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'KAD SERVICE', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'KAD SERVICE', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || '/espace.html' }, lang: 'fr'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = new URL(e.notification.data && e.notification.data.url || '/espace.html', self.location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin)) { c.navigate(cible); return c.focus(); }
    return clients.openWindow(cible);
  }));
});
