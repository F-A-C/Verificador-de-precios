// Service worker: deja la app y sus librerías guardadas para usarla sin conexión.
// Al cambiar archivos, subí el número de VERSION para que los celulares actualicen la copia.
const VERSION = "v4";
const CACHE = `verificador-precios-${VERSION}`;

const ARCHIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icono-192.png",
  "icono-512.png",
  "librerias/tailwind.js",
  "librerias/html5-qrcode.min.js",
  "librerias/xlsx.full.min.js",
  "librerias/inter.css",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa0ZL7SUc.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1pL7SUc.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa25L7SUc.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa2JL7SUc.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa2ZL7SUc.woff2",
  "librerias/fuentes/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa2pL7SUc.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // El catálogo publicado siempre se pide a internet (la app guarda su propia copia)
  if (new URL(req.url).pathname.endsWith("/catalogo.json")) return;

  // La página: primero la red (así llegan las actualizaciones); sin conexión, la copia guardada.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
        .then((resp) => {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put("index.html", copia));
          return resp;
        })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Librerías y fuentes: primero la copia guardada.
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((resp) => {
          if (resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return resp;
        })
    )
  );
});
