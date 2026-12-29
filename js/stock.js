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
      marcarDatosInternosCambiados();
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
        : `<p class="text-slate-500">${todos.length ? "No hay productos en esta vista." : 'Todavía no cargaste stock. Al ver un producto, tocá "📦 Stock", o cargalo desde un Excel con \"Cargar stock\", más abajo.'}</p>`;
      box.querySelectorAll("[data-sq]").forEach((b) => b.addEventListener("click", () => stockQuitar(b.dataset.sq)));
      pedidoRender();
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

    // =========================================================================
    // MODO INVENTARIO: contar rápido. Escaneás (o escribís el código), ponés la cantidad, Enter, y al siguiente.
    // Si el mismo artículo se cuenta varias veces (está en dos lugares), se suma. El stock queda con lo contado.
    // =========================================================================
    const INV_KEY = "verificador_inventario_v1";
    let inventarioActivo = false;
    let invActual = null; // producto que se está contando
    function invLeer() {
      const d = leerJson(INV_KEY, null);
      return d && typeof d === "object" && d.items && typeof d.items === "object" ? { log: [], ...d } : { inicio: Date.now(), items: {}, log: [] };
    }
    function invGuardar(d) {
      lsSet(INV_KEY, JSON.stringify(d));
    }
    /** Elige el producto a contar (al escanearlo o buscarlo con el modo inventario prendido). */
    function invElegir(p) {
      if (!inventarioActivo || !p || p.es_combo) return;
      invActual = p;
      document.getElementById("inv-msg").textContent = "";
      invRender();
      const c = document.getElementById("inv-cant");
      c.value = "";
      try {
        c.focus({ preventScroll: true });
      } catch {}
    }
    /** Suma lo contado del artículo actual. Devuelve un texto de error o "". */
    function invSumar(cantidad) {
      if (!invActual) return "Escaneá o buscá un producto primero.";
      const txt = String(cantidad ?? "").trim().replace(",", ".");
      const q = Number(txt);
      if (txt === "" || !Number.isFinite(q) || q < 0) return "Poné cuántas unidades contaste.";
      const d = invLeer();
      const k = stockClave(invActual);
      if (!d.items[k]) {
        const antes = stockDe(invActual);
        d.items[k] = { q: 0, n: String(invActual.nombre || "").slice(0, 60), i: String(invActual.codigo_interno || ""), c: String(invActual.codigo_barras || ""), antes: antes ? { q: antes.q, t: antes.t } : null };
      }
      d.items[k].q = Math.round((Number(d.items[k].q) + q) * 1000) / 1000;
      d.items[k].t = Date.now();
      d.log.push({ k, q, t: Date.now() });
      d.log = d.log.slice(-300);
      invGuardar(d);
      stockPoner(invActual, d.items[k].q);
      invRender();
      return "";
    }
    /** Deshace una carga del conteo (la del registro t). */
    function invDeshacer(t) {
      const d = invLeer();
      const i = d.log.findIndex((x) => String(x.t) === String(t));
      if (i < 0) return;
      const { k, q } = d.log[i];
      d.log.splice(i, 1);
      const it = d.items[k];
      if (it) {
        it.q = Math.round((Number(it.q) - q) * 1000) / 1000;
        const st = stockLeer();
        if (!d.log.some((x) => x.k === k)) {
          // Ya no queda nada contado de este artículo: vuelve el stock que tenía antes del conteo
          if (it.antes) st[k] = { ...(st[k] || {}), q: it.antes.q, t: it.antes.t };
          else delete st[k];
          delete d.items[k];
        } else if (st[k]) st[k] = { ...st[k], q: Math.max(0, it.q), t: Date.now() };
        stockGuardar(st);
      }
      invGuardar(d);
      stockRender();
      invRender();
    }
    function invRender() {
      const sec = document.getElementById("inv-section");
      if (!sec) return;
      document.getElementById("btn-inventario").classList.toggle("hidden", !isAdmin);
      document.getElementById("btn-inventario").textContent = inventarioActivo ? "📋 Inventario (prendido)" : "📋 Inventario";
      sec.classList.toggle("hidden", !inventarioActivo);
      document.getElementById("inv-barra").classList.toggle("hidden", !inventarioActivo);
      if (!inventarioActivo) return;
      const d = invLeer();
      const items = Object.values(d.items);
      const unidades = items.reduce((s, x) => s + Number(x.q || 0), 0);
      document.getElementById("inv-resumen").textContent = items.length
        ? `${items.length} ${items.length === 1 ? "artículo contado" : "artículos contados"} · ${unidades.toLocaleString("es-AR")} unidades · desde ${new Date(d.inicio).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`
        : "Todavía no contaste nada en este conteo.";
      const act = document.getElementById("inv-actual");
      if (invActual) {
        const ya = d.items[stockClave(invActual)];
        act.innerHTML = `<p class="font-bold text-slate-900">${escapeHtml(invActual.nombre)}</p><p class="text-xs text-slate-500">${escapeHtml(invActual.codigo_interno || invActual.codigo_barras)}${ya ? ` · contado hasta ahora: <strong class="text-slate-800">${Number(ya.q).toLocaleString("es-AR")}</strong>` : ""}</p>`;
      } else act.innerHTML = '<p class="text-slate-500">Escaneá un producto o escribí su código arriba.</p>';
      document.getElementById("inv-form").classList.toggle("hidden", !invActual);
      const ultimos = d.log.slice(-8).reverse();
      document.getElementById("inv-ultimos").innerHTML = ultimos
        .map((x) => {
          const it = d.items[x.k] || {};
          return `<div class="flex justify-between items-center gap-2 border-t border-slate-200 py-1"><span>${escapeHtml(it.n || x.k)} <strong>+${Number(x.q).toLocaleString("es-AR")}</strong> <span class="text-slate-500">(total ${Number(it.q || 0).toLocaleString("es-AR")})</span></span><button type="button" data-inv-undo="${x.t}" class="text-xs font-bold text-rose-600 cursor-pointer">Deshacer</button></div>`;
        })
        .join("");
      document.querySelectorAll("[data-inv-undo]").forEach((b) => b.addEventListener("click", () => invDeshacer(b.dataset.invUndo)));
    }
    function invExcel() {
      const d = invLeer();
      const l = Object.values(d.items).sort((a, b) => String(a.n).localeCompare(String(b.n), "es"));
      if (!l.length) return;
      excelGuardar(
        nombreArchivoHoy("inventario"),
        "inventario",
        [["Cód. interno", "Cód. barras", "Producto", "Sector", "Contado", "Stock anterior"], ...l.map((x) => {
          const p = productoDeRegistro(x) || {};
          return [/^\d+$/.test(x.i) ? Number(x.i) : x.i, x.c, p.nombre || x.n, p.sector || "", Number(x.q), x.antes ? Number(x.antes.q) : ""];
        })],
        [12, 16, 44, 20, 9, 13]
      );
    }

    // =========================================================================
    // PEDIDO POR PROVEEDOR: lo que está sin stock o con poco, y lo que falta en góndola, agrupado por proveedor
    // =========================================================================
    /** Grupos { proveedor, items: [{ p, interno, barras, nombre, sector, codProv, stock, motivo }] }, ordenados. */
    function pedidoGrupos() {
      const porArticulo = new Map();
      const agregar = (p, reg, motivo, stock) => {
        const k = p ? stockClave(p) : internoDe(reg.i) || "b:" + reg.c;
        const ya = porArticulo.get(k);
        if (ya) {
          if (!ya.motivo.includes(motivo)) ya.motivo += " + " + motivo;
          return;
        }
        porArticulo.set(k, {
          interno: String((p && p.codigo_interno) || reg.i || ""),
          barras: String((p && p.codigo_barras) || reg.c || ""),
          nombre: String((p && p.nombre) || reg.n || ""),
          sector: String((p && p.sector) || ""),
          codProv: String((p && p.codigo_proveedor) || "").trim(),
          proveedor: String((p && p.razon_social) || "").trim() || "Sin proveedor (cargá el padrón)",
          stock,
          motivo
        });
      };
      Object.values(stockLeer()).forEach((x) => {
        const q = Number(x.q);
        if (q > STOCK_BAJO) return;
        agregar(productoDeRegistro(x), x, q <= 0 ? "Sin stock" : "Poco stock", q);
      });
      faltantesLeer().forEach((x) => {
        const p = productoDeRegistro(x);
        const s = p ? stockDe(p) : null;
        agregar(p, x, "Falta en góndola", s ? Number(s.q) : null);
      });
      const grupos = new Map();
      porArticulo.forEach((it) => {
        if (!grupos.has(it.proveedor)) grupos.set(it.proveedor, []);
        grupos.get(it.proveedor).push(it);
      });
      return [...grupos.entries()]
        .map(([proveedor, items]) => ({ proveedor, items: items.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")) }))
        .sort((a, b) => (a.proveedor.startsWith("Sin proveedor") ? 1 : b.proveedor.startsWith("Sin proveedor") ? -1 : a.proveedor.localeCompare(b.proveedor, "es")));
    }
    const PEDIDO_CAB = ["Cód. proveedor", "Cód. interno", "Cód. barras", "Producto", "Sector", "Stock", "Motivo", "Cantidad a pedir"];
    const pedidoFila = (it) => [it.codProv, /^\d+$/.test(it.interno) ? Number(it.interno) : it.interno, it.barras, it.nombre, it.sector, it.stock === null ? "" : it.stock, it.motivo, ""];
    /** Nombre de hoja de Excel válido y único (31 caracteres, sin : \ / ? * [ ]). */
    function pedidoHoja(nombre, usadas) {
      const base = String(nombre).replace(/[:\\/?*[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 28) || "Proveedor";
      let n = base;
      for (let i = 2; usadas.has(n.toLowerCase()); i++) n = base.slice(0, 26) + " " + i;
      usadas.add(n.toLowerCase());
      return n;
    }
    async function pedidoExcel() {
      const grupos = pedidoGrupos();
      if (!grupos.length || !(await cargarXLSX())) return;
      const X = window.XLSX;
      const wb = X.utils.book_new();
      const anchos = [14, 12, 16, 42, 18, 8, 22, 14].map((wch) => ({ wch }));
      const usadas = new Set(["todos"]);
      const todos = X.utils.aoa_to_sheet([["Proveedor", ...PEDIDO_CAB], ...grupos.flatMap((g) => g.items.map((it) => [g.proveedor, ...pedidoFila(it)]))]);
      todos["!cols"] = [{ wch: 30 }, ...anchos];
      X.utils.book_append_sheet(wb, todos, "Todos");
      grupos.forEach((g) => {
        const ws = X.utils.aoa_to_sheet([[g.proveedor], [], PEDIDO_CAB, ...g.items.map(pedidoFila)]);
        ws["!cols"] = anchos;
        X.utils.book_append_sheet(wb, ws, pedidoHoja(g.proveedor, usadas));
      });
      X.writeFile(wb, nombreArchivoHoy("pedido_por_proveedor"));
    }
    /** Texto del pedido de un proveedor, para mandar por WhatsApp. */
    function pedidoTexto(g) {
      return `Pedido – ${g.proveedor}\n` + g.items.map((it) => `• ${it.codProv ? it.codProv + " – " : ""}${it.nombre}${it.stock !== null ? ` (stock ${Number(it.stock).toLocaleString("es-AR")})` : ""}`).join("\n");
    }
    function pedidoRender() {
      const box = document.getElementById("pedido-lista");
      if (!box) return;
      const grupos = pedidoGrupos();
      const n = grupos.reduce((s, g) => s + g.items.length, 0);
      document.getElementById("pedido-resumen").textContent = n
        ? `${n} ${n === 1 ? "artículo" : "artículos"} para pedir, de ${grupos.length} ${grupos.length === 1 ? "proveedor" : "proveedores"} (sin stock, poco stock y faltantes de góndola).`
        : "No hay nada para pedir: ningún artículo sin stock, con poco stock ni faltante en góndola.";
      document.getElementById("pedido-xlsx").disabled = !n;
      box.innerHTML = grupos
        .map(
          (g, gi) => `<details class="border-t border-slate-200 py-1.5"><summary class="cursor-pointer font-bold text-slate-800">${escapeHtml(g.proveedor)} <span class="text-slate-500 font-semibold">(${g.items.length})</span></summary>
          <ul class="mt-1 space-y-0.5">${g.items.map((it) => `<li>${escapeHtml(it.nombre)} <span class="text-slate-500">${escapeHtml(it.codProv || it.interno)}</span> · <span class="${it.motivo.startsWith("Sin stock") ? "text-rose-700" : "text-amber-700"} font-bold">${escapeHtml(it.motivo)}</span></li>`).join("")}</ul>
          <button type="button" data-pedido-copiar="${gi}" class="mt-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer">Copiar para WhatsApp</button></details>`
        )
        .join("");
      box.querySelectorAll("[data-pedido-copiar]").forEach((b) =>
        b.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(pedidoTexto(grupos[Number(b.dataset.pedidoCopiar)]));
            b.textContent = "✓ Copiado";
          } catch {
            b.textContent = "No se pudo copiar";
          }
          setTimeout(() => (b.textContent = "Copiar para WhatsApp"), 1800);
        })
      );
    }
