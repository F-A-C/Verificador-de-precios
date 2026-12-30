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
class Cargador extends ResourceLoader {}

function falla(msg) {
  fallas++;
  console.error("  ✗ " + msg);
}

/** El programa: los archivos js/ en el orden en que index.html los carga, uno detrás de otro. */
function leerPrograma() {
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8").replace(/\r\n/g, "\n");
  const archivos = [...html.matchAll(/<script src="(js\/[\w.-]+\.js)"><\/script>/g)].map((m) => m[1]);
  if (!archivos.length) falla("index.html no carga ningún archivo de js/");
  return { html, archivos, js: archivos.map((a) => fs.readFileSync(path.join(raiz, a), "utf8").replace(/\r\n/g, "\n")).join("\n") };
}

/** Un botón que está en el HTML DESPUÉS del programa que le pone el clic corta todo el arranque en el navegador real. */
function revisarOrdenDeBotones() {
  const { html, js, archivos } = leerPrograma();
  // Los celulares buscan la versión en index.html para avisar que hay una nueva
  if (!/const APP_VERSION = "\d+"/.test(html)) falla('index.html no tiene const APP_VERSION = "...": los celulares no se enterarían de las versiones nuevas');
  // La copia sin conexión tiene que incluir todos los archivos del programa
  const sw = fs.readFileSync(path.join(raiz, "sw.js"), "utf8");
  ["css/estilos.css", ...archivos].filter((a) => !sw.includes('"' + a + '"')).forEach((a) => falla("sw.js no guarda " + a + " para usar sin conexión"));
  const usoPos = html.indexOf('<script src="js/');
  const re = /^ {4}document\.getElementById\("([\w-]+)"\)\.addEventListener/gm;
  let m;
  while ((m = re.exec(js))) {
    const pos = html.indexOf('id="' + m[1] + '"');
    if (pos < 0) falla("El botón " + m[1] + " no existe en la página");
    else if (pos > usoPos) falla("El elemento " + m[1] + " está después del programa que le pone el clic: hay que moverlo antes de los <script src=\"js/...\">");
  }
}

