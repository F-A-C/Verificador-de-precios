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
      w.print = () => {};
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
    w.eval("imprimirCartel(products[0])");
    if (!(d.getElementById("print-area")?.innerHTML || "").includes('class="num"')) falla("El cartel no se armó");
  } catch (e) {
    falla("Fallaron las listas o el cartel: " + e.message);
  }

  // Carteles que se juntan al escanear
  try {
    d.getElementById("btn-carteles").click();
    const n0 = w.eval("cartelesProductos().length");
    const a1 = w.eval("cartelesAgregar(products[0])");
    const a2 = w.eval("cartelesAgregar(products[0])");
    if (!a1 || a2) falla("El cartel repetido no se evitó");
    w.eval("cartelesAgregar(products[1])");
    if (w.eval("cartelesProductos().length") !== n0 + 2) falla("No se juntaron los carteles");
    if (d.getElementById("carteles-section").classList.contains("hidden")) falla("No se abrió el panel de carteles");
    if (esperaAdmin) {
      // Al escanear (o buscar) un producto con el panel abierto, se agrega solo
      const antes = w.eval("cartelesProductos().length");
      w.eval("(() => { const c = products[2].codigo_barras; renderResultCard(c, { raw: c, lookup: c, stripped: false, candidates: [c] }); })()");
      if (w.eval("cartelesProductos().length") !== antes + 1) falla("Lo escaneado no se agregó solo a los carteles");
    }
    d.getElementById("btn-carteles-print").click();
    if (!(d.getElementById("print-area")?.innerHTML || "").includes('class="k"')) falla("No se armaron los carteles juntados");
    d.getElementById("btn-carteles-clear").click();
    if (w.eval("cartelesProductos().length") !== 0) falla("No se vació la lista de carteles");
  } catch (e) {
    falla("Fallaron los carteles juntados: " + e.message);
  }

  // Ofertas vigentes (sector, orden, carteles), aviso al administrador y copia de seguridad
  try {
    d.getElementById("btn-show-live").click();
    const sel = d.getElementById("vig-sector");
    if (!sel) falla("No apareció la lista de ofertas vigentes");
    else {
      if (sel.options.length > 1) {
        sel.value = sel.options[1].value;
        sel.dispatchEvent(new w.Event("change"));
      }
      d.getElementById("vig-orden").value = "nombre";
      d.getElementById("vig-orden").dispatchEvent(new w.Event("change"));
      d.getElementById("vig-nuevas").checked = true;
      d.getElementById("vig-nuevas").dispatchEvent(new w.Event("change"));
      d.getElementById("vig-nuevas").checked = false;
      d.getElementById("vig-sector").value = "";
      d.getElementById("vig-print").click();
      if (esperaAdmin === false && !(d.getElementById("print-area")?.innerHTML || "").includes('class="k"')) falla("No se armaron los carteles de las ofertas");
    }
    w.eval("renderAvisoAdmin()");
    const copia = w.eval("textoCopiaSeguridad()");
    const antes = w.eval("products.length");
    const r1 = w.eval("restaurarCopia(" + JSON.stringify(copia) + ")");
    if (!r1.ok || w.eval("products.length") !== antes) falla("La copia de seguridad no se restauró bien: " + r1.msg);
    const r2 = w.eval('restaurarCopia("esto no es una copia")');
    if (r2.ok || w.eval("products.length") !== antes) falla("Se aceptó una copia inválida");
  } catch (e) {
    falla("Fallaron ofertas vigentes/copia: " + e.message);
  }

  // Cartel de pantalla completa con los datos del producto
  try {
    const popup = w.eval("showScanPopup(products[0], '123456789012', 1000, '12345678901'), document.getElementById('scan-popup-box').innerHTML");
    ["Código en base", "Int:", "Código leído", "Buscado sin último dígito"].forEach((x) => {
      if (!popup.includes(x)) falla("La pantalla completa no muestra: " + x);
    });
    w.eval("hideScanPopup()");
  } catch (e) {
    falla("Falló la pantalla completa: " + e.message);
  }

  if (!/^v\d+$/.test((d.getElementById("app-version")?.textContent || "").trim())) falla("No se muestra la versión de la app");

  // Combos: al ver cualquiera de los productos del combo, aparece el combo con su precio
  try {
    w.eval(`(() => {
      const base = { en_oferta: false, precio_oferta: null, concepto: "", desde: "", hasta: "", sector: "", es_combo: false };
      products.push({ ...base, codigo_interno: "9011", codigo_barras: "9990000000011", nombre: "PRODUCTO A DE PRUEBA", precio_regular: 3000 });
      products.push({ ...base, codigo_interno: "9022", codigo_barras: "9990000000022", nombre: "PRODUCTO B DE PRUEBA", precio_regular: 2500 });
      products.push({ ...base, codigo_interno: "9011|9022", codigo_barras: "9990000000011| 9990000000022", nombre: "COMBO A + B DE PRUEBA", precio_regular: 5500, precio_oferta: 4400, en_oferta: true, concepto: "COMBO", desde: "01/01/2020", hasta: "01/01/2099", sector: "Combos", es_combo: true });
    })()`);
    for (const cod of ["9990000000011", "9990000000022"]) {
      w.eval(`renderResultCard("${cod}", { raw: "${cod}", lookup: "${cod}", stripped: false, candidates: ["${cod}"] })`);
      const tarjeta = d.getElementById("result-card").innerHTML;
      if (!tarjeta.includes("Este producto tiene combo") || !tarjeta.includes("COMBO A + B DE PRUEBA") || !tarjeta.includes("4.400")) falla("La tarjeta del producto " + cod + " no muestra el combo con su precio");
      const popup = w.eval(`showScanPopup(products.find((p) => p.codigo_barras === "${cod}"), "${cod}", 1000, "${cod}"), document.getElementById("scan-popup-box").innerHTML`);
      if (!popup.includes("Este producto tiene combo") || !popup.includes("4.400")) falla("La pantalla completa del producto " + cod + " no muestra el combo");
      w.eval("hideScanPopup()");
    }
    // En la lista de resultados de una búsqueda también se avisa
    w.eval('renderSearchResults("prueba", [products.find((p) => p.codigo_barras === "9990000000011")])');
    if (!d.getElementById("search-results-list").innerHTML.includes("TIENE COMBO")) falla("La lista de resultados no avisa que el producto tiene combo");
    // El combo vencido no se ofrece, y el combo no se ofrece a sí mismo
    w.eval('products.find((p) => p.es_combo && p.nombre.includes("DE PRUEBA")).hasta = "01/01/2021"');
    if (w.eval('combosDeProducto(products.find((p) => p.codigo_barras === "9990000000011")).length') !== 0) falla("Se ofreció un combo vencido");
    w.eval('products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA"))');
  } catch (e) {
    falla("Fallaron los combos: " + e.message);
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
