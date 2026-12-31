// Garde le site sur l'appareil : ouverture rapide, coach et exercices sans connexion. Affiche aussi les rappels.
// LISTE est écrite à la construction du site : [adresse, empreinte du contenu].
const LISTE = __LISTE__
const FIXE = 'incheck-fixe', DIVERS = 'incheck-divers', known = new Map(LISTE.map(([u, h]) => [u, `${u}?v=${h}`]))

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(FIXE), todo = []
  for (const [u, k] of known) if (!(await c.match(k))) todo.push([u, k])
  const take = async () => { for (let x; (x = todo.pop());) { const r = await fetch(x[0], { cache: 'no-cache' }); if (!r.ok) throw Error(x[0]); await c.put(x[1], r) } }
  await Promise.all(Array.from({ length: 6 }, take))
})()))
// Une nouvelle version ne prend la place qu'une fois les onglets fermés : rien ne change en pleine partie.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const c = await caches.open(FIXE), keep = new Set([...known.values()].map((k) => new URL(k, location.origin).href))
  for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r)
  const d = await caches.open(DIVERS), old = await d.keys()
  for (const r of old.slice(0, Math.max(0, old.length - 500))) await d.delete(r)
  await self.clients.claim()
})()))
const kept = async (path) => known.has(path) ? (await caches.open(FIXE)).match(known.get(path)) : undefined

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || request.headers.has('range')) return
  if (request.mode === 'navigate') {
    if (url.pathname !== '/') return
    e.respondWith((async () => {
      const home = await kept('/')
      if (!home) return fetch(request)
      // Le réseau d'abord ; s'il traîne ou manque, la page gardée.
      return new Promise((ok) => { const t = setTimeout(() => ok(home), 3000); fetch(request).then((r) => { clearTimeout(t); ok(r.status >= 500 ? home : r) }, () => { clearTimeout(t); ok(home) }) })
    })())
    return
  }
  e.respondWith((async () => {
    const here = await kept(url.pathname)
    if (here) return here
    const c = await caches.open(DIVERS), had = await c.match(request)
    const get = async () => { const r = await fetch(request); if (r.status === 200 && r.type === 'basic') await c.put(request, r.clone()); return r }
    if (!had) return get()
    // Déjà vu : affiché tout de suite, et rafraîchi derrière pour la prochaine fois.
    if (!url.pathname.startsWith('/assets/')) e.waitUntil(get().catch(() => {}))
    return had
  })())
})

self.addEventListener('push', (e) => e.waitUntil((async () => {
  let n = {}
  try { n = e.data.json() } catch { /* message vide */ }
  // Site ouvert sous les yeux : le défi s'y affiche déjà.
  const open = await self.clients.matchAll({ type: 'window' })
  if (n.tag === 'defi' && open.some((c) => c.focused)) return
  await self.registration.showNotification(n.title || 'InCheck', { body: n.body, tag: n.tag, icon: '/marque/icone-appli-192.png', badge: '/marque/badge.png', lang: 'fr', data: { url: n.url || '/' } })
})()))
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = e.notification.data.url
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!c) return self.clients.openWindow(url)
    await c.focus(); c.postMessage({ url })
  })())
})