async function probar(nombre, hash, esperaAdmin, base) {
  console.log("• " + nombre);
  const errores = [];
  const conClic = new Set();
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errores.push(e.detail?.message || e.message));
  vc.on("error", (...a) => errores.push(a.join(" ")));
  
  const dom = await JSDOM.fromURL(base + hash, {
    runScripts: "dangerously",
    resources: new Cargador(),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(w) {
      // Un dispositivo que ya es administrador (el link #admin en uno nuevo pide el PIN: se prueba aparte)
      if (esperaAdmin) w.localStorage.setItem("verificador_admin_v1", "1");
      // El simulador no trae criptografía ni TextEncoder: se usan los de Node
      if (!w.crypto.subtle) Object.defineProperty(w.crypto, "subtle", { value: require("crypto").webcrypto.subtle });
      if (!w.TextEncoder) w.TextEncoder = TextEncoder;
      w.fetch = (u, o) => fetch(new URL(String(u), base).href, o);
      w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
      w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      w.print = () => {};
      w.addEventListener("error", (e) => errores.push(String(e.message)));
      const agrega = w.EventTarget.prototype.addEventListener;
      w.EventTarget.prototype.addEventListener = function (tipo, ...r) {
        if (tipo === "click") conClic.add(this);
        return agrega.call(this, tipo, ...r);
      };
      w.addEventListener("unhandledrejection", (e) => errores.push("promesa: " + String(e.reason)));
    }
  });

  await new Promise((ok) => dom.window.addEventListener("load", ok));
  await new Promise((ok) => setTimeout(ok, 1500));
  const w = dom.window;
  // El lector de Excel (casi 900 KB) no se baja al abrir la página: solo al usarlo
  if (w.XLSX) falla("El lector de Excel se carga al abrir la página (debería cargarse recién al usarlo)");
  if (!(await w.eval("cargarXLSX()"))) falla("No se pudo cargar el lector de Excel");
  // Fechas del Excel de ofertas: los errores típicos se corrigen solos
  {
    const serial = (y, m, d) => (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5;
    const casos = [
      // [desde, hasta, desde esperado, hasta esperado, ¿se corrige?]
      ["02/12/2026", "06/01/2027", "02/12/2026", "06/01/2027", false],
      ["2/12/26", "6-1-2027 00:00", "02/12/2026", "06/01/2027", false],
      ["01/12/2026", "31/12/2026", "01/12/2026", "31/12/2026", false],
      [serial(2026, 2, 12), serial(2027, 6, 1), "02/12/2026", "06/01/2027", true], // Excel dio vuelta las dos
      ["19/12/2026", serial(2027, 6, 1), "19/12/2026", "06/01/2027", true], // Excel dio vuelta solo la que podía
      ["19/12/2026", "06/01/2026", "19/12/2026", "06/01/2027", true], // año mal en Hasta
      ["12/19/2026", "06/01/2027", "19/12/2026", "06/01/2027", true], // escrita mes/día
      ["06-ene-2027", String(serial(2027, 1, 20)), "06/01/2027", "20/01/2027", false],
      ["pronto", "", "pronto", "", false]
    ];
    casos.forEach(([d, h, ed, eh, corrige]) => {
      const f = w.arreglarFechasOferta(d, h);
      if (f.desde !== ed || f.hasta !== eh || Boolean(f.cambios.length) !== corrige)
        falla(`Fechas ${d} → ${h}: quedó ${f.desde} → ${f.hasta} (${f.cambios.join("; ") || "sin cambios"})`);
    });
    const fila = w.parse13ColRow(["1", "", "7790000000001", "PRUEBA FECHAS", 100, 80, 20, "", "", "", "19/12/2026", "06/01/2026", ""], "mensual");
    if (!fila.fechasArregladas || fila.hasta !== "06/01/2027") falla("parse13ColRow no corrige el año de Hasta");
    if (/fechasArregladas/.test(JSON.stringify(fila)) || "fechasArregladas" in { ...fila }) falla("La nota de fechas corregidas pasa al catálogo");
    if (!/Se corrigieron solas/.test(w.fechasArregladasHtml([fila]))) falla("No se muestra el resumen de fechas corregidas");
    if (w.checkOfferRows([fila]).length) falla("Una fecha corregida sola no debería frenar la publicación");
    const combo = w.parseCombo10ColRow(["1", "", "", "7790000000002", "COMBO", 100, 80, 20, serial(2026, 2, 12), serial(2027, 6, 1)], "combo");
    if (combo.desde !== "02/12/2026" || combo.hasta !== "06/01/2027") falla("El combo no corrige fechas dadas vuelta");
  }
  // La librería de la cámara no está en index.html (bloqueaba la primera pantalla): se baja después de mostrarla
  if (/html5-qrcode/.test(leerPrograma().html)) falla("index.html carga la librería de la cámara antes de mostrar la pantalla");
  if (!(await w.eval("cargarLibCamara()")) || !w.Html5Qrcode) falla("No se pudo cargar la librería de la cámara");
  else {
    const op = w.eval("opcionesLector()");
    if (!op.experimentalFeatures?.useBarCodeDetectorIfSupported) falla("La cámara no usa el lector de códigos del celular");
    if (!op.formatsToSupport?.length || op.formatsToSupport.includes(w.Html5QrcodeSupportedFormats.QR_CODE)) falla("La cámara debería buscar solo códigos de barras de productos");
    const z = w.eval("zonaDeLectura(360, 640)");
    if (!(z.width > 260 && z.height >= 80 && z.width <= 360)) falla("Recuadro de lectura raro: " + JSON.stringify(z));
  }
  const d = w.document;

  if (errores.length) errores.forEach((e) => falla("Error al arrancar: " + e));
  // Si el arranque se corta a la mitad, estas funciones del final del programa no llegan a existir
  if (typeof w.eval("typeof renderHistory") === "string" && w.eval("typeof renderHistory") !== "function") falla("El programa no terminó de iniciar (renderHistory no existe)");
  if (typeof w.eval("typeof setupCamTools") !== "string" || w.eval("typeof setupCamTools") !== "function") falla("Falta setupCamTools");

  // Todos los botones/elementos que el programa busca por id al arrancar tienen que existir
  const { js } = leerPrograma();
  const ids = [...new Set([...js.matchAll(/getElementById\("([^"]+)"\)\.(?:addEventListener|classList|textContent|disabled|className)/g)].map((m) => m[1]))];
  ids.filter((id) => !d.getElementById(id) && !js.includes(`id="${id}"`)).forEach((id) => falla(`Falta el elemento #${id}`));
  // Dos funciones con el mismo nombre: la segunda pisa a la primera sin avisar
  const nombres = [...js.matchAll(/^ {4}(?:async )?function (\w+)\s*\(/gm)].map((m) => m[1]);
  [...new Set(nombres.filter((n, i) => nombres.indexOf(n) !== i))].forEach((n) => falla(`La función ${n} está escrita dos veces`));

  if (esperaAdmin === false) {
    const productos = w.eval("typeof products !== 'undefined' ? products.length : -1");
  if (!(productos > 100)) falla(`El catálogo no cargó (productos: ${productos})`);
  }

  const vistaAdmin = d.getElementById("view-admin");
    if (esperaAdmin === false && vistaAdmin && !vistaAdmin.classList.contains("hidden")) falla("Un usuario común ve 'Excel y gestión'");

  // Navegación por secciones: se ve una sola, se resalta su botón y no se pierde lo cargado
  try {
    const vistas = ["view-scanner", "view-carteles", "view-admin", "view-gestion", "view-stock", "view-herramientas"];
    const visibles = () => vistas.filter((id) => !d.getElementById(id).classList.contains("hidden"));
    if (visibles().join() !== "view-scanner") falla("Al abrir la app no se ve solo Precios: " + visibles());
    d.getElementById("search-input").value = "texto que no se borra";
    d.querySelector('#nav-mas-menu [data-ir-vista="stock"]').click();
    if (visibles().join() !== "view-stock") falla("El menú Más no lleva a Stock y vencimientos: " + visibles());
    if (!d.getElementById("tab-mas").classList.contains("activa")) falla("No se resalta Más estando en Stock y vencimientos");
    d.getElementById("tab-herramientas").click();
    if (visibles().join() !== "view-herramientas" || !d.getElementById("tab-herramientas").classList.contains("activa")) falla("No se puede ir a Herramientas");
    d.getElementById("tab-gestion").click();
    if (esperaAdmin && visibles().join() !== "view-gestion") falla("No se puede ir a Gestión");
    if (!esperaAdmin && visibles().join() !== "view-scanner") falla("Un usuario común entra a Gestión");
    if (d.body.classList.contains("es-admin") !== Boolean(esperaAdmin)) falla("La barra no sabe si es administrador");
    d.getElementById("tab-scanner").click();
    if (visibles().join() !== "view-scanner" || !d.getElementById("tab-scanner").classList.contains("activa")) falla("No se vuelve a Precios");
    if (d.getElementById("search-input").value !== "texto que no se borra") falla("Cambiar de sección borra la búsqueda");
    d.getElementById("search-input").value = "";
    // Cada sección plegable está en una de las partes de la app
    if (esperaAdmin) {
      const en = (id) => d.getElementById(id).closest("[data-vista]")?.id;
      const donde = { "carteles-section": "view-carteles", "gondola-section": "view-carteles", "publicar-box": "view-admin", "base-box": "view-admin", "padron-box": "view-admin", "histp-section": "view-admin", "cons-section": "view-admin", "catalog-tbody": "view-admin", "excel-file-input": "view-gestion", "turno-box": "view-gestion", "stock-box": "view-stock", "faltantes-box": "view-stock", "venc-box": "view-stock", "stock-carga-box": "view-stock", "btn-cuenta": "view-herramientas", "btn-cliente": "view-herramientas", "result-card": "view-scanner", "multi-box": "view-scanner" };
      Object.entries(donde).forEach(([id, v]) => { if (en(id) !== v) falla(`${id} está en ${en(id)} y no en ${v}`); });
      // Abrir una sección de otra parte (por ejemplo, desde un aviso) pasa a esa parte
      w.eval('abrirSeccionAdmin(document.getElementById("turno-box"))');
      if (visibles().join() !== "view-gestion") falla("Abrir una sección de Gestión desde otra parte no pasa a Gestión");
      w.eval("abrirSeccionAdmin(null); mostrarVista('precios')");
    }
  } catch (e) {
    falla("Falló la prueba de la navegación: " + e.message);
  }

  // Pausa de la cámara: 3 s después de cada lectura y el mismo producto no se repite mientras se lo apunta
  try {
    w.eval("lastScanCode = ''; lastScanTime = 0; pausaEscaneoHasta = 0");
    const ok = (c, t) => w.eval(`escaneoAceptado("${c}", ${t})`);
    if (!ok("111", 1000)) falla("La primera lectura no se toma");
    if (ok("222", 2500)) falla("Se lee otro código antes de los 3 segundos");
    if (!ok("222", 4100)) falla("Pasados 3 segundos no se lee otro código");
    // Sigue apuntando al 222 (lecturas cada medio segundo): no se repite
    for (let t = 4600; t <= 9100; t += 500) if (ok("222", t)) falla("Se repite el mismo producto mientras se lo sigue apuntando: " + t);
    if (!ok("222", 12200)) falla("El mismo producto, sacado y vuelto a apuntar, no se lee");
    w.eval("lastScanCode = ''; lastScanTime = 0; pausaEscaneoHasta = 0");
  } catch (e) {
    falla("Falló la prueba de la pausa de la cámara: " + e.message);
  }

  // Escanear desde Carteles: lo leído va a la lista de carteles o a la de etiquetas de góndola, no a la tarjeta de Precios
  if (esperaAdmin) try {
    w.eval("localStorage.removeItem(CARTELES_KEY); localStorage.removeItem(GONDOLA_KEY); cartelesRender(); gondolaRender()");
    const sinOferta = "(p) => !p.es_combo && p.codigo_barras && getPriceSummary(withSiblingOffer(p)).kind === 'regular'";
    const cod = w.eval(`products.find(${sinOferta}).codigo_barras`);
    const tarjetaAntes = d.getElementById("result-card").innerHTML;
    w.eval(`agregarEscaneado("gondola", applyScanRule("${cod}", true))`);
    if (w.eval("gondolaItems().length") !== 1 || w.eval("cartelesProductos().length") !== 0) falla("Escanear para góndola no suma solo a las etiquetas de góndola");
    if (!/✓ Agregada/.test(d.getElementById("cam-msg-gondola").textContent)) falla("Escanear para góndola no avisa qué agregó: " + d.getElementById("cam-msg-gondola").textContent);
    w.eval(`agregarEscaneado("gondola", applyScanRule("${cod}", true))`);
    if (!/✓ Agregada/.test(d.getElementById("cam-msg-gondola").textContent)) falla("Seguir apuntando al mismo producto tapa el aviso de agregado");
    w.eval(`agregarEscaneado("carteles", applyScanRule("${cod}", true))`);
    if (w.eval("cartelesProductos().length") !== 1 || !/✓ Agregado/.test(d.getElementById("cam-msg-carteles").textContent)) falla("Escanear para cartelería no suma a los carteles");
    w.eval('agregarEscaneado("carteles", applyScanRule("0000000000017", true))');
    if (!/No se encontró/.test(d.getElementById("cam-msg-carteles").textContent)) falla("Escanear un código que no está no avisa");
    const combo = w.eval("(products.find((p) => p.es_combo) || {}).codigo_barras");
    if (combo) {
      w.eval(`agregarEscaneado("gondola", applyScanRule("${combo}", true))`);
      if (w.eval("gondolaItems().length") !== 1 || !/combos no llevan/.test(d.getElementById("cam-msg-gondola").textContent)) falla("Un combo se agrega a las etiquetas de góndola");
    }
    // Un producto en oferta escaneado para góndola: avisa, sugiere el cartel de oferta y no se agrega solo
    const oferta = w.eval("(products.find((p) => !p.es_combo && p.codigo_barras && getPriceSummary(withSiblingOffer(p)).kind !== 'regular') || {}).codigo_barras");
    if (!oferta) falla("Los datos de prueba no tienen un producto en oferta");
    else {
      w.eval("localStorage.removeItem(CARTELES_KEY); cartelesRender()");
      const g0 = w.eval("gondolaItems().length");
      w.eval(`agregarEscaneado("gondola", applyScanRule("${oferta}", true))`);
      const msg = d.getElementById("cam-msg-gondola");
      if (!/está en oferta/.test(msg.textContent) || !/cartel de oferta/.test(msg.textContent)) falla("Escanear para góndola un producto en oferta no avisa: " + msg.textContent);
      if (w.eval("gondolaItems().length") !== g0 || w.eval("cartelesProductos().length") !== 0) falla("Un producto en oferta escaneado para góndola se agrega solo");
      msg.querySelector('[data-oferta="cartel"]').click();
      if (w.eval("cartelesProductos().length") !== 1 || w.eval("gondolaItems().length") !== g0) falla("\"Pasar a cartel de oferta\" no lo suma a carteles");
      w.eval("ultimoAgregado = { c: '', t: 0 }");
      w.eval(`agregarEscaneado("gondola", applyScanRule("${oferta}", true))`);
      d.getElementById("cam-msg-gondola").querySelector('[data-oferta="gondola"]').click();
      if (w.eval("gondolaItems().length") !== g0 + 1) falla("\"Agregar igual a góndola\" no lo suma a las etiquetas");
    }
    if (d.getElementById("result-card").innerHTML !== tarjetaAntes) falla("Escanear desde Carteles cambia la tarjeta de Precios");
    // Vista previa de las etiquetas: el botón existe y las hojas que muestra son las mismas del PDF
    if (!d.getElementById("btn-gondola-ver")) falla("Falta el botón de vista previa de las etiquetas de góndola");
    // Después de bajar el PDF pregunta si ya se imprimieron; "Sí, vaciar" vacía la lista
    w.eval("descargarArchivo = () => {}");
    if (w.eval("gondolaItems().length")) {
      d.getElementById("btn-gondola-pdf").click();
      if (d.getElementById("gondola-impresas").classList.contains("hidden")) falla("Después de bajar el PDF de etiquetas no pregunta si ya se imprimieron");
      d.getElementById("btn-gondola-impresas-vaciar").click();
      if (w.eval("gondolaItems().length") !== 0 || !d.getElementById("gondola-impresas").classList.contains("hidden")) falla("\"Sí, vaciar la lista\" no vacía las etiquetas");
    } else falla("No hay etiquetas para probar la pregunta de vaciar");
    const e22 = Array(22).fill({ barras: "7790895640490", interno: "9801", nombre: "PRUEBA", precio: 2500 });
    if (w.eval(`gondolaPaginas(${JSON.stringify(e22)}, "29/12/2026").length`) !== 2) falla("La vista previa no arma 2 hojas para 22 etiquetas");
    if (!d.getElementById("btn-cam-carteles") || !d.getElementById("btn-cam-gondola").closest("#gondola-section")) falla("Faltan los botones de escanear en Carteles");
    w.eval("localStorage.removeItem(CARTELES_KEY); localStorage.removeItem(GONDOLA_KEY); cartelesRender(); gondolaRender(); ultimoAgregado = { c: '', t: 0 }");
  } catch (e) {
    falla("Falló la prueba de escanear desde Carteles: " + e.message);
  }

  // PDF: un texto que no entra se angosta y, si ni así entra, se achica la letra (nunca se pasa de su caja)
  try {
    const anchoFinal = (txt, s, max) => w.eval(`(() => { const r = pdfTxt(${JSON.stringify(txt)}, 0, 0, ${s}, { max: ${max} }); const m = r.match(/\\/F1 ([\\d.]+) Tf ([\\d.]+) Tz/); return pdfAncho(${JSON.stringify(txt)}, Number(m[1]), "F1") * Number(m[2]) / 100; })()`);
    const largo = anchoFinal("SUPERCALIFRAGILISTICOESPIALIDOSOEXTRALARGOSINESPACIOSYMAS", 9.5, 120);
    if (!(largo <= 120.01)) falla("Una palabra muy larga se sale de su caja en el PDF: " + largo);
    if (Math.abs(anchoFinal("CORTO", 9.5, 120) - w.eval('pdfAncho("CORTO", 9.5, "F1")')) > 0.01) falla("Un texto corto cambia de tamaño en el PDF");
  } catch (e) {
    falla("Falló la prueba de textos del PDF: " + e.message);
  }

  // PDF: el ancho de las letras es el de la Helvetica del PDF, igual en cualquier celular (no la letra del navegador)
  try {
    const a = w.eval('pdfAncho("PASM ENTRENUTS MANI COCO 370X", 11, "F1")');
    if (Math.abs(a - 198.022) > 0.01) falla("El ancho de la letra del PDF no es el de Helvetica negrita: " + a);
    if (Math.abs(w.eval('pdfAncho("Ñ", 10, "F1")') - 7.22) > 0.001) falla("La Ñ no se mide como N en el PDF");
    // Etiqueta de góndola (21 por hoja, con espacio entre etiquetas): ese nombre va en 2 renglones
    const cw = (595.28 - 28 - 12) / 3;
    const l = w.eval(`(() => { let n = pdfLineas("PASM ENTRENUTS MANI COCO 370X", 11, "F1", ${cw} - 14, 1); if (pdfAncho(n[0], 11, "F1") > ${cw} - 14) n = pdfLineas("PASM ENTRENUTS MANI COCO 370X", 9.5, "F1", 0, 2); return n; })()`);
    if (l.length !== 2) falla("Un nombre que no entra en un renglón de la etiqueta no se parte en dos: " + JSON.stringify(l));
  } catch (e) {
    falla("Falló la prueba del ancho de letra del PDF: " + e.message);
  }

  // Hoja de etiquetas de góndola como la del sistema: 21 por hoja, recuadro de 59.8 × 34.6 mm (el borde va
  // 1 punto achicado hacia adentro), 1 mm entre etiquetas y 10.1 mm arriba
  try {
    const gs = w.eval("gondolaGrilla()");
    const mm = (v) => Math.round((v * 25.4) / 72 * 10) / 10;
    const b = 2 * gs.k;
    if (gs.porHoja !== 21) falla("Las etiquetas de góndola no son 21 por hoja: " + gs.porHoja);
    if (mm(gs.cw - b) !== 59.8 || mm(gs.ch - b) !== 34.6 || mm(gs.my + gs.k) !== 10.1) falla(`La etiqueta no mide 59.8 × 34.6 mm con 10.1 mm arriba: ${mm(gs.cw - b)} × ${mm(gs.ch - b)}, ${mm(gs.my + gs.k)}`);
    if (mm(gs.gx + b) !== 1 || mm(gs.gy + b) !== 1) falla(`El espacio entre etiquetas no es de 1 mm: ${mm(gs.gx + b)}, ${mm(gs.gy + b)}`);
    if (gs.mx < 10 || gs.my + 7 * gs.ch + 6 * gs.gy > 841.89 - 20) falla("Las etiquetas de góndola no entran en la hoja");
    // La letra del precio (JetBrains Mono) va dentro del PDF y se usa en el precio
    const pdf = w.eval('String.fromCharCode(...gondolaPdf([{ barras: "7790710334535", interno: "803", nombre: "YERH CBSE H.SERRANAS 500X", precio: 2485 }], "29/12/2026"))');
    if (!/\/FontFile2 9 0 R/.test(pdf) || !/\/BaseFont \/JetBrainsMono-Bold/.test(pdf)) falla("El PDF de etiquetas no lleva la letra del precio");
    if (!/\/F5 [\d.]+ Tf [\d.]+ Tz [\d.]+ [\d.]+ Td \(\$ 2,485\) Tj/.test(pdf)) falla("El precio de la etiqueta no usa la letra del sistema");
  } catch (e) {
    falla("Falló la prueba de la hoja de etiquetas: " + e.message);
  }

  // Formato de los importes: miles con coma, decimales con punto, siempre 2 decimales (no cambia el valor guardado)
  try {
    const f = w.eval("[1000, 10000, 15999.9, 125000, 1250000.5, 0, 2530.257, -40].map(formatMoney)");
    const esperado = ["$ 1,000.00", "$ 10,000.00", "$ 15,999.90", "$ 125,000.00", "$ 1,250,000.50", "$ 0.00", "$ 2,530.26", "-$ 40.00"];
    if (JSON.stringify(f) !== JSON.stringify(esperado)) falla("El formato de los precios no es 1,000.00: " + JSON.stringify(f));
    if (JSON.stringify(w.eval("[1250000.5, 99].map(precioPartes)")) !== JSON.stringify([["1,250,000", "50"], ["99", "00"]])) falla("El precio partido para la etiqueta de góndola está mal");
    if (w.eval('claseLargoPrecio("1,250,000.00")') !== " muy-largo" || w.eval('claseLargoPrecio("999.00")') !== "") falla("Los precios largos no se achican en el cartel");
  } catch (e) {
    falla("Falló la prueba del formato de precios: " + e.message);
  }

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
    if (esperaAdmin && (d.getElementById("carteles-section").classList.contains("hidden") || d.getElementById("view-carteles").classList.contains("hidden"))) falla("No se abrió la sección de carteles");
    if (!esperaAdmin && !d.getElementById("view-carteles").classList.contains("hidden")) falla("Un usuario común entra a la sección de carteles");
    if (esperaAdmin) {
      // Al escanear (o buscar) un producto con el panel abierto, se agrega solo
      const antes = w.eval("cartelesProductos().length");
      w.eval("(() => { const c = products[2].codigo_barras; renderResultCard(c, { raw: c, lookup: c, stripped: false, candidates: [c] }); })()");
      if (w.eval("cartelesProductos().length") !== antes + 1) falla("Lo escaneado no se agregó solo a los carteles");
    }
    d.getElementById("btn-carteles-print").click();
    if (!/class="k[ "]/.test(d.getElementById("print-area")?.innerHTML || "")) falla("No se armaron los carteles juntados");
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
      if (esperaAdmin === false && !/class="k[ "]/.test(d.getElementById("print-area")?.innerHTML || "")) falla("No se armaron los carteles de las ofertas");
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
    const popup = w.eval("showScanPopup(products.find((p) => p.codigo_interno), '123456789012', 1000, '12345678901'), document.getElementById('scan-popup-box').innerHTML");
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
      if (!tarjeta.includes("Este producto tiene combo") || !tarjeta.includes("COMBO A + B DE PRUEBA") || !tarjeta.includes("4,400.00")) falla("La tarjeta del producto " + cod + " no muestra el combo con su precio");
      const popup = w.eval(`showScanPopup(products.find((p) => p.codigo_barras === "${cod}"), "${cod}", 1000, "${cod}"), document.getElementById("scan-popup-box").innerHTML`);
      if (!popup.includes("Este producto tiene combo") || !popup.includes("4,400.00")) falla("La pantalla completa del producto " + cod + " no muestra el combo");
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

  // Precio destacado (oferta con el mismo precio que el regular): se toma como está en el Excel
  try {
    const r = w.eval(`(() => {
      const p = { codigo_interno: "9033", codigo_barras: "9990000000033", nombre: "JAMON DESTACADO DE PRUEBA X KG", precio_regular: 13990, precio_oferta: 13990, en_oferta: true, concepto: "Destadado", llevando: "x kg", desde: "01/01/2020", hasta: "01/01/2099", es_combo: false };
      products.push(p);
      const s = getPriceSummary(p);
      renderResultCard(p.codigo_barras, { raw: p.codigo_barras, lookup: p.codigo_barras, stripped: false, candidates: [p.codigo_barras] });
      const tarjeta = document.getElementById("result-card").innerHTML;
      showScanPopup(p, p.codigo_barras, 1000, p.codigo_barras);
      const popup = document.getElementById("scan-popup-box").innerHTML;
      hideScanPopup();
      const cartel = cartelBloque(p);
      products = products.filter((x) => x !== p);
      return { kind: s.kind, destacada: s.destacada, tarjeta, popup, cartel, ofertasRaras: ofertasRaras([p]).length };
    })()`);
    if (r.kind !== "oferta" || !r.destacada) falla("El precio destacado no se toma como oferta");
    if (!r.tarjeta.includes("DESTACADO") || !r.popup.includes("DESTACADO") || !r.cartel.includes("DESTACADO")) falla("No se muestra la etiqueta DESTACADO");
    if (r.popup.includes("line-through")) falla("El precio destacado muestra un precio regular tachado");
    if (r.ofertasRaras !== 0) falla("Un precio destacado se marca como raro");
  } catch (e) {
    falla("Fallaron los precios destacados: " + e.message);
  }

  // Carteles: copias por producto y cartel de combo
  try {
    w.eval(`(() => {
      const base = { en_oferta: false, precio_oferta: null, concepto: "", desde: "", hasta: "", sector: "", es_combo: false };
      products.push({ ...base, codigo_interno: "9044", codigo_barras: "9990000000044", nombre: "PRODUCTO C DE PRUEBA", precio_regular: 100 });
      products.push({ ...base, codigo_interno: "9055", codigo_barras: "9990000000055", nombre: "PRODUCTO D DE PRUEBA", precio_regular: 200 });
      products.push({ ...base, codigo_interno: "9044|9055", codigo_barras: "9990000000044| 9990000000055", nombre: "1 PRODUCTO C + 1 PRODUCTO D", precio_regular: 300, precio_oferta: 250, en_oferta: true, concepto: "COMBO", desde: "01/01/2020", hasta: "01/01/2099", es_combo: true });
      lsRemove("verificador_carteles_v1");
      cartelesAgregar(products.find((p) => p.codigo_barras === "9990000000044"));
      cartelesAgregar(products.find((p) => p.es_combo && p.nombre.startsWith("1 PRODUCTO C")));
    })()`);
    d.querySelector("#carteles-list [data-mas]").click();
    d.querySelector("#carteles-list [data-mas]").click();
    if (w.eval("cartelesItems().reduce((a, x) => a + x.q, 0)") !== 4) falla("Las copias de los carteles no se suman bien");
    d.getElementById("btn-carteles-print").click();
    const area = d.getElementById("print-area").innerHTML;
    if ((area.match(/class="k( kombo)?"/g) || []).length !== 4) falla("No se imprimieron las 4 copias de los carteles");
    if (!area.includes("COMBO") || !area.includes("SKU 9044|9055")) falla("El cartel del combo no se armó");
    // Lo impreso queda marcado y no se vuelve a imprimir
    if (w.eval("cartelesItems().some((x) => !x.i)")) falla("Los carteles impresos no quedaron marcados");
    if (!d.getElementById("carteles-list").textContent.includes("impreso")) falla("La lista no muestra lo ya impreso");
    if (!d.getElementById("btn-carteles-print").textContent.includes("Volver a imprimir")) falla("Debería ofrecer volver a imprimir cuando todo está impreso");
    w.eval(`cartelesAgregar(products.find((p) => p.codigo_barras === "9990000000055"))`);
    if (w.eval("cartelesAImprimir().length") !== 1) falla("Solo debería quedar un cartel pendiente");
    d.getElementById("btn-carteles-impresos").click();
    if (w.eval("cartelesItems().length") !== 1) falla("'Quitar impresos' no dejó solo el pendiente");
    // Varios de una vez, sin repetir
    const n1 = w.eval(`cartelesAgregarVarios(products.filter((p) => !p.es_combo).slice(0, 30))`);
    const n2 = w.eval(`cartelesAgregarVarios(products.filter((p) => !p.es_combo).slice(0, 30))`);
    if (n1 < 1 || n2 !== 0) falla("Agregar varios carteles repite productos (" + n1 + " y " + n2 + ")");
    w.eval('lsRemove("verificador_carteles_v1"); products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA") && !String(p.nombre).includes("1 PRODUCTO C"))');
  } catch (e) {
    falla("Fallaron las copias o el cartel de combo: " + e.message);
  }

  // Ofertas vigentes -> lista de carteles, y aviso de lo que vence mañana
  try {
    w.eval('lsRemove("verificador_carteles_v1")');
    d.getElementById("btn-show-live").click();
    d.getElementById("vig-agregar").click();
    const agregados = w.eval("cartelesLeer().length");
    if (agregados < 1) falla("'Agregar a la lista de carteles' no agregó nada");
    d.getElementById("vig-agregar").click();
    if (w.eval("cartelesLeer().length") !== agregados) falla("Agregar dos veces repitió carteles");
    w.eval('lsRemove("verificador_carteles_v1"); cartelesRender()');
    if (esperaAdmin) {
      w.eval(`(() => {
        const m = new Date(Date.now() + 86400000);
        const f = String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear();
        products.push({ codigo_interno: "9099", codigo_barras: "9990000000099", nombre: "VENCE MANANA DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: "01/01/2020", hasta: f, sector: "", es_combo: false });
        renderAvisoAdmin();
      })()`);
      if (!/vence/.test(d.getElementById("admin-aviso").textContent)) falla("El aviso del administrador no menciona las ofertas que vencen mañana");
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      (d.querySelector('#admin-aviso [data-ir="manana"]') || d.getElementById("admin-aviso")).click();
      let el = d.getElementById("extra-list");
      let visible = !el.textContent.includes("No hay ofertas") && el.textContent.includes("VENCE MANANA");
      for (; el && el !== d.body; el = el.parentElement) if (el.classList.contains("hidden")) visible = false;
            if (!visible) falla("Al tocar el aviso de vencimientos no se ve la lista de ofertas que vencen");
      w.eval('products = products.filter((p) => p.codigo_barras !== "9990000000099"); renderAvisoAdmin()');
    }
  } catch (e) {
    falla("Fallaron las ofertas vigentes en carteles o el aviso de vencimientos: " + e.message);
  }

  // Revisión de datos, historial de precios y contador de consultas
  try {
    const grupos = w.eval(`revisarCatalogo([
      { codigo_interno: "7001", codigo_barras: "1", nombre: "X", precio_regular: 10, es_combo: false },
      { codigo_interno: "7001", codigo_barras: "2", nombre: "X", precio_regular: 20, es_combo: false },
      { codigo_interno: "7002|7003", codigo_barras: "3|4", nombre: "COMBO ROTO", precio_regular: 5, es_combo: true },
      { codigo_interno: "7004", codigo_barras: "5", nombre: "AL REVES", precio_regular: 5, en_oferta: true, precio_oferta: 4, desde: "10/01/2026", hasta: "05/01/2026" }
    ]).map((g) => g.titulo)`);
    if (grupos.length < 3) falla("La revisión de datos no encontró los problemas de prueba");
    d.getElementById("btn-revisar").click();
    w.eval('lsRemove("verificador_historial_precios_v1"); registrarHistorialPrecios([{ nombre: "PRODUCTO HISTORIAL", interno: "8888", antes: 100, despues: 120 }])');
    d.getElementById("histp-buscar").value = "historial";
    w.eval("renderHistorialPrecios()");
    if (!d.getElementById("histp-lista").innerHTML.includes("PRODUCTO HISTORIAL")) falla("El historial de precios no muestra el cambio");
    w.eval('lsRemove("verificador_historial_precios_v1")');
    w.eval('lsRemove("verificador_consultas_v1"); contarConsulta({ codigo_interno: "8899", codigo_barras: "8", nombre: "CONSULTADO" }); contarConsulta({ codigo_interno: "8899", codigo_barras: "8", nombre: "CONSULTADO" }); renderConsultas()');
    if (!d.getElementById("cons-lista").innerHTML.includes("CONSULTADO")) falla("El contador de consultas no muestra el producto");
    w.eval('lsRemove("verificador_consultas_v1")');
  } catch (e) {
    falla("Fallaron la revisión, el historial o el contador: " + e.message);
  }

  // Aviso de versión nueva
  try {
    w.fetch = async () => ({ ok: true, text: async () => 'const APP_VERSION = "9999"' });
    await w.eval("buscarVersionNueva()");
    if (d.getElementById("aviso-version").classList.contains("hidden")) falla("No se avisó que hay una versión nueva");
  } catch (e) {
    falla("Falló el aviso de versión nueva: " + e.message);
  }

  // Novedades en pantalla completa
  try {
    const nov = d.getElementById("novedades-pantalla");
    if (!nov.classList.contains("hidden")) falla("Un usuario nuevo no debería ver las novedades");
    w.eval('mostrarNovedades(0)');
    if (nov.classList.contains("hidden") || !d.getElementById("novedades-lista").textContent.trim()) falla("No se muestran las novedades");
    d.getElementById("novedades-ok").click();
    if (!nov.classList.contains("hidden")) falla("No se cierran las novedades");
    if (w.localStorage.getItem("verificador_novedades_vista_v1") !== w.eval("APP_VERSION")) falla("No se recuerda que ya se vieron las novedades");
  } catch (e) {
    falla("Fallaron las novedades en pantalla: " + e.message);
  }

  // Consulta de varios códigos: la ven todos; los datos de gestión solo el administrador
  try {
    const cod = w.eval("products.find((p) => !p.es_combo && p.codigo_barras).codigo_barras");
    d.getElementById("multi-input").value = cod + "\n9999999999990";
    d.getElementById("multi-buscar").click();
    const res = d.getElementById("multi-result").textContent;
    if (!res.includes("No encontrado") || !res.includes("$")) falla("La consulta de varios códigos no muestra precios o no avisa lo no encontrado");
    if (d.getElementById("multi-xlsx").classList.contains("hidden") === esperaAdmin) falla("El botón de Excel de la consulta múltiple debe verse solo para el administrador");
    if (res.includes("Cód. int.") !== esperaAdmin) falla("La consulta múltiple muestra datos de gestión a quien no es administrador, o los oculta al administrador");
    w.eval("mostrarNovedades(0)");
    const nov = d.getElementById("novedades-lista").textContent;
    if (!esperaAdmin && /cartel|copia de seguridad|márgenes/i.test(nov)) falla("Las novedades que ve el usuario común mencionan cosas del administrador");
    if (esperaAdmin && !/cartel/i.test(nov)) falla("Las novedades del administrador no incluyen lo de carteles");
    if (!/varios códigos/.test(nov)) falla("Las novedades no mencionan la consulta de varios códigos");
    w.eval("cerrarNovedades()");
    if (d.getElementById("btn-carteles").classList.contains("hidden") === esperaAdmin) falla("El botón de carteles debe verse solo para el administrador");
  } catch (e) {
    falla("Falló la consulta de varios códigos o la separación admin/común: " + e.message);
  }

  // Herramientas del administrador: regular, carteles a retirar, márgenes, hoja de prueba, copia
  if (esperaAdmin) {
    try {
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() - dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        products.push({ codigo_interno: "9111", codigo_barras: "9990000000111", nombre: "VENCIO AYER DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(20), hasta: f(1), sector: "", es_combo: false });
        products.push({ codigo_interno: "9112", codigo_barras: "9990000000112", nombre: "OFERTA VIGENTE DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(5), hasta: f(-5), sector: "", es_combo: false });
        lsRemove("verificador_carteles_v1");
      })()`);
      // cartel de precio regular
      const cReg = w.eval('cartelBloque(products.find((p) => p.codigo_barras === "9990000000112"), { regular: true })');
      const cOf = w.eval('cartelBloque(products.find((p) => p.codigo_barras === "9990000000112"))');
      if (cReg.includes("% OFF") || !cReg.includes("PRECIO") || !cOf.includes("20% OFF")) falla("El cartel de precio regular no saca la oferta");
      // carteles a retirar
      const venc = w.eval("ofertasVencidasRecientes(products, 7).map((x) => x.p.codigo_barras)");
      if (!venc.includes("9990000000111") || venc.includes("9990000000112")) falla("La lista de carteles a retirar no es correcta");
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      w.eval("renderAvisoAdmin()");
      if (!/venci/.test(d.getElementById("admin-aviso").textContent) || d.getElementById("admin-aviso").dataset.retirar === "0") falla("El aviso no menciona los carteles a retirar");
      d.getElementById("btn-show-retirar").click();
      const ag = d.getElementById("retirar-agregar");
      if (!ag) falla("No aparece el botón para agregar los carteles de precio regular");
      else {
        ag.click();
        const it = w.eval('cartelesLeer().find((x) => x.c === "9990000000111")');
        if (!it || !it.r) falla("El cartel a retirar no quedó como precio regular");
      }
      // márgenes y hoja de prueba
      const sel = d.getElementById("carteles-margen");
      sel.value = "12";
      sel.dispatchEvent(new w.Event("change"));
      d.getElementById("btn-carteles-prueba").click();
      const area = d.getElementById("print-area");
      if ((area.innerHTML.match(/class="k"/g) || []).length !== 8) falla("La hoja de prueba no tiene 8 carteles");
      if (area.style.getPropertyValue("--mm-cartel") !== "12mm") falla("El margen elegido no se aplica a la impresión");
      sel.value = "8";
      sel.dispatchEvent(new w.Event("change"));
      // productos que cambiaron de precio -> carteles
      const n = w.eval('productosPorInterno(["9111", "9112", "9111", ""]).length');
      if (n !== 2) falla("No se encuentran los productos que cambiaron de precio por su código interno");
      // copia de seguridad: recordatorio e historial
      w.eval('lsSet("verificador_ultima_copia_v1", new Date(Date.now() - 10 * 86400000).toISOString()); renderAvisoAdmin()');
      if (d.getElementById("admin-aviso").dataset.copia !== "1" || !/copia de seguridad/.test(d.getElementById("admin-aviso").textContent)) falla("No avisa que hace días no se baja una copia");
      w.eval('registrarHistorialPrecios([{ interno: "9111", nombre: "X", antes: 1, despues: 2 }])');
      if (!JSON.parse(w.eval("textoCopiaSeguridad()")).historial.length) falla("La copia de seguridad no incluye el historial de precios");
      w.URL.createObjectURL = () => "blob:prueba";
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = () => {};
      d.getElementById("btn-backup").click();
      if (d.getElementById("admin-aviso").dataset.copia !== "0") falla("Después de bajar la copia sigue el recordatorio");
      w.eval('lsRemove("verificador_carteles_v1"); lsRemove("verificador_historial_precios_v1"); products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA")); renderAvisoAdmin()');
    } catch (e) {
      falla("Fallaron las herramientas del administrador: " + e.message);
    }
  }

  // Faltantes, aviso sin conexión, historial y precios raros
  try {
    const cod = w.eval("products.find((p) => !p.es_combo && p.codigo_barras && p.codigo_interno).codigo_barras");
    const interno = w.eval("products.find((p) => p.codigo_barras === " + JSON.stringify(cod) + ").codigo_interno");
    w.eval("lsRemove('verificador_faltantes_v1'); lsRemove('verificador_historial_precios_v1')");
    w.eval('registrarHistorialPrecios([{ interno: ' + JSON.stringify(interno) + ', nombre: "X", antes: 100, despues: 120 }, { interno: ' + JSON.stringify(interno) + ', nombre: "X", antes: 120, despues: 150 }])');
    d.getElementById("tab-scanner").click();
    d.getElementById("search-input").value = cod;
    d.getElementById("search-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
    const bf = d.getElementById("btn-faltante");
    if (!bf) falla("No aparece el botón Falta en góndola");
    else {
      bf.click();
      if (w.eval("faltantesLeer().length") !== 1 || !d.getElementById("faltantes-lista").textContent.length) falla("El faltante no se guarda en la lista");
      d.getElementById("btn-faltante").click();
      if (w.eval("faltantesLeer().length") !== 0) falla("El faltante no se puede sacar de la lista");
    }
    const hist = d.getElementById("result-card").textContent.includes("Historial de precio");
    if (hist !== esperaAdmin) falla("El historial de precio debe verse solo para el administrador");
    // sin conexión
    Object.defineProperty(w.navigator, "onLine", { value: false, configurable: true });
    w.dispatchEvent(new w.Event("offline"));
    if (d.getElementById("aviso-offline").classList.contains("hidden") || !/Sin conexión/.test(d.getElementById("aviso-offline").textContent)) falla("No avisa que no hay conexión");
    Object.defineProperty(w.navigator, "onLine", { value: true, configurable: true });
    w.dispatchEvent(new w.Event("online"));
    if (!d.getElementById("aviso-offline").classList.contains("hidden")) falla("El aviso de sin conexión no se va al volver internet");
    // oferta más cara que el regular
    w.eval(`products.push({ codigo_interno: "9211", codigo_barras: "9990000000211", nombre: "CARA DE PRUEBA", precio_regular: 100, precio_oferta: 130, en_oferta: true, concepto: "OFERTA", desde: "01/01/2020", hasta: "01/01/2099", es_combo: false });`);
    if (w.eval('ofertasMasCaras(["9211", "9111"]).length') !== 1) falla("No detecta una oferta más cara que el precio regular");
    // v49: una oferta igual al regular es precio destacado (no es error); menos de un centavo no es cambio de precio
    w.eval(`products.push({ codigo_interno: "999212", codigo_barras: "9990000000212", nombre: "IGUAL DE PRUEBA", precio_regular: 12999, precio_oferta: 12999, en_oferta: true, concepto: "Destacado", desde: "01/01/2020", hasta: "01/01/2099", es_combo: false }, { codigo_interno: "999213", codigo_barras: "9990000000213", nombre: "CENTAVO DE PRUEBA", precio_regular: 3083.4649, sector: "S" });`);
    if (w.eval('ofertasMasCaras(["999212"]).length') !== 0) falla("Una oferta igual al regular se toma como error");
    if (w.eval('ofertasMasCaras(["999212"], true).length') !== 1) falla("No cuenta las ofertas iguales al regular");
    const est = w.eval('(() => { const r = applyPriceUpdates([{ codInterno: "999213", codBarras: "9990000000213", nombre: "CENTAVO DE PRUEBA", precio: 3083.46, fecha: "", sector: "S" }, { codInterno: "999212", codBarras: "9990000000212", nombre: "IGUAL DE PRUEBA", precio: 13500, fecha: "", sector: "" }], false); return { cambios: r.cambios.map((c) => c.interno), precio: products.find((p) => p.codigo_interno === "999213").precio_regular }; })()');
    if (est.cambios.includes("999213")) falla("Un cambio de menos de un centavo cuenta como cambio de precio");
    if (est.precio !== 3083.46) falla("Con menos de un centavo de diferencia no se guarda el precio exacto");
    if (!est.cambios.includes("999212")) falla("Un cambio de precio real no se registra");
    w.eval('products = products.filter((p) => !["999212", "999213"].includes(p.codigo_interno))');
    w.eval('products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA")); lsRemove("verificador_historial_precios_v1")');
  } catch (e) {
    falla("Fallaron faltantes, sin conexión o historial: " + e.message);
  }

  // Cuadros del resumen del catálogo: son botones y abren su lista
  if (esperaAdmin) {
    try {
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        products.push({ codigo_interno: "9311", codigo_barras: "9990000000311", nombre: "HOY DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-3), hasta: f(0), es_combo: false });
        products.push({ codigo_interno: "9313", codigo_barras: "9990000000313", nombre: "MANANA DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-3), hasta: f(1), es_combo: false });
        products.push({ codigo_interno: "9312", codigo_barras: "9990000000312", nombre: "FUTURA DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(5), hasta: f(9), es_combo: false });
        renderSummary();
      })()`);
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      const celdas = [...d.querySelectorAll("#summary-box button[data-accion]")];
      if (celdas.length < 9) falla("Los cuadros del resumen no son botones");
      const prueba = { hoy: "HOY DE PRUEBA", manana: "MANANA DE PRUEBA", futuras: "FUTURA DE PRUEBA" };
      for (const [acc, txt] of Object.entries(prueba)) {
        d.getElementById("extra-list").innerHTML = "";
        d.querySelector('#summary-box [data-accion="' + acc + '"]').click();
        if (!d.getElementById("extra-list").textContent.includes(txt)) falla("El cuadro '" + acc + "' del resumen no abre su lista");
      }
      // Hoy y mañana por separado
      d.querySelector('#summary-box [data-accion="hoy"]').click();
      if (d.getElementById("extra-list").textContent.includes("MANANA DE PRUEBA")) falla("La lista de las que vencen hoy incluye una que vence mañana");
      d.querySelector('#summary-box [data-accion="manana"]').click();
      const lm = d.getElementById("extra-list");
      if (lm.textContent.includes("HOY DE PRUEBA")) falla("La lista de las que vencen mañana incluye una que vence hoy");
      if (!lm.querySelector("[data-tilde]") || !lm.querySelector("[data-editar]")) falla("La lista de las que vencen mañana no tiene casillas o Editar");
      if (!/^[1-9]/.test(d.querySelector('#summary-box [data-accion="manana"]').textContent)) falla("El contador de ofertas que vencen mañana está en cero");
      w.eval("renderAvisoAdmin()");
      const av = d.getElementById("admin-aviso");
      if (!/vencen? HOY/.test(av.textContent) || !/vencen? MAÑANA/.test(av.textContent) || /hoy o mañana/.test(av.textContent)) falla("El aviso no separa las que vencen hoy y mañana: " + av.textContent);
      const parteM = av.querySelector('[data-ir="manana"]'), parteH = av.querySelector('[data-ir="hoy"]');
      if (!parteM || !parteH) falla("Las partes del aviso de hoy y mañana no se pueden tocar por separado");
      else {
        d.getElementById("extra-list").innerHTML = "";
        parteM.click();
        if (!d.getElementById("extra-list").textContent.includes("MANANA DE PRUEBA") || d.getElementById("extra-list").textContent.includes("HOY DE PRUEBA")) falla("Tocar 'vencen mañana' en el aviso no abre su lista");
        d.getElementById("extra-list").innerHTML = "";
        parteH.click();
        if (!d.getElementById("extra-list").textContent.includes("HOY DE PRUEBA") || d.getElementById("extra-list").textContent.includes("MANANA DE PRUEBA")) falla("Tocar 'vencen hoy' en el aviso no abre su lista");
      }
      d.getElementById("extra-list").innerHTML = "";
      d.getElementById("btn-show-today").click();
      if (!d.getElementById("extra-list").textContent.includes("HOY DE PRUEBA")) falla("El botón Ofertas que vencen hoy no muestra la lista");
      if (!/^[1-9]/.test(d.querySelector('#summary-box [data-accion="hoy"]').textContent)) falla("El contador de ofertas que vencen hoy está en cero");
      const th = d.querySelector("#extra-list [data-hoy]");
      if (!th) falla("No hay casillas para tildar las ofertas que vencen hoy");
      else {
        const antes = w.eval("ofertasVencenHoy(products).length");
        th.checked = true;
        th.dispatchEvent(new w.Event("change"));
        if (w.eval("ofertasVencenHoy(products).length") !== antes - 1) falla("Una oferta tildada que vence hoy debería salir del contador");
        w.eval('lsRemove("verificador_retirados_v1")');
      }
      w.eval('products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA")); renderSummary()');
    } catch (e) {
      falla("Fallaron los botones del resumen: " + e.message);
    }
  }

  // Retirados, ofertas que empiezan, resumen por sector y buscador de listas
  if (esperaAdmin) {
    try {
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        products.push({ codigo_interno: "9411", codigo_barras: "9990000000411", nombre: "VENCIDA UNO DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-20), hasta: f(-1), sector: "SECTOR PRUEBA", es_combo: false });
        products.push({ codigo_interno: "9412", codigo_barras: "9990000000412", nombre: "VENCIDA DOS DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-20), hasta: f(-2), sector: "SECTOR PRUEBA", es_combo: false });
        products.push({ codigo_interno: "9413", codigo_barras: "9990000000413", nombre: "EMPIEZA MANANA DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(1), hasta: f(9), sector: "SECTOR PRUEBA", es_combo: false });
        products.push({ codigo_interno: "9414", codigo_barras: "9990000000414", nombre: "VIGENTE DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-2), hasta: f(30), sector: "SECTOR PRUEBA", es_combo: false });
        lsRemove("verificador_retirados_v1"); lsRemove("verificador_carteles_v1");
      })()`);
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      const cuenta = () => w.eval("ofertasVencidasRecientes(products, 7).filter((x) => x.p.sector === 'SECTOR PRUEBA').length");
      if (cuenta() !== 2) falla("Deberían haber 2 carteles a retirar de prueba");
      d.getElementById("btn-show-retirar").click();
      const tilde = [...d.querySelectorAll("#extra-list [data-ret]")].find((c) => c.closest("tr").textContent.includes("VENCIDA UNO DE PRUEBA"));
      if (!tilde) falla("No hay casillas para marcar los carteles retirados");
      else {
        tilde.checked = true;
        tilde.dispatchEvent(new w.Event("change"));
        if (cuenta() !== 1) falla("Un cartel retirado debería salir del contador");
        d.getElementById("retirar-agregar").click();
        const n = w.eval("cartelesLeer().filter((x) => x.r && x.c.startsWith('9990000000')).length");
        if (n !== 1 || w.eval("cartelesLeer().some((x) => x.c === '9990000000411')")) falla("Al agregar carteles a retirar no debe incluir los ya retirados (agregó " + n + ")");
      }
      // empiezan pronto
      if (w.eval("ofertasQueEmpiezan(products, 2).filter((x) => x.p.sector === 'SECTOR PRUEBA').length") !== 1) falla("No detecta la oferta que empieza mañana");
      d.getElementById("btn-show-empiezan").click();
      if (!d.getElementById("extra-list").textContent.includes("EMPIEZA MANANA")) falla("El botón Empiezan pronto no muestra la lista");
      d.getElementById("empiezan-agregar").click();
      if (!w.eval("cartelesLeer().some((x) => x.c === '9990000000413')")) falla("No se agregó el cartel de la oferta que empieza");
      w.eval("renderAvisoAdmin()");
      if (d.getElementById("admin-aviso").dataset.empiezan === "0") falla("El aviso del administrador no menciona las ofertas que empiezan");
      // por sector
      d.getElementById("btn-show-sector").click();
      const bs = [...d.querySelectorAll("#extra-list [data-sec]")].find((b) => b.textContent === "SECTOR PRUEBA");
      if (!bs) falla("El resumen por sector no muestra el sector");
      else {
        bs.click();
        if (d.getElementById("vig-sector").value !== "SECTOR PRUEBA" || !d.getElementById("extra-list").textContent.includes("VIGENTE DE PRUEBA")) falla("Tocar un sector no abre sus ofertas vigentes");
      }
      // buscador de listas
      w.eval("mostrarLista('t', ['A', 'B'], [['x1', 'perro'], ['x2', 'gato']], 'a.xlsx', 'v')");
      const inp = d.getElementById("extra-filtro");
      inp.value = "gato";
      inp.dispatchEvent(new w.Event("input"));
      const visibles = [...d.querySelectorAll("#extra-list tbody tr")].filter((r) => !r.classList.contains("hidden")).length;
      if (visibles !== 1) falla("El buscador de las listas no filtra");
      w.eval('products = products.filter((p) => !String(p.nombre).includes("DE PRUEBA")); lsRemove("verificador_retirados_v1"); lsRemove("verificador_carteles_v1"); renderSummary()');
    } catch (e) {
      falla("Fallaron las herramientas de la v40: " + e.message);
    }
  }

  // Agregar un producto a mano con código interno
  if (esperaAdmin) {
    try {
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      if (!d.getElementById("p-interno")) falla("Falta el campo de código interno al agregar un producto");
      else {
        d.getElementById("p-code").value = "9990000000777";
        d.getElementById("p-interno").value = " 7777 ";
        d.getElementById("p-name").value = "MANUAL DE PRUEBA";
        d.getElementById("p-price").value = "1500";
        d.getElementById("product-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        let p = w.eval('products.find((x) => x.codigo_barras === "9990000000777")');
        if (!p || p.codigo_interno !== "7777") falla("El producto agregado a mano no guardó el código interno");
        w.eval('startEditProduct(products.find((x) => x.codigo_barras === "9990000000777"))');
        if (d.getElementById("p-interno").value !== "7777") falla("Al editar no se carga el código interno");
        d.getElementById("p-interno").value = "7778";
        d.getElementById("product-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
        p = w.eval('products.find((x) => x.codigo_barras === "9990000000777")');
        if (!p || p.codigo_interno !== "7778") falla("Al editar no se actualiza el código interno");
        w.eval('products = products.filter((x) => x.codigo_barras !== "9990000000777"); renderSummary()');
      }
    } catch (e) {
      falla("Falló agregar un producto con código interno: " + e.message);
    }
  }

  // Cuenta rápida: las ofertas en verde
  try {
    w.eval(`products.push({ codigo_barras: "9990000000801", nombre: "CUENTA OFERTA PRUEBA", precio_regular: 100, en_oferta: true, precio_oferta: 80, concepto: "OFERTA", sector: "X" }, { codigo_barras: "9990000000802", nombre: "CUENTA REGULAR PRUEBA", precio_regular: 50 }); cuentaActiva = true; cuenta.length = 0; cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000801")); cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000802"))`);
    const filas = [...d.querySelectorAll("#cuenta-list > div")];
    const verde = filas.filter((f) => f.classList.contains("cuenta-oferta"));
    if (filas.length !== 2 || verde.length !== 1 || !/OFERTA PRUEBA/.test(verde[0].textContent) || !verde[0].innerHTML.includes("text-emerald-700")) falla("La cuenta rápida no marca en verde solo el producto en oferta");
    w.eval('cuenta.length = 0; cuentaActiva = false; products = products.filter((x) => !String(x.nombre).includes("PRUEBA")); cuentaRender()');
  } catch (e) {
    falla("Falló la prueba de la cuenta rápida: " + e.message);
  }

  // Datos: el mismo producto con el código de 12 y 13 dígitos, precios distintos por artículo y productos sin precio
  try {
    const copia = w.eval("JSON.stringify(products)");
    w.eval(`products = [
      { ...PRODUCT_SHAPE, codigo_interno: "9701", codigo_barras: "779089564049", nombre: "GEMELO DE PRUEBA", precio_regular: 2700, sector: "S", en_oferta: true, precio_oferta: 1999, desde: "01/01/2020", hasta: "01/01/2099", origen: "productos" },
      { ...PRODUCT_SHAPE, codigo_interno: "9701", codigo_barras: "7790895640490", nombre: "GEMELO DE PRUEBA", precio_regular: 3500, en_oferta: true, precio_oferta: 1999, desde: "01/01/2020", hasta: "01/01/2099", origen: "mensual" },
      { ...PRODUCT_SHAPE, codigo_interno: "9702", codigo_barras: "779814285007", nombre: "SIN OFERTA DE PRUEBA", precio_regular: 2600, origen: "productos" },
      { ...PRODUCT_SHAPE, codigo_interno: "9702", codigo_barras: "7798142850074", nombre: "SIN OFERTA DE PRUEBA", precio_regular: 0, en_oferta: true, precio_oferta: 2500, concepto: "DESTACADO", origen: "destacado" },
      { ...PRODUCT_SHAPE, codigo_interno: "9703", codigo_barras: "779000000001", nombre: "OTRO ARTICULO", precio_regular: 100 },
      { ...PRODUCT_SHAPE, codigo_interno: "9704", codigo_barras: "7790000000012", nombre: "DISTINTO INTERNO", precio_regular: 200 },
      { ...PRODUCT_SHAPE, codigo_interno: "9705", codigo_barras: "779000000002", nombre: "DIGITO MALO A", precio_regular: 300 },
      { ...PRODUCT_SHAPE, codigo_interno: "9705", codigo_barras: "7790000000025", nombre: "DIGITO MALO B", precio_regular: 300 },
      { ...PRODUCT_SHAPE, codigo_interno: "9706", codigo_barras: "200069900000", nombre: "CAVA OSOBUCO XKG", sector: "CARNICERIA", precio_regular: 0 },
      { ...PRODUCT_SHAPE, codigo_interno: "9707", codigo_barras: "664098111111", nombre: "INSU SERRUCHO CARNICERO 1X", sector: "INSUMOS", precio_regular: 0 },
      { ...PRODUCT_SHAPE, codigo_interno: "9708", codigo_barras: "779801310291", nombre: "CHORIZO 4X DE PRUEBA", sector: "CARNICERIA", precio_regular: 0 },
      { ...PRODUCT_SHAPE, codigo_interno: "9709", codigo_barras: "111", nombre: "VARIOS PRECIOS A", precio_regular: 1000, en_oferta: true, precio_oferta: 900 },
      { ...PRODUCT_SHAPE, codigo_interno: "9709", codigo_barras: "112", nombre: "VARIOS PRECIOS B", precio_regular: 1200, en_oferta: true, precio_oferta: 900 },
      { ...PRODUCT_SHAPE, codigo_interno: "9709", codigo_barras: "113", nombre: "VARIOS PRECIOS C", precio_regular: 1200, en_oferta: true, precio_oferta: 900 }
    ]`);
    const n = w.eval("juntarCodigosRepetidos(products)");
    if (n !== 2) falla("Se juntaron " + n + " productos de 12 y 13 dígitos (tenían que ser 2)");
    const b = (c) => w.eval(`products.find((x) => x.codigo_barras === "${c}")`);
    if (b("7790895640490") || b("7798142850074")) falla("Queda la fila de 13 dígitos después de juntar");
    if (b("779089564049")?.precio_regular !== 2700) falla("Al juntar no queda el precio regular del catálogo de productos");
    const bz = b("779814285007");
    if (bz?.precio_regular !== 2600 || bz?.precio_oferta !== 2500 || bz?.concepto !== "DESTACADO") falla("Al juntar no se pasa la oferta a la fila que no la tenía: " + JSON.stringify(bz));
    if (!b("7790000000012")) falla("Se juntó un producto con otro código interno");
    if (!b("7790000000025")) falla("Se juntó un producto con el dígito verificador mal y otro nombre");
    if (w.eval('findProduct(codeCandidates("7790895640490"), false)?.product.codigo_barras') !== "779089564049") falla("Escanear el código de 13 dígitos no encuentra el producto juntado");
    if (w.eval('productoGuardado("7798142850074")?.codigo_barras') !== "779814285007") falla("Un código guardado de 13 dígitos no encuentra el producto juntado");
    // Sin precio: por peso e insumos no son un problema; el resto sí
    const sinP = w.eval("products.filter(faltaPrecio).map((x) => x.nombre)");
    if (sinP.join() !== "CHORIZO 4X DE PRUEBA") falla("Productos sin precio mal clasificados: " + JSON.stringify(sinP));
    w.eval('showProductCard(products.find((x) => x.codigo_barras === "200069900000"), false)');
    if (!/etiqueta de la balanza/.test(d.getElementById("result-card")?.textContent || "") || /\$\s*0,00/.test(d.getElementById("result-card")?.textContent || "")) falla("Un producto por peso muestra $0 en vez de 'precio en la etiqueta'");
    w.eval('showProductCard(products.find((x) => x.codigo_barras === "664098111111"), false)');
    if (!/uso interno/.test(d.getElementById("result-card")?.textContent || "")) falla("Un insumo no avisa que es de uso interno");
    // Precios distintos: se elige y se pone en todos los códigos del artículo
    const g = w.eval("preciosDistintos(products).map((x) => x.interno + ':' + x.opciones.map((o) => o.precio + 'x' + o.n).join('/'))");
    if (g.join() !== "9709:1200x2/1000x1") falla("Artículos con precios distintos mal detectados: " + JSON.stringify(g));
    if (esperaAdmin) {
      w.eval("mostrarPreciosDistintos()");
      const box = d.getElementById("extra-list");
      if (!box.querySelector('input[name="precio-0"][value="1200"]')?.checked) falla("No viene marcado el precio más repetido");
      box.querySelector('input[name="precio-0"][value="1000"]').checked = true;
      d.getElementById("btn-unificar-precios").click();
      const precios = w.eval('products.filter((x) => x.codigo_interno === "9709").map((x) => x.precio_regular + "/" + x.ahorro_cu)');
      if (precios.join() !== "1000/100,1000/100,1000/100") falla("No se puso el precio elegido en todos los códigos (o no se recalculó el ahorro): " + precios);
      if (!/Listo: 1 artículo/.test(d.getElementById("unificar-msg").textContent)) falla("No avisa que se unificaron los precios");
      w.eval("mostrarRevision()");
      if (/distinto precio regular/.test(d.getElementById("extra-list").textContent)) falla("Después de elegir el precio sigue el aviso de precios distintos");
    }
    w.eval(`products = JSON.parse(${JSON.stringify(copia)}); saveProducts(products)`);
  } catch (e) {
    falla("Falló la prueba de los datos del catálogo: " + e.message);
  }

  // Precios con 2 decimales
  try {
    const r = w.eval("[2530.257, 1.005, 19999.995, 3350.047, 1508.882, 10.5, 4200, 0.125, null, -0.001].map(aDosDecimales)");
    if (JSON.stringify(r) !== JSON.stringify([2530.26, 1.01, 20000, 3350.05, 1508.88, 10.5, 4200, 0.13, null, 0])) falla("El redondeo a 2 decimales está mal: " + JSON.stringify(r));
    const l = w.eval('(() => { const l = [{ precio_regular: 2530.257, precio_oferta: 19999.995, ahorro_cu: 1361.047 }, { precio_regular: 100, precio_oferta: null }]; return [redondearPrecios(l), l]; })()');
    if (l[0] !== 3 || l[1][0].precio_regular !== 2530.26 || l[1][0].precio_oferta !== 20000 || l[1][0].ahorro_cu !== 1361.05 || l[1][1].precio_oferta !== null) falla("redondearPrecios no deja los precios con 2 decimales: " + JSON.stringify(l));
    const guardado = w.eval(`(() => {
      const p = { ...PRODUCT_SHAPE, codigo_interno: "9801", codigo_barras: "9990000000981", nombre: "DECIMALES DE PRUEBA", precio_regular: 999.999 };
      products.push(p);
      saveProducts(products);
      const v = p.precio_regular;
      products.splice(products.indexOf(p), 1);
      saveProducts(products);
      return v;
    })()`);
    if (esperaAdmin && guardado !== 1000) falla("El administrador no guarda los precios con 2 decimales: " + guardado);
    if (!esperaAdmin && guardado !== 999.999) falla("Un celular de consulta cambia los precios del catálogo publicado");
  } catch (e) {
    falla("Falló la prueba del redondeo de precios: " + e.message);
  }

  // Mejoras traídas de la copia de un compañero: PDF, etiquetas de góndola, base maestra, padrón simplificado, cambios del turno
  if (w.eval("isAdmin")) {
    try {
      const copia = w.eval("JSON.stringify(products)");
      // Códigos de barras
      if (w.eval('ean13De("779089564049")') !== "7790895640490" || w.eval('ean13De("7790895640491")') !== null) falla("ean13De no valida bien el dígito verificador");
      const ean = w.eval('barrasDe("7790895640490")');
      if (ean.bits.length !== 95 || ean.texto !== "7790895640490") falla("Las barras EAN-13 no tienen 95 módulos: " + ean.bits.length);
      if (!w.eval('barrasDe("ABC-123")').bits.length) falla("No se dibuja un código no numérico (Code 128)");
      // PDF: carteles y etiquetas
      w.eval(`products = [
        { ...PRODUCT_SHAPE, codigo_interno: "9801", codigo_barras: "7790895640490", nombre: "GALLETITAS DE PRUEBA ÑANDÚ 300X", precio_regular: 2500, sector: "ALMACEN" },
        { ...PRODUCT_SHAPE, codigo_interno: "9802", codigo_barras: "7798142850074", nombre: "YERBA DE PRUEBA 1KG", precio_regular: 5000, en_oferta: true, precio_oferta: 4000, concepto: "20% OFF", desde: "01/01/2020", hasta: "01/01/2099" }
      ]`);
      const texto = (bytes) => Buffer.from(bytes).toString("latin1");
      const pdf = texto(w.eval("cartelesPdf(Array(9).fill(cartelDatos(products[1])))"));
      if (!pdf.startsWith("%PDF-1.4") || !/\/Count 2 /.test(pdf) || !pdf.trimEnd().endsWith("%%EOF")) falla("El PDF de carteles está mal armado (9 carteles = 2 hojas)");
      if (!pdf.includes("(20% OFF)") || !pdf.includes("(4,000.00)")) falla("El PDF de carteles no tiene la etiqueta o el precio");
      const pdfG = texto(w.eval('gondolaPdf([{ barras: "7790895640490", interno: "9801", nombre: products[0].nombre, precio: 2500 }], "24/12/2026")'));
      if (!/\/Count 1 /.test(pdfG) || !pdfG.includes("($ 2,500)") || !pdfG.includes("(.00)") || !pdfG.includes("\xd1AND\xda")) falla("La etiqueta de góndola no tiene el precio o el nombre con Ñ");
      if (!/re f/.test(pdfG)) falla("La etiqueta de góndola no tiene las barras");
      // Falta en góndola: con oferta va a carteles, sin oferta a etiquetas
      w.eval("cartelesGuardar([]); gondolaGuardar([])");
      if (w.eval("faltanteEnrutar(products[0])") !== "gondola" || w.eval("faltanteEnrutar(products[1])") !== "carteles") falla("Falta en góndola no reparte bien entre carteles y etiquetas");
      if (w.eval("gondolaItems().length") !== 1 || w.eval("cartelesItems().length") !== 1) falla("Las listas de carteles y etiquetas no quedaron bien");
      if (w.eval("gondolaAgregar(products[0])") !== false) falla("gondolaAgregar repitió el producto");
      w.eval("faltanteDesenrutar(products[0]); faltanteDesenrutar(products[1])");
      if (w.eval("gondolaItems().length + cartelesItems().length") !== 0) falla("Sacar un faltante no lo saca de las listas");
      // Orden A→Z
      w.eval('localStorage.setItem("verificador_orden_x", "az")');
      if (w.eval('ordenarPor([{n:"b"},{n:"a"},{n:"C"}], (x) => x.n, "x").map((x) => x.n).join("")') !== "abC") falla("El orden A→Z no ordena");
      w.eval('localStorage.removeItem("verificador_orden_x")');
      // Base maestra: agrega el código alternativo con el precio del artículo; no agrega artículos sin precio
      const st = w.eval(`aplicarBaseMaestra([
        ["codigo_productos", "presentacion", "cod1", "cod2", "producto", "Grupo", "activo"],
        ["9801", "300X", "7790895640490", "7790895640506", "GALLETITAS", "ALMACEN\\GALLETITAS", 1],
        ["9802", "1KG", 7798142850074, "", "YERBA", "ALMACEN", 1],
        ["9803", "1X", "7790000000111", "", "SIN PRECIO", "ALMACEN", 1],
        ["9801", "300X", "7790895640513", "", "GALLETITAS", "ALMACEN", 0]
      ], false)`);
      if (!st || st.nuevos !== 1 || st.sinPrecio !== 1 || st.inactivos !== 1) falla("Base maestra: resultado raro " + JSON.stringify(st));
      const alt = w.eval('products.find((p) => p.codigo_barras === "7790895640506")');
      if (!alt || alt.precio_regular !== 2500 || alt.codigo_interno !== "9801") falla("El código alternativo no quedó con el precio de su artículo");
      if (w.eval('products.some((p) => p.codigo_barras === "7790000000111")')) falla("La base maestra agregó un artículo sin precio sin que se pida");
      // Padrón simplificado: columnas por encabezado, ignorando "Precio diferenciado"
      const enc = w.eval(`preciosColumnas([["Padron de Articulos Simplificado"], ["Codigo Interno", "Codigo de barras", "Descripcion", "Precio diferenciado", "Precio", "Sucursal diferenciada", "Fecha", "Sector", "Familia"]])`);
      if (!enc || enc.fila !== 1 || enc.col.precio !== 4 || enc.col.nombre !== 2 || enc.col.sector !== 7 || enc.col.fecha !== 6) falla("No se reconocen las columnas del padrón simplificado: " + JSON.stringify(enc));
      // Cambios del turno: se juntan en el día, guardan el precio de antes y se cancelan si vuelve al mismo
      w.eval('localStorage.removeItem(CAMBIOS_TURNO_KEY)');
      w.eval('registrarCambiosTurno([{ interno: "9801", nombre: "GALLETITAS", barras: "7790895640490", sector: "ALMACEN", antes: 2500, despues: 2800 }, { interno: "9802", nombre: "YERBA", antes: 5000, despues: 4500 }], "a.xlsx")');
      w.eval('registrarCambiosTurno([{ interno: "9801", nombre: "GALLETITAS", antes: 2800, despues: 3000 }, { interno: "9803", nombre: "X", antes: 100, despues: 120 }, { interno: "9803", nombre: "X", antes: 120, despues: 100 }], "b.xlsx")');
      const l = w.eval("cambiosTurnoLista()");
      const gal = l.find((x) => x.i === "9801");
      if (l.length !== 2 || !gal || gal.a !== 2500 || gal.d !== 3000 || !gal.subio || l.find((x) => x.i === "9802").subio) falla("Cambios del turno mal juntados: " + JSON.stringify(l));
      if (!/Subieron/.test(d.getElementById("turno-box").textContent) || d.querySelector('[data-turno="subieron"] span').textContent !== "1") falla("El cuadro de cambios del turno no muestra 1 que subió");
      w.eval('localStorage.removeItem(CAMBIOS_TURNO_KEY); cartelesGuardar([]); gondolaGuardar([])');
      w.eval(`products = ${copia}`);
    } catch (e) {
      falla("Falló la prueba de PDF, etiquetas, base maestra o cambios del turno: " + e.message);
    }
  }

  // Stock: a mano, desde un Excel y en la copia de seguridad (solo administrador)
  if (!w.eval("isAdmin")) {
    if (!d.getElementById("stock-box").classList.contains("hidden")) falla("El usuario común ve la lista de stock");
  } else {
    try {
      const copia = w.eval("JSON.stringify(products)");
      w.eval(`localStorage.removeItem(STOCK_KEY); products = [
        { ...PRODUCT_SHAPE, codigo_interno: "9901", codigo_barras: "7790895640490", nombre: "STOCK A DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_interno: "009901", codigo_barras: "7790895640506", nombre: "STOCK A OTRO CODIGO", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_interno: "9902", codigo_barras: "7798142850074", nombre: "STOCK B DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_interno: "", codigo_barras: "123456", nombre: "STOCK SIN INTERNO", precio_regular: 100 }
      ]`);
      if (w.eval('stockPoner(products[0], "-1")') === "" || w.eval('stockPoner(products[0], "")') === "") falla("El stock acepta una cantidad vacía o negativa");
      if (w.eval('stockPoner(products[0], "12")') !== "") falla("No se guarda el stock");
      if (w.eval("stockDe(products[1])?.q") !== 12) falla("El stock no es del artículo (otro código de barras, mismo código interno)");
      w.eval('stockPoner(products[3], 0)');
      if (w.eval("stockDe(products[3])?.q") !== 0 || w.eval("stockDe(products[2])") !== null) falla("El stock de un producto sin código interno se mezcla con otro");
      if (!/1 sin stock/.test(d.getElementById("stock-alerta").textContent) || d.querySelector('[data-stock-filtro="sin"] span').textContent !== "1") falla("La lista de stock no marca el que está sin stock");
      const st = w.eval(`stockCargarFilas([["Reporte de stock"], ["Codigo Interno", "Descripcion", "Existencia"], ["9902", "B", 5], ["0009901", "A", "7,5"], ["8888", "NO ESTA", 3], ["", "", ""]])`);
      if (!st || st.cargados !== 2 || st.noEncontrados.length !== 1 || w.eval("stockDe(products[2])?.q") !== 5 || w.eval("stockDe(products[0])?.q") !== 7.5) falla("El Excel de stock se cargó mal: " + JSON.stringify(st));
      const st2 = w.eval(`stockCargarFilas([["Codigo de barras", "Stock"], ["7798142850074", 9]])`);
      if (!st2 || st2.cargados !== 1 || w.eval("stockDe(products[2])?.q") !== 9) falla("El Excel de stock por código de barras se cargó mal");
      if (w.eval(`stockCargarFilas([["Codigo", "Precio"], ["9902", 5]])`) !== null) falla("Un Excel sin columna de stock se toma como stock");
      const copiaSeg = JSON.parse(w.eval("textoCopiaSeguridad()"));
      if (!copiaSeg.stock || copiaSeg.stock["9902"]?.q !== 9) falla("La copia de seguridad no incluye el stock");
      w.eval("localStorage.removeItem(STOCK_KEY)");
      w.eval(`restaurarCopia(${JSON.stringify(JSON.stringify(copiaSeg))})`);
      if (w.eval("stockDe(products[2])?.q") !== 9) falla("Restaurar la copia no recupera el stock");
      // Tarjeta del producto: botón de stock con lo cargado
      w.eval('renderResultCard("7798142850074", { raw: "7798142850074", lookup: "7798142850074", stripped: false })');
      const ya = d.getElementById("stock-ya");
      if (!d.getElementById("btn-stock") || !/Stock: 9 unidades/.test(ya ? ya.textContent : "")) falla("La tarjeta del producto no muestra el stock cargado");
      // Modo inventario: elegir al buscar, sumar lo contado dos veces, deshacer vuelve al stock anterior
      w.eval('localStorage.removeItem(INV_KEY); inventarioActivo = true; invRender()');
      if (d.getElementById("inv-section").classList.contains("hidden") || d.getElementById("inv-barra").classList.contains("hidden")) falla("El modo inventario no se muestra al prenderlo");
      w.eval('renderResultCard("7798142850074", { raw: "7798142850074", lookup: "7798142850074", stripped: false })');
      if (w.eval("invActual && invActual.codigo_interno") !== "9902") falla("Con el modo inventario, buscar un producto no lo elige para contar");
      if (w.eval('invSumar("")') === "") falla("El inventario acepta una cantidad vacía");
      w.eval('invSumar(5)');
      w.eval('renderResultCard("7798142850074", { raw: "7798142850074", lookup: "7798142850074", stripped: false })');
      w.eval('invSumar("3")');
      if (w.eval("stockDe(products[2]).q") !== 8 || w.eval('invLeer().items["9902"].q') !== 8) falla("El inventario no suma lo contado del mismo producto");
      if (!/contado hasta ahora: 8/.test(d.getElementById("inv-actual").textContent)) falla("La barra del inventario no muestra lo contado hasta ahora");
      w.eval('invDeshacer(invLeer().log.slice(-1)[0].t)');
      if (w.eval("stockDe(products[2]).q") !== 5) falla("Deshacer en el inventario no resta");
      w.eval('invDeshacer(invLeer().log.slice(-1)[0].t)');
      if (w.eval("stockDe(products[2]).q") !== 9 || w.eval('"9902" in invLeer().items')) falla("Deshacer todo el conteo no vuelve al stock anterior (9)");
      w.eval('invActual = products[0]; invSumar(4); inventarioActivo = false; invRender()');
      if (!d.getElementById("inv-section").classList.contains("hidden")) falla("Terminar no oculta el modo inventario");
      // Pedido por proveedor: sin stock / poco stock / faltantes, agrupado por razón social
      w.eval(`products[0].razon_social = "MOLINOS SA"; products[0].codigo_proveedor = "M-1"; products[2].razon_social = "MOLINOS SA"; localStorage.removeItem(FALTANTES_KEY)`);
      w.eval('stockPoner(products[0], 0); stockPoner(products[2], 2); stockPoner(products[3], 50)');
      w.eval('faltantesToggle({ ...products[3], codigo_interno: "", codigo_barras: "123456" })');
      const g = w.eval("pedidoGrupos()");
      const mol = g.find((x) => x.proveedor === "MOLINOS SA");
      if (!mol || mol.items.length !== 2 || mol.items.find((x) => x.interno === "9901").motivo !== "Sin stock" || mol.items.find((x) => x.interno === "9902").motivo !== "Poco stock") falla("El pedido por proveedor agrupa mal: " + JSON.stringify(g));
      const sinProv = g.find((x) => x.proveedor.startsWith("Sin proveedor"));
      if (!sinProv || sinProv.items[0].motivo !== "Falta en góndola" || g[g.length - 1] !== sinProv) falla("Los faltantes sin proveedor no van al final del pedido: " + JSON.stringify(g));
      if (!/Pedido – MOLINOS SA\n• M-1 – STOCK A DE PRUEBA \(stock 0\)/.test(w.eval("pedidoTexto(pedidoGrupos()[0])"))) falla("El texto del pedido para WhatsApp está mal: " + w.eval("pedidoTexto(pedidoGrupos()[0])"));
      const usadas = w.eval('(() => { const u = new Set(["todos"]); return [pedidoHoja("A/B: [C]", u), pedidoHoja("a/b: [c]", u), pedidoHoja("Todos", u)]; })()');
      if (usadas[0] === usadas[1] || /[:\\/?*[\]]/.test(usadas.join("")) || usadas[2].toLowerCase() === "todos") falla("Los nombres de hoja del pedido no son válidos o se repiten: " + JSON.stringify(usadas));
      if (!/2 proveedores/.test(d.getElementById("pedido-resumen").textContent)) falla("La lista de stock no muestra el resumen del pedido: " + d.getElementById("pedido-resumen").textContent);
      w.eval("localStorage.removeItem(FALTANTES_KEY); localStorage.removeItem(INV_KEY); faltantesRender()");
      w.eval(`localStorage.removeItem(STOCK_KEY); products = ${copia}.map((p) => ({ ...PRODUCT_SHAPE, ...p })); saveProducts(products); stockRender()`);
    } catch (e) {
      falla("Falló la prueba del stock: " + e.message);
    }
  }

  // Etiquetas de balanza (códigos reales de una balanza Kretz)
  try {
    const copia = w.eval("JSON.stringify(products)");
    w.eval(`products.push(
      { ...PRODUCT_SHAPE, codigo_interno: "8536", codigo_barras: "200853600000", nombre: "PANI C.PAN X KG", precio_regular: 2530.257, sector: "PANADERIA" },
      { ...PRODUCT_SHAPE, codigo_interno: "6724", codigo_barras: "200672400000", nombre: "FRUT FRUTILLA BANDEJA 1X", precio_regular: 4200 },
      { ...PRODUCT_SHAPE, codigo_interno: "999990", codigo_barras: "299999000000", nombre: "OSOBUCO DE PRUEBA XKG", precio_regular: 10000, en_oferta: true, precio_oferta: 8000, concepto: "OFERTA" }
    )`);
    const e = w.eval('leerEtiquetaBalanza("2008536004705")');
    if (!e || e.base !== "200853600000" || e.plu !== "8536" || e.cantidad !== 0.47) falla("La etiqueta de balanza se lee mal: " + JSON.stringify(e));
    if (w.eval('leerEtiquetaBalanza("2008536004706")')) falla("Una etiqueta con el dígito verificador mal se toma como válida");
    if (w.eval('leerEtiquetaBalanza("7790895640490")')) falla("Un código común se toma como etiqueta de balanza");
    const nombre = (c) => w.eval(`findProduct(codeCandidates("${c}"), false)?.product.nombre`);
    if (nombre("2008536004705") !== "PANI C.PAN X KG") falla("Escanear la etiqueta del pan no encuentra el producto");
    if (nombre("2006724010002") !== "FRUT FRUTILLA BANDEJA 1X") falla("Escanear la etiqueta de la frutilla no encuentra el producto");
    const paq = (c) => w.eval(`(() => { const r = findProduct(codeCandidates("${c}"), false); return paqueteDeBalanza(r.product, "${c}"); })()`);
    const pan = paq("2008536004705");
    if (pan?.importe !== 1189.22 || pan.unidades) falla("El importe del pan no es el de la etiqueta ($ 1.189,22): " + JSON.stringify(pan));
    const fru = paq("2006724010002");
    if (fru?.importe !== 4200 || !fru.unidades) falla("La frutilla no se toma como 1 unidad de $ 4.200: " + JSON.stringify(fru));
    // Con oferta vigente: el importe del paquete va con el precio de oferta (0,750 kg de osobuco a $ 8.000)
    const cod = "2999990" + "00750";
    const etiquetaOso = cod + w.eval(`digitoVerificadorEan("${cod}")`);
    const oso = paq(etiquetaOso);
    if (oso?.importe !== 6000 || oso.importeRegular !== 7500 || !oso.oferta) falla("El importe con oferta está mal: " + JSON.stringify(oso));
    w.eval(`(() => { const info = applyScanRule("2008536004705", true); renderResultCard(info.lookup, info); })()`);
    const tarjeta = d.getElementById("result-card").textContent;
    if (!/Este paquete/.test(tarjeta) || !/1,189\.22/.test(tarjeta) || !/0,470 kg/.test(tarjeta)) falla("La tarjeta no muestra el importe del paquete de la etiqueta");
    w.eval(`products = JSON.parse(${JSON.stringify(copia)})`);
  } catch (e) {
    falla("Falló la prueba de las etiquetas de balanza: " + e.message);
  }

  // PIN de administrador y vencimiento de la clave de GitHub
  try {
    const huella = await w.eval('crearHuellaPin("4321")');
    if (!huella || !huella.s || !huella.h || JSON.stringify(huella).includes("4321")) falla("La huella del PIN no se arma bien o deja el número a la vista");
    w.__h = huella;
    if (!(await w.eval('pinCorrecto("4321", window.__h)'))) falla("El PIN correcto no se acepta");
    if (await w.eval('pinCorrecto("1234", window.__h)')) falla("Un PIN incorrecto se acepta");
    const hoy = new Date(2026, 0, 10);
    w.__hoy = hoy;
    const av = (f) => w.eval(`avisoVencimientoClave(${JSON.stringify(f)}, window.__hoy)`);
    if (av("2026-03-01") !== null) falla("Avisa del vencimiento de la clave demasiado pronto");
    if (!/en 10 días/.test(av("2026-01-20")?.texto || "")) falla("No avisa que la clave vence en 10 días");
    if (!av("2026-01-09")?.vencida) falla("No avisa que la clave ya venció");
    // Link #admin en un dispositivo nuevo (con GitHub y la ventana del PIN simulados)
    if (!esperaAdmin) {
      let recargo = 0;
      const respuestas = [];
      w.eval("recargarPagina = () => { window.__recargo = (window.__recargo || 0) + 1; }");
      w.eval("preguntarPin = async () => window.__respuestas.shift() ?? null");
      w.__respuestas = respuestas;
      const fsc = w.eval("fetchSharedCatalog");
      w.eval("fetchSharedCatalog = async () => ({ actualizado: 'x', productos: [], admin_pin: window.__h })");
      respuestas.push("1111", "2222", "3333");
      if (await w.eval("pedirPinAdmin()")) falla("Con tres PIN incorrectos entra como administrador");
      if (w.localStorage.getItem("verificador_admin_v1") === "1" || w.__recargo) falla("Un PIN incorrecto deja el dispositivo como administrador");
      respuestas.push("9999", "4321");
      if (!(await w.eval("pedirPinAdmin()")) || w.localStorage.getItem("verificador_admin_v1") !== "1" || w.__recargo !== 1) falla("Con el PIN correcto no queda como administrador");
      w.localStorage.removeItem("verificador_admin_v1");
      w.eval("fetchSharedCatalog = async () => ({ actualizado: 'x', productos: [] })");
      if (!(await w.eval("pedirPinAdmin()")) || w.__recargo !== 2) falla("Sin PIN publicado, el link #admin no deja entrar");
      w.localStorage.removeItem("verificador_admin_v1");
      w.__fsc = fsc;
      w.eval("fetchSharedCatalog = window.__fsc");
    }
    // Al publicar: el PIN propio se publica; si no se cambió, se mantiene el publicado
    if (esperaAdmin) {
      const fetchReal = w.fetch;
      let cuerpo = null;
      w.eval('lsSet("verificador_gh_token_v1", "clave-de-prueba")');
      w.fetch = async (u, o) => {
        if (o && o.method === "PUT") { cuerpo = JSON.parse(Buffer.from(JSON.parse(o.body).content, "base64").toString("utf8")); return { ok: true, status: 201, json: async () => ({}) }; }
        // GitHub devuelve lo último publicado (al principio, uno con PIN que este dispositivo ya conoce)
        if (String(u).includes("catalogo.json")) return { ok: true, status: 200, json: async () => ({ actualizado: cuerpo ? cuerpo.actualizado : "x", productos: [], admin_pin: { s: "publicado", h: "h", i: 1 } }) };
        return { ok: true, status: 200, json: async () => [{ name: "catalogo.json", sha: "abc" }] };
      };
      w.eval('lsRemove(PIN_PROPIO_KEY); lsSet(SHARED_KEY, "x")');
      await w.eval("publishCatalog()");
      if (cuerpo?.admin_pin?.s !== "publicado") falla("Al publicar sin cambiar el PIN se pierde el que ya estaba publicado");
      w.eval(`lsSet(PIN_PROPIO_KEY, ${JSON.stringify(JSON.stringify(huella))})`);
      await w.eval("publishCatalog()");
      if (cuerpo?.admin_pin?.h !== huella.h) falla("El PIN nuevo no se publica");
      w.eval('lsSet(PIN_PROPIO_KEY, "no")');
      await w.eval("publishCatalog()");
      if (cuerpo && "admin_pin" in cuerpo) falla("Quitar el PIN no lo saca del catálogo publicado");
      w.fetch = fetchReal;
      w.eval('lsRemove(PIN_PROPIO_KEY); lsRemove("verificador_gh_token_v1")');
    }
  } catch (e) {
    falla("Falló la prueba del PIN de administrador: " + e.message);
  }

  // Al publicar se guarda la fecha de la publicación (con GitHub simulado: no sale nada a internet)
  if (esperaAdmin) {
    const fetchReal = w.fetch;
    try {
      if (!w.TextEncoder) w.TextEncoder = TextEncoder;
      const viejo = new Date(Date.now() - 5 * 86400000).toISOString();
      w.eval('lsSet(SHARED_KEY, "' + viejo + '"); lsRemove(DIRTY_KEY); lsSet("verificador_gh_token_v1", "clave-de-prueba")');
      w.fetch = async (u, o) => (o && o.method === "PUT" ? { ok: true, status: 201, json: async () => ({}) } : { ok: true, status: 200, json: async () => [{ name: "catalogo.json", sha: "abc" }] });
      const r = await w.eval("publishCatalog()");
      if (!r.ok) falla("La publicación simulada falló: " + r.msg);
      const guardada = w.eval("lsGet(SHARED_KEY)");
      if (guardada === viejo || Date.now() - new Date(guardada).getTime() > 60000) falla("Al publicar no se guarda la fecha de la publicación");
      w.eval("renderSummary()");
      if (/que no se publica/.test(d.getElementById("admin-aviso").textContent)) falla("Después de publicar sigue el aviso de que no se publica");
    } catch (e) {
      falla("Falló la prueba de la fecha de publicación: " + e.message);
    } finally {
      w.fetch = fetchReal;
      w.eval('lsRemove("verificador_gh_token_v1")');
    }
  }

  // Catálogo publicado desde otro lado: no se publica encima sin preguntar (con GitHub simulado)
  if (esperaAdmin) {
    const fetchReal = w.fetch;
    try {
      let puts = 0;
      let publicado = { actualizado: "2026-12-27T22:45:29.128Z", total: 2, productos: [{}, {}] };
      let apiAnda = true;
      w.eval('lsSet("verificador_gh_token_v1", "clave-de-prueba"); lsSet(SHARED_KEY, "2026-12-26T10:00:00.000Z")');
      w.fetch = async (u, o) => {
        if (o && o.method === "PUT") { if (String(u).includes("catalogo.json")) puts++; return { ok: true, status: 201, json: async () => ({}) }; }
        if (String(u).startsWith("https://api.github.com") && String(u).includes("contents/catalogo.json")) return apiAnda ? { ok: true, status: 200, json: async () => publicado } : Promise.reject(new Error("sin conexión"));
        if (String(u).includes("catalogo.json")) return { ok: true, status: 200, json: async () => publicado };
        return { ok: true, status: 200, json: async () => [{ name: "catalogo.json", sha: "abc" }] };
      };
      let r = await w.eval("publishCatalog()");
      if (r.ok || !r.masNuevo || puts || !/más nuevo/.test(r.msg)) falla("Publica encima de un catálogo publicado desde otro lado: " + JSON.stringify(r));
      if (!/más nuevo/.test(d.getElementById("admin-aviso").textContent) || d.getElementById("admin-aviso").dataset.traer !== "1") falla("El aviso del administrador no dice que hay un catálogo publicado más nuevo");
      r = await w.eval("publishCatalog({ forzar: true })");
      if (!r.ok || puts !== 1) falla("Con forzar no publica: " + JSON.stringify(r));
      if (w.eval("catalogoMasNuevo") !== null || /más nuevo/.test(d.getElementById("admin-aviso").textContent)) falla("Después de publicar sigue el aviso del catálogo más nuevo");
      // Recién publicado por este dispositivo: GitHub ya lo tiene igual, se publica sin preguntar
      publicado = { actualizado: w.eval("lsGet(SHARED_KEY)"), total: 1, productos: [{}] };
      r = await w.eval("publishCatalog()");
      if (!r.ok || puts !== 2) falla("Pregunta por un catálogo que publicó este mismo dispositivo: " + JSON.stringify(r));
      // Sin la API, la página puede estar atrasada: una copia más vieja no frena
      apiAnda = false;
      publicado = { actualizado: "2020-01-01T00:00:00.000Z", total: 1, productos: [{}] };
      r = await w.eval("publishCatalog()");
      if (!r.ok || puts !== 3) falla("Una copia atrasada de la página frena la publicación: " + JSON.stringify(r));
      // Al abrir la app: avisa si lo publicado es más nuevo, y traerlo lo saca
      publicado = { actualizado: "2099-01-01T00:00:00.000Z", total: 3, productos: [{ codigo_barras: "1" }, { codigo_barras: "2" }, { codigo_barras: "3" }] };
      const copia = w.eval("JSON.stringify(products)");
      await w.eval("revisarCatalogoMasNuevo()");
      if (!w.eval("catalogoMasNuevo") || w.eval("catalogoMasNuevo.total") !== 3) falla("Al abrir no detecta el catálogo publicado más nuevo");
      w.eval("applySharedCatalog(" + JSON.stringify(publicado) + ")");
      if (w.eval("catalogoMasNuevo") !== null) falla("Después de traer el catálogo sigue el aviso");
      w.eval(`products = ${copia}.map((p) => ({ ...PRODUCT_SHAPE, ...p })); saveProducts(products)`);
    } catch (e) {
      falla("Falló la prueba del catálogo publicado desde otro lado: " + e.message);
    } finally {
      w.fetch = fetchReal;
      w.eval('lsRemove("verificador_gh_token_v1"); catalogoMasNuevo = null; renderAvisoAdmin()');
    }
  }

  // Repositorio privado: los datos completos van al privado y al público solo lo de los clientes (GitHub simulado)
  if (esperaAdmin) {
    const fetchReal = w.fetch;
    try {
      const subidos = {};
      let privadoAnda = true;
      const copia = w.eval("JSON.stringify(products)");
      w.eval(`localStorage.removeItem(STOCK_KEY); localStorage.removeItem(REPO_PRIVADO_KEY); products = [
        { ...PRODUCT_SHAPE, codigo_interno: "9951", codigo_barras: "7790895640490", nombre: "PRIVADO A", precio_regular: 100, sector: "ALMACEN", origen: "productos", razon_social: "MOLINOS SA", codigo_proveedor: "M-1" }
      ]; saveProducts(products); stockPoner(products[0], 7); lsSet("verificador_gh_token_v1", "clave-de-prueba"); lsRemove(SHARED_KEY)`);
      if (w.eval("repoPrivado()") !== "F-A-C/Verificador-datos") falla("El repositorio privado por defecto no es F-A-C/Verificador-datos");
      if (w.eval("lsGet(DIRTY_KEY)") !== "1") falla("Cargar stock no marca que hay cambios para publicar");
      w.fetch = async (u, o) => {
        u = String(u);
        const repo = u.includes("/Verificador-datos/") ? "privado" : "publico";
        if (o && o.method === "PUT") {
          if (repo === "privado" && !privadoAnda) return { ok: false, status: 404, json: async () => ({}) };
          subidos[repo] = JSON.parse(Buffer.from(JSON.parse(o.body).content, "base64").toString("utf8"));
          return { ok: true, status: 201, json: async () => ({}) };
        }
        if (u.includes("contents/datos.json")) return subidos.privado && privadoAnda ? { ok: true, status: 200, json: async () => subidos.privado } : { ok: false, status: 404, json: async () => ({}) };
        if (u.includes("catalogo.json")) return subidos.publico ? { ok: true, status: 200, json: async () => subidos.publico } : { ok: false, status: 404, json: async () => ({}) };
        if (repo === "privado") return { ok: false, status: 404, json: async () => ({ message: "This repository is empty." }) }; // recién creado, vacío
        return { ok: true, status: 200, json: async () => [{ name: "catalogo.json", sha: "abc" }] };
      };
      let r = await w.eval("publishCatalog()");
      if (!r.ok || !r.privadoOk) falla("No publicó en los dos repositorios: " + JSON.stringify(r));
      const pub = subidos.publico && subidos.publico.productos[0];
      if (!pub || pub.razon_social || pub.codigo_proveedor || pub.origen || pub.sector !== "ALMACEN" || pub.precio_regular !== 100) falla("El catálogo público lleva datos internos o le falta el sector: " + JSON.stringify(pub));
      const priv = subidos.privado;
      if (!priv || priv.productos[0].razon_social !== "MOLINOS SA" || priv.productos[0].origen !== "productos" || priv.stock["9951"]?.q !== 7 || priv.actualizado !== subidos.publico.actualizado) falla("Los datos completos del repositorio privado están mal: " + JSON.stringify(priv));
      if (w.eval("lsGet(DIRTY_KEY)")) falla("Después de publicar sigue marcado que hay cambios");
      // Otro celular: trae todo del privado (productos completos y stock)
      w.eval(`localStorage.removeItem(STOCK_KEY); products = []; saveProducts(products); lsRemove(SHARED_KEY)`);
      const confirmReal = w.confirm;
      w.confirm = () => true;
      w.eval("btnPull.click()");
      for (let i = 0; i < 20 && w.eval("products.length") === 0; i++) await new Promise((ok) => setTimeout(ok, 20));
      w.confirm = confirmReal;
      if (w.eval("products.length") !== 1 || w.eval("products[0].razon_social") !== "MOLINOS SA" || w.eval("stockDe(products[0])?.q") !== 7) falla("Traer no trae los datos completos del repositorio privado");
      if (!/repositorio privado/.test(d.getElementById("publish-feedback").textContent)) falla("Traer no dice que vino del repositorio privado: " + d.getElementById("publish-feedback").textContent);
      // Sin acceso al privado: publica igual lo de los clientes y avisa
      privadoAnda = false;
      w.eval("stockPoner(products[0], 3)");
      r = await w.eval("publishCatalog()");
      if (!r.ok || r.privadoOk || !/No se guardaron los datos completos/.test(r.msg)) falla("Sin acceso al privado no avisa (o no publica lo público): " + JSON.stringify(r));
      // Sin repositorio privado configurado: no se marca nada para publicar al cargar stock
      w.eval('lsSet(REPO_PRIVADO_KEY, ""); lsRemove(DIRTY_KEY); stockPoner(products[0], 4)');
      if (w.eval("lsGet(DIRTY_KEY)")) falla("Sin repositorio privado, cargar stock marca cambios para publicar");
      w.eval(`localStorage.removeItem(REPO_PRIVADO_KEY); localStorage.removeItem(STOCK_KEY); products = ${copia}.map((p) => ({ ...PRODUCT_SHAPE, ...p })); saveProducts(products)`);
    } catch (e) {
      falla("Falló la prueba del repositorio privado: " + e.message);
    } finally {
      w.fetch = fetchReal;
      w.eval('lsRemove("verificador_gh_token_v1"); lsRemove(DIRTY_KEY); catalogoMasNuevo = null; renderAvisoAdmin(); stockRender()');
    }
  }

  // v45: ahorro en la cuenta, compartir y listas nuevas
  try {
    w.eval(`products.push({ codigo_interno: "9451", codigo_barras: "9990000000451", nombre: "AHORRO DE PRUEBA", precio_regular: 100, en_oferta: true, precio_oferta: 80, concepto: "OFERTA", sector: "SECTOR COMPARTIR" }, { codigo_interno: "9452", codigo_barras: "9990000000452", nombre: "SIN AHORRO DE PRUEBA", precio_regular: 50 }); cuentaActiva = true; cuenta.length = 0; cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000451")); cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000451")); cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000452"))`);
    const ah = d.getElementById("cuenta-ahorro");
    if (ah.classList.contains("hidden") || !/\$ 40\.00/.test(ah.textContent)) falla("La cuenta rápida no muestra el ahorro con ofertas (" + ah.textContent + ")");
    w.eval("cuenta.length = 0; cuentaRender()");
    if (!ah.classList.contains("hidden")) falla("Sin productos, la cuenta no debería mostrar ahorro");
    w.eval("cuentaActiva = false; cuentaRender()");
    const tp = w.eval('textoProducto(products.find((x) => x.codigo_barras === "9990000000451"))');
    if (!/AHORRO DE PRUEBA/.test(tp) || !/OFERTA: \$\s80\.00/.test(tp) || !/regular: \$\s100\.00/.test(tp)) falla("El texto para compartir el producto está mal: " + tp);
    let abierto = "";
    const openReal = w.open;
    w.open = (u) => { abierto = String(u); return null; };
    w.eval('renderResultCard("9990000000451", { raw: "9990000000451", lookup: "9990000000451", stripped: false, candidates: ["9990000000451"] })');
    const bsh = d.getElementById("btn-compartir-producto");
    if (!bsh) falla("Falta el botón Compartir en el producto");
    else {
      bsh.click();
      if (!abierto.startsWith("https://wa.me/?text=") || !decodeURIComponent(abierto).includes("AHORRO DE PRUEBA")) falla("Compartir no abre WhatsApp con el producto");
    }
    w.open = openReal;
    const to = w.eval('textoOfertasDelDia("SECTOR COMPARTIR")');
    if (!/\*SECTOR COMPARTIR\*/.test(to) || !/• AHORRO DE PRUEBA: \$\s80\.00 \(antes \$\s100\.00\)/.test(to) || /SIN AHORRO/.test(to)) falla("El texto de las ofertas del día está mal: " + to);
    w.eval('products = products.filter((x) => !String(x.nombre).includes("DE PRUEBA"))');
  } catch (e) {
    falla("Falló la prueba de ahorro y compartir: " + e.message);
  }
  if (esperaAdmin) {
    try {
      w.eval(`products.push({ codigo_barras: "9990000000461", nombre: "DUPLICADO DE PRUEBA", precio_regular: 10, origen: "manual" }, { codigo_interno: "9461", codigo_barras: "9990000000462", nombre: "Duplicado  de prueba", precio_regular: 10 }, { codigo_interno: "9462", codigo_barras: "9990000000463", nombre: "UNICO DE PRUEBA", precio_regular: 10 }, { codigo_interno: "9462", codigo_barras: "9990000000464", nombre: "UNICO DE PRUEBA", precio_regular: 10 })`);
      if (!w.eval('productosSinInterno().some((p) => p.codigo_barras === "9990000000461")') || w.eval('productosSinInterno().some((p) => p.codigo_barras === "9990000000462")')) falla("La lista sin código interno está mal");
      const dup = w.eval('posiblesDuplicados().filter((g) => String(g[0].nombre).toUpperCase().includes("DE PRUEBA")).map((g) => g.length)');
      if (dup.length !== 1 || dup[0] !== 2) falla("Los posibles duplicados están mal: " + JSON.stringify(dup));
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      d.getElementById("btn-show-sininterno").click();
      const fila = [...d.querySelectorAll("#extra-list tbody tr")].find((r) => r.textContent.includes("9990000000461"));
      const be = fila && fila.querySelector("[data-editar]");
      if (!be) falla("La lista sin código interno no tiene botón para editar");
      else {
        be.click();
        if (d.getElementById("p-code").value !== "9990000000461") falla("El botón Editar no abre el producto en el formulario");
        d.getElementById("btn-cancel-edit") && d.getElementById("btn-cancel-edit").click();
      }
      d.getElementById("btn-show-duplicados").click();
      if (!d.getElementById("extra-list").textContent.includes("9990000000462")) falla("La lista de duplicados no muestra los productos");
      // Una oferta propia sin fecha de vencimiento: así la prueba no depende del día en que se corre
      w.eval('products.push({ ...PRODUCT_SHAPE, codigo_interno: "9463", codigo_barras: "9990000000463", nombre: "OFERTA SIN VENCER DE PRUEBA", precio_regular: 100, en_oferta: true, precio_oferta: 80, sector: "SECTOR COMPARTIR" })');
      d.getElementById("btn-show-compartir").click();
      if (!d.getElementById("comp-texto") || !/Ofertas vigentes al/.test(d.getElementById("comp-texto").value)) falla("Ofertas del día para WhatsApp no arma el texto");
      w.eval('products = products.filter((x) => x.codigo_barras !== "9990000000463")');
      w.eval('products = products.filter((x) => !String(x.nombre).toUpperCase().includes("DE PRUEBA")); renderSummary()');
    } catch (e) {
      falla("Falló la prueba de las listas nuevas del administrador: " + e.message);
    }
  }

  // v46: cuenta guardada, letra grande y búsqueda por voz (todos)
  try {
    w.eval('products.push({ codigo_interno: "9481", codigo_barras: "9990000000481", nombre: "GUARDADA DE PRUEBA", precio_regular: 100 }); cuentaActiva = true; cuenta = []; cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000481")); cuentaAgregar(products.find((x) => x.codigo_barras === "9990000000481"))');
    const g = JSON.parse(w.localStorage.getItem("verificador_cuenta_v1") || "null");
    if (!g || g.a !== 1 || !g.l.some((x) => x.c === "9990000000481" && x.q === 2)) falla("La cuenta rápida no se guarda en el dispositivo");
    w.eval("cuenta = []; cuentaActiva = false; cuentaCargar()");
    if (w.eval('cuenta.length') !== 1 || w.eval("cuenta[0].q") !== 2 || !w.eval("cuentaActiva")) falla("La cuenta rápida guardada no se recupera al volver a abrir");
    d.getElementById("btn-cuenta-clear").click();
    const g2 = JSON.parse(w.localStorage.getItem("verificador_cuenta_v1") || "null");
    if (!g2 || g2.l.length !== 0) falla("Vaciar no borra la cuenta guardada");
    w.eval('cuentaActiva = false; cuentaRender(); products = products.filter((x) => x.codigo_barras !== "9990000000481")');

    const bl = d.getElementById("btn-letra");
    if (!bl) falla("Falta el botón de letra grande");
    else {
      bl.click();
      if (!d.documentElement.classList.contains("letra-grande") || w.localStorage.getItem("verificador_letra_grande_v1") !== "1") falla("Letra grande no se activa");
      bl.click();
      if (d.documentElement.classList.contains("letra-grande")) falla("Letra grande no se desactiva");
    }

    const bv = d.getElementById("btn-voz");
    if (!bv) falla("Falta el botón para buscar hablando");
    else {
      if (!bv.classList.contains("hidden")) falla("El botón de voz se muestra aunque el navegador no permite buscar hablando");
      w.SpeechRecognition = class {
        start() {
          setTimeout(() => {
            this.onresult({ results: [[{ transcript: "guardada de prueba." }]] });
            this.onend();
          }, 0);
        }
      };
      bv.click();
      await new Promise((ok) => setTimeout(ok, 50));
      if (d.getElementById("search-input").value !== "guardada de prueba") falla("La búsqueda por voz no escribe lo dicho en el buscador (" + d.getElementById("search-input").value + ")");
      if (!d.getElementById("voz-estado").classList.contains("hidden")) falla("Después de buscar por voz queda un mensaje del micrófono");
      // Si el navegador bloquea el reconocimiento (Brave), tiene que avisarlo
      w.SpeechRecognition = class {
        start() {
          setTimeout(() => {
            this.onerror({ error: "network" });
            this.onend();
          }, 0);
        }
      };
      bv.click();
      if (!/Escuchando/.test(d.getElementById("voz-estado").textContent)) falla("Al tocar el micrófono no dice que está escuchando");
      await new Promise((ok) => setTimeout(ok, 50));
      const ve = d.getElementById("voz-estado");
      if (ve.classList.contains("hidden") || !/Chrome/.test(ve.textContent) || !/teclado/.test(ve.textContent)) falla("Si el micrófono falla no se explica qué hacer: " + ve.textContent);
      // Sin oír nada
      w.SpeechRecognition = class {
        start() {
          setTimeout(() => this.onend(), 0);
        }
      };
      bv.click();
      await new Promise((ok) => setTimeout(ok, 50));
      if (!/No se escuchó nada/.test(ve.textContent)) falla("Si no se oye nada, no lo avisa: " + ve.textContent);
      delete w.SpeechRecognition;
    }
  } catch (e) {
    falla("Falló la prueba de cuenta guardada, letra y voz: " + e.message);
  }

  // v46: herramientas del administrador
  if (esperaAdmin) {
    const fetchReal = w.fetch;
    const confirmReal = w.confirm;
    try {
      // Revisión de la publicación
      const servida = "2026-12-18T10:00:00.000Z";
      w.fetch = async () => ({ ok: true, status: 200, json: async () => ({ version: 1, actualizado: servida, total: 0, productos: [] }) });
      w.eval('lsRemove(DIRTY_KEY); lsSet(PUB_PEND_KEY, JSON.stringify({ a: "2026-12-18T11:00:00.000Z", t: Date.now() }))');
      let r = await w.eval("revisarPublicacion()");
      if (r !== "espera") falla("Recién publicado, la revisión debería esperar (dio " + r + ")");
      r = await w.eval("revisarPublicacion(Date.now() + 7 * 60000)");
      const chk = d.getElementById("publish-check");
      if (r !== "fallo" || !/no se actualizó/.test(chk.textContent)) falla("No avisa cuando la publicación no llegó a la página");
      w.eval("renderSummary()");
      if (!/no llegó a la página/.test(d.getElementById("admin-aviso").textContent)) falla("El aviso del administrador no dice que la publicación no llegó");
      w.eval('lsSet(PUB_PEND_KEY, JSON.stringify({ a: "2026-12-18T09:00:00.000Z", t: Date.now() }))');
      r = await w.eval("revisarPublicacion()");
      if (r !== "ok" || !/ya muestra/.test(chk.textContent) || w.eval("lsGet(PUB_FALLO_KEY)")) falla("No confirma cuando la página ya muestra el catálogo nuevo");
      w.eval("clearTimeout(revisionTimer); renderSummary()");
      w.fetch = fetchReal;

      // Borrar desde la lista sin código interno
      w.eval('products.push({ codigo_barras: "9990000000491", nombre: "BORRAR DE PRUEBA", precio_regular: 10, origen: "manual" })');
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      const botonBorrar = () => {
        const f = [...d.querySelectorAll("#extra-list tbody tr")].find((x) => x.textContent.includes("9990000000491"));
        return f && f.querySelector("[data-borrar]");
      };
      d.getElementById("btn-show-sininterno").click();
      if (!botonBorrar()) falla("La lista sin código interno no tiene botón para borrar");
      else {
        w.confirm = () => false;
        botonBorrar().click();
        if (!w.eval('products.some((x) => x.codigo_barras === "9990000000491")')) falla("Se borró el producto sin confirmar");
        w.confirm = () => true;
        botonBorrar().click();
        if (w.eval('products.some((x) => x.codigo_barras === "9990000000491")')) falla("El botón Borrar no borra el producto");
        if (botonBorrar()) falla("Después de borrar, la lista no se actualizó");
      }
      w.confirm = confirmReal;

      // Buscador y tarjetas en el catálogo
      w.eval('products.push({ codigo_interno: "9492", codigo_barras: "9990000000492", nombre: "CATALOGO BUSCADO DE PRUEBA", precio_regular: 10 })');
      const cf = d.getElementById("catalog-filtro");
      cf.value = "catalogo buscado";
      cf.dispatchEvent(new w.Event("input"));
      await new Promise((ok) => setTimeout(ok, 300));
      const filasCat = [...d.querySelectorAll("#catalog-tbody tr")];
      if (filasCat.length !== 1 || !filasCat[0].textContent.includes("9990000000492")) falla("El buscador del catálogo no encuentra el producto (" + filasCat.length + " filas)");
      if (!d.getElementById("catalog-tbody").closest("table").classList.contains("tabla-tarjetas") || !filasCat[0].querySelector('td[data-label="Artículo"]')) falla("La tabla del catálogo no tiene vista de tarjetas");
      const ed = filasCat[0] && filasCat[0].querySelector("[data-edit]");
      if (ed) {
        ed.click();
        if (d.getElementById("p-code").value !== "9990000000492") falla("Editar desde el catálogo filtrado abre otro producto");
        d.getElementById("btn-cancel-edit").click();
      }
      cf.value = "";
      cf.dispatchEvent(new w.Event("input"));
      await new Promise((ok) => setTimeout(ok, 300));

      // Buscador en ofertas vigentes
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        products.push({ codigo_interno: "9493", codigo_barras: "9990000000493", nombre: "VIGENTE BUSCADA DE PRUEBA", precio_regular: 1000, precio_oferta: 800, en_oferta: true, concepto: "20% OFF", desde: f(-2), hasta: f(30), sector: "SECTOR PRUEBA" });
      })()`);
      d.getElementById("btn-show-live").click();
      const vf = d.getElementById("vig-filtro");
      if (!vf) falla("Falta el buscador en las ofertas vigentes");
      else {
        vf.value = "vigente buscada";
        vf.dispatchEvent(new w.Event("input"));
        const fv = [...d.querySelectorAll("#vig-tabla tbody tr")];
        if (fv.length !== 1 || !fv[0].textContent.includes("VIGENTE BUSCADA")) falla("El buscador de ofertas vigentes no filtra (" + fv.length + " filas)");
        if (!d.querySelector("#vig-tabla table.tabla-tarjetas") || !fv[0].querySelector("td[data-label]")) falla("Las ofertas vigentes no tienen vista de tarjetas");
      }
      w.eval('products = products.filter((x) => !String(x.nombre).includes("DE PRUEBA")); renderCatalogTable()');
    } catch (e) {
      falla("Falló la prueba de las herramientas de la v46: " + e.message);
    } finally {
      w.fetch = fetchReal;
      w.confirm = confirmReal;
    }
  }

  // v48: cuadros con cantidad para cada lista y casillas para marcar (administrador)
  if (esperaAdmin) {
    try {
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        products.push({ codigo_barras: "9990000000501", nombre: "SIN INTERNO CUADRO DE PRUEBA", precio_regular: 10, origen: "manual" });
        products.push({ codigo_interno: "9502", codigo_barras: "9990000000502", nombre: "RARA CUADRO DE PRUEBA", precio_regular: 100, precio_oferta: 150, en_oferta: true, concepto: "OFERTA", desde: f(-2), hasta: f(20), sector: "SECTOR CUADRO" });
        products.push({ codigo_interno: "9504", codigo_barras: "9990000000504", nombre: "SINPRECIO CUADRO DE PRUEBA" });
        products.push({ codigo_interno: "9503", codigo_barras: "9990000000503", nombre: "VENCIDA CUADRO DE PRUEBA", precio_regular: 100, precio_oferta: 80, en_oferta: true, concepto: "20% OFF", desde: f(-20), hasta: f(-10) });
        renderSummary();
      })()`);
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      const cuadro = (acc) => d.querySelector('#summary-box [data-accion="' + acc + '"]');
      const esperados = { sininterno: "SIN INTERNO CUADRO", duplicados: "", raras: "RARA CUADRO", revisar: "", sectores: "SECTOR CUADRO", whatsapp: "", vencidas: "VENCIDA CUADRO", semana: "" };
      for (const [acc, txt] of Object.entries(esperados)) {
        const c = cuadro(acc);
        if (!c) {
          falla("Falta el cuadro '" + acc + "' en el resumen");
          continue;
        }
        if (!/^\d+/.test(c.textContent.trim())) falla("El cuadro '" + acc + "' no muestra la cantidad");
        d.getElementById("extra-list").innerHTML = "";
        c.click();
        const el = d.getElementById("extra-list");
        if (!el.textContent.trim()) falla("El cuadro '" + acc + "' no abre nada");
        else if (txt && !el.textContent.includes(txt)) falla("El cuadro '" + acc + "' no abre su lista");
      }
      if (!/^[1-9]/.test(cuadro("raras").textContent.trim())) falla("El cuadro de precio raro no cuenta la oferta rara");
      // v49: desde las listas se puede editar el producto
      for (const [acc, codigo] of [["raras", "9990000000502"], ["sinprecio", "9990000000504"]]) {
        cuadro(acc).click();
        const filas = [...d.querySelectorAll("#extra-list tbody tr")];
        const fr = filas.find((r) => r.textContent.includes(codigo) || (acc === "raras" && r.textContent.includes("RARA CUADRO")));
        const be = fr && fr.querySelector("[data-editar]");
        if (!be) falla("La lista '" + acc + "' no tiene botón Editar");
        else if (codigo) {
          be.click();
          if (d.getElementById("p-code").value !== codigo) falla("Editar en la lista '" + acc + "' no abre el producto correcto");
          d.getElementById("btn-cancel-edit") && d.getElementById("btn-cancel-edit").click();
        }
      }
      if (Number(cuadro("sininterno").textContent.trim().match(/^\d+/)[0]) !== w.eval("productosSinInterno().length")) falla("El cuadro sin código interno no muestra la cantidad correcta");
      // Los botones viejos de listas ya no se ven: están los cuadros
      ["btn-show-sininterno", "btn-show-duplicados", "btn-show-weird", "btn-show-sector", "btn-show-compartir"].forEach((id) => {
        if (!d.getElementById(id).classList.contains("hidden")) falla("El botón " + id + " sigue visible además del cuadro");
      });
      // Casillas en la lista: marcar, contar, guardar, y siguen marcadas al volver a abrir
      cuadro("sininterno").click();
      const fila = () => [...d.querySelectorAll("#extra-list tbody tr")].find((r) => r.textContent.includes("SIN INTERNO CUADRO"));
      const caja = fila() && fila().querySelector("input[type=checkbox][data-tilde]");
      if (!caja) falla("La lista no tiene casillas para marcar");
      else {
        caja.checked = true;
        caja.dispatchEvent(new w.Event("change"));
        if (!/^1 marcados/.test(d.getElementById("tilde-cuenta").textContent)) falla("El contador de marcados no sube: " + d.getElementById("tilde-cuenta").textContent);
        if (!(w.localStorage.getItem("verificador_tildados_v1") || "").includes("SIN INTERNO CUADRO")) falla("Lo marcado no se guarda");
        cuadro("sininterno").click();
        if (!fila().querySelector("[data-tilde]").checked) falla("Al volver a abrir la lista, lo marcado se perdió");
        if (!fila().querySelector("[data-editar]")) falla("Con las casillas se perdió el botón Editar");
        // Marcar todos solo marca lo que se ve con la búsqueda
        const fl = d.getElementById("extra-filtro");
        fl.value = "rara cuadro zzz";
        fl.dispatchEvent(new w.Event("input"));
        d.getElementById("tilde-ninguno").click();
        if (!fila().querySelector("[data-tilde]").checked) falla("Desmarcar tocó filas que no se veían");
        fl.value = "";
        fl.dispatchEvent(new w.Event("input"));
        d.getElementById("tilde-ninguno").click();
        if (d.querySelectorAll("#extra-list [data-tilde]:checked").length) falla("Desmarcar no desmarca todo");
        d.getElementById("tilde-todos").click();
        if (d.querySelectorAll("#extra-list [data-tilde]:not(:checked)").length) falla("Marcar todos no marca todo");
        d.getElementById("tilde-ninguno").click();
      }
      w.eval('products = products.filter((x) => !String(x.nombre).includes("DE PRUEBA")); renderSummary()');
    } catch (e) {
      falla("Falló la prueba de los cuadros del resumen: " + e.message);
    }
  }

  // v51: en "precio raro" se puede poner la oferta al mismo precio que el regular (administrador)
  if (esperaAdmin) {
    const confirmReal = w.confirm;
    try {
      w.eval(`(() => {
        const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
        const o = { precio_oferta: 150, en_oferta: true, concepto: "OFERTA", desde: f(-2), hasta: f(20), es_combo: false };
        products.push({ ...o, codigo_interno: "999601", codigo_barras: "9990000000601", nombre: "RARA UNO DE PRUEBA", precio_regular: 100 });
        products.push({ ...o, codigo_interno: "999601", codigo_barras: "9990000000602", nombre: "RARA UNO DE PRUEBA", precio_regular: 100 });
        products.push({ ...o, codigo_interno: "999601", codigo_barras: "9990000000606", nombre: "RARA UNO DE PRUEBA", precio_regular: 200 });
        products.push({ ...o, codigo_interno: "999602", codigo_barras: "9990000000603", nombre: "RARA DOS DE PRUEBA", precio_regular: 120 });
        products.push({ ...o, codigo_interno: "999603", codigo_barras: "9990000000604", nombre: "RARA TRES DE PRUEBA", precio_regular: 130 });
        products.push({ ...o, codigo_interno: "999604", codigo_barras: "9990000000605", nombre: "BUENA DE PRUEBA", precio_regular: 200 });
        renderSummary();
      })()`);
      d.getElementById("tab-admin").click();
      await new Promise((ok) => setTimeout(ok, 200));
      const oferta = (cb) => w.eval('products.find((p) => p.codigo_barras === "' + cb + '").precio_oferta');
      d.querySelector('#summary-box [data-accion="raras"]').click();
      const fila = [...d.querySelectorAll("#extra-list tbody tr")].find((r) => r.textContent.includes("RARA UNO"));
      const bi = fila && fila.querySelector("[data-igualar]");
      if (!bi) falla("En precio raro falta el botón para poner el precio regular");
      else {
        bi.click();
        if (oferta("9990000000601") !== 100 || oferta("9990000000602") !== 100) falla("Poner precio regular no iguala la oferta en todos los códigos del artículo");
        if (oferta("9990000000603") !== 150) falla("Poner precio regular cambió otro producto");
        if (oferta("9990000000606") !== 150) falla("Poner precio regular subió una oferta que estaba bien");
        if (d.getElementById("extra-list").textContent.includes("RARA UNO")) falla("La oferta arreglada sigue en la lista de precio raro");
        if (!d.getElementById("raras-hecho")) falla("No avisa que la oferta quedó al precio regular");
        if (!w.eval("isDirty()")) falla("Después de poner el precio regular no queda para publicar");
        const guardado = w.eval("decodificarProductos(localStorage.getItem(STORAGE_KEY))") || [];
        const g = (Array.isArray(guardado) ? guardado : guardado.productos || []).find((p) => p.codigo_barras === "9990000000601");
        if (!g || g.precio_oferta !== 100) falla("Poner precio regular no se guarda en el celular");
      }
      const todas = d.getElementById("raras-igualar-todas");
      if (!todas) falla("Falta el botón para poner el precio regular en todas");
      else {
        w.confirm = () => false;
        todas.click();
        if (oferta("9990000000603") !== 150) falla("Poner en todas cambió aunque se canceló");
        w.confirm = () => true;
        d.getElementById("raras-igualar-todas").click();
        if (oferta("9990000000603") !== 120 || oferta("9990000000604") !== 130) falla("Poner el precio regular en todas no las cambió");
        if (oferta("9990000000605") !== 150) falla("Poner en todas tocó una oferta que estaba bien");
      }
    } catch (e) {
      falla("Falló la prueba de poner el precio regular: " + e.message);
    } finally {
      w.confirm = confirmReal;
      w.eval('products = products.filter((x) => !String(x.nombre).includes("DE PRUEBA")); renderSummary()');
    }
  }

  // v52: vencimientos (solo administrador): fecha y cantidad desde el producto, lista ordenada y Excel
  if (!esperaAdmin) {
    const cod0 = w.eval("products.find((p) => !p.es_combo && p.codigo_barras).codigo_barras");
    d.getElementById("search-input").value = cod0;
    d.getElementById("search-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
    if (d.getElementById("btn-venc")) falla("El usuario común ve el botón Vencimiento");
    if (!d.getElementById("venc-box").classList.contains("hidden")) falla("El usuario común ve el apartado Vencimientos");
  } else try {
    w.eval("lsRemove('verificador_vencimientos_v1'); vencRender()");
    const fecha = (dias) => { const m = new Date(Date.now() + dias * 86400000); return m.getFullYear() + "-" + String(m.getMonth() + 1).padStart(2, "0") + "-" + String(m.getDate()).padStart(2, "0"); };
    const cod = w.eval("products.find((p) => !p.es_combo && p.codigo_barras && p.codigo_interno).codigo_barras");
    d.getElementById("tab-scanner").click();
    d.getElementById("search-input").value = cod;
    d.getElementById("search-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
    const bv = d.getElementById("btn-venc");
    if (d.getElementById("venc-box").classList.contains("hidden")) falla("El administrador no ve el apartado Vencimientos");
    if (!bv) falla("No aparece el botón Vencimiento en el producto");
    else {
      if (!bv.closest(".oculto-cliente")) falla("El botón Vencimiento se vería en modo cliente");
      bv.click();
      if (d.getElementById("venc-form").classList.contains("hidden")) falla("El botón Vencimiento no abre el formulario");
      // Sin fecha no guarda
      d.getElementById("venc-guardar").click();
      if (w.eval("vencLeer().length") !== 0 || !/fecha/i.test(d.getElementById("venc-msg").textContent)) falla("Vencimiento sin fecha se guarda o no avisa");
      // Cantidad mala no guarda
      d.getElementById("venc-fecha").value = fecha(30);
      d.getElementById("venc-cant").value = "0";
      d.getElementById("venc-guardar").click();
      if (w.eval("vencLeer().length") !== 0) falla("Vencimiento con cantidad 0 se guarda");
      d.getElementById("venc-cant").value = "6";
      d.getElementById("venc-guardar").click();
      d.getElementById("venc-fecha").value = fecha(3);
      d.getElementById("venc-cant").value = "2";
      d.getElementById("venc-guardar").click();
      const l = w.eval("vencOrdenados()");
      if (new Set(l.map((x) => x.t)).size !== l.length) falla("Dos vencimientos quedaron con la misma marca (el ✕ sacaría los dos)");
      if (l.length !== 2 || l[0].q !== 2 || l[1].q !== 6 || l[0].c !== cod) falla("Los vencimientos no se guardan bien u ordenados por fecha: " + JSON.stringify(l));
      if (!/Cargado:.*\(2\)/.test(d.getElementById("venc-ya").textContent)) falla("El producto no muestra los vencimientos ya cargados");
      if (d.getElementById("venc-cuenta").textContent !== "(2)") falla("El contador de vencimientos no se actualiza");
      if (!/^1 vence pronto/.test(d.getElementById("venc-alerta").textContent)) falla("No avisa de los que vencen en 7 días o menos");
      if (!/vence en 3 días/.test(d.getElementById("venc-lista").textContent)) falla("La lista no dice cuánto falta para vencer");
      // Mismo producto y misma fecha otra vez: actualiza la cantidad de esta semana, no agrega otro
      d.getElementById("venc-fecha").value = fecha(3);
      d.getElementById("venc-cant").value = "5";
      d.getElementById("venc-guardar").click();
      const l2 = w.eval("vencOrdenados()");
      const sem = w.eval("vencSemana()");
      if (l2.length !== 2 || l2[0].q !== 5 || l2[0].w[sem] !== 5) falla("Cargar de nuevo el mismo producto y fecha no actualiza la cantidad de la semana: " + JSON.stringify(l2));
      if (!/Actualizado/.test(d.getElementById("venc-msg").textContent)) falla("No avisa que se actualizó el vencimiento");
      if (w.eval("[1, 7, 8, 14, 15, 28, 29, 31].map((d) => vencSemana(new Date(2026, 0, d).getTime())).join()") !== "1,1,2,2,3,4,4,4") falla("La semana del mes está mal calculada");
      // Un producto contado dos semanas
      w.eval("(() => { const l = vencLeer(); const x = l.find((y) => y.q === 6); x.w = { 1: 15, 2: 12 }; x.q = 12; vencGuardarLista(l); vencRender(); })()");
      if (!/sem\. 1: 15, sem\. 2: 12/.test(d.getElementById("venc-lista").textContent)) falla("La lista no muestra lo contado en cada semana");
      d.getElementById("venc-sucursal").value = "99 - SUCURSAL DE PRUEBA";
      d.getElementById("venc-sucursal").dispatchEvent(new w.Event("input"));
      // Excel
      let hoja = null;
      const xr = w.XLSX.writeFile;
      w.XLSX.writeFile = (wb) => (hoja = w.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }));
      d.getElementById("venc-xlsx").click();
      await new Promise((ok) => setTimeout(ok, 0));
      w.XLSX.writeFile = xr;
      const cab = "Sucursal|codigo scanner|Codigo Interno|Codigo Interno Proveedor|Descripcion|Descrip Sector|Razon Social|Fecha vto|Semana 1|Semana 2|Semana 3|Semana 4|obs";
      const [y3, m3, d3] = fecha(3).split("-").map(Number);
      const serie = (Date.UTC(y3, m3 - 1, d3) - Date.UTC(1899, 11, 30)) / 86400000;
      if (!hoja || hoja.length !== 3 || hoja[0].join("|") !== cab) falla("El Excel de vencimientos no tiene las columnas de la planilla: " + JSON.stringify(hoja && hoja[0]));
      else {
        if (hoja[1][0] !== "99 - SUCURSAL DE PRUEBA" || hoja[1][1] !== cod || hoja[1][7] !== serie || hoja[1][7 + sem] !== 5) falla("La fila del Excel está mal: " + JSON.stringify(hoja[1]));
        if (hoja[2][8] !== 15 || hoja[2][9] !== 12) falla("El Excel no pone lo contado en cada semana: " + JSON.stringify(hoja[2]));
      }
      // Quitar vencidos solo saca los vencidos
      w.eval('(() => { const l = vencLeer(); l.push({ c: "1", i: "", n: "VENCIDO DE PRUEBA", f: "' + fecha(-2) + '", q: 1, t: 1 }); vencGuardarLista(l); vencRender(); })()');
      if (!/venció hace 2 días/.test(d.getElementById("venc-lista").textContent)) falla("No muestra los vencidos");
      const cr = w.confirm;
      w.confirm = () => true;
      d.getElementById("venc-quitar-vencidos").click();
      if (w.eval("vencLeer().length") !== 2) falla("Quitar los vencidos no saca solo los vencidos");
      // El ✕ saca uno
      d.querySelector("#venc-lista [data-vq]").click();
      if (w.eval("vencLeer().length") !== 1) falla("El ✕ no saca el vencimiento");
      d.getElementById("venc-vaciar").click();
      w.confirm = cr;
      if (w.eval("vencLeer().length") !== 0) falla("Vaciar no vacía los vencimientos");
    }
  } catch (e) {
    falla("Falló la prueba de vencimientos: " + e.message);
  }

  // v53: padrón de artículos (solo administrador): completa sector, razón social y código de proveedor
  if (!esperaAdmin) {
    if (!d.getElementById("padron-box").closest("#view-admin")) falla("La carga del padrón no está dentro de la parte del administrador");
  } else try {
    w.eval(`products.push(
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000701", codigo_interno: "999701", nombre: "PADRON A DE PRUEBA", precio_regular: 100 },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000702", codigo_interno: "999702", nombre: "PADRON B DE PRUEBA", precio_regular: 200, sector: "VIEJO" },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000703", codigo_interno: "999702", nombre: "PADRON C DE PRUEBA", precio_regular: 200 },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000704", codigo_interno: "999704", nombre: "PADRON D DE PRUEBA", precio_regular: 300, sector: "QUEDA" },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000705", codigo_interno: "999705", nombre: "PADRON E DE PRUEBA", precio_regular: 300 },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000706", codigo_interno: "999706", nombre: "PADRON F DE PRUEBA", precio_regular: 300 },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000707", codigo_interno: "999707", nombre: "PADRON G DE PRUEBA", precio_regular: 300 },
      { ...PRODUCT_SHAPE, codigo_barras: "9990000000708", codigo_interno: "0999707", nombre: "PADRON H DE PRUEBA", precio_regular: 300 })`);
    const subir = async (filas) => {
      const fb = d.getElementById("padron-feedback");
      fb.textContent = "";
      const ws = w.XLSX.utils.aoa_to_sheet(filas);
      const wb = w.XLSX.utils.book_new();
      w.XLSX.utils.book_append_sheet(wb, ws, "Padron de Articulos");
      const datos = w.XLSX.write(wb, { type: "array", bookType: "xlsx" });
      const inp = d.getElementById("padron-file-input");
      Object.defineProperty(inp, "files", { configurable: true, value: [new w.File([datos], "padron.xlsx")] });
      inp.dispatchEvent(new w.Event("change"));
      for (let k = 0; k < 100 && !/Padrón cargado|No se encontraron|Error/.test(fb.textContent); k++) await new Promise((r) => setTimeout(r, 20));
      return fb.textContent;
    };
    const malo = await subir([["Producto", "Precio"], ["X", 1]]);
    if (!/No se encontraron los encabezados/.test(malo)) falla("Un Excel sin las columnas del padrón no avisa: " + malo);
    const txt = await subir([
      ["Sucursal", "codigo scanner", "Codigo Interno", "Codigo Interno Proveedor", "Descripcion", "Descrip Sector", "Razon Social", "Fecha vto"],
      ["SUC", "9990000000701     ", 999701, "P701     ", "PADRON A", "BEBIDAS     ", "PROVEEDOR  DE PRUEBA SA   ", ""],
      ["SUC", "", 999702, "", "PADRON B", "LIMPIEZA", "", ""],
      ["SUC", "9990000000704", 999704, "", "PADRON D", "", "", ""],
      ["SUC", "9990000000705", 999706, "", "CODIGO DE BARRAS DE OTRO", "FIAMBRERIA", "", ""],
      ["SUC", "9990000000799", 999799, "", "NO ESTA", "BEBIDAS", "", ""]
    ]);
    const p = (c) => w.eval(`JSON.stringify(products.find((x) => x.codigo_barras === "${c}"))`);
    const A = JSON.parse(p("9990000000701")), B = JSON.parse(p("9990000000702")), C = JSON.parse(p("9990000000703")), D = JSON.parse(p("9990000000704"));
    if (A.sector !== "BEBIDAS" || A.razon_social !== "PROVEEDOR DE PRUEBA SA" || A.codigo_proveedor !== "P701") falla("El padrón no completó el producto por código de barras: " + JSON.stringify(A));
    if (B.sector !== "LIMPIEZA" || C.sector !== "LIMPIEZA") falla("El padrón no completó por código interno a todos los productos del artículo");
    if (D.sector !== "QUEDA") falla("Una celda vacía del padrón borró el sector");
    if (A.precio_regular !== 100) falla("El padrón cambió el precio");
    if (JSON.parse(p("9990000000706")).sector !== "FIAMBRERIA" || JSON.parse(p("9990000000705")).sector) falla("El padrón no busca primero por código interno");
    if (!/4 productos completados/.test(txt) || !/1 filas del padrón no están/.test(txt)) falla("El resumen del padrón está mal: " + txt);
    if (!w.localStorage.getItem("verificador_precios_productos_v2").includes("PROVEEDOR DE PRUEBA SA")) falla("El padrón no quedó guardado en el celular");
    if (w.eval("JSON.stringify(buildSharedPayload(products))").includes("PROVEEDOR DE PRUEBA SA")) falla("La razón social se publicaría");
    const fila = w.eval(`vencFilasPlanilla([{ c: "9990000000701", i: "999701", n: "PADRON A", f: "2027-01-10", q: 3, w: { 1: 3 }, t: 1 }])[1]`);
    if (fila[3] !== "P701" || fila[5] !== "BEBIDAS" || fila[6] !== "PROVEEDOR DE PRUEBA SA") falla("El Excel de vencimientos no usa los datos del padrón: " + JSON.stringify(fila));
    const fila2 = w.eval(`vencFilasPlanilla([{ c: "1234", i: "999701", n: "PADRON A", f: "2027-01-10", q: 3, w: { 1: 3 }, t: 1 }])[1]`);
    if (fila2[5] !== "BEBIDAS") falla("El Excel de vencimientos no busca el producto por código interno: " + JSON.stringify(fila2));
    const otra = await subir([["codigo scanner", "Descrip Sector"], ["9990000000701", "BEBIDAS"]]);
    if (!/0 productos completados/.test(otra)) falla("Volver a cargar el mismo padrón cuenta cambios: " + otra);
    // Vencimientos y faltantes van por código interno: otro código de barras del mismo artículo los muestra
    w.eval("lsRemove('verificador_vencimientos_v1'); lsRemove('verificador_faltantes_v1'); vencRender(); faltantesRender()");
    const ver = (c) => {
      d.getElementById("search-input").value = c;
      d.getElementById("search-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
    };
    ver("9990000000707");
    d.getElementById("btn-faltante").click();
    d.getElementById("venc-fecha").value = "2027-03-01";
    d.getElementById("venc-cant").value = "4";
    d.getElementById("venc-guardar").click();
    ver("9990000000708");
    if (!/✓ Falta en góndola/.test(d.getElementById("btn-faltante").textContent)) falla("Faltantes no reconoce otro código de barras del mismo código interno");
    if (!/01\/03\/2027 \(4\)/.test(d.getElementById("venc-ya").textContent)) falla("Vencimientos no muestra lo cargado con otro código de barras del mismo código interno");
    d.getElementById("venc-fecha").value = "2027-03-01";
    d.getElementById("venc-cant").value = "2";
    d.getElementById("venc-guardar").click();
    if (w.eval("vencLeer().length") !== 1 || w.eval("vencLeer()[0].q") !== 2) falla("El mismo código interno y fecha con otro código de barras se duplicó en vencimientos");
    d.getElementById("btn-faltante").click();
    if (w.eval("faltantesLeer().length") !== 0) falla("No se puede sacar el faltante desde otro código de barras del mismo artículo");
    w.eval("lsRemove('verificador_vencimientos_v1'); vencRender()");
  } catch (e) {
    falla("Falló la prueba del padrón: " + e.message);
  }

  // v53: ofertas y precios del día por código interno
  if (esperaAdmin) try {
    const r = w.eval(`(() => {
      const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
      products.push(
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000711", codigo_interno: "999711", nombre: "OFERTA J1 DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000712", codigo_interno: "0999711", nombre: "OFERTA J2 DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000713", codigo_interno: "999711", nombre: "OFERTA J3 DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000714", codigo_interno: "999714", nombre: "OFERTA K DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000721", codigo_interno: "999721", nombre: "PRECIO L1 DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000722", codigo_interno: "999721", nombre: "PRECIO L2 DE PRUEBA", precio_regular: 100 },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000723", codigo_interno: "00999721", nombre: "PRECIO L3 DE PRUEBA", precio_regular: 100 });
      const fila = (interno, barras, oferta) => parse13ColRow([interno, "", barras, "OFERTA DE PRUEBA", 100, oferta, 100 - oferta, "", "", "", f(-1), f(10), ""], "mensual");
      const st = applyOffersOnly([fila("999711", "9990000000711", 80), fila("999711", "9990000000713", 90)], false);
      const of = (c) => products.find((p) => p.codigo_barras === c).precio_oferta;
      const sp = applyPriceUpdates([{ codInterno: "0999721", codBarras: "", nombre: "", precio: 555, fecha: "", sector: "" }], false);
      const pr = (c) => products.find((p) => p.codigo_barras === c).precio_regular;
      return { j1: of("9990000000711"), j2: of("9990000000712"), j3: of("9990000000713"), k: of("9990000000714"), otros: st.otrosCodigos, l1: pr("9990000000721"), l2: pr("9990000000722"), l3: pr("9990000000723"), noEnc: sp.noEncontrados.length };
    })()`);
    if (r.j1 !== 80 || r.j3 !== 90) falla("Cada código de barras del Excel de ofertas tiene que quedar con su propia oferta: " + JSON.stringify(r));
    if (r.j2 !== 80 || r.otros !== 1) falla("La oferta no pasó a los otros códigos de barras del mismo código interno: " + JSON.stringify(r));
    if (r.k !== null) falla("La oferta pasó a un artículo con otro código interno");
    if (r.l1 !== 555 || r.l2 !== 555 || r.l3 !== 555 || r.noEnc) falla("El precio del día no encuentra el código interno con ceros adelante: " + JSON.stringify(r));
    // El Excel de ofertas también actualiza el precio regular si viene distinto (en todos los códigos del artículo)
    const r2 = w.eval(`(() => {
      const f = (dias) => { const m = new Date(Date.now() + dias * 86400000); return String(m.getDate()).padStart(2, "0") + "/" + String(m.getMonth() + 1).padStart(2, "0") + "/" + m.getFullYear(); };
      localStorage.removeItem(CAMBIOS_TURNO_KEY);
      const st = applyOffersOnly([parse13ColRow(["999711", "", "9990000000711", "OFERTA DE PRUEBA", 130.004, 99, 31, "", "", "", f(-1), f(10), ""], "mensual")], false);
      const p = (c) => products.find((x) => x.codigo_barras === c);
      return { j1: p("9990000000711").precio_regular, j2: p("9990000000712").precio_regular, of: p("9990000000712").precio_oferta, k: p("9990000000714").precio_regular, cambios: st.cambios.length, antes: st.cambios[0] && st.cambios[0].antes };
    })()`);
    if (r2.j1 !== 130 || r2.j2 !== 130 || r2.of !== 99 || r2.k !== 100) falla("El Excel de ofertas no actualizó el precio regular de todo el artículo: " + JSON.stringify(r2));
    if (r2.cambios !== 1 || r2.antes !== 100) falla("El cambio de precio regular del Excel de ofertas no se anotó una sola vez por artículo: " + JSON.stringify(r2));
    w.eval("localStorage.removeItem(CAMBIOS_TURNO_KEY); localStorage.removeItem(HISTPRECIOS_KEY)");
  } catch (e) {
    falla("Falló la prueba de ofertas por código interno: " + e.message);
  }

  // v54: el catálogo se guarda en formato compacto (con el padrón no entraba en el celular)
  try {
    const r = w.eval(`(() => {
      const prueba = products.concat([
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000801", nombre: "COMPACTO DE PRUEBA", llevando: 2, sector: "X", razon_social: "RS", en_oferta: true, precio_oferta: 10.5, es_combo: true },
        { ...PRODUCT_SHAPE, codigo_barras: "9990000000802", nombre: "COMPACTO 2 DE PRUEBA", sector: "X", desde: "01/01/2027" }
      ]);
      const comp = JSON.stringify(prueba.map(compactProduct));
      const cod = codificarProductos(prueba);
      const vuelta = JSON.stringify(decodificarProductos(cod).map(compactProduct));
      const viejo = JSON.stringify(decodificarProductos(JSON.stringify(prueba.map(compactProduct))).map(compactProduct));
      const ultimo = decodificarProductos(cod).pop();
      return { igual: vuelta === comp, viejo: viejo === comp, n: prueba.length, normal: comp.length, compacto: cod.length, forma: JSON.stringify(Object.keys(ultimo).sort()) === JSON.stringify(Object.keys(PRODUCT_SHAPE).sort()), raro: decodificarProductos("{}") };
    })()`);
    if (!r.igual) falla("El catálogo guardado en formato compacto no vuelve igual");
    if (!r.viejo) falla("No se lee el catálogo guardado en el formato anterior");
    if (!r.forma) falla("Los productos leídos del formato compacto no tienen todos los campos");
    if (r.raro !== null) falla("Un guardado que no se entiende tendría que dar null");
    if (!esperaAdmin && !(r.compacto < r.normal * 0.75)) falla(`El formato compacto no ahorra lugar: ${r.compacto} contra ${r.normal}`);
    if (esperaAdmin) {
      if (w.eval("saveProducts(products) && JSON.parse(localStorage.getItem(STORAGE_KEY)).formato") !== 3) falla("El catálogo no se guarda en el formato compacto");
      const n = w.eval("renderCatalogTable(), products.length");
      const boton = d.getElementById("product-count")?.closest("button");
      if (!boton || d.getElementById("product-count").textContent !== String(n)) falla("El título \"Productos cargados\" no muestra la cantidad real de productos");
      const repetidos = [...d.querySelectorAll("#view-admin > section h2")].filter((h) => !h.id);
      if (repetidos.length) falla("Las secciones de Administrar repiten el título adentro: " + repetidos[0].textContent.trim());
    }
  } catch (e) {
    falla("Falló la prueba del formato compacto: " + e.message);
  }

  // Todos los botones de la página tienen que responder al clic
  try {
    const sinClic = [...d.querySelectorAll("button")].filter((b) => {
      if (b.hasAttribute("onclick") || b.type === "submit" || b.id === "btn-torch") return false; // la linterna recibe su clic recién cuando arranca la cámara
      for (let el = b; el && el !== d.body; el = el.parentElement) if (conClic.has(el)) return false;
      return true;
    });
    sinClic.forEach((b) => falla("Botón sin acción: " + (b.id || b.textContent.trim().slice(0, 40))));
    // Se aprietan todos para ver que ninguno rompa el programa (sin confirmaciones, descargas ni red)
    w.confirm = () => false;
    w.alert = () => {};
    w.open = () => null;
    w.prompt = () => null;
    w.HTMLAnchorElement.prototype.click = () => {}; // las descargas no se hacen en la prueba
    w.fetch = () => Promise.reject(new Error("sin red en la prueba"));
    if (w.XLSX) w.XLSX.writeFile = () => {};
    const salta = new Set(["btn-camera-toggle", "btn-camera", "aviso-version"]); // el aviso de versión recarga la página
    const antesErrores = errores.length;
    for (const b of [...d.querySelectorAll("button")]) {
      if (b.disabled || !b.isConnected || salta.has(b.id)) continue; // los que ya no están en pantalla no se pueden apretar
      try { b.click(); } catch (e) { falla("Al apretar " + (b.id || b.textContent.trim().slice(0, 40)) + " se rompió: " + e.message); }
    }
    await new Promise((ok) => setTimeout(ok, 300));
    errores.slice(antesErrores).forEach((e) => falla("Un botón rompió el programa: " + e));
  } catch (e) {
    falla("Falló el barrido de botones: " + e.message);
  }

  w.close();
  return true;
}

(async () => {
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${servidor.address().port}/`;
  revisarOrdenDeBotones();
  await probar("Usuario común", "", false, base);
  await probar("Administrador (#admin)", "#admin", true, base);
  servidor.close();
  if (fallas) {
    console.error(`\n${fallas} problema(s). NO se debe publicar así.`);
    process.exit(1);
  }
  console.log("\nTodo bien: la página arranca sin errores.");
})();
