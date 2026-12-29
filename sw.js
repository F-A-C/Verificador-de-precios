// Service worker: deja la app y sus librerías guardadas para usarla sin conexión.
// Al cambiar archivos, subí el número de VERSION para que los celulares actualicen la copia.
// Si agregás un archivo a js/, sumalo a ARCHIVOS (npm test avisa si falta).
const VERSION = "v21";
const CACHE = `verificador-precios-${VERSION}`;

const ARCHIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icono-192.png",
  "icono-512.png",
  "css/estilos.css",
  "js/datos.js",
  "js/escaneo.js",
  "js/catalogo.js",
  "js/listas.js",
  "js/vencimientos-admin.js",
  "js/stock.js",
  "js/revision.js",
  "js/cuenta.js",
  "js/gondola.js",
  "js/camara.js",
  "js/importar.js",
  "js/publicar.js",
  "js/precios-del-dia.js",
  "js/cambios-turno.js",
  "js/padron.js",
  "js/ofertas.js",
  "js/inicio.js",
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

/** Primero la red (así llegan las actualizaciones); sin conexión, la copia guardada. */
function primeroLaRed(req, clave) {
  return fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
    .then((resp) => {
      if (resp.ok) {
        const copia = resp.clone();
        caches.open(CACHE).then((c) => c.put(clave, copia));
      }
      return resp;
    })
    .catch(() => caches.match(clave).then((hit) => hit || Response.error()));
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const ruta = new URL(req.url).pathname;

  // El catálogo publicado siempre se pide a internet (la app guarda su propia copia)
  if (ruta.endsWith("/catalogo.json")) return;

  // La página
  if (req.mode === "navigate") {
    event.respondWith(primeroLaRed(req, "index.html"));
    return;
  }

  // El programa y los estilos cambian con cada versión: también primero la red,
  // para que nunca se mezcle una página nueva con un programa viejo.
  if (/\/(js|css)\/[^/]+$/.test(ruta)) {
    event.respondWith(primeroLaRed(req, new URL(req.url).pathname.replace(/^.*\/(js|css)\//, "$1/")));
    return;
  }

  // Librerías y fuentes (no cambian): primero la copia guardada.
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
