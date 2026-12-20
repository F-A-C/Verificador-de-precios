// Revisión del orden de los archivos de js/: el navegador los ejecuta uno por uno, así que lo que
// corre al arrancar no puede usar una función que está en un archivo que todavía no se cargó
// (cuando todo estaba en un solo <script> eso funcionaba; ahora corta el arranque).
// Se fija también en lo que se ejecuta en casos raros (sin conexión, sin datos, etc.), que la
// prueba de arranque no llega a ver.
const acorn = require("acorn");
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
const archivos = [...html.matchAll(/<script src="(js\/[\w.-]+\.js)"><\/script>/g)].map((m) => m[1]);

// Funciones (y var) de primer nivel: en qué archivo están y su cuerpo
const dondeEsta = new Map();
const cuerpo = new Map();
const arboles = archivos.map((a, i) => {
  const ast = acorn.parse(fs.readFileSync(path.join(raiz, a), "utf8"), { ecmaVersion: "latest", sourceType: "script", locations: true });
  for (const n of ast.body) {
    if (n.type === "FunctionDeclaration") {
      dondeEsta.set(n.id.name, i);
      cuerpo.set(n.id.name, n.body);
    } else if (n.type === "VariableDeclaration" && n.kind === "var") {
      n.declarations.forEach((d) => d.id.type === "Identifier" && dondeEsta.set(d.id.name, i));
    }
  }
  return ast;
});

// Funciones que se ejecutan en el momento al pasarlas como argumento
const enElMomento = new Set(["forEach", "map", "filter", "some", "every", "reduce", "find", "findIndex", "sort", "flatMap"]);
const esFuncion = (n) => n && (n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression");

/** Nombres que se usan al ejecutar `nodo` ya mismo (sin entrar en funciones que corren después). */
function usados(nodo, salida = []) {
  if (!nodo || typeof nodo.type !== "string") return salida;
  if (nodo.type === "FunctionDeclaration") return salida;
  if (esFuncion(nodo)) return salida; // se ejecuta después (clic, temporizador...) salvo los casos de abajo
  if (nodo.type === "Identifier") {
    salida.push({ nombre: nodo.name, linea: nodo.loc.start.line, corre: false });
    return salida;
  }
  if (nodo.type === "MemberExpression") {
    usados(nodo.object, salida);
    if (nodo.computed) usados(nodo.property, salida);
    return salida;
  }
  if (nodo.type === "Property" && !nodo.computed) return usados(nodo.value, salida);
  if (nodo.type === "CallExpression" || nodo.type === "NewExpression") {
    // (function () { ... })() y new Promise((ok) => ...) se ejecutan en el momento
    if (esFuncion(nodo.callee)) usados(nodo.callee.body, salida);
    else if (nodo.callee.type === "Identifier") salida.push({ nombre: nodo.callee.name, linea: nodo.loc.start.line, corre: true });
    else usados(nodo.callee, salida);
    const inmediato =
      (nodo.callee.type === "MemberExpression" && !nodo.callee.computed && enElMomento.has(nodo.callee.property.name)) ||
      (nodo.type === "NewExpression" && nodo.callee.name === "Promise");
    for (const a of nodo.arguments) {
      if (esFuncion(a) && inmediato) usados(a.body, salida);
      else if (a.type === "Identifier" && inmediato) salida.push({ nombre: a.name, linea: a.loc.start.line, corre: true });
      else usados(a, salida);
    }
    return salida;
  }
  for (const clave of Object.keys(nodo)) {
    if (clave === "loc") continue;
    const v = nodo[clave];
    if (Array.isArray(v)) v.forEach((x) => usados(x, salida));
    else if (v && typeof v.type === "string") usados(v, salida);
  }
  return salida;
}

let fallas = 0;
arboles.forEach((ast, i) => {
  const pendientes = ast.body.filter((n) => n.type !== "FunctionDeclaration").flatMap((n) => usados(n).map((u) => ({ ...u, via: [] })));
  const vistas = new Set();
  while (pendientes.length) {
    const u = pendientes.pop();
    const j = dondeEsta.get(u.nombre);
    if (j === undefined) continue;
    if (j > i) {
      fallas++;
      const camino = u.via.length ? ` (a través de ${u.via.join(" → ")})` : "";
      console.error(`  ✗ ${archivos[i]} usa al arrancar ${u.nombre}${camino}, que está en ${archivos[j]} y todavía no se cargó`);
      continue;
    }
    // Solo nombrada (por ejemplo, addEventListener("click", f)): existe, pero no se ejecuta ahora
    if (!u.corre || vistas.has(u.nombre) || !cuerpo.has(u.nombre)) continue;
    vistas.add(u.nombre);
    usados(cuerpo.get(u.nombre)).forEach((x) => pendientes.push({ ...x, via: [...u.via, u.nombre] }));
  }
});

if (fallas) {
  console.error(`\n${fallas} problema(s) de orden en js/. Mové la función a un archivo anterior o la llamada a uno posterior.`);
  process.exit(1);
}
console.log(`Orden de js/ correcto (${archivos.length} archivos).`);
