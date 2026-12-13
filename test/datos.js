// Revisión de los datos del catálogo publicado (catalogo.json), con la misma función que usa la app
// en "Revisar los datos del catálogo". Los problemas salen como avisos amarillos en GitHub;
// solo falla si el archivo está roto.
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const http = require("http");
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const tipos = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".css": "text/css" };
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
class Cargador extends ResourceLoader {
  fetch(url, o) {
    if (url.includes("tailwind.js")) return Promise.resolve(Buffer.from("window.tailwind={config:{}};"));
    return super.fetch(url, o);
  }
}

(async () => {
  let datos;
  try {
    datos = JSON.parse(fs.readFileSync(path.join(raiz, "catalogo.json"), "utf8"));
    if (!Array.isArray(datos.productos) || datos.productos.length < 100) throw new Error("tiene muy pocos productos");
  } catch (e) {
    console.error("catalogo.json está roto: " + e.message);
    process.exit(1);
  }
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${servidor.address().port}/`;
  const dom = await JSDOM.fromURL(base, {
    runScripts: "dangerously",
    resources: new Cargador(),
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      w.fetch = (u, o) => fetch(new URL(String(u), base).href, o);
      w.print = () => {};
      w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
    }
  });
  await new Promise((ok) => dom.window.addEventListener("load", ok));
  await new Promise((ok) => setTimeout(ok, 1500));
  const grupos = dom.window.eval("revisarCatalogo(products).map((g) => ({ titulo: g.titulo, items: g.items.slice(0, 5), total: g.items.length }))");
  console.log(`Productos revisados: ${datos.productos.length}`);
  if (!grupos.length) console.log("✓ Sin problemas en los datos.");
  grupos.forEach((g) => {
    console.log(`::warning title=Datos del catálogo::${g.titulo}: ${g.total}. Ej.: ${g.items.join(" | ")}`);
  });
  servidor.close();
  process.exit(0);
})();
