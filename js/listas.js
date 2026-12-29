// Listas para revisar, casillas, carteles y ofertas que empiezan pronto.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // ----- Casillas para marcar en las listas (quedan guardadas en este dispositivo 30 días) -----
    const TILDADOS_KEY = "verificador_tildados_v1";
    function tildadosLeer(lista) {
      const m = leerJson(TILDADOS_KEY, {});
      const t = m && typeof m === "object" && m[lista];
      return t && typeof t === "object" ? t : {};
    }
    function tildadoMarcar(lista, clave, si) {
      let m = leerJson(TILDADOS_KEY, {});
      if (!m || typeof m !== "object" || Array.isArray(m)) m = {};
      const lim = Date.now() - 30 * 86400000;
      Object.keys(m).forEach((l) => {
        Object.keys(m[l] || {}).forEach((k) => m[l][k] < lim && delete m[l][k]);
        if (!Object.keys(m[l] || {}).length) delete m[l];
      });
      if (!m[lista]) m[lista] = {};
      if (si) m[lista][clave] = Date.now();
      else delete m[lista][clave];
      lsSet(TILDADOS_KEY, JSON.stringify(m));
    }
    function irAlCatalogo() {
      const tb = document.getElementById("catalog-tbody");
      const s = seccionesAdmin.find((x) => x.cuerpo.contains(tb));
      if (s) abrirSeccionAdmin(s.seccion);
      tb.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function renderSummary() {
      const box = document.getElementById("summary-box");
      if (!box || !isAdmin) return; // el resumen es de la pestaña de administración: calcularlo tarda (en un celular lento, medio segundo)
      const r = resumenCatalogo(products);
      const nHoy = ofertasVencenHoy(products).length;
      const nManana = ofertasVencenManana(products).length;
      const nSemana = ofertasPorVencer(products, 7).length;
      const nRetirar = ofertasVencidasRecientes(products, 7).length;
      const nEmpiezan = ofertasQueEmpiezan(products, 2).length;
      const nSinInterno = productosSinInterno().length;
      const nDuplicados = posiblesDuplicados().length;
      const nRaras = ofertasRaras(products).length;
      const nRevision = revisarCatalogo(products).length;
      const nSectores = new Set(ofertasVigentes(products).map((o) => o.sector)).size;
      const ultima = lsGet(SHARED_KEY);
      const celda = (n, txt, cls = "text-slate-900", accion = "") => `<button type="button" data-accion="${accion}" class="bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl p-3 text-center transition cursor-pointer"><span class="block text-xl sm:text-2xl font-black ${cls}">${n}</span><span class="block text-[11px] font-semibold text-slate-500">${txt} <span class="text-blue-600">›</span></span></button>`;
      box.innerHTML =
        celda(r.total, "códigos de barras", "text-slate-900", "catalogo") +
        celda(r.articulos, "artículos (cód. interno)", "text-slate-900", "catalogo") +
        celda(r.vigentes, "ofertas vigentes", "text-emerald-700", "vigentes") +
        celda(nHoy, "vencen hoy", nHoy ? "text-rose-700" : "text-slate-900", "hoy") +
        celda(nManana, "vencen mañana", nManana ? "text-orange-700" : "text-slate-900", "manana") +
        celda(nSemana, "vencen en 7 días", nSemana ? "text-amber-700" : "text-slate-900", "semana") +
        celda(nEmpiezan, "empiezan pronto", nEmpiezan ? "text-blue-700" : "text-slate-900", "empiezan") +
        celda(r.futuras, "ofertas futuras", "text-slate-700", "futuras") +
        celda(r.vencidas, "ofertas vencidas", r.vencidas ? "text-rose-700" : "text-slate-900", "vencidas") +
        celda(nRetirar, "carteles a retirar", nRetirar ? "text-amber-700" : "text-slate-900", "retirar") +
        celda(r.combos, "combos", "text-slate-900", "combos") +
        celda(r.sinPrecio, "sin precio regular", r.sinPrecio ? "text-amber-700" : "text-slate-900", "sinprecio") +
        celda(nSinInterno, "sin código interno", nSinInterno ? "text-amber-700" : "text-slate-900", "sininterno") +
        celda(nDuplicados, "posibles duplicados", nDuplicados ? "text-amber-700" : "text-slate-900", "duplicados") +
        celda(nRaras, "precio raro", nRaras ? "text-rose-700" : "text-slate-900", "raras") +
        celda(nRevision, "temas para revisar", nRevision ? "text-amber-700" : "text-slate-900", "revisar") +
        celda(nSectores, "sectores con ofertas", "text-blue-700", "sectores") +
        celda(r.vigentes, "para WhatsApp", "text-emerald-700", "whatsapp");
      const ACCIONES = { catalogo: irAlCatalogo, vigentes: () => verEnPanel(mostrarVigentes), hoy: () => verEnPanel(mostrarVencenHoy), manana: () => verEnPanel(mostrarVencenManana), semana: () => verEnPanel(mostrarPorVencer), futuras: () => verEnPanel(mostrarFuturas), empiezan: () => verEnPanel(mostrarEmpiezan), vencidas: () => verEnPanel(mostrarVencidasLista), retirar: () => verEnPanel(mostrarARetirar), combos: () => verEnPanel(mostrarCombos), sinprecio: () => verEnPanel(mostrarSinPrecio), sininterno: () => verEnPanel(mostrarSinInterno), duplicados: () => verEnPanel(mostrarDuplicados), raras: () => verEnPanel(mostrarRaras), revisar: () => verEnPanel(mostrarRevision), sectores: () => verEnPanel(mostrarPorSector), whatsapp: () => verEnPanel(mostrarCompartirOfertas) };
      box.querySelectorAll("[data-accion]").forEach((b) => b.addEventListener("click", ACCIONES[b.dataset.accion]));
      document.getElementById("summary-publish").textContent = !PUBLICA
        ? "El catálogo queda guardado en este dispositivo: bajá una copia de seguridad cada tanto."
        : isDirty()
        ? "Hay cambios sin publicar."
        : ultima
        ? `Última publicación: ${formatPublishedDate(ultima)}`
        : "Todavía no se publicó el catálogo compartido.";
      renderAvisoAdmin();
      const abierta = document.getElementById("expired-list");
      if (abierta && abierta.dataset.abierta === "1") renderVencidas();
      const btn = document.getElementById("btn-clean-expired");
      btn.textContent = `Quitar las ofertas vencidas (${r.vencidas})`;
      btn.disabled = !r.vencidas;
      btn.classList.toggle("opacity-50", !r.vencidas);
    }
    /** Ofertas vencidas, una por artículo (código interno), las que vencieron hace menos primero. */
    function listaVencidas(lista) {
      const porClave = new Map();
      lista.forEach((p) => {
        if (!tieneOferta(p) || offerStatus(p) !== "vencida") return;
        const clave = String(p.codigo_interno || "").trim() || "b:" + p.codigo_barras;
        const hasta = parseDateAR(p.hasta);
        if (!porClave.has(clave)) {
          porClave.set(clave, {
            interno: String(p.codigo_interno || "").trim(),
            nombre: p.nombre || "",
            oferta: parseNumOrNull(p.precio_oferta),
            llevando: p.llevando || "",
            hasta: p.hasta || "",
            t: hasta ? hasta.getTime() : 0,
            codigos: 0
          });
        }
        porClave.get(clave).codigos++;
      });
      return [...porClave.values()].sort((a, b) => b.t - a.t);
    }
    function renderVencidas() {
      const box = document.getElementById("expired-list");
      const lista = listaVencidas(products);
      if (!lista.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = "No hay ofertas vencidas.";
        return;
      }
      const filas = lista
        .map(
          (o) =>
            `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 text-slate-500">${escapeHtml(o.interno)}</td><td class="py-1.5 pr-2 font-semibold text-slate-800">${escapeHtml(o.nombre)}</td><td class="py-1.5 pr-2 whitespace-nowrap">${o.oferta ? formatMoney(o.oferta) : ""}${o.llevando ? ` <span class="text-slate-500">(${escapeHtml(o.llevando)})</span>` : ""}</td><td class="py-1.5 whitespace-nowrap text-rose-700 font-semibold">${escapeHtml(o.hasta)}</td></tr>`
        )
        .join("");
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-bold text-slate-900">${lista.length} artículos con la oferta vencida</p>
          <button id="btn-expired-xlsx" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">⬇ Descargar esta lista</button>
        </div>
        <div class="max-h-80 overflow-auto">
          <table class="w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Cód. int.</th><th class="pr-2">Producto</th><th class="pr-2">Oferta</th><th>Venció</th></tr></thead><tbody>${filas}</tbody></table>
        </div>`;
      document.getElementById("btn-expired-xlsx").addEventListener("click", async () => {
        if (!(await cargarXLSX())) return;
        const aoa = [["Código interno", "Descripción", "Precio oferta", "Llevando", "Venció (Hasta)"]].concat(
          lista.map((o) => [o.interno, o.nombre, o.oferta ?? "", o.llevando, o.hasta])
        );
        const ws = window.XLSX.utils.aoa_to_sheet(aoa);
        ws["!cols"] = [{ wch: 12 }, { wch: 40 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, "vencidas");
        const h = new Date();
        window.XLSX.writeFile(wb, `ofertas_vencidas_${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}.xlsx`);
      });
    }
    // ----- Listas para revisar (ofertas raras, por vencer) y cartel imprimible -----
    function nombreArchivoHoy(base) {
      const h = new Date();
      return `${base}_${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}.xlsx`;
    }
    /** Muestra una tabla en el panel de listas, con botón para descargarla en Excel. */
    function mostrarLista(titulo, cabeceras, filas, archivo, vacio, productos) {
      const box = document.getElementById("extra-list");
      box.classList.remove("hidden");
      if (!filas.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = vacio;
        return;
      }
      const listaId = archivo.replace(/_\d{4}-\d{2}-\d{2}\.xlsx$/, "");
      const marcados = tildadosLeer(listaId);
      const claveFila = (f) => f.join("|");
      const tr = filas
        .map((f, k) => `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 align-top" data-label="Listo"><input type="checkbox" data-tilde="${k}" ${marcados[claveFila(f)] ? "checked" : ""} aria-label="Marcar" /></td>${f.map((c, i) => `<td class="py-1.5 pr-2 align-top" data-label="${escapeHtml(cabeceras[i] || "")}">${escapeHtml(c)}</td>`).join("")}</tr>`)
        .join("");
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-bold text-slate-900">${escapeHtml(titulo)}</p>
          <button id="btn-extra-xlsx" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">⬇ Descargar esta lista</button>
        </div>
        <div class="flex flex-wrap items-center gap-2"><span id="tilde-cuenta" class="font-semibold text-slate-700"></span><button id="tilde-todos" type="button" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer">Marcar todos</button><button id="tilde-ninguno" type="button" class="px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer">Desmarcar</button></div>
        <input id="extra-filtro" type="search" placeholder="Buscar en esta lista…" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
        <div class="max-h-80 overflow-auto"><table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Listo</th>${cabeceras.map((c) => `<th class="pr-2">${escapeHtml(c)}</th>`).join("")}</tr></thead><tbody>${tr}</tbody></table></div>`;
      const casillas = [...box.querySelectorAll("[data-tilde]")];
      const cuentaTildes = () => {
        document.getElementById("tilde-cuenta").textContent = `${casillas.filter((c) => c.checked).length} marcados de ${filas.length}`;
      };
      const marcar = (c, si) => {
        c.checked = si;
        tildadoMarcar(listaId, claveFila(filas[Number(c.dataset.tilde)]), si);
      };
      casillas.forEach((c) =>
        c.addEventListener("change", () => {
          marcar(c, c.checked);
          cuentaTildes();
        })
      );
      // Marcar todos solo toca las filas que se ven (si se buscó algo, solo esas)
      document.getElementById("tilde-todos").addEventListener("click", () => {
        casillas.forEach((c) => !c.closest("tr").classList.contains("hidden") && marcar(c, true));
        cuentaTildes();
      });
      document.getElementById("tilde-ninguno").addEventListener("click", () => {
        casillas.forEach((c) => !c.closest("tr").classList.contains("hidden") && marcar(c, false));
        cuentaTildes();
      });
      cuentaTildes();
      document.getElementById("extra-filtro").addEventListener("input", (e) => {
        const q = normalizeText(e.target.value);
        box.querySelectorAll("tbody tr").forEach((r) => r.classList.toggle("hidden", Boolean(q) && !normalizeText(r.textContent).includes(q)));
      });
      document.getElementById("btn-extra-xlsx").addEventListener("click", async () => {
        if (!(await cargarXLSX())) return;
        const ws = window.XLSX.utils.aoa_to_sheet([cabeceras, ...filas]);
        ws["!cols"] = cabeceras.map((_, i) => ({ wch: i === 1 ? 40 : 16 }));
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, "lista");
        window.XLSX.writeFile(wb, archivo);
      });
      if (productos && productos.length === filas.length) agregarBotonesEditar(productos);
    }
    /** Ofertas con precio de oferta MAYOR al regular (casi seguro un error de carga). Las iguales son precios destacados y se toman como vienen en el Excel. */
    function ofertasRaras(lista, conProducto = false) {
      const vistos = new Set();
      const filas = [];
      lista.forEach((p) => {
        if (!tieneOferta(p)) return;
        const reg = parseNumOrNull(p.precio_regular);
        const of = parseNumOrNull(p.precio_oferta);
        if (!(reg > 0) || !(of > 0) || of <= reg) return;
        const clave = String(p.codigo_interno || p.codigo_barras) + "|" + of;
        if (vistos.has(clave)) return;
        vistos.add(clave);
        filas.push({ p, fila: [String(p.codigo_interno || ""), p.nombre || "", formatMoney(reg), formatMoney(of), "Oferta MAYOR al regular", p.hasta || ""] });
      });
      filas.sort((x, y) => { const a = x.fila, b = y.fila; return a[4] < b[4] ? 1 : a[4] > b[4] ? -1 : a[1].localeCompare(b[1]); });
      return conProducto ? filas : filas.map((x) => x.fila);
    }
    /** Ofertas vigentes que terminan en los próximos `dias` días, las que vencen antes primero. */
    function ofertasPorVencer(lista, dias = 7, conProducto = false) {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      const vistos = new Set();
      const res = [];
      lista.forEach((p) => {
        if (!tieneOferta(p) || offerStatus(p) !== "vigente") return;
        const h = parseDateAR(p.hasta);
        if (!h) return;
        const d = Math.round((h.getTime() - hoy0) / 86400000);
        if (d < 0 || d > dias) return;
        const clave = String(p.codigo_interno || p.codigo_barras);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        const of = parseNumOrNull(p.precio_oferta);
        res.push({ p, d, fila: [String(p.codigo_interno || ""), p.nombre || "", of > 0 ? formatMoney(of) : "", p.hasta, d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`] });
      });
      res.sort((a, b) => a.d - b.d);
      return conProducto ? res : res.map((x) => x.fila);
    }
    const MARCA_CARTEL = "depot.";
    /** Texto de la etiqueta de arriba del cartel, tomado del concepto del Excel y normalizado (20% OFF, 2DO AL 50%, 2X$2500, LLEVA 2 PAGA 1, OF $1999...). */
    function cartelEtiqueta(s, concepto) {
      if (s.destacada) return "DESTACADO";
      let c = String(concepto || "").trim().replace(/\s+/g, " ").toUpperCase();
      if (!c) return s.pct ? s.pct + "% OFF" : "OFERTA";
      let m;
      if ((m = c.match(/^(?:2\s*(?:DA|DO)?|SEGUNDA)\s*(?:UNID\.?\s*)?AL\s*(\d+)\s*%/))) return "2DO AL " + m[1] + "%";
      if ((m = c.match(/(\d+)\s*%\s*OFF/))) return m[1] + "% OFF";
      if ((m = c.match(/^(?:OF\s*)?(\d)\s*X\s*\$\s*([\d.,]+)/))) return m[1] + "X$" + m[2];
      if ((m = c.match(/^(OFF?)\s*\$\s*([\d.,]+)/))) return m[1] + " $" + m[2];
      if ((m = c.match(/^LLEVA\s*(\d+)\s*PAGA\s*(\d+)/))) return "LLEVA " + m[1] + " PAGA " + m[2];
      if (/DESTA/.test(c)) return "DESTACADO";
      return c.length <= 14 ? c : "OFERTA";
    }
    /** Los precios largos (como 1,250,000.00) van un poco más chicos para que entren en una línea del cartel. */
    function claseLargoPrecio(txt) {
      const n = String(txt).length;
      return n >= 12 ? " muy-largo" : n >= 9 ? " largo" : "";
    }
    /** Cartel de combo: los dos (o más) productos, el precio del combo y cuánto se ahorra. */
    function cartelComboBloque(p) {
      const s = getPriceSummary(p);
      const partes = String(p.nombre || "").split("+").map((x) => x.trim()).filter(Boolean);
      const ahorro = s.regular > s.price ? Math.round((s.regular - s.price) * 100) / 100 : 0;
      const num = escapeHtml(formatMoney(s.price).replace(/^\$\s*/, ""));
      const largo = claseLargoPrecio(num);
      const skus = partesCombo(p.codigo_interno).join("|");
      const lista = ahorro
        ? `<div class="k5"><div><b>PRECIO DE LISTA</b><span>${escapeHtml(formatMoney(s.regular))} C/U</span></div><div><b>AHORRASTE</b><span>${escapeHtml(formatMoney(ahorro))} C/U</span></div></div>`
        : "";
      const validez = p.desde || p.hasta ? `<div class="k6">OFERTA VÁLIDA ${p.desde ? `DESDE ${escapeHtml(p.desde)} ` : ""}${p.hasta ? `HASTA ${escapeHtml(p.hasta)}` : ""}</div>` : "";
      return `<div class="k kombo"><div class="k1"><div class="off">COMBO</div><div class="marca">${escapeHtml(MARCA_CARTEL)}</div></div><div class="k2 kc"><span>${escapeHtml(partes.join(" + "))}</span></div><div class="k3"><span>SKU ${escapeHtml(skus)}</span><span></span></div><div class="k4"><span class="sig">$</span><span class="num${largo}">${num}</span><span class="cu">c/u</span></div>${lista}${validez}</div>`;
    }
    /** HTML de un cartel de precio (formato de góndola: una tarjeta, 8 por hoja). */
    function cartelBloque(producto, opts) {
      if (producto.es_combo) return cartelComboBloque(producto);
      const p = opts && opts.regular ? { ...producto, en_oferta: false, precio_oferta: null, concepto: "", llevando: "", dtos_cu: null, ahorro_cu: null } : withSiblingOffer(producto);
      const s = getPriceSummary(p);
      const esOferta = s.kind !== "regular";
      const num = (n) => escapeHtml(formatMoney(n).replace(/^\$\s*/, ""));
      const unidad = "c/u";
      const arriba = esOferta ? cartelEtiqueta(s, p.concepto) : "PRECIO";
      let linea = "";
      const lle = String(p.llevando ?? "").trim();
      if (esOferta && lle) linea = `LLEVANDO ${lle.toUpperCase().replace(/^X\s*KG\.?$/, "X KG")} PAGAS:`;
      const ahorro = esOferta && s.regular > s.price ? Math.round((s.regular - s.price) * 100) / 100 : 0;
      const lista = ahorro
        ? `<div class="k5"><div><b>PRECIO DE LISTA</b><span>${escapeHtml(formatMoney(s.regular))} ${unidad.toUpperCase()}</span></div><div><b>AHORRASTE</b><span>${escapeHtml(formatMoney(ahorro))} ${unidad.toUpperCase()}</span></div></div>`
        : "";
      let validez = "";
      if (esOferta && (p.desde || p.hasta)) validez = `<div class="k6">OFERTA VÁLIDA ${p.desde ? `DESDE ${escapeHtml(p.desde)} ` : ""}${p.hasta ? `HASTA ${escapeHtml(p.hasta)}` : ""}</div>`;
      return `<div class="k"><div class="k1"><div class="off">${escapeHtml(arriba)}</div><div class="marca">${escapeHtml(MARCA_CARTEL)}</div></div><div class="k2">${escapeHtml(p.nombre || "")}</div><div class="k3"><span>SKU ${escapeHtml(String(p.codigo_interno || p.codigo_barras || ""))}</span><span>${escapeHtml(linea)}</span></div><div class="k4"><span class="sig">$</span><span class="num${claseLargoPrecio(num(s.price))}">${num(s.price)}</span><span class="cu">${unidad}</span></div>${lista}${validez}</div>`;
    }
    // ----- Margen de impresión y hoja de prueba (solo administrador) -----
    const MARGEN_KEY = "verificador_margen_cartel_v1";
    const MARGENES = { "5": "Chico", "8": "Normal", "12": "Grande" };
    function margenCartelMm() {
      const m = String(lsGet(MARGEN_KEY) || "8");
      return MARGENES[m] ? Number(m) : 8;
    }
    /** Hoja con 8 carteles de ejemplo para ver si entran completos con los márgenes de la impresora. */
    function imprimirHojaPrueba() {
      const f = (d) => String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
      const hoy = new Date();
      const p = { codigo_interno: "0000", codigo_barras: "0000000000000", nombre: "HOJA DE PRUEBA: TODO TIENE QUE VERSE COMPLETO", precio_regular: 12345.5, precio_oferta: 9876.4, en_oferta: true, concepto: "20% OFF", llevando: "1 unidad", desde: f(hoy), hasta: f(new Date(hoy.getTime() + 30 * 86400000)), es_combo: false };
      abrirImpresion(Array(8).fill(cartelBloque(p)));
    }
    // ----- Carteles a retirar: se puede tildar los que ya se sacaron -----
    const RETIRADOS_KEY = "verificador_retirados_v1";
    function retiradosLeer() {
      try {
        const m = JSON.parse(lsGet(RETIRADOS_KEY) || "{}");
        return m && typeof m === "object" && !Array.isArray(m) ? m : {};
      } catch (e) {
        return {};
      }
    }
    function retiradoMarcar(clave, si) {
      const m = retiradosLeer();
      const lim = Date.now() - 30 * 86400000;
      Object.keys(m).forEach((k) => m[k] < lim && delete m[k]);
      if (si) m[clave] = Date.now();
      else delete m[clave];
      lsSet(RETIRADOS_KEY, JSON.stringify(m));
    }
    /** Ofertas que vencieron hace 1 a `dias` días y no tienen otra oferta vigente: sus carteles siguen en la góndola. Sin los ya retirados, salvo con todas = true. */
    function ofertasVencidasRecientes(lista, dias = 7, todas = false) {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      const ret = retiradosLeer();
      const vistos = new Set();
      const res = [];
      lista.forEach((p) => {
        if (!tieneOferta(p)) return;
        const h = parseDateAR(p.hasta);
        if (!h) return;
        const d = Math.round((hoy0 - h.getTime()) / 86400000);
        if (d < 1 || d > dias) return;
        if (!p.es_combo && getPriceSummary(withSiblingOffer(p)).kind !== "regular") return;
        const clave = String(p.codigo_interno || p.codigo_barras);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        const retirado = Boolean(ret[clave]);
        if (retirado && !todas) return;
        res.push({ p, d, clave, retirado });
      });
      return res.sort((a, b) => a.d - b.d);
    }
    function mostrarARetirar() {
      const box = document.getElementById("extra-list");
      const l = ofertasVencidasRecientes(products, 7, true);
      box.classList.remove("hidden");
      if (!l.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = "No hay carteles para retirar: ninguna oferta venció en los últimos 7 días.";
        return;
      }
      const pendientes = () => l.filter((x) => !x.retirado);
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `
        <p class="font-bold text-slate-900">Carteles a retirar de la góndola (ofertas vencidas en los últimos 7 días)</p>
        <div class="flex flex-wrap items-center gap-2">
          <span id="retirar-cuenta" class="font-semibold text-slate-700"></span>
          <button id="retirar-agregar" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer">＋ Agregar cartel de precio regular a la lista</button>
        </div>
        <div class="max-h-80 overflow-auto"><table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Retirado</th><th class="pr-2">Cód. int.</th><th class="pr-2">Producto</th><th class="pr-2">Venció</th><th class="pr-2">Hace</th></tr></thead><tbody>${l
          .map((x, k) => `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 align-top" data-label="Retirado"><input type="checkbox" data-ret="${k}" ${x.retirado ? "checked" : ""} aria-label="Ya lo retiré" /></td><td class="py-1.5 pr-2 align-top" data-label="Cód. int.">${escapeHtml(String(x.p.codigo_interno || ""))}</td><td class="py-1.5 pr-2 align-top" data-label="Producto">${escapeHtml(x.p.nombre || "")}</td><td class="py-1.5 pr-2 align-top" data-label="Venció">${escapeHtml(x.p.hasta || "")}</td><td class="py-1.5 pr-2 align-top" data-label="Hace">${x.d === 1 ? "ayer" : x.d + " días"}</td></tr>`)
          .join("")}</tbody></table></div>`;
      const cuenta = () => {
        document.getElementById("retirar-cuenta").textContent = `${pendientes().length} por retirar de ${l.length}`;
      };
      cuenta();
      box.querySelectorAll("[data-ret]").forEach((c) =>
        c.addEventListener("change", () => {
          const x = l[Number(c.dataset.ret)];
          x.retirado = c.checked;
          retiradoMarcar(x.clave, c.checked);
          cuenta();
          renderSummary();
        })
      );
      document.getElementById("retirar-agregar").addEventListener("click", () => {
        const pend = pendientes();
        const n = cartelesAgregarVarios(pend.map((x) => x.p), { regular: true });
        cartelesAbierto = true;
        cartelesRender();
        document.getElementById("retirar-cuenta").textContent = `${n} carteles de precio regular agregados a la lista${pend.length - n ? ` (${pend.length - n} ya estaban)` : ""}. Se imprimen desde Carteles.`;
      });
    }
    // ----- Ofertas que empiezan pronto y resumen por sector (administrador) -----
    function ofertasQueEmpiezan(lista, dias = 2) {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      const vistos = new Set();
      const res = [];
      lista.forEach((p) => {
        if (!tieneOferta(p) || offerStatus(p) !== "futura") return;
        const h = parseDateAR(p.desde);
        if (!h) return;
        const d = Math.round((h.getTime() - hoy0) / 86400000);
        if (d < 1 || d > dias) return;
        const clave = String(p.codigo_interno || p.codigo_barras);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        res.push({ p, d });
      });
      return res.sort((a, b) => a.d - b.d);
    }
    function mostrarEmpiezan() {
      const l = ofertasQueEmpiezan(products, 2);
      mostrarLista("Ofertas que empiezan en los próximos 2 días", ["Cód. int.", "Producto", "Oferta", "Desde", "Empieza"], l.map((x) => [String(x.p.codigo_interno || ""), x.p.nombre || "", aMoneda(x.p.precio_oferta), x.p.desde || "", x.d === 1 ? "mañana" : "en " + x.d + " días"]), nombreArchivoHoy("ofertas_empiezan"), "No hay ofertas que empiecen en los próximos 2 días.", l.map((x) => x.p));
      if (!l.length) return;
      const box = document.getElementById("extra-list");
      box.insertAdjacentHTML("afterbegin", '<div class="flex flex-wrap items-center gap-2"><button id="empiezan-agregar" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer">＋ Agregar sus carteles a la lista</button><span id="empiezan-cuenta" class="font-semibold text-slate-700"></span></div>');
      document.getElementById("empiezan-agregar").addEventListener("click", () => {
        const n = cartelesAgregarVarios(l.map((x) => x.p));
        cartelesAbierto = true;
        cartelesRender();
        document.getElementById("empiezan-cuenta").textContent = `${n} carteles agregados a la lista${l.length - n ? ` (${l.length - n} ya estaban)` : ""}. Se imprimen desde Carteles.`;
      });
    }
    function resumenSectores() {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      const m = new Map();
      const get = (s) => {
        const k = String(s || "").trim() || "(sin sector)";
        if (!m.has(k)) m.set(k, { sector: k, vigentes: 0, vencen: 0, sinPrecio: 0 });
        return m.get(k);
      };
      const vistos = new Set();
      products.forEach((p) => {
        if (faltaPrecio(p)) get(p.sector).sinPrecio++;
        if (!tieneOferta(p) || offerStatus(p) !== "vigente") return;
        const clave = String(p.codigo_interno || p.codigo_barras);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        const r = get(p.sector);
        r.vigentes++;
        const h = parseDateAR(p.hasta);
        if (h && Math.round((h.getTime() - hoy0) / 86400000) <= 7) r.vencen++;
      });
      return [...m.values()].sort((a, b) => b.vigentes - a.vigentes || a.sector.localeCompare(b.sector));
    }
    function mostrarPorSector() {
      const l = resumenSectores();
      const box = document.getElementById("extra-list");
      box.classList.remove("hidden");
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `<p class="font-bold text-slate-900">Resumen por sector</p><p class="text-slate-500">Tocá un sector para ver sus ofertas vigentes.</p><div class="max-h-80 overflow-auto"><table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Sector</th><th class="pr-2">Vigentes</th><th class="pr-2">Vencen en 7 días</th><th class="pr-2">Sin precio</th></tr></thead><tbody>${l
        .map((x, k) => `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2" data-label="Sector"><button type="button" data-sec="${k}" class="font-bold text-blue-700 underline cursor-pointer text-left">${escapeHtml(x.sector)}</button></td><td class="py-1.5 pr-2" data-label="Vigentes">${x.vigentes}</td><td class="py-1.5 pr-2" data-label="Vencen en 7 días">${x.vencen}</td><td class="py-1.5 pr-2" data-label="Sin precio">${x.sinPrecio}</td></tr>`)
        .join("")}</tbody></table></div>`;
      box.querySelectorAll("[data-sec]").forEach((b) =>
        b.addEventListener("click", () => {
          mostrarVigentes();
          const sel = document.getElementById("vig-sector");
          sel.value = l[Number(b.dataset.sec)].sector;
          sel.dispatchEvent(new Event("change"));
        })
      );
    }
    /** Un producto por artículo (código interno) para los códigos internos dados. */
    function productosPorInterno(internos) {
      const quiero = new Set(internos.map((x) => String(x || "").trim()).filter(Boolean));
      const visto = new Set();
      const res = [];
      products.forEach((p) => {
        const i = String(p.codigo_interno || "").trim();
        if (p.es_combo || !quiero.has(i) || visto.has(i)) return;
        visto.add(i);
        res.push(p);
      });
      return res;
    }
    // ----- Faltantes en góndola (para todos) -----
    const FALTANTES_KEY = "verificador_faltantes_v1";
    /** Código interno sin espacios ni ceros adelante, para comparar. */
    const internoDe = (v) => String(v ?? "").trim().replace(/^0+(?=\d)/, "");
    /** ¿El registro guardado (x.i = código interno, x.c = código de barras) es del mismo artículo que p? Se compara por código interno; por código de barras solo si falta el interno. */
    const mismoArticulo = (x, p) => {
      const i = internoDe(p.codigo_interno);
      return i && internoDe(x.i) ? internoDe(x.i) === i : x.c === String(p.codigo_barras || "");
    };
    /** Producto del catálogo de un registro guardado: por código interno y, si no, por código de barras. */
    const productoDeRegistro = (x) => (internoDe(x.i) && products.find((y) => internoDe(y.codigo_interno) === internoDe(x.i))) || products.find((y) => String(y.codigo_barras || "") === x.c);
    function faltantesLeer() {
      try {
        const l = JSON.parse(lsGet(FALTANTES_KEY) || "[]");
        return Array.isArray(l) ? l.filter((x) => x && x.c) : [];
      } catch (e) {
        return [];
      }
    }
    let faltanteUltimoDestino = "";
    function faltantesToggle(p) {
      const l = faltantesLeer();
      const k = l.findIndex((x) => mismoArticulo(x, p));
      if (k >= 0) l.splice(k, 1);
      else l.push({ c: p.codigo_barras, i: String(p.codigo_interno || ""), n: String(p.nombre || "").slice(0, 60), t: Date.now() });
      lsSet(FALTANTES_KEY, JSON.stringify(l.slice(-500)));
      marcarDatosInternosCambiados();
      // En el administrador, el faltante va también a la lista para imprimir: carteles si tiene oferta, etiqueta si no
      if (isAdmin) faltanteUltimoDestino = k >= 0 ? (faltanteDesenrutar(p), "") : faltanteEnrutar(p);
      faltantesRender();
      return k < 0;
    }
    function faltantesRender() {
      const box = document.getElementById("faltantes-lista");
      if (!box) return;
      // El pedido por proveedor (js/stock.js, se carga después) incluye los faltantes
      if (typeof window.pedidoRender === "function") window.pedidoRender();
      const l = ordenarPor(faltantesLeer(), (x) => x.n, "faltantes");
      document.getElementById("faltantes-cuenta").textContent = "(" + l.length + ")";
      box.innerHTML = l.length
        ? l.map((x) => `<div class="flex justify-between gap-2 border-t border-slate-200 py-1"><span>${escapeHtml(x.n)} <span class="text-slate-500">${escapeHtml(x.i || x.c)}</span></span><button type="button" data-fq="${escapeHtml(x.c)}" class="text-rose-600 font-bold cursor-pointer" aria-label="Sacar de la lista">✕</button></div>`).join("")
        : '<p class="text-slate-500">La lista está vacía.</p>';
      box.querySelectorAll("[data-fq]").forEach((b) =>
        b.addEventListener("click", () => {
          const reg = faltantesLeer().find((x) => x.c === b.dataset.fq);
          lsSet(FALTANTES_KEY, JSON.stringify(faltantesLeer().filter((x) => x.c !== b.dataset.fq)));
          marcarDatosInternosCambiados();
          if (reg && isAdmin) faltanteDesenrutar(productoDeRegistro(reg) || { codigo_barras: reg.c, codigo_interno: reg.i });
          faltantesRender();
        })
      );
    }
