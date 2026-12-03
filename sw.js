// Cuaderno de luz: guarda la guía para usarla sin señal.
// Al publicar una versión nueva, cambiar CACHE para que el teléfono la renueve.
const CACHE = 'cuaderno-de-luz-v5';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './tarjeta-camara.png', './tarjeta-sesion.png'];
const ESPERA = 3000; // con señal débil, a los 3 s se entrega la copia guardada

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    // Con señal trae la versión más reciente; sin señal o con señal lenta, la guardada.
    const guardada = () => caches.match('./index.html', {cacheName: CACHE});
    const red = fetch(r).then(res => {
      // Solo se guarda una respuesta buena de la propia guía: nunca un 404 ni un portal de wifi.
      if (res.ok && !res.redirected && (res.headers.get('content-type') || '').indexOf('text/html') >= 0) {
        const cp = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put('./index.html', cp)));
        return res;
      }
      return guardada().then(hit => hit || res);
    });
    const lenta = new Promise(ok => setTimeout(ok, ESPERA)).then(guardada);
    e.respondWith(Promise.race([red.catch(() => null), lenta])
      .then(res => res || guardada())
      .then(res => res || red));
    return;
  }
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  })));
});
