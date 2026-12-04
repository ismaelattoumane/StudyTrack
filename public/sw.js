/* Service worker StudyTrack : l'application s'ouvre même sans réseau.
   Les données restent dans le navigateur (IndexedDB) ; ce fichier ne met en cache que l'application elle-même. */
const CACHE = 'studytrack-v1'
const SHELL = ['/', '/favicon.svg', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {}))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // seulement notre propre site : la synchronisation et l'assistant (autres adresses) passent toujours par le réseau
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    // pages : réseau d'abord (toujours la dernière version), sinon la copie gardée
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/', copy))
          return res
        })
        .catch(() => caches.match('/').then((r) => r || Response.error()))
    )
    return
  }

  // fichiers de l'application : copie gardée tout de suite, mise à jour en arrière-plan
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
          }
          return res
        })
        .catch(() => cached || Response.error())
      return cached || network
    })
  )
})

// Notifications envoyées par le serveur (même appli fermée)
self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    // message illisible : on affiche quand même un rappel générique
  }
  event.waitUntil(
    self.registration.showNotification(d.title || 'StudyTrack', {
      body: d.body || '',
      tag: d.tag,
      icon: '/icons/icon-192.png',
      data: { url: '/' },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => (list.length > 0 ? list[0].focus() : self.clients.openWindow('/')))
  )
})
