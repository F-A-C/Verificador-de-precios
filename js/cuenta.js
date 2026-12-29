// Cuenta rápida y modo cliente.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // CUENTA RÁPIDA Y MODO CLIENTE
    // =========================================================================
    const CUENTA_KEY = "verificador_cuenta_v1";
    let cuentaActiva = false;
    let cuenta = [];
    /** La cuenta queda guardada en el dispositivo (códigos y cantidades) hasta tocar Vaciar. */
    function cuentaGuardar() {
      lsSet(CUENTA_KEY, JSON.stringify({ a: cuentaActiva ? 1 : 0, l: cuenta.map((i) => ({ c: i.p.codigo_barras, q: i.q })) }));
    }
    function cuentaCargar() {
      const d = leerJson(CUENTA_KEY, null);
      if (!d || !Array.isArray(d.l)) return;
      cuenta = d.l
        .map((x) => ({ p: productoGuardado(x.c), q: Math.max(1, Number(x.q) || 1) }))
        .filter((x) => x.p);
      cuentaActiva = Boolean(d.a);
    }
    function precioUnitarioCuenta(item) {
      const r = getPriceSummary(withSiblingOffer(item.p));
      // Un precio "llevando N" solo vale si se llevan N o más
      return r.kind === "llevando" && r.units && item.q < r.units ? r.regular : r.price;
    }
    // ----- Carteles: los productos que se escanean se juntan y se imprimen todos juntos -----
    const CARTELES_KEY = "verificador_carteles_v1";
    let cartelesAbierto = false;
    function cartelesLeer() {
      const l = leerJson(CARTELES_KEY, []);
      if (!Array.isArray(l)) return [];
      return l
        .map((x) => (typeof x === "string" ? { c: x, q: 1 } : x))
        .filter((x) => x && typeof x.c === "string")
        .map((x) => ({ c: x.c, q: Math.max(1, Math.min(99, Number(x.q) || 1)), i: x.i ? 1 : 0, r: x.r ? 1 : 0 }));
    }
    function cartelesGuardar(l) {
      lsSet(CARTELES_KEY, JSON.stringify(l));
    }
    /** Productos de la lista con la cantidad de copias de cada uno. */
    function cartelesItems() {
      return cartelesLeer()
        .map((x) => ({ p: productoGuardado(x.c), q: x.q, i: x.i, r: x.r }))
        .filter((x) => x.p);
    }
    function cartelesProductos() {
      return cartelesItems().map((x) => x.p);
    }
    /** Devuelve true si se agregó, false si ya estaba (mismo código de barras o mismo artículo). */
    function cartelesAgregar(p) {
      const actuales = cartelesProductos();
      const interno = String(p.codigo_interno || "").trim();
      if (actuales.some((x) => x.codigo_barras === p.codigo_barras || (interno && String(x.codigo_interno || "").trim() === interno))) return false;
      cartelesGuardar([...cartelesLeer(), { c: p.codigo_barras, q: 1 }]);
      cartelesRender();
      return true;
    }
    /** Agrega muchos productos de una vez (sin repetir mismo código de barras ni mismo artículo). Devuelve cuántos se agregaron. */
    function cartelesAgregarVarios(lista, opts) {
      const guardados = cartelesLeer();
      const porCod = new Map(products.map((p) => [p.codigo_barras, p]));
      const vistosC = new Set();
      const vistosI = new Set();
      guardados.forEach((x) => {
        vistosC.add(x.c);
        const p = porCod.get(x.c);
        const i = p ? String(p.codigo_interno || "").trim() : "";
        if (i) vistosI.add(i);
      });
      let n = 0;
      lista.forEach((p) => {
        const i = String(p.codigo_interno || "").trim();
        if (vistosC.has(p.codigo_barras) || (i && vistosI.has(i))) return;
        vistosC.add(p.codigo_barras);
        if (i) vistosI.add(i);
        guardados.push({ c: p.codigo_barras, q: 1, i: 0, r: opts && opts.regular ? 1 : 0 });
        n++;
      });
      cartelesGuardar(guardados);
      cartelesRender();
      return n;
    }
    /** Lo que se imprime: los pendientes; si ya se imprimió todo, vuelve a ofrecer todo. */
    function cartelesAImprimir() {
      const items = cartelesItems();
      const pend = items.filter((x) => !x.i);
      return pend.length ? pend : items;
    }
    function cartelesRender() {
      const items = cartelesItems();
      const pendientes = items.filter((x) => !x.i);
      const impresos = items.length - pendientes.length;
      const copias = cartelesAImprimir().reduce((a, x) => a + x.q, 0);
      const btn = document.getElementById("btn-carteles");
      btn.textContent = `🖨 Imprimir carteles${copias ? ` (${copias})` : ""}`;
      document.getElementById("carteles-section").classList.toggle("hidden", !isAdmin);
      document.getElementById("carteles-vacia").classList.toggle("hidden", items.length > 0);
      document.getElementById("btn-carteles-print").disabled = !items.length;
      document.getElementById("btn-carteles-print").textContent = items.length && !pendientes.length ? `🖨 Volver a imprimir todo (${copias})` : `🖨 Imprimir ${copias} ${copias === 1 ? "cartel" : "carteles"}${impresos ? ` pendientes (${impresos} ya impresos)` : ""}`;
      document.getElementById("btn-carteles-impresos").classList.toggle("hidden", !impresos);
      document.getElementById("btn-carteles-pdf").disabled = !items.length;
      document.getElementById("btn-carteles-xlsx").disabled = !items.length;
      document.getElementById("btn-carteles-pdf").textContent = `⬇ Bajar PDF${copias ? ` (${copias})` : ""}`;
      const box = document.getElementById("carteles-list");
      box.innerHTML = "";
      ordenarPor(items, (x) => x.p.nombre, "carteles").forEach(({ p, q, i, r }) => {
        const fila = document.createElement("div");
        fila.className = "flex items-center justify-between gap-2 py-2" + (i ? " opacity-50" : "");
        fila.innerHTML = `<span class="min-w-0 flex-1 text-sm font-semibold text-slate-800 truncate">${i ? "✓ " : ""}${p.es_combo ? "🎁 " : ""}${escapeHtml(p.nombre)}${i ? ' <span class="text-xs font-bold text-emerald-700">impreso</span>' : ""}</span>
          <span class="shrink-0 flex items-center gap-1">
            <button type="button" data-menos class="w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-700 cursor-pointer" aria-label="Menos copias">−</button>
            <span class="w-7 text-center text-sm font-bold">${q}</span>
            <button type="button" data-mas class="w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-700 cursor-pointer" aria-label="Más copias">+</button>
            ${p.es_combo ? "" : `<button type="button" data-reg class="ml-1 px-1.5 h-7 rounded-lg text-[10px] font-black cursor-pointer ${r ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-600"}" title="Cartel de precio regular (sin oferta)" aria-label="Cartel de precio regular">REG</button>`}
            ${p.es_combo ? "" : `<button type="button" data-gon class="ml-1 px-1.5 h-7 rounded-lg text-[10px] font-black bg-slate-100 text-slate-600 cursor-pointer" title="Pasar a etiquetas de góndola" aria-label="Pasar a etiquetas de góndola">GÓND</button>`}
            <button type="button" data-quitar class="ml-1 w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-500 hover:text-rose-600 cursor-pointer" aria-label="Quitar">✕</button>
          </span>`;
        const cambiar = (fn) => {
          cartelesGuardar(cartelesLeer().map((x) => (x.c === p.codigo_barras ? fn(x) : x)).filter(Boolean));
          cartelesRender();
        };
        fila.querySelector("[data-menos]").addEventListener("click", () => cambiar((x) => ({ ...x, q: Math.max(1, x.q - 1), i: 0 })));
        fila.querySelector("[data-mas]").addEventListener("click", () => cambiar((x) => ({ ...x, q: Math.min(99, x.q + 1), i: 0 })));
        const reg = fila.querySelector("[data-reg]");
        if (reg) reg.addEventListener("click", () => cambiar((x) => ({ ...x, r: x.r ? 0 : 1, i: 0 })));
        const gon = fila.querySelector("[data-gon]");
        if (gon)
          gon.addEventListener("click", () => {
            gondolaAgregar(p);
            cartelesQuitar(p);
          });
        fila.querySelector("[data-quitar]").addEventListener("click", () => {
          cartelesGuardar(cartelesLeer().filter((x) => x.c !== p.codigo_barras));
          cartelesRender();
        });
        box.appendChild(fila);
      });
    }
    function cartelesAutoActivo() {
      return isAdmin && cartelesAbierto && document.getElementById("carteles-auto").checked;
    }
    function cuentaAgregar(p) {
      const ex = cuenta.find((i) => i.p.codigo_barras === p.codigo_barras);
      if (ex) ex.q++;
      else cuenta.push({ p, q: 1 });
      cuentaRender();
    }
    /** true si el precio que se cobra en la cuenta es de oferta (una oferta "llevando N" solo cuenta si se llevan N o más). */
    function cuentaEnOferta(item) {
      const r = getPriceSummary(withSiblingOffer(item.p));
      if (r.kind === "regular") return false;
      return !(r.kind === "llevando" && r.units && item.q < r.units);
    }
    /** Cuánto se ahorra en la cuenta con las ofertas (precio regular menos lo que se cobra). */
    function cuentaAhorro() {
      return Math.round(
        cuenta.reduce((a, i) => {
          const reg = getPriceSummary(withSiblingOffer(i.p)).regular;
          const pu = precioUnitarioCuenta(i);
          return a + (reg > pu ? (reg - pu) * i.q : 0);
        }, 0) * 100
      ) / 100;
    }
    function cuentaTotal() {
      return Math.round(cuenta.reduce((a, i) => a + precioUnitarioCuenta(i) * i.q, 0) * 100) / 100;
    }
    function cuentaRender() {
      cuentaGuardar();
      const sec = document.getElementById("cuenta-section");
      sec.classList.toggle("hidden", !cuentaActiva);
      const lista = document.getElementById("cuenta-list");
      lista.innerHTML = "";
      cuenta.forEach((it, idx) => {
        const pu = precioUnitarioCuenta(it);
        const oferta = cuentaEnOferta(it);
        const fila = document.createElement("div");
        fila.className = "flex items-center justify-between gap-2 py-2" + (oferta ? " cuenta-oferta" : "");
        fila.innerHTML = `
          <span class="min-w-0 flex-1 text-sm font-semibold ${oferta ? "text-emerald-700" : "text-slate-800"} truncate">${escapeHtml(it.p.nombre)}${oferta ? ' <span class="text-[10px] font-black bg-emerald-100 text-emerald-800 rounded px-1.5 py-0.5 align-middle">OFERTA</span>' : ""}</span>
          <span class="shrink-0 flex items-center gap-1">
            <button type="button" data-m="${idx}" class="w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-700 cursor-pointer">−</button>
            <span class="w-7 text-center text-sm font-bold">${it.q}</span>
            <button type="button" data-p="${idx}" class="w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-700 cursor-pointer">+</button>
          </span>
          <span class="shrink-0 w-24 text-right text-sm font-black ${oferta ? "text-emerald-700" : "text-slate-900"}">${formatMoney(pu * it.q)}</span>`;
        lista.appendChild(fila);
      });
      lista.querySelectorAll("[data-m]").forEach((b) =>
        b.addEventListener("click", () => {
          const it = cuenta[Number(b.dataset.m)];
          if (it && --it.q <= 0) cuenta.splice(Number(b.dataset.m), 1);
          cuentaRender();
        })
      );
      lista.querySelectorAll("[data-p]").forEach((b) =>
        b.addEventListener("click", () => {
          const it = cuenta[Number(b.dataset.p)];
          if (it) it.q++;
          cuentaRender();
        })
      );
      document.getElementById("cuenta-total").textContent = formatMoney(cuentaTotal());
      const ahorro = cuentaAhorro();
      const ah = document.getElementById("cuenta-ahorro");
      ah.textContent = ahorro > 0 ? `Ahorrás ${formatMoney(ahorro)} con ofertas` : "";
      ah.classList.toggle("hidden", !(ahorro > 0));
      document.getElementById("cuenta-vacia").classList.toggle("hidden", cuenta.length > 0);
    }
    function setModoCliente(on) {
      document.body.classList.toggle("modo-cliente", on);
      try {
        if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      } catch {}
      if (on) mostrarVista("precios"); // el modo cliente es solo el verificador
      if (on) startCamera();
      else stopCamera();
    }

    function resetProductForm() {
      productForm.reset();
      editingCode = null;
      formHeading.textContent = "Agregar o actualizar producto";
      btnCancelEdit.classList.add("hidden");
    }
