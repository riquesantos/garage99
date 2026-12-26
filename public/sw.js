// Deixa o app abrir sem internet. Os dados não passam por aqui, ficam no IndexedDB.
const CACHE = 'garage-99';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  const chave = e.request.mode === 'navigate' ? '/' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (u.pathname.startsWith('/_next/static/')) { const v = await c.match(chave); if (v) return v; }
    try {
      const r = await fetch(e.request, e.request.mode === 'navigate' ? { signal: AbortSignal.timeout(5000) } : undefined);
      if (r.ok && !r.redirected) e.waitUntil(c.put(chave, r.clone()));
      return r;
    } catch (x) { const v = await c.match(chave); if (v) return v; throw x; }
  })());
});
