// Stock de los productos (administrador).
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // STOCK: unidades de cada artículo (por código interno), cargadas a mano o desde un Excel.
    // Queda guardado solo en este dispositivo (no se publica: la página publicada la puede ver cualquiera).
    // =========================================================================
    const STOCK_KEY = "verificador_stock_v1";
    const STOCK_BAJO = 3; // con esta cantidad o menos se marca "poco stock"
    /** Clave del artículo: código interno o, si no tiene, el código de barras. */
    const stockClave = (p) => internoDe(p.codigo_interno) || "b:" + String(p.codigo_barras || "").trim();
    function stockLeer() {
      const d = leerJson(STOCK_KEY, {});
      return d && typeof d === "object" && !Array.isArray(d) ? d : {};
    }
    function stockGuardar(d) {
      lsSet(STOCK_KEY, JSON.stringify(d));
    }
    /** Stock del artículo: { q, t } o null si nunca se cargó. */
    function stockDe(p) {
      const x = stockLeer()[stockClave(p)];
      return x && Number.isFinite(Number(x.q)) ? x : null;
    }
    /** Pone el stock de un artículo. Devuelve un texto de error o "" si se guardó. */
    function stockPoner(p, cantidad) {
      const txt = String(cantidad ?? "").trim().replace(",", ".");
      const q = Number(txt);
      if (txt === "" || !Number.isFinite(q) || q < 0) return "Poné cuántas unidades hay (0 o más).";
      const d = stockLeer();
      d[stockClave(p)] = { q: Math.round(q * 1000) / 1000, t: Date.now(), n: String(p.nombre || "").slice(0, 60), i: String(p.codigo_interno || ""), c: String(p.codigo_barras || "") };
      stockGuardar(d);
      stockRender();
      return "";
    }
    function stockQuitar(clave) {
      const d = stockLeer();
      delete d[clave];
      stockGuardar(d);
      stockRender();
    }
    const stockFecha = (t) => new Date(t).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
    const stockUnidades = (q) => `${Number(q).toLocaleString("es-AR")} ${Number(q) === 1 ? "unidad" : "unidades"}`;
    /** Lista para mostrar: con el nombre actual del catálogo. */
    function stockItems() {
      return Object.entries(stockLeer()).map(([k, x]) => {
        const p = productoDeRegistro(x);
        return { k, x, nombre: (p && p.nombre) || x.n || x.c, codigo: x.i || x.c, sector: (p && p.sector) || "", p };
      });
    }
    let stockFiltro = "todos";
    function stockRender() {
      const box = document.getElementById("stock-lista");
      if (!box) return;
      document.getElementById("stock-box").classList.toggle("hidden", !isAdmin);
      const todos = stockItems();
      const sin = todos.filter((s) => Number(s.x.q) <= 0).length;
      const poco = todos.filter((s) => Number(s.x.q) > 0 && Number(s.x.q) <= STOCK_BAJO).length;
      document.getElementById("stock-cuenta").textContent = "(" + todos.length + ")";
      const al = document.getElementById("stock-alerta");
      al.textContent = sin ? sin + " sin stock" : "";
      al.classList.toggle("hidden", !sin);
      document.querySelectorAll("[data-stock-filtro]").forEach((b) => {
        const n = { todos: todos.length, sin, poco }[b.dataset.stockFiltro];
        b.querySelector("span").textContent = n;
        b.classList.toggle("ring-2", b.dataset.stockFiltro === stockFiltro);
        b.classList.toggle("ring-blue-500", b.dataset.stockFiltro === stockFiltro);
      });
      let l = todos.filter((s) => (stockFiltro === "sin" ? Number(s.x.q) <= 0 : stockFiltro === "poco" ? Number(s.x.q) > 0 && Number(s.x.q) <= STOCK_BAJO : true));
      l = ordenGet("stock") === "orig" ? l.sort((a, b) => Number(a.x.q) - Number(b.x.q) || a.nombre.localeCompare(b.nombre, "es")) : ordenarPor(l, (s) => s.nombre, "stock");
      box.innerHTML = l.length
        ? l
            .slice(0, 400)
            .map((s) => {
              const q = Number(s.x.q);
              const color = q <= 0 ? "text-rose-700" : q <= STOCK_BAJO ? "text-amber-700" : "text-slate-900";
              return `<div class="flex justify-between items-start gap-2 border-t border-slate-200 py-1.5"><span>${escapeHtml(s.nombre)} <span class="text-slate-500">${escapeHtml(s.codigo)}</span><br/><strong class="${color}">${q <= 0 ? "Sin stock" : stockUnidades(q)}</strong> <span class="text-slate-500">· ${stockFecha(s.x.t)}</span></span><button type="button" data-sq="${escapeHtml(s.k)}" class="text-rose-600 font-bold cursor-pointer" aria-label="Sacar de la lista">✕</button></div>`;
            })
            .join("") + (l.length > 400 ? `<p class="text-slate-500 pt-1">Se muestran 400 de ${l.length}. El Excel tiene todos.</p>` : "")
        : `<p class="text-slate-500">${todos.length ? "No hay productos en esta vista." : 'Todavía no cargaste stock. Al ver un producto, tocá "📦 Stock", o cargalo desde un Excel en Excel y Gestión.'}</p>`;
      box.querySelectorAll("[data-sq]").forEach((b) => b.addEventListener("click", () => stockQuitar(b.dataset.sq)));
    }
    /** Botón "Stock" de la tarjeta del producto, con el formulario para poner la cantidad. */
    function stockBoton(p) {
      const cont = document.createElement("div");
      cont.className = "mt-3 oculto-cliente";
      cont.innerHTML = `<button id="btn-stock" type="button" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer">📦 Stock</button>
        <span id="stock-ya" class="ml-1 text-xs font-bold"></span>
        <div id="stock-form" class="hidden mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-left">
          <div class="flex flex-wrap items-end gap-2">
            <button id="stock-menos" type="button" class="w-10 h-9 rounded-lg bg-white border border-slate-300 text-slate-700 font-black cursor-pointer" aria-label="Uno menos">−</button>
            <label class="text-xs font-bold text-slate-700">Unidades<br/><input id="stock-cant" type="number" min="0" step="1" inputmode="numeric" class="mt-1 w-24 border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white" /></label>
            <button id="stock-mas" type="button" class="w-10 h-9 rounded-lg bg-white border border-slate-300 text-slate-700 font-black cursor-pointer" aria-label="Uno más">+</button>
            <button id="stock-guardar" type="button" class="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">Guardar</button>
            <button id="stock-cancelar" type="button" class="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer">Cancelar</button>
          </div>
          <p id="stock-msg" class="text-xs font-bold"></p>
        </div>`;
      const q = (id) => cont.querySelector("#" + id);
      const ya = () => {
        const s = stockDe(p);
        const el = q("stock-ya");
        el.textContent = s ? (Number(s.q) <= 0 ? "Sin stock" : "Stock: " + stockUnidades(s.q)) + " (" + stockFecha(s.t) + ")" : "";
        el.className = "ml-1 text-xs font-bold " + (!s ? "" : Number(s.q) <= 0 ? "text-rose-700" : Number(s.q) <= STOCK_BAJO ? "text-amber-700" : "text-slate-600");
      };
      ya();
      const cant = q("stock-cant");
      const mover = (n) => {
        cant.value = String(Math.max(0, (Number(cant.value) || 0) + n));
      };
      q("stock-menos").addEventListener("click", () => mover(-1));
      q("stock-mas").addEventListener("click", () => mover(1));
      q("btn-stock").addEventListener("click", () => {
        q("stock-form").classList.toggle("hidden");
        q("stock-msg").textContent = "";
        const s = stockDe(p);
        cant.value = s ? String(s.q) : "";
        if (!q("stock-form").classList.contains("hidden")) cant.focus();
      });
      q("stock-cancelar").addEventListener("click", () => q("stock-form").classList.add("hidden"));
      const guardar = () => {
        const err = stockPoner(p, cant.value);
        const msg = q("stock-msg");
        msg.className = "text-xs font-bold " + (err ? "text-rose-700" : "text-emerald-700");
        msg.textContent = err || "✓ Guardado. Lo ves en 📦 Stock.";
        if (!err) ya();
      };
      q("stock-guardar").addEventListener("click", guardar);
      cant.addEventListener("keydown", (e) => {
        if (e.key === "Enter") guardar();
      });
      return cont;
    }
    function stockExcel() {
      const l = ordenarPor(stockItems(), (s) => s.nombre, "stock");
      if (!l.length) return;
      excelGuardar(
        nombreArchivoHoy("stock"),
        "stock",
        [["Cód. interno", "Cód. barras", "Producto", "Sector", "Stock", "Actualizado"], ...l.map((s) => [/^\d+$/.test(s.x.i) ? Number(s.x.i) : s.x.i, s.x.c, s.nombre, s.sector, Number(s.x.q), stockFecha(s.x.t)])],
        [12, 16, 44, 20, 9, 12]
      );
    }

    // ----- Cargar el stock desde un Excel (por encabezados: código interno o de barras, y stock) -----
    function stockColumnas(filas) {
      for (let r = 0; r < Math.min(10, filas.length); r++) {
        const cab = (filas[r] || []).map((c) => normalizeText(String(c ?? "").replace(/\s+/g, " ").trim()));
        const col = {
          interno: cab.findIndex((c) => ["codigo interno", "cod interno", "cod. interno", "cod. int.", "codigo_productos", "codigo", "interno"].includes(c)),
          barras: cab.findIndex((c) => /barras|scanner|^ean$/.test(c)),
          stock: cab.findIndex((c) => /^(stock|existencia|existencias|saldo|cantidad|unidades|stock actual|stock disponible)$/.test(c))
        };
        if (col.stock >= 0 && (col.interno >= 0 || col.barras >= 0)) return { fila: r, col };
      }
      return null;
    }
    /** Carga el stock de las filas del Excel. Devuelve { leidos, cargados, noEncontrados } o null si faltan columnas. */
    function stockCargarFilas(filas) {
      const enc = stockColumnas(filas);
      if (!enc) return null;
      const { col } = enc;
      const porInterno = new Map();
      const porBarras = new Map();
      products.forEach((p) => {
        const i = internoDe(p.codigo_interno);
        if (i && !porInterno.has(i)) porInterno.set(i, p);
        const b = normalizeCode(p.codigo_barras);
        if (b && !porBarras.has(b)) porBarras.set(b, p);
      });
      const d = stockLeer();
      const t = Date.now();
      const st = { leidos: 0, cargados: 0, articulos: 0, noEncontrados: [] };
      const claves = new Set();
      filas.slice(enc.fila + 1).forEach((f) => {
        const interno = col.interno >= 0 ? String(f[col.interno] ?? "").trim().replace(/\.0+$/, "") : "";
        const barras = col.barras >= 0 ? String(f[col.barras] ?? "").trim().replace(/\.0+$/, "") : "";
        const cant = String(f[col.stock] ?? "").trim();
        if (!(interno || barras) || cant === "") return;
        st.leidos++;
        const q = parseNumOrNull(cant);
        const p = (interno && porInterno.get(internoDe(interno))) || (barras && (porBarras.get(normalizeCode(barras)) || (/^\d{13}$/.test(barras) && porBarras.get(normalizeCode(barras.slice(0, 12))))));
        if (!p || q === null) {
          st.noEncontrados.push(interno || barras);
          return;
        }
        d[stockClave(p)] = { q: Math.max(0, Math.round(q * 1000) / 1000), t, n: String(p.nombre || "").slice(0, 60), i: String(p.codigo_interno || ""), c: String(p.codigo_barras || "") };
        claves.add(stockClave(p));
        st.cargados++;
      });
      st.articulos = claves.size;
      stockGuardar(d);
      stockRender();
      return st;
    }
