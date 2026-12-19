const CACHE_NAME = "wpokemon-kids-v5";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./offline.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./assets/icon.jpg",
  "./assets/sprites/pikachu.png",
  "./assets/sprites/raichu.png",
  "./assets/sprites/charmander.png",
  "./assets/sprites/charmeleon.png",
  "./assets/sprites/charizard.png",
  "./assets/sprites/squirtle.png",
  "./assets/sprites/blastoise.png",
  "./assets/sprites/bulbasaur.png",
  "./assets/sprites/venusaur.png",
  "./assets/sprites/eevee.png",
  "./assets/sprites/sylveon.png",
  "./assets/sprites/riolu.png",
  "./assets/sprites/lucario.png",
  "./assets/sprites/gastly.png",
  "./assets/sprites/gengar.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((u) => cache.add(u)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
