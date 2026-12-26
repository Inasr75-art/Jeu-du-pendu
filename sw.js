// Service worker de la PWA Le Pendu. Incrémenter la version lors d'une mise à jour.
const CACHE = 'jeu-du-pendu-v4';
const FILES = [
  './pendu.html',
  './mots-1.js',
  './mots-2.js',
  './categories.js',
  './photos.js',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];
const URLS = new Set(FILES.map(path => new URL(path, self.registration.scope).href));
const GAME = new URL('./pendu.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('jeu-du-pendu-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.destination === 'image' && ['upload.wikimedia.org','thumb.wikimedia.org'].includes(url.hostname) && url.pathname.includes('/commons/thumb/')) {
    event.respondWith((async()=>{
      const photos=await caches.open('pendu-photos-v1');
      const cached=await photos.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response.ok && response.headers.get('content-type')?.startsWith('image/')){
        try{await photos.put(request,response.clone())}catch{}
      }
      return response;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && url.pathname === new URL(GAME).pathname) {
    // Réseau en priorité pour les nouvelles versions, puis cache hors connexion.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (!response.ok) throw new Error('HTTP ' + response.status);
        await cache.put(GAME, response.clone());
        return response;
      } catch {
        return (await cache.match(GAME)) || Response.error();
      }
    })());
  } else if (URLS.has(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })());
  }
});
