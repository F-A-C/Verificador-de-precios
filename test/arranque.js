// Prueba de arranque: abre index.html como lo haría un navegador y verifica que el programa
// inicie sin errores, tanto como administrador como como usuario común.
// Se ejecuta con: npm test
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const http = require("http");
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
let fallas = 0;

// Servidor local mínimo: así la página corre como en internet (con localStorage, fetch, etc.)
const tipos = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".css": "text/css", ".webmanifest": "application/json" };
const servidor = http.createServer((req, res) => {
  const ruta = decodeURIComponent(req.url.split("?")[0]);
  const archivo = path.join(raiz, ruta === "/" ? "index.html" : ruta);
  if (!archivo.startsWith(raiz) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": tipos[path.extname(archivo)] || "application/octet-stream" });
  res.end(fs.readFileSync(archivo));
});
// Tailwind solo da estilos y no funciona en el simulador: se omite
class Cargador extends ResourceLoader {
  fetch(url, o) {
    if (url.includes("tailwind.js")) return Promise.resolve(Buffer.from("window.tailwind={config:{}};"));
    return super.fetch(url, o);
  }
}

function falla(msg) {
  fallas++;
  console.error("  ✗ " + msg);
}

async function probar(nombre, hash, esperaAdmin, base) {
  console.log("• " + nombre);
  const errores = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errores.push(e.detail?.message || e.message));
  vc.on("error", (...a) => errores.push(a.join(" ")));
  
  const dom = await JSDOM.fromURL(base + hash, {
    runScripts: "dangerously",
    resources: new Cargador(),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      w.fetch = (u, o) => fetch(new URL(String(u), base).href, o);
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
      w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      w.addEventListener("error", (e) => errores.push(String(e.message)));
      w.addEventListener("unhandledrejection", (e) => errores.push("promesa: " + String(e.reason)));
    }
  });

  await new Promise((ok) => dom.window.addEventListener("load", ok));
  await new Promise((ok) => setTimeout(ok, 1500));
  const w = dom.window;
  const d = w.document;

  if (errores.length) errores.forEach((e) => falla("Error al arrancar: " + e));
  // Si el arranque se corta a la mitad, estas funciones del final del programa no llegan a existir
  if (typeof w.eval("typeof renderHistory") === "string" && w.eval("typeof renderHistory") !== "function") falla("El programa no terminó de iniciar (renderHistory no existe)");
  if (typeof w.eval("typeof setupCamTools") !== "string" || w.eval("typeof setupCamTools") !== "function") falla("Falta setupCamTools");

  // Todos los botones/elementos que el programa busca por id al arrancar tienen que existir
  const js = fs.readFileSync(path.join(raiz, "index.html"), "utf8").replace(/\r\n/g, "\n").split("<script>")[2].split("</script>")[0];
  const ids = [...new Set([...js.matchAll(/getElementById\("([^"]+)"\)\.(?:addEventListener|classList|textContent|disabled|className)/g)].map((m) => m[1]))];
  ids.filter((id) => !d.getElementById(id) && !js.includes(`id="${id}"`)).forEach((id) => falla(`Falta el elemento #${id}`));

  if (esperaAdmin === false) {
    const productos = w.eval("typeof products !== 'undefined' ? products.length : -1");
  if (!(productos > 100)) falla(`El catálogo no cargó (productos: ${productos})`);
  }

  const vistaAdmin = d.getElementById("view-admin");
  const navVisible = !d.getElementById("nav-main")?.classList.contains("hidden");
  if (esperaAdmin === false && vistaAdmin && !vistaAdmin.classList.contains("hidden")) falla("Un usuario común ve 'Excel y gestión'");

  // Búsqueda de punta a punta (con el catálogo compartido, solo para el usuario común)
  if (esperaAdmin === false) try {
    const out = w.eval("searchByText('leche').length");
    if (!(out > 0)) falla("La búsqueda de 'leche' no devolvió nada");
  } catch (e) {
    falla("Falló la búsqueda: " + e.message);
  }

  // Secciones plegables de Excel y gestión
  try {
    const secs = [...d.querySelectorAll("#view-admin > section")];
    const abiertas = () => secs.filter((s) => s.children[1] && !s.children[1].classList.contains("hidden")).length;
    if (secs.length < 8) falla("Faltan secciones en Excel y gestión (" + secs.length + ")");
    if (abiertas() !== 0) falla("Las secciones deberían empezar cerradas");
    secs[0].children[0].click();
    if (abiertas() !== 1) falla("Al tocar una sección debería abrirse solo esa");
    secs[1].children[0].click();
    if (abiertas() !== 1 || secs[0].children[1].classList.contains("hidden") === false) falla("Al abrir otra sección, la anterior debería cerrarse");
    secs[1].children[0].click();
    if (abiertas() !== 0) falla("Al tocar de nuevo la sección debería cerrarse");
    w.eval("startEditProduct(products[0])");
    if (abiertas() !== 1) falla("Editar un producto debería abrir su sección");
  } catch (e) {
    falla("Fallaron las secciones: " + e.message);
  }

  // Listas de Excel y gestión y cartel imprimible
  try {
    ["btn-show-weird", "btn-show-ending", "btn-show-expired"].forEach((id) => d.getElementById(id).click());
    if (d.getElementById("extra-list").classList.contains("hidden")) falla("La lista de ofertas no se mostró");
    let html = "";
    w.open = () => ({ document: { write: (x) => (html += x), close() {} } });
    w.eval("imprimirCartel(products[0])");
    if (!html.includes("<div class=\"pre\">")) falla("El cartel no se armó");
  } catch (e) {
    falla("Fallaron las listas o el cartel: " + e.message);
  }

  w.close();
  return navVisible;
}

(async () => {
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${servidor.address().port}/`;
  await probar("Usuario común", "", false, base);
  await probar("Administrador (#admin)", "#admin", true, base);
  servidor.close();
  if (fallas) {
    console.error(`\n${fallas} problema(s). NO se debe publicar así.`);
    process.exit(1);
  }
  console.log("\nTodo bien: la página arranca sin errores.");
})();
