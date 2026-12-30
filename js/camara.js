// Pestañas, búsqueda y cámara.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // PESTAÑAS Y CÁMARA
    // =========================================================================
    // Secciones: Precios, Carteles, Productos, Gestión, Stock y vencimientos, Herramientas.
    // Solo se muestra una; las demás quedan ocultas pero con todo lo que tenían (listas, formularios, búsquedas).
    const VISTAS = {
      precios: "view-scanner",
      carteles: "view-carteles",
      productos: "view-admin",
      gestion: "view-gestion",
      stock: "view-stock",
      herramientas: "view-herramientas"
    };
    const VISTAS_ADMIN = ["carteles", "productos", "gestion"];
    let vistaActual = "precios";
    function navRender() {
      document.body.classList.toggle("es-admin", Boolean(isAdmin));
      // Sin administrador, "Stock y vencimientos" solo tiene los faltantes de góndola
      const t = document.querySelector("#tab-stock .nav-txt");
      if (t) t.textContent = isAdmin ? "Stock y venc." : "Faltantes";
      const titulo = document.getElementById("stock-vista-titulo");
      if (titulo) titulo.textContent = isAdmin ? "Stock y vencimientos" : "Faltantes en góndola";
      document.querySelectorAll("[data-ir-vista]").forEach((b) => b.classList.toggle("activa", b.dataset.irVista === vistaActual && b.classList.contains("nav-btn")));
      const enMas = vistaActual === "stock" || vistaActual === "herramientas";
      document.getElementById("tab-mas").classList.toggle("activa", enMas);
    }
    function cerrarMenuMas() {
      document.getElementById("nav-mas-menu").classList.add("hidden");
      document.getElementById("tab-mas").setAttribute("aria-expanded", "false");
    }
    /** Muestra una sección y oculta las demás. Devuelve el nombre de la que quedó. */
    function mostrarVista(nombre) {
      if (!VISTAS[nombre] || (VISTAS_ADMIN.includes(nombre) && !isAdmin)) nombre = "precios";
      const anterior = vistaActual;
      vistaActual = nombre;
      Object.entries(VISTAS).forEach(([k, id]) => document.getElementById(id).classList.toggle("hidden", k !== nombre));
      cerrarMenuMas();
      navRender();
      // La cámara anda en la sección desde donde se prendió (Precios o Carteles): al cambiar de sección se apaga
      if (nombre !== anterior) stopCamera();
      if (nombre === "precios" || nombre === "herramientas") renderQuickSamples();
      if (nombre === "productos") renderCatalogTable();
      if (nombre === "gestion") renderNotFound();
      if (nombre === "carteles") {
        cartelesAbierto = true; // desde acá, lo que se escanea se suma a los carteles (si está tildado)
        cartelesRender();
        gondolaRender();
      }
      if (anterior !== nombre) window.scrollTo({ top: 0 });
      return nombre;
    }
    document.querySelectorAll("[data-ir-vista]").forEach((b) => b.addEventListener("click", () => mostrarVista(b.dataset.irVista)));
    document.getElementById("tab-mas").addEventListener("click", (e) => {
      e.stopPropagation();
      const menu = document.getElementById("nav-mas-menu");
      const abrir = menu.classList.contains("hidden");
      menu.classList.toggle("hidden", !abrir);
      document.getElementById("tab-mas").setAttribute("aria-expanded", abrir ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest("#nav-mas-menu")) cerrarMenuMas();
    });
    /** La sección (nombre) donde está un elemento. */
    function vistaDe(el) {
      const main = el && el.closest ? el.closest("[data-vista]") : null;
      return main ? Object.keys(VISTAS).find((k) => VISTAS[k] === main.id) || null : null;
    }
    navRender();

    // Búsqueda por texto: sin tildes ni mayúsculas, y la descripción debe contener TODAS las palabras.
    function normalizeText(t) {
      return String(t ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    }

    /**
     * Un mismo artículo puede tener varios códigos de barras y la oferta venir solo en uno.
     * Si el producto no tiene oferta propia, toma la de otro producto con el mismo código interno
     * (la vigente y, entre varias, la más barata). Devuelve una copia: no cambia lo guardado.
     */
    function withSiblingOffer(p) {
      if (!p) return p;
      const interno = String(p.codigo_interno || "").trim();
      if (!interno || offerRank(p) >= 3) return p;
      let mejor = p;
      for (const x of products) {
        if (x === p || String(x.codigo_interno || "").trim() !== interno) continue;
        if (offerRank(x) > 0) mejor = pickOffer(mejor, x);
      }
      if (mejor === p) return p;
      const copia = { ...p };
      OFFER_FIELDS.forEach((f) => {
        copia[f] = mejor[f];
      });
      return copia;
    }

    /**
     * Las descripciones del Excel empiezan con una sigla de 3 o 4 letras (LUAT, GAS, FIAM...).
     * Este diccionario permite buscar con la palabra normal: "leche" encuentra LUAT, LECH y LCHO.
     * Clave: lo que escribe el cliente (sin tilde, singular). Valor: siglas con las que empiezan los nombres.
     */
    const SIGLAS = {
      leche: ["luat", "lech", "lcho"],
      "leche en polvo": ["lech"],
      gaseosa: ["gas"],
      isotonica: ["biso"],
      jugo: ["jugp", "jugn"],
      agua: ["agua", "agus"],
      cerveza: ["cerv", "cer1"],
      vino: ["vinf"],
      champagne: ["chap"],
      espumante: ["chap"],
      whisky: ["whim"],
      vodka: ["vodk"],
      gin: ["ginn"],
      yogur: ["yogu"],
      yogurt: ["yogu"],
      yoghurt: ["yogu"],
      queso: ["fiqu", "quer", "laqu"],
      fiambre: ["fiam", "frac"],
      manteca: ["lama"],
      crema: ["lacr"],
      "dulce de leche": ["dlch"],
      postre: ["post"],
      helado: ["hela"],
      galletita: ["gald", "gals"],
      galleta: ["gald", "gals"],
      chocolate: ["choc", "ccao"],
      cacao: ["ccao"],
      golosina: ["cara", "chic", "gom"],
      caramelo: ["cara"],
      chicle: ["chic"],
      snack: ["cop"],
      fideo: ["fido", "past"],
      pasta: ["past", "fido"],
      aceite: ["acei", "acol"],
      arroz: ["arr"],
      azucar: ["azuc"],
      yerba: ["yerb"],
      cafe: ["cafi"],
      te: ["tehi"],
      mayonesa: ["mayo"],
      salsa: ["sals"],
      caldo: ["cald"],
      conserva: ["conp", "cove"],
      cereal: ["cere"],
      mermelada: ["merm"],
      pan: ["pani"],
      panettone: ["pand"],
      budin: ["budn"],
      bizcochuelo: ["bizc"],
      huevo: ["huev"],
      verdura: ["verd"],
      carne: ["cava", "coha"],
      hamburguesa: ["coha"],
      pollo: ["copo"],
      shampoo: ["sham"],
      acondicionador: ["acon"],
      jabon: ["jabe", "jabl"],
      desodorante: ["desa", "deam"],
      detergente: ["detc"],
      desinfectante: ["desl"],
      suavizante: ["suav"],
      limpiador: ["liml"],
      insecticida: ["insa", "inst"],
      panal: ["pabb"],
      toallita: ["toaf"],
      pila: ["pila"],
      vela: ["vela"],
      foco: ["foco"],
      lamparita: ["foco"],
      envase: ["env"]
    };
    /** Siglas que corresponden a lo escrito (singular, sin tildes), o null si no hay. */
    function siglasDe(token) {
      const t = normalizeText(token).trim();
      return SIGLAS[t] || SIGLAS[t.replace(/(es|s)$/, "")] || null;
    }

    /** Pasa un texto a una forma "como suena", para que Milcau = Milkaut, servesa = cerveza, etc. */
    function phonetic(t) {
      return normalizeText(t)
        .replace(/ch/g, "x")
        .replace(/qu/g, "c")
        .replace(/k/g, "c")
        .replace(/c(?=[ei])/g, "s")
        .replace(/g(?=[ei])/g, "j")
        .replace(/z/g, "s")
        .replace(/v/g, "b")
        .replace(/w/g, "u")
        .replace(/ll/g, "y")
        .replace(/h/g, "")
        .replace(/([a-z])\1+/g, "$1");
    }
    const phoneticCache = new WeakMap();
    function phoneticName(p) {
      let v = phoneticCache.get(p);
      if (v === undefined) {
        v = phonetic(p.nombre);
        phoneticCache.set(p, v);
      }
      return v;
    }
    /** Distancia de edición entre dos palabras cortas (letras de más, de menos o cambiadas). */
    function editDistance(a, b) {
      if (Math.abs(a.length - b.length) > 2) return 3;
      let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
      for (let i = 1; i <= a.length; i++) {
        const cur = [i];
        for (let j = 1; j <= b.length; j++) {
          cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prev = cur;
      }
      return prev[b.length];
    }
    /**
     * Busca por descripción. Primero exacta, después "como suena" (k/c, v/b, z/s, h muda...),
     * y si todavía no hay nada, tolera una o dos letras equivocadas. El arreglo devuelto trae
     * la propiedad aproximada = true solo cuando hubo que tolerar letras equivocadas.
     */
    function searchByText(query) {
      const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
      if (!tokens.length) return [];
      const q = tokens.join(" ");
      const ptokens = phonetic(query).split(/\s+/).filter(Boolean);
      const found = [];
      const siglas = tokens.map((t) => siglasDe(t));
      const siglasTodo = siglasDe(q);
      for (const p of products) {
        const n = normalizeText(p.nombre);
        const sigla = n.split(/\s+/)[0];
        const todoPorSigla = Boolean(siglasTodo && siglasTodo.includes(sigla));
        // Cada palabra escrita debe estar en el nombre o ser la sigla del producto (ej. "leche" → LUAT)
        const usaSigla = tokens.map((t, i) => !n.includes(t) && Boolean(siglas[i] && siglas[i].includes(sigla)));
        const cumple = tokens.every((t, i) => n.includes(t) || usaSigla[i]);
        if (todoPorSigla || cumple)
          // Los que empiezan con la sigla del producto buscado (ej. LUAT para "leche") van primero
          found.push({ p, n, rank: todoPorSigla || usaSigla.some(Boolean) ? 3 : Number(n.startsWith(q)) + 1 });
        else {
          const pn = phoneticName(p);
          if (ptokens.every((t) => pn.includes(t))) {
            found.push({ p, n, rank: 0 });
          }
        }
      }
      let aproximada = false;
      if (!found.length && ptokens.some((t) => t.length >= 3)) {
        // Sin coincidencias: se aceptan palabras parecidas (hasta 1 letra de diferencia, 2 si la palabra es larga)
        for (const p of products) {
          const palabras = phoneticName(p).split(/[^a-z0-9]+/).filter(Boolean);
          let total = 0;
          const ok = ptokens.every((t) => {
            if (t.length < 3) return palabras.some((w) => w.startsWith(t));
            const tol = t.length >= 7 ? 2 : 1;
            const mejor = Math.min(...palabras.map((w) => Math.min(editDistance(t, w.slice(0, t.length)), editDistance(t, w))));
            total += mejor;
            return mejor <= tol;
          });
          // Cuanto menos diferencia total, más arriba en la lista
          if (ok) found.push({ p, n: normalizeText(p.nombre), rank: -total });
        }
        aproximada = found.length > 0;
      }
      // Primero los que empiezan con lo escrito, después el resto por orden alfabético
      found.sort((a, b) => b.rank - a.rank || a.n.localeCompare(b.n));
      // Un solo resultado por artículo (código interno), aunque tenga varios códigos de barras
      const vistos = new Set();
      const res = [];
      for (const r of found) {
        const k = String(r.p.codigo_interno || "").trim();
        if (k) {
          if (vistos.has(k)) continue;
          vistos.add(k);
        }
        res.push(r.p);
      }
      res.aproximada = aproximada;
      return res;
    }

    let lastSearch = { query: "", results: [] };

    function showProductCard(p, fromList) {
      renderResultCard(p.codigo_barras, {
        raw: p.codigo_barras,
        lookup: p.codigo_barras,
        stripped: false,
        candidates: [p.codigo_barras]
      });
      if (!fromList) return;
      resultCard.insertAdjacentHTML(
        "afterbegin",
        `<button type="button" id="btn-back-results" class="mb-3 text-xs font-bold text-blue-700 hover:underline cursor-pointer">← Volver a los resultados (${lastSearch.results.length})</button>`
      );
      document.getElementById("btn-back-results").addEventListener("click", () => {
        renderSearchResults(lastSearch.query, lastSearch.results);
      });
    }

    function renderSearchResults(query, results) {
      lastSearch = { query, results };
      const MAX = 30;
      resultCard.className = "bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 text-left transition-all";
      resultCard.innerHTML = `
        <p class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
          ${results.length} resultados para “${escapeHtml(query)}”
        </p>
        ${results.aproximada ? '<p class="text-xs font-semibold text-amber-700 mb-1">Resultados aproximados: no hay una coincidencia exacta, se muestran nombres parecidos.</p>' : ""}
        <div id="search-results-list" class="divide-y divide-slate-100"></div>
        ${
          results.length > MAX
            ? `<p class="mt-3 text-xs text-slate-500">Se muestran los primeros ${MAX}. Escribí más palabras para afinar la búsqueda.</p>`
            : ""
        }`;

      const list = document.getElementById("search-results-list");
      results.slice(0, MAX).forEach((p) => {
        const r = getPriceSummary(withSiblingOffer(p));
        const esOferta = r.kind !== "regular";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "w-full flex items-center justify-between gap-3 py-3 text-left hover:bg-slate-50 transition cursor-pointer";
        btn.innerHTML = `
          <span class="min-w-0">
            <span class="block text-sm font-semibold text-slate-900">
              ${p.es_combo ? '<span class="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-600 text-white align-middle">COMBO</span>' : ""}${combosDeProducto(p).length ? '<span class="inline-block mr-1.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-violet-100 text-violet-800 border border-violet-300 align-middle">🎁 TIENE COMBO</span>' : ""}${escapeHtml(p.nombre)}
            </span>
            <span class="block text-xs font-mono text-slate-500">${escapeHtml(p.codigo_barras)}</span>
          </span>
          <span class="shrink-0 text-right">
            <span class="block text-base font-black ${esOferta ? "text-emerald-700" : "text-slate-900"}">${formatMoney(r.isPack ? r.total : r.price)}</span>
            ${esOferta ? `<span class="block text-[11px] font-bold text-emerald-700">${escapeHtml(r.label)}${r.isPack ? ` (${formatMoney(r.price)} c/u)` : ""}</span>` : ""}
            ${r.avisoTipo === "vencida" ? `<span class="block text-[11px] font-bold text-rose-700">Oferta vencida el ${escapeHtml(p.hasta)}</span>` : ""}
            ${r.vence ? `<span class="block text-[11px] font-bold text-amber-700">⏰ ${escapeHtml(r.vence)}</span>` : ""}
          </span>`;
        btn.addEventListener("click", () => showProductCard(p, true));
        list.appendChild(btn);
      });
    }

    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = searchInput.value.trim();
      const meta = applyScanRule(val, false);

      // 1) Si es un código de barras o interno (completo o sin el último dígito), va directo al producto
      if (!val || findProduct(meta.candidates, false)) {
        renderResultCard(val, meta);
        return;
      }
      // 2) Si no, se busca en las descripciones (también encuentra combos por alguno de sus productos)
      const results = searchByText(val);
      if (results.length === 1) {
        lastSearch = { query: val, results };
        showProductCard(results[0], false);
      } else if (results.length > 1) {
        renderSearchResults(val, results);
      } else {
        renderResultCard(val, meta);
      }
    });

    document.getElementById("faltantes-xlsx").addEventListener("click", async () => {
      const l = faltantesLeer();
      if (!l.length || !(await cargarXLSX())) return;
      const ws = window.XLSX.utils.aoa_to_sheet([["Cód. barras", "Cód. int.", "Producto", "Fecha"], ...l.map((x) => [x.c, x.i, x.n, fechaCorta(x.t)])]);
      ws["!cols"] = [{ wch: 16 }, { wch: 10 }, { wch: 44 }, { wch: 12 }];
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "faltantes");
      window.XLSX.writeFile(wb, nombreArchivoHoy("faltantes_gondola"));
    });
    document.getElementById("faltantes-vaciar").addEventListener("click", () => {
      if (faltantesLeer().length && !window.confirm("¿Vaciar la lista de faltantes?")) return;
      lsRemove(FALTANTES_KEY);
      faltantesRender();
    });
    faltantesRender();
    const vencSuc = document.getElementById("venc-sucursal");
    vencSuc.value = lsGet(VENC_SUCURSAL_KEY) || "";
    vencSuc.addEventListener("input", () => lsSet(VENC_SUCURSAL_KEY, vencSuc.value.trim()));
    document.getElementById("venc-xlsx").addEventListener("click", async () => {
      const l = vencOrdenados();
      if (!l.length || !(await cargarXLSX())) return;
      const ws = window.XLSX.utils.aoa_to_sheet(vencFilasPlanilla(l));
      // La fecha como fecha de Excel (se puede ordenar y filtrar)
      l.forEach((x, k) => {
        const [y, m, d] = x.f.split("-").map(Number);
        ws[window.XLSX.utils.encode_cell({ r: k + 1, c: 7 })] = { t: "n", v: (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000, z: "dd/mm/yyyy" };
      });
      ws["!cols"] = [15, 17, 16, 26, 50, 30, 40, 12, 10, 10, 10, 10, 20].map((wch) => ({ wch }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "Padron de Articulos");
      window.XLSX.writeFile(wb, nombreArchivoHoy("vencimientos"));
    });
    document.getElementById("venc-quitar-vencidos").addEventListener("click", () => {
      const l = vencLeer();
      const n = l.filter((x) => vencDias(x.f) < 0).length;
      if (!n || !window.confirm(`¿Sacar de la lista los ${n} productos que ya vencieron?`)) return;
      vencGuardarLista(l.filter((x) => vencDias(x.f) >= 0));
      vencRender();
    });
    document.getElementById("venc-vaciar").addEventListener("click", () => {
      if (vencLeer().length && !window.confirm("¿Vaciar toda la lista de vencimientos?")) return;
      lsRemove(VENC_KEY);
      vencRender();
    });
    vencRender();
    window.addEventListener("online", actualizarOffline);
    window.addEventListener("offline", actualizarOffline);
    actualizarOffline();
    let multiUltimo = [];
    document.getElementById("multi-xlsx").classList.toggle("hidden", !isAdmin);
    document.getElementById("multi-buscar").addEventListener("click", () => {
      const filas = consultarVarios(document.getElementById("multi-input").value);
      multiUltimo = filas;
      const box = document.getElementById("multi-result");
      if (!filas.length) {
        box.textContent = "Pegá al menos un código o nombre.";
        return;
      }
      const admin = isAdmin;
      box.innerHTML = `<table class="w-full text-left text-xs sm:text-sm"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Consulta</th><th class="pr-2">Producto</th>${admin ? '<th class="pr-2">Cód. int.</th>' : ""}<th class="pr-2 text-right">Precio</th>${admin ? '<th class="pr-2 text-right">Regular</th>' : ""}<th class="pr-2">Oferta</th></tr></thead><tbody>${filas
        .map((f) =>
          f.ok
            ? `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 align-top text-slate-500">${escapeHtml(f.consulta)}</td><td class="py-1.5 pr-2 align-top font-semibold">${f.combo ? "🎁 " : ""}${escapeHtml(f.nombre)}${f.nota ? `<br><span class="text-[11px] font-normal text-amber-700">${escapeHtml(f.nota)}</span>` : ""}</td>${admin ? `<td class="py-1.5 pr-2 align-top">${escapeHtml(f.interno)}</td>` : ""}<td class="py-1.5 pr-2 align-top text-right font-black">${escapeHtml(formatMoney(f.precio))}</td>${admin ? `<td class="py-1.5 pr-2 align-top text-right">${escapeHtml(formatMoney(f.regular))}</td>` : ""}<td class="py-1.5 pr-2 align-top text-emerald-700 font-bold">${escapeHtml(f.oferta)}</td></tr>`
            : `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 align-top text-slate-500">${escapeHtml(f.consulta)}</td><td class="py-1.5 pr-2 align-top text-rose-700 font-semibold" colspan="${admin ? 5 : 3}">No encontrado</td></tr>`
        )
        .join("")}</tbody></table>`;
    });
    document.getElementById("multi-xlsx").addEventListener("click", async () => {
      if (!multiUltimo.length || !(await cargarXLSX())) return;
      const cab = ["Consulta", "Producto", "Cód. int.", "Precio", "Regular", "Oferta"];
      const ws = window.XLSX.utils.aoa_to_sheet([cab, ...multiUltimo.map((f) => (f.ok ? [f.consulta, f.nombre, f.interno, f.precio, f.regular, f.oferta] : [f.consulta, "No encontrado", "", "", "", ""]))]);
      ws["!cols"] = [{ wch: 18 }, { wch: 44 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 24 }];
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "consulta");
      window.XLSX.writeFile(wb, nombreArchivoHoy("consulta_precios"));
    });

    let esperandoLibCamara = false;
    let pedidoCamara = 0;

    // Solo los tipos de código de barras de los productos (EAN, UPC y los de depósito):
    // buscar menos tipos hace cada lectura más rápida y evita confundir códigos QR.
    // Si el celular trae lector de códigos propio (Chrome en Android), se usa ese, que es mucho más rápido.
    function opcionesLector() {
      const F = window.Html5QrcodeSupportedFormats;
      const opciones = { verbose: false, experimentalFeatures: { useBarCodeDetectorIfSupported: true } };
      if (F) opciones.formatsToSupport = [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.ITF].filter((f) => f !== undefined);
      return opciones;
    }
    // Recuadro de lectura: ancho y bajo como un código de barras, según el tamaño de la pantalla
    function zonaDeLectura(ancho, alto) {
      return {
        width: Math.max(120, Math.floor(Math.min(ancho * 0.85, 420))),
        height: Math.max(80, Math.floor(Math.min(alto * 0.45, 200))),
      };
    }

    // ----- Para qué se escanea: "precios" (la tarjeta del producto), "carteles" o "gondola" (se suma a esa lista) -----
    let modoEscaneo = "precios";
    const marcaCamara = document.createComment("lugar de la cámara");
    readerWrapper.parentNode.insertBefore(marcaCamara, readerWrapper);
    /** El visor vuelve a Precios (al apagar la cámara). */
    function camaraASuLugar() {
      if (readerWrapper.previousSibling !== marcaCamara) marcaCamara.after(readerWrapper, camTools);
    }
    function camEstado(t) {
      scannerStatus.textContent = t;
      if (modoEscaneo !== "precios") camMensaje(modoEscaneo, t, "info");
    }
    function camMensaje(modo, t, tipo) {
      const el = document.getElementById("cam-msg-" + modo);
      if (!el) return;
      el.textContent = t;
      el.className = "text-sm font-bold rounded-xl px-3 py-2 mb-2 " + (tipo === "ok" ? "bg-emerald-50 text-emerald-800" : tipo === "error" ? "bg-rose-50 text-rose-800" : tipo === "aviso" ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700");
    }
    function camBotonesRender() {
      document.querySelectorAll("[data-cam-modo]").forEach((b) => {
        const activa = isScanning && modoEscaneo === b.dataset.camModo;
        b.textContent = activa ? "⏹ Detener cámara" : b.dataset.camModo === "carteles" ? "📷 Escanear para cartelería" : "📷 Escanear para góndola";
        b.classList.toggle("bg-rose-600", activa);
        b.classList.toggle("hover:bg-rose-700", activa);
        b.classList.toggle("bg-emerald-700", !activa);
        b.classList.toggle("hover:bg-emerald-800", !activa);
      });
    }
    /** Aviso al escanear para góndola un producto en oferta: le conviene un cartel de oferta, o igual la etiqueta. */
    function camAvisoOferta(p, r) {
      const el = document.getElementById("cam-msg-gondola");
      if (!el) return;
      if (navigator.vibrate) {
        try {
          navigator.vibrate([80, 80, 80]);
        } catch {}
      }
      el.className = "text-sm font-bold rounded-xl px-3 py-2 mb-2 bg-amber-100 text-amber-900 border border-amber-300";
      el.textContent = "";
      const t = document.createElement("span");
      t.className = "block";
      t.textContent = `🏷️ Este producto está en oferta: ${p.nombre}${r.pill ? ` (${r.pill})` : ""}, a ${formatMoney(r.price)}${r.kind === "llevando" ? " c/u" : ""}.`;
      const t2 = document.createElement("span");
      t2.className = "block font-semibold mt-0.5";
      t2.textContent = "Mejor hacele un cartel de oferta.";
      const botones = document.createElement("span");
      botones.className = "flex flex-wrap gap-2 mt-2";
      const boton = (texto, clase, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "px-3 py-1.5 rounded-lg text-xs font-bold " + clase;
        b.textContent = texto;
        b.addEventListener("click", fn);
        botones.append(b);
        return b;
      };
      boton("Pasar a cartel de oferta", "bg-amber-600 hover:bg-amber-700 text-white", () => {
        const nuevo = cartelesAgregar(p);
        camMensaje("gondola", nuevo ? `✓ Pasado a carteles de oferta: ${p.nombre}` : `Ya estaba en carteles: ${p.nombre}`, nuevo ? "ok" : "aviso");
      }).dataset.oferta = "cartel";
      boton("Agregar igual a góndola", "bg-white border border-amber-400 text-amber-900 hover:bg-amber-50", () => {
        const nuevo = gondolaAgregar(p);
        gondolaRender();
        camMensaje("gondola", nuevo ? `✓ Agregada a góndola: ${p.nombre}` : `Ya estaba: ${p.nombre}`, nuevo ? "ok" : "aviso");
      }).dataset.oferta = "gondola";
      el.append(t, t2, botones);
    }
    /** Lo escaneado en Carteles: se suma a la lista de carteles o de etiquetas de góndola. */
    let ultimoAgregado = { c: "", t: 0 };
    function agregarEscaneado(modo, info) {
      const hit = findProduct(info.candidates, false);
      // Si se sigue apuntando al mismo producto, no se repite (y queda a la vista el "✓ Agregado")
      const clave = modo + "|" + (hit ? hit.product.codigo_barras : info.raw);
      const ahora = Date.now();
      if (clave === ultimoAgregado.c && ahora - ultimoAgregado.t < 5000) {
        ultimoAgregado.t = ahora;
        return;
      }
      ultimoAgregado = { c: clave, t: ahora };
      beep(Boolean(hit));
      if (navigator.vibrate) {
        try {
          navigator.vibrate(80);
        } catch {}
      }
      if (!hit) return camMensaje(modo, `No se encontró el código ${info.raw}.`, "error");
      const p = hit.product;
      if (modo === "gondola") {
        if (p.es_combo) return camMensaje(modo, `${p.nombre}: los combos no llevan etiqueta de góndola.`, "aviso");
        // En oferta: mejor un cartel de oferta. No se agrega solo: se pregunta con dos botones
        const r = getPriceSummary(withSiblingOffer(p));
        if (r.kind !== "regular") return camAvisoOferta(p, r);
        const nuevo = gondolaAgregar(p);
        gondolaRender();
        return camMensaje(modo, nuevo ? `✓ Agregada: ${p.nombre}` : `Ya estaba: ${p.nombre}`, nuevo ? "ok" : "aviso");
      }
      const nuevo = cartelesAgregar(p);
      return camMensaje(modo, nuevo ? `✓ Agregado: ${p.nombre}` : `Ya estaba: ${p.nombre}`, nuevo ? "ok" : "aviso");
    }
    document.querySelectorAll("[data-cam-modo]").forEach((b) =>
      b.addEventListener("click", async () => {
        const modo = b.dataset.camModo;
        if (isScanning && modoEscaneo === modo) return stopCamera();
        if (isScanning) await stopCamera();
        // La pantalla baja hasta el botón, para ver la cámara y lo que se va agregando
        b.scrollIntoView({ behavior: "smooth", block: "start" });
        startCamera(modo);
      })
    );

    /** ¿Se toma esta lectura? Pausa de 3 s después de cada una y el mismo producto no se repite mientras se lo sigue apuntando. */
    function escaneoAceptado(codigo, now) {
      const mismo = codigo === lastScanCode;
      if (now < pausaEscaneoHasta) {
        if (mismo) lastScanTime = now;
        return false;
      }
      // Al contar (cuenta o inventario) el mismo producto sí se repite, pero recién pasada la pausa
      const contando = cuentaActiva || inventarioActivo;
      if (mismo && !contando && now - lastScanTime < PAUSA_ESCANEO_MS) {
        lastScanTime = now;
        return false;
      }
      lastScanCode = codigo;
      lastScanTime = now;
      pausaEscaneoHasta = now + PAUSA_ESCANEO_MS;
      return true;
    }
    async function startCamera(modo = "precios") {
      if (isScanning) return;
      modoEscaneo = typeof modo === "string" ? modo : "precios";
      // La cámara se muestra en la sección desde donde se escanea
      const destino = modoEscaneo === "precios" ? null : document.getElementById("cam-destino-" + modoEscaneo);
      if (destino) destino.append(readerWrapper, camTools);
      else camaraASuLugar();
      ensureAudio(); // antes de esperar la librería: el navegador solo habilita el sonido durante el toque
      if (!window.Html5Qrcode) {
        if (esperandoLibCamara) return; // ya se tocó "Iniciar" y se está cargando
        const pedido = ++pedidoCamara;
        esperandoLibCamara = true;
        camEstado("Preparando la cámara...");
        const cargada = await cargarLibCamara();
        esperandoLibCamara = false;
        if (!cargada) {
          camEstado("No se pudo cargar la librería de cámara. Revisá la conexión y probá de nuevo.");
          return;
        }
        if (pedido !== pedidoCamara || isScanning) return; // mientras cargaba se apagó la cámara
      }

      try {
        readerWrapper.classList.remove("hidden");
        html5QrCode = html5QrCode || new window.Html5Qrcode("reader", opcionesLector());
        camEstado("Solicitando acceso a la cámara...");

        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 15, qrbox: zonaDeLectura },
          (decodedText) => {
            const now = Date.now();
            if (!escaneoAceptado(decodedText, now)) return;

            const info = applyScanRule(decodedText, true);
            if (modoEscaneo !== "precios") return agregarEscaneado(modoEscaneo, info);
            const hit = findProduct(info.candidates, false);
            searchInput.value = hit ? hit.matched : info.lookup;
            renderResultCard(info.lookup, info);
            beep(Boolean(hit));
            if (hit && cuentaActiva) cuentaAgregar(hit.product);
            // En el modo inventario, el cartel de pantalla completa taparía la cantidad: solo se muestra si no se encontró
            if (!(inventarioActivo && hit)) showScanPopup(hit ? withSiblingOffer(hit.product) : null, info.raw, cuentaActiva ? 2500 : SCAN_POPUP_MS, hit ? hit.matched : null);
            if (navigator.vibrate) {
              try {
                navigator.vibrate(80);
              } catch {}
            }
          },
          () => {}
        );

        isScanning = true;
        camBotonesRender();
        try {
          setupCamTools(); // la linterna y el zoom son un extra: si fallan, la cámara sigue funcionando
        } catch (err) {
          console.error("Linterna/zoom no disponibles:", err);
        }
        btnStartCam.classList.add("hidden");
        btnStopCam.classList.remove("hidden");
        camEstado(modoEscaneo === "precios" ? "Cámara activa. Apuntá al código de barras." : `Cámara activa: lo que escanees se suma a ${modoEscaneo === "carteles" ? "los carteles" : "las etiquetas de góndola"}.`);
      } catch {
        readerWrapper.classList.add("hidden");
        btnStopCam.classList.add("hidden");
        btnStartCam.classList.remove("hidden");
        camEstado("No se pudo activar la cámara. Verificá los permisos del navegador y que estés usando HTTPS.");
      }
    }

    async function stopCamera() {
      pedidoCamara++; // si la cámara todavía estaba cargando, ya no se enciende
      hideScanPopup();
      camTools.classList.add("hidden");
      if (!html5QrCode || !isScanning) {
        readerWrapper.classList.add("hidden");
        camaraASuLugar();
        btnStopCam.classList.add("hidden");
        btnStartCam.classList.remove("hidden");
        return;
      }
      try {
        await html5QrCode.stop();
        await html5QrCode.clear();
      } catch {}
      isScanning = false;
      readerWrapper.classList.add("hidden");
      btnStopCam.classList.add("hidden");
      btnStartCam.classList.remove("hidden");
      scannerStatus.textContent = "Cámara detenida.";
      if (modoEscaneo !== "precios") camMensaje(modoEscaneo, "Cámara detenida.", "info");
      camaraASuLugar();
      camBotonesRender();
    }

    btnStartCam.addEventListener("click", () => startCamera("precios"));
    btnStopCam.addEventListener("click", stopCamera);
    btnCancelEdit.addEventListener("click", resetProductForm);
