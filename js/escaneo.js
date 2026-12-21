// Sonido, ventana de precio al escanear y tarjeta de resultado.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // SONIDO Y VENTANA DE PRECIO AL ESCANEAR
    // =========================================================================
    let audioCtx = null;
    let popupTimer = null;
    const SCAN_POPUP_MS = 10000; // cuánto dura el mensaje en pantalla (10 segundos)

    /** Prepara el audio. Hay que llamarlo desde un toque del usuario (botón "Activar cámara"). */
    function ensureAudio() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = audioCtx || new AC();
        if (audioCtx.state === "suspended") audioCtx.resume();
      } catch {}
    }

    /** Pitido corto si se encontró el producto; dos tonos graves si no. */
    function beep(encontrado) {
      ensureAudio();
      if (!audioCtx) return;
      const sonar = () => {
        try {
          const t0 = audioCtx.currentTime;
          const tonos = encontrado ? [[1800, 0, 0.18]] : [[330, 0, 0.2], [240, 0.25, 0.3]];
          tonos.forEach(([freq, inicio, dur]) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = "square";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, t0 + inicio);
            gain.gain.exponentialRampToValueAtTime(0.4, t0 + inicio + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + inicio + dur);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(t0 + inicio);
            osc.stop(t0 + inicio + dur + 0.02);
          });
        } catch {}
      };
      if (audioCtx.state === "running") sonar();
      else audioCtx.resume().then(sonar).catch(() => {});
    }

    /** Cantidad de unidades de una oferta por cantidad: "3", "pack 6", "x6", "6 unidades", "Llevá 2" → número (mayor a 1). */
    function parseUnits(txt) {
      const t = String(txt ?? "").trim();
      if (!t) return null;
      const m =
        t.match(/^(\d+)(?:\s*(?:u|un|unid|unidad|unidades)\.?)?$/i) ||
        t.match(/^packs?\s*(?:de|x)?\s*(\d+)/i) ||
        t.match(/^x\s*(\d+)$/i) ||
        t.match(/^llev[aá]\s*(\d+)/i);
      const n = m ? Number(m[1]) : null;
      return n && n > 1 ? n : null;
    }

    function unitsLabel(n) {
      return n === 6 ? "Pack de 6 unidades" : `Llevando ${n} unidades`;
    }

    function unitsTotalText(n, total) {
      return n === 6 ? `El pack de 6 por ${formatMoney(total)}` : `Las ${n} unidades por ${formatMoney(total)}`;
    }

    /**
     * Precio que corresponde mostrar hoy y cómo presentarlo:
     * - regular: sin oferta vigente.
     * - oferta: precio de oferta por 1 unidad, con % de descuento sobre el regular.
     * - llevando: precio de oferta c/u llevando N unidades (o pack), con el total por las N.
     */
    function getPriceSummary(p) {
      const regular = parseNumOrNull(p.precio_regular) ?? 0;
      const oferta = parseNumOrNull(p.precio_oferta);
      const ahorro = parseNumOrNull(p.ahorro_cu);
      const destacada = esDestacada(p);
      const hayPrecioOferta = oferta !== null && oferta > 0 && (regular === 0 || oferta !== regular || destacada);
      const definida = Boolean(p.en_oferta) || hayPrecioOferta || Boolean(p.concepto || p.llevando || p.dtos_cu || (ahorro !== null && ahorro > 0));
      const estado = offerStatus(p);
      const vigente = definida && estado === "vigente";
      const base = { price: regular, regular, pct: null, units: null, total: null, pill: "", totalText: "", isPack: false, regularTotal: 0, aviso: "", avisoTipo: "" };
      if (!(vigente && hayPrecioOferta)) {
        // Oferta vencida o que todavía no empezó: rige el precio regular, pero se avisa y con qué fecha
        let aviso = "";
        let avisoTipo = "";
        if (definida && estado === "vencida") {
          aviso = `La oferta${hayPrecioOferta ? ` de ${formatMoney(oferta)}` : ""} venció el ${p.hasta}`;
          avisoTipo = "vencida";
        } else if (definida && estado === "futura") {
          aviso = `La oferta empieza el ${p.desde}`;
          avisoTipo = "futura";
        }
        return { ...base, kind: "regular", label: "Precio regular", aviso, avisoTipo };
      }
      base.vence = venceTexto(p);
      const pct = regular > 0 && oferta < regular ? Math.round(((regular - oferta) / regular) * 100) : null;
      let lle = String(p.llevando ?? "").trim();
      // "1 unidad", "unidad" o "1" es una oferta común: no se muestra como "llevando"
      if (/^(1\s*)?(u|un|unid|unidad|unidades)\.?$|^1$/i.test(lle)) lle = "";
      // "x kg" / "kg": el precio es por kilo
      const porKg = /^(x\s*)?kg\.?$/i.test(lle);
      if (porKg) lle = "";
      const units = parseUnits(lle);
      if (units) {
        const total = Math.round(oferta * units * 100) / 100;
        return {
          ...base,
          kind: "llevando",
          price: oferta,
          pct,
          units,
          total,
          pill: unitsLabel(units),
          isPack: units === 6,
          regularTotal: Math.round(regular * units * 100) / 100,
          totalText: unitsTotalText(units, total),
          label: units === 6 ? "precio por pack de 6" : `c/u llevando ${units}`
        };
      }
      if (lle !== "" && !/^[01]$/.test(lle)) {
        // Texto que no se pudo interpretar como cantidad (ej. "2x1"): se muestra tal cual, sin calcular totales
        return { ...base, kind: "llevando", price: oferta, pct, pill: `Llevando ${lle}`, label: `c/u llevando ${lle}` };
      }
      if (destacada) return { ...base, kind: "oferta", price: oferta, pct: null, destacada: true, porKg, label: porKg ? "DESTACADO · precio por kg" : "DESTACADO" };
      return { ...base, kind: "oferta", price: oferta, pct, porKg, label: porKg ? "Precio por kg" : p.concepto || "OFERTA" };
    }

    function hideScanPopup() {
      clearTimeout(popupTimer);
      const el = document.getElementById("scan-popup");
      if (el) el.classList.add("hidden");
    }

    /** Mensaje a pantalla completa con el precio. Se cierra solo a los 10 segundos o al tocarlo. */
    // ----- Combos: al ver un producto que forma parte de un combo vigente, se muestra el combo -----
    function partesCombo(v) {
      return String(v ?? "").split("|").map((s) => s.trim()).filter(Boolean);
    }
    /** Combos vigentes en los que participa el producto (por código interno o por código de barras). */
    function combosDeProducto(p) {
      if (!p || p.es_combo) return [];
      const interno = String(p.codigo_interno ?? "").trim();
      const barras = String(p.codigo_barras ?? "").trim();
      const barrasNorm = normalizeCode(barras);
      return products.filter(
        (c) =>
          c.es_combo &&
          offerStatus(c) === "vigente" &&
          ((interno && partesCombo(c.codigo_interno).includes(interno)) ||
            (barras && partesCombo(c.codigo_barras).some((b) => b === barras || normalizeCode(b) === barrasNorm || (b.length >= 9 && b.slice(0, -1) === barras) || (barras.length >= 9 && barras.slice(0, -1) === b))))
      );
    }
    /** Bloque "Este producto tiene combo" con el precio de cada combo. `grande` es para la pantalla completa. */
    function comboAvisoHtml(producto, grande = false, max = 99) {
      const lista = combosDeProducto(producto);
      if (!lista.length) return "";
      const t = grande ? { tit: "text-xl sm:text-4xl", nom: "text-base sm:text-3xl", pre: "text-3xl sm:text-6xl", peq: "text-sm sm:text-2xl" } : { tit: "text-base sm:text-lg", nom: "text-sm sm:text-base", pre: "text-2xl sm:text-3xl", peq: "text-xs sm:text-sm" };
      const filas = lista
        .slice(0, max)
        .map((c) => {
          const r = getPriceSummary(c);
          const ahorro = r.regular > r.price ? Math.round((r.regular - r.price) * 100) / 100 : 0;
          return `<div class="mt-3 pt-3 border-t border-violet-200">
            <p class="${t.nom} font-bold text-slate-800">${escapeHtml(c.nombre)}</p>
            <p class="mt-1"><span class="${t.pre} font-black text-violet-800">${formatMoney(r.price)}</span>${ahorro ? ` <span class="${t.peq} text-slate-500">en vez de <span class="line-through">${formatMoney(r.regular)}</span> · ahorrás <strong>${formatMoney(ahorro)}</strong></span>` : ""}</p>
            ${c.hasta ? `<p class="${t.peq} text-slate-500">Válido ${c.desde ? `desde ${escapeHtml(c.desde)} ` : ""}hasta ${escapeHtml(c.hasta)}</p>` : ""}
            ${isAdmin && !grande ? `<button type="button" data-cartel-combo="${escapeHtml(c.codigo_barras)}" class="mt-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-violet-300 text-violet-800 hover:bg-violet-100 cursor-pointer">🖨 Agregar cartel del combo</button>` : ""}
          </div>`;
        })
        .join("");
      const resto = lista.length - max;
      return `<div class="mt-5 rounded-2xl border-2 border-violet-300 bg-violet-50 p-4 text-left">
        <p class="${t.tit} font-extrabold text-violet-800">🎁 Este producto tiene combo${lista.length > 1 ? ` (${lista.length})` : ""}</p>${filas}${resto > 0 ? `<p class="mt-3 ${t.peq} font-bold text-violet-800">y ${resto} combos más (buscalos por nombre)</p>` : ""}</div>`;
    }

    /**
     * Si el código leído es la etiqueta de balanza de este producto: cantidad, precio por kg (o por unidad)
     * de hoy, con la oferta si está vigente, e importe del paquete. null si no es una etiqueta.
     */
    function paqueteDeBalanza(p, raw) {
      const e = leerEtiquetaBalanza(raw);
      if (!e || !p) return null;
      if (String(p.codigo_barras || "").trim() !== e.base && internoDe(p.codigo_interno) !== e.plu) return null;
      const r = getPriceSummary(p);
      const regular = r.regular;
      const precio = r.price > 0 ? r.price : regular;
      if (!(precio > 0)) return null;
      const unidades = !esPorKg(p.nombre) && /\b\d+\s*X\b|X\s*UNID/i.test(String(p.nombre || "")) && Number.isInteger(e.cantidad);
      const dos = (v) => Math.round(v * 100) / 100;
      return { cantidad: e.cantidad, unidades, precio, regular, importe: dos(e.cantidad * precio), importeRegular: dos(e.cantidad * regular), oferta: precio < regular };
    }
    function cantidadPaquete(paq) {
      return paq.unidades
        ? `${paq.cantidad} ${paq.cantidad === 1 ? "unidad" : "unidades"} × ${formatMoney(paq.precio)} c/u`
        : `${paq.cantidad.toLocaleString("es-AR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg × ${formatMoney(paq.precio)} el kg`;
    }

    function showScanPopup(product, rawCode, ms = SCAN_POPUP_MS, matched = null) {
      const el = document.getElementById("scan-popup");
      const box = document.getElementById("scan-popup-box");
      const bar = document.getElementById("scan-popup-bar");
      if (!el || !box) return;

      if (!product) {
        el.className = "fixed inset-0 z-50 flex items-center justify-center p-6 bg-amber-100 cursor-pointer";
        box.innerHTML = `
          <p class="text-2xl sm:text-4xl font-extrabold tracking-wide text-amber-900">NO ENCONTRADO</p>
          <p class="mt-4 text-lg sm:text-2xl font-semibold text-slate-700">Código leído: <span class="font-mono">${escapeHtml(rawCode)}</span></p>
          <p class="mt-3 text-base sm:text-xl text-slate-500">Consultá el precio en caja.</p>`;
      } else {
        const r = getPriceSummary(product);
        const esOferta = r.kind !== "regular";
        el.className = `fixed inset-0 z-50 flex items-center justify-center p-6 cursor-pointer ${esOferta ? "bg-emerald-100" : "bg-white"}`;

        const nombre = `<p class="text-xl sm:text-4xl font-bold text-slate-800 leading-snug">${product.es_combo ? '<span class="inline-block mr-2 px-3 py-0.5 rounded-full text-base sm:text-xl font-extrabold bg-violet-600 text-white align-middle">COMBO</span>' : ""}${escapeHtml(product.nombre)}</p>`;
        const pill = r.pill ? `<p class="mt-4"><span class="inline-block px-5 py-1.5 rounded-full text-lg sm:text-3xl font-extrabold tracking-wide bg-emerald-700 text-white">${escapeHtml(r.pill.toUpperCase())}</span></p>` : "";
        const pct = r.pct ? `<p class="mt-2 text-2xl sm:text-5xl font-black text-emerald-800">${r.pct}% de descuento</p>` : "";
        const aviso = r.aviso
          ? `<p class="mt-5 inline-block text-xl sm:text-4xl font-extrabold rounded-2xl px-6 py-2 border-2 ${r.avisoTipo === "vencida" ? "text-rose-700 bg-rose-50 border-rose-300" : "text-slate-700 bg-slate-100 border-slate-300"}">${escapeHtml(r.aviso)}</p>`
          : "";

        // Mismos datos que la tarjeta de resultado: códigos, sector, vigencia y cómo se buscó
        const codigos = `<p class="mt-2 text-sm sm:text-2xl font-mono text-slate-500">Código en base: ${escapeHtml(product.codigo_barras)}${product.codigo_interno ? ` · Int: ${escapeHtml(product.codigo_interno)}` : ""}</p>`;
        const datos = [];
        if (esPorKg(product.nombre) && r.price > 0) datos.push(`Por 100 g: <strong>${formatMoney(r.price / 10)}</strong>`);
        if (product.sector) datos.push(`Sector: <strong>${escapeHtml(product.sector)}</strong>`);
        if (esOferta && r.regular > r.price) datos.push(`Ahorro: <strong>${formatMoney(Math.round((r.regular - r.price) * 100) / 100)}${r.pill ? " c/u" : ""}</strong>`);
        if (esOferta && (product.desde || product.hasta)) datos.push(`Vigencia: <strong>${escapeHtml(product.desde || "—")}</strong> a <strong>${escapeHtml(product.hasta || "—")}</strong>`);
        const datosHtml = datos.length ? `<div class="mt-5 flex flex-wrap justify-center gap-2 text-sm sm:text-2xl text-slate-700">${datos.map((d) => `<span class="bg-white/90 border border-slate-200 px-3 py-1 rounded-xl">${d}</span>`).join("")}</div>` : "";
        const lectura = rawCode
          ? leerEtiquetaBalanza(rawCode) && matched
            ? `<p class="mt-4 text-xs sm:text-lg text-slate-500">Etiqueta de balanza: <span class="font-mono">${escapeHtml(rawCode)}</span></p>`
            : matched && matched !== rawCode
            ? `<p class="mt-4 text-xs sm:text-lg text-slate-500">Código leído: <span class="font-mono">${escapeHtml(rawCode)}</span> → Buscado sin último dígito: <span class="font-mono font-bold text-slate-800">${escapeHtml(matched)}</span></p>`
            : `<p class="mt-4 text-xs sm:text-lg text-slate-500">Código leído: <span class="font-mono">${escapeHtml(rawCode)}</span></p>`
          : "";

        let cuerpo;
        const paq = paqueteDeBalanza(product, rawCode);
        if (paq) {
          // Etiqueta de balanza: el precio grande es el del paquete, con el precio de hoy
          cuerpo = `
            ${paq.oferta ? `<p class="mt-4 text-xl sm:text-3xl font-semibold text-slate-500">Sin oferta: <span class="line-through">${formatMoney(paq.importeRegular)}</span></p>` : ""}
            <p class="mt-3 text-7xl sm:text-9xl font-black leading-none ${esOferta ? "text-emerald-700" : "text-slate-900"}">${formatMoney(paq.importe)}</p>
            <p class="mt-4 text-xl sm:text-4xl font-extrabold text-slate-700">Este paquete: ${escapeHtml(cantidadPaquete(paq))}</p>`;
        } else if (r.isPack) {
          // Pack (ej. cervezas por 6): precio grande = pack completo; el precio por unidad queda chico
          cuerpo = `
            ${r.regularTotal > 0 ? `<p class="mt-4 text-xl sm:text-3xl font-semibold text-slate-500">Precio regular del pack: <span class="line-through">${formatMoney(r.regularTotal)}</span></p>` : ""}
            ${pct}
            <p class="mt-3 text-7xl sm:text-9xl font-black leading-none text-emerald-700">${formatMoney(r.total)}</p>
            <p class="mt-3 text-2xl sm:text-5xl font-extrabold text-emerald-800">precio por pack de ${r.units}</p>
            <p class="mt-5 inline-block text-xl sm:text-4xl font-extrabold text-slate-800 bg-white border-2 border-emerald-400 rounded-2xl px-6 py-2">${formatMoney(r.price)} cada unidad</p>`;
        } else {
          cuerpo = `
            ${esOferta && r.regular > r.price ? `<p class="mt-4 text-xl sm:text-3xl font-semibold text-slate-500">Precio regular${r.pill ? " (1 unidad)" : ""}: <span class="line-through">${formatMoney(r.regular)}</span></p>` : ""}
            ${pct}
            ${
              r.price > 0
                ? `<p class="mt-3 text-7xl sm:text-9xl font-black leading-none ${esOferta ? "text-emerald-700" : "text-slate-900"}">${formatMoney(r.price)}${r.pill ? '<span class="text-3xl sm:text-5xl font-extrabold"> c/u</span>' : ""}</p>`
                : `<p class="mt-5 text-3xl sm:text-6xl font-extrabold leading-tight text-slate-700">${escapeHtml(textoSinPrecio(product))}</p>`
            }
            ${r.totalText ? `<p class="mt-5 inline-block text-xl sm:text-4xl font-extrabold text-slate-800 bg-white border-2 border-emerald-400 rounded-2xl px-6 py-2">${escapeHtml(r.totalText)}</p>` : ""}`;
        }

        box.innerHTML = `
          ${nombre}
          ${codigos}
          ${pill}
          ${cuerpo}
          ${aviso}
          ${r.vence ? `<p class="mt-4 text-xl sm:text-4xl font-extrabold text-amber-700">⏰ ${escapeHtml(r.vence)}</p>` : ""}
          ${!esOferta ? '<p class="mt-4 text-xl sm:text-3xl font-extrabold text-blue-800">Precio regular</p>' : r.kind === "oferta" ? `<p class="mt-4 text-xl sm:text-3xl font-extrabold text-emerald-800">${escapeHtml(r.label)}</p>` : ""}
          ${datosHtml}
          ${comboAvisoHtml(product, true, 3)}
          ${lectura}`;
      }

      // Barra que se va vaciando para mostrar cuánto falta
      if (bar) {
        bar.style.transition = "none";
        bar.style.width = "100%";
        void bar.offsetWidth;
        bar.style.transition = `width ${ms}ms linear`;
        bar.style.width = "0%";
      }

      clearTimeout(popupTimer);
      popupTimer = setTimeout(hideScanPopup, ms);
    }

    // =========================================================================
    // RENDERIZADO DE TARJETA DE RESULTADO
    // =========================================================================
    function renderResultCard(queryText, meta = {}) {
      renderResultCardInner(queryText, meta);
      afterResultCard(queryText, meta);
    }

    function renderResultCardInner(queryText, meta = {}) {
      const q = String(queryText || "").trim();
      if (!q) {
        resultCard.className = "bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 text-center transition-all";
        resultCard.innerHTML = `<p class="text-slate-400 text-sm">Ingresá un código o nombre de producto.</p>`;
        return;
      }

      const candidates = meta.candidates && meta.candidates.length ? meta.candidates : [q];
      const hit = findProduct(candidates, !meta.fromCamera);
      const found = hit ? withSiblingOffer(hit.product) : null;

      let codeInfoHtml;
      if (meta.fromCamera || candidates.length > 1) {
        const sinUltimo = meta.stripped && (!hit || hit.matched !== meta.raw);
        codeInfoHtml =
          hit && leerEtiquetaBalanza(meta.raw)
            ? `<p class="text-xs text-slate-500 mt-4">Etiqueta de balanza: <span class="font-mono">${escapeHtml(meta.raw)}</span> → producto <span class="font-mono font-bold text-slate-800">${escapeHtml(found.codigo_barras)}</span></p>`
            : hit && sinUltimo
            ? `<p class="text-xs text-slate-500 mt-4">Código leído: <span class="font-mono">${escapeHtml(meta.raw)}</span> → Buscado sin último dígito: <span class="font-mono font-bold text-slate-800">${escapeHtml(hit.matched)}</span></p>`
            : !hit && meta.stripped
            ? `<p class="text-xs text-slate-500 mt-4">Código leído: <span class="font-mono">${escapeHtml(meta.raw)}</span> (también se probó sin el último dígito: <span class="font-mono">${escapeHtml(meta.lookup)}</span>)</p>`
            : `<p class="text-xs text-slate-500 mt-4">Código leído: <span class="font-mono">${escapeHtml(meta.raw)}</span></p>`;
      } else {
        codeInfoHtml = `<p class="text-xs text-slate-400 mt-4">Código consultado: <span class="font-mono">${escapeHtml(q)}</span></p>`;
      }

      if (!found) {
        resultCard.className = "bg-white rounded-2xl shadow-sm border-2 border-amber-300 p-6 sm:p-8 text-center transition-all";
        resultCard.innerHTML = `
          <span class="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 mb-2">NO ENCONTRADO</span>
          <h3 class="text-lg sm:text-xl font-extrabold text-slate-900">Producto no registrado</h3>
          <p class="text-xs sm:text-sm text-slate-600 mt-1">Consultá el precio en caja o cargalo en la pestaña <strong>Excel y Gestión</strong>.</p>
          ${codeInfoHtml}
        `;
        return;
      }

      const offerVal = parseNumOrNull(found.precio_oferta);
      const regularVal = parseNumOrNull(found.precio_regular) ?? 0;
      const ahorroVal = parseNumOrNull(found.ahorro_cu);
      const hasOfferPrice = (offerVal !== null && offerVal > 0 && (regularVal === 0 || offerVal !== regularVal)) || esDestacada(found);
      const hasPromoText = Boolean(found.concepto || found.llevando || found.dtos_cu || (ahorroVal !== null && ahorroVal > 0));
      const ofertaDefinida = Boolean(found.en_oferta) || hasOfferPrice || hasPromoText;

      // Vigencia: una oferta vencida o que todavía no empezó NO se aplica al precio mostrado.
      const estado = offerStatus(found);
      const isOffer = ofertaDefinida && estado === "vigente";

      const extraBits = [];
      const venceTxt = getPriceSummary(found).vence;
      if (venceTxt) extraBits.push(`<span class="font-extrabold text-amber-700">⏰ ${escapeHtml(venceTxt)}</span>`);
      if (esPorKg(found.nombre)) {
        const pKg = isOffer && hasOfferPrice ? offerVal : regularVal;
        if (pKg > 0) extraBits.push(`Por 100 g: <strong>${formatMoney(pKg / 10)}</strong>`);
      }
      if (found.sector) extraBits.push(`Sector: <strong>${escapeHtml(found.sector)}</strong>`);
      if (isOffer) {
        if (found.dtos_cu && !hasOfferPrice) extraBits.push(`Dtos. CU: <strong>${escapeHtml(formatPercentCell(found.dtos_cu))}</strong>`);
        if (ahorroVal !== null && ahorroVal > 0) {
          extraBits.push(`Ahorro CU: <strong>${formatMoney(ahorroVal)}</strong>`);
        }
      }
      if (ofertaDefinida && (found.desde || found.hasta)) {
        extraBits.push(`Vigencia: <strong>${escapeHtml(found.desde || "—")}</strong> a <strong>${escapeHtml(found.hasta || "—")}</strong>`);
      }

      const paq = paqueteDeBalanza(found, meta.raw);
      const paqueteHtml = paq
        ? `<div class="mt-4 rounded-xl ${paq.oferta ? "bg-emerald-50 border border-emerald-200" : "bg-slate-50 border border-slate-200"} px-4 py-3">
            <p class="text-xs font-bold uppercase tracking-wide text-slate-500">Este paquete (etiqueta de balanza)</p>
            <p class="text-3xl sm:text-4xl font-black ${paq.oferta ? "text-emerald-700" : "text-slate-900"}">${formatMoney(paq.importe)}</p>
            <p class="text-sm font-semibold text-slate-700">${escapeHtml(cantidadPaquete(paq))}</p>
            ${paq.oferta ? `<p class="text-xs text-slate-500">Sin oferta: <span class="line-through">${formatMoney(paq.importeRegular)}</span></p>` : ""}
          </div>`
        : "";
      const extraHtml = paqueteHtml + (extraBits.length
        ? `<div class="mt-4 flex flex-wrap justify-center gap-2 text-xs text-slate-700">${extraBits
            .map((b) => `<span class="bg-white/90 border border-slate-200 px-2.5 py-1 rounded-lg">${b}</span>`)
            .join("")}</div>`
        : "");

      const avisoR = getPriceSummary(found);
      const avisoEstadoHtml = avisoR.aviso
        ? `<p class="mt-3 inline-block rounded-xl px-3.5 py-1.5 text-sm sm:text-base font-extrabold ${
            avisoR.avisoTipo === "vencida" ? "bg-rose-50 border border-rose-300 text-rose-700" : "bg-slate-100 border border-slate-300 text-slate-700"
          }">${escapeHtml(avisoR.aviso)}. Rige el precio regular.</p>`
        : "";

      const comboBadge = found.es_combo
        ? `<span class="inline-block px-2.5 py-1 rounded-full text-xs font-extrabold bg-violet-600 text-white mr-1.5">COMBO</span>`
        : "";

      if (isOffer && hasOfferPrice) {
        const r = getPriceSummary(found);
        const badgeText = r.destacada ? "DESTACADO" : found.concepto || "EN OFERTA";
        const pill = r.pill
          ? `<span class="inline-block px-4 py-1.5 rounded-full text-sm sm:text-base font-extrabold tracking-wide bg-emerald-700 text-white">${escapeHtml(r.pill.toUpperCase())}</span>`
          : "";
        const pctHtml = r.pct ? `<span class="text-xl sm:text-2xl font-black text-emerald-800">${r.pct}% de descuento</span>` : "";

        // Pack (ej. cervezas por 6): el precio grande es el del PACK completo; el precio por unidad queda como dato chico
        const priceBlock = r.isPack
          ? `${pill}
            ${r.regularTotal > 0 ? `<span class="text-sm sm:text-base text-slate-500 font-semibold">Precio regular del pack: <span class="line-through">${formatMoney(r.regularTotal)}</span></span>` : ""}
            ${pctHtml}
            <span class="text-4xl sm:text-6xl font-black text-emerald-700">${formatMoney(r.total)}</span>
            <span class="text-base sm:text-xl font-extrabold text-emerald-800">precio por pack de ${r.units}</span>
            <span class="mt-1 text-sm sm:text-base font-bold text-slate-700 bg-white border border-emerald-300 rounded-xl px-4 py-1.5">${formatMoney(offerVal)} cada unidad</span>`
          : `${pill}
            ${regularVal > offerVal ? `<span class="text-sm sm:text-base text-slate-500 font-semibold">Precio regular${r.pill ? " (1 unidad)" : ""}: <span class="line-through">${formatMoney(regularVal)}</span></span>` : ""}
            ${pctHtml}
            <span class="text-4xl sm:text-6xl font-black text-emerald-700">${formatMoney(offerVal)}${r.pill ? '<span class="text-lg sm:text-2xl font-extrabold"> c/u</span>' : ""}</span>
            ${r.totalText ? `<span class="mt-1 text-base sm:text-xl font-extrabold text-slate-800 bg-white border border-emerald-300 rounded-xl px-4 py-1.5">${escapeHtml(r.totalText)}</span>` : ""}`;

        resultCard.className = "bg-emerald-50 rounded-2xl shadow-sm border-2 border-emerald-500 p-6 sm:p-8 text-center transition-all";
        resultCard.innerHTML = `
          <div class="flex flex-wrap items-center justify-center gap-1.5 mb-2">
            ${comboBadge}
            <span class="inline-block px-3.5 py-1 rounded-full text-xs font-extrabold tracking-wide bg-emerald-600 text-white">
              ${escapeHtml(badgeText)}
            </span>
          </div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-slate-900">${escapeHtml(found.nombre)}</h3>
          <p class="text-xs font-mono text-slate-500 mt-1">
            Código en base: ${escapeHtml(found.codigo_barras)}${found.codigo_interno ? ` · Int: ${escapeHtml(found.codigo_interno)}` : ""}
          </p>
          <div class="mt-4 flex flex-col items-center justify-center gap-1.5">
            ${priceBlock}
          </div>
          ${extraHtml}
          ${codeInfoHtml}
        `;
      } else {
        const promoTag = isOffer && found.concepto ? found.concepto : "PRECIO REGULAR";
        const tagClass = isOffer ? "bg-amber-500 text-white" : "bg-blue-100 text-blue-800";
        const cardClass = isOffer ? "bg-amber-50/70 border-2 border-amber-400" : "bg-white border-2 border-blue-200";

        resultCard.className = `${cardClass} rounded-2xl shadow-sm p-6 sm:p-8 text-center transition-all`;
        resultCard.innerHTML = `
          <div class="flex flex-wrap items-center justify-center gap-1.5 mb-2">
            ${comboBadge}
            <span class="inline-block px-3 py-1 rounded-full text-xs font-bold ${tagClass}">
              ${escapeHtml(promoTag)}
            </span>
          </div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-slate-900">${escapeHtml(found.nombre)}</h3>
          <p class="text-xs font-mono text-slate-500 mt-1">
            Código en base: ${escapeHtml(found.codigo_barras)}${found.codigo_interno ? ` · Int: ${escapeHtml(found.codigo_interno)}` : ""}
          </p>
          <div class="mt-4">
            ${regularVal > 0 ? `<span class="text-4xl sm:text-5xl font-black text-slate-900">${formatMoney(regularVal)}</span>` : `<span class="text-xl sm:text-2xl font-extrabold text-slate-700">${escapeHtml(textoSinPrecio(found))}</span>`}
          </div>
          ${avisoEstadoHtml}
          ${extraHtml}
          ${codeInfoHtml}
        `;
      }
    }
