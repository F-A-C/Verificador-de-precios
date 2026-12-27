// Arma la copia de la app para un kiosco: sin productos, sin publicar en GitHub (todo queda en el
// dispositivo) y con el nombre del negocio en los carteles. Sale en la carpeta kiosco/, lista para
// arrastrar a Netlify (app.netlify.com/drop) o subir a cualquier hosting de páginas estáticas.
//
//   npm run kiosco -- "Nombre del kiosco"
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const destino = path.join(raiz, "kiosco");
const nombre = (process.argv[2] || "").trim();

function cambiar(texto, viejo, nuevo, archivo) {
  if (!texto.includes(viejo)) throw new Error(`No se encontró en ${archivo}: ${viejo}`);
  return texto.replace(viejo, nuevo);
}

fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(destino);
for (const f of ["index.html", "sw.js", "manifest.webmanifest", "icono-192.png", "icono-512.png", "css/estilos.css"]) {
  fs.mkdirSync(path.dirname(path.join(destino, f)), { recursive: true });
  fs.copyFileSync(path.join(raiz, f), path.join(destino, f));
}
fs.cpSync(path.join(raiz, "js"), path.join(destino, "js"), { recursive: true });
fs.cpSync(path.join(raiz, "librerias"), path.join(destino, "librerias"), { recursive: true });

// Sin repositorio de GitHub y sin productos de ejemplo
const datos = path.join(destino, "js/datos.js");
let d = fs.readFileSync(datos, "utf8");
d = cambiar(d, 'const GH_REPO = "F-A-C/Verificador-de-precios";', 'const GH_REPO = "";', "datos.js");
const ini = d.indexOf("const DEFAULT_PRODUCTS = [");
const fin = d.indexOf("\n    ];", ini);
if (ini < 0 || fin < 0) throw new Error("No se encontraron los productos de ejemplo en datos.js");
d = d.slice(0, ini) + "const DEFAULT_PRODUCTS = [];" + d.slice(fin + "\n    ];".length);
fs.writeFileSync(datos, d);

// Nombre del negocio en los carteles (vacío si no se indica)
const listas = path.join(destino, "js/listas.js");
fs.writeFileSync(listas, cambiar(fs.readFileSync(listas, "utf8"), 'const MARCA_CARTEL = "depot.";', `const MARCA_CARTEL = ${JSON.stringify(nombre)};`, "listas.js"));

// Nombre de la app al instalarla
if (nombre) {
  const man = path.join(destino, "manifest.webmanifest");
  const m = JSON.parse(fs.readFileSync(man, "utf8"));
  m.name = `Precios ${nombre}`;
  m.short_name = nombre.slice(0, 12);
  fs.writeFileSync(man, JSON.stringify(m, null, 2) + "\n");
  const html = path.join(destino, "index.html");
  fs.writeFileSync(html, cambiar(fs.readFileSync(html, "utf8"), "<title>Verificador de Precios y Ofertas</title>", `<title>Precios ${nombre.replace(/[<>&]/g, "")}</title>`, "index.html"));
}

// Catálogo vacío
fs.writeFileSync(path.join(destino, "catalogo.json"), JSON.stringify({ version: 1, actualizado: new Date().toISOString(), total: 0, productos: [] }));
console.log(`Listo: carpeta kiosco/ (${nombre ? `carteles con "${nombre}"` : "carteles sin nombre"}). Arrastrala a app.netlify.com/drop`);
