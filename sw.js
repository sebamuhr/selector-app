// PartClerk service worker: the app opens and works without a connection (workshop, phone in the pocket).
// - app files (assets/, hashed by Vite): cache first, they never change under the same name
// - data/ (index, specs, part shards, offers): cached copy at once, refreshed in the background
// - pages (index.html, part pages): network first, cached copy when offline
const SHELL = 'pc-shell-v1', DATA = 'pc-data-v1', PAGES = 'pc-pages-v1'
const KEEP = [SHELL, DATA, PAGES]

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./', 'es/', 'de/', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
    'data/index.json', 'data/specs.json', 'data/specs-modelos.json'])).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})

const primeroCache = async (req, nombre) => {
  const hit = await caches.match(req)
  if (hit) return hit
  const r = await fetch(req)
  if (r.ok) (await caches.open(nombre)).put(req, r.clone())
  return r
}

const guardadaYActualizar = async (req, e) => {
  const cache = await caches.open(DATA)
  const hit = (await cache.match(req)) || (await caches.match(req))
  const red = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r })
  if (hit) { e.waitUntil(red.catch(() => {})); return hit }
  return red
}

const primeroRed = async (req) => {
  try {
    const r = await fetch(req)
    if (r.ok) (await caches.open(PAGES)).put(req, r.clone())
    return r
  } catch {
    return (await caches.match(req, { ignoreSearch: true })) || (await caches.match('./')) || Response.error()
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  const ruta = url.pathname.slice(new URL(self.registration.scope).pathname.length)
  if (ruta.startsWith('assets/')) e.respondWith(primeroCache(req, SHELL))
  else if (ruta.startsWith('data/')) e.respondWith(guardadaYActualizar(req, e))
  else e.respondWith(primeroRed(req))
})
