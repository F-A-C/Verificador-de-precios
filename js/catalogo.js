// Pruebas rápidas, tabla del catálogo y respaldo antes de cada carga.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // PRUEBAS RÁPIDAS Y TABLA DE CATÁLOGO
    // =========================================================================
    function renderQuickSamples() {
      quickSamples.innerHTML = "";
      products.slice(0, 4).forEach((p) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-blue-50 hover:text-blue-800 border border-slate-200/80 text-slate-700 transition cursor-pointer";
        btn.textContent = `${p.codigo_barras} · ${p.nombre}`;
        btn.addEventListener("click", () => {
          searchInput.value = p.codigo_barras;
          renderResultCard(p.codigo_barras, { raw: p.codigo_barras, lookup: p.codigo_barras, stripped: false });
        });
        quickSamples.appendChild(btn);
      });
    }

    function renderCatalogTable() {
      if (!isAdmin) return; // la tabla y el resumen solo se ven en la pestaña de administración
      renderSummary();
      productCount.textContent = String(products.length);
      catalogTbody.innerHTML = "";

      if (products.length === 0) {
        catalogTbody.innerHTML = `<tr><td colspan="6" class="py-5 text-center text-slate-500">No hay productos cargados.</td></tr>`;
        return;
      }

      const filtroEl = document.getElementById("catalog-filtro");
      const q = filtroEl ? normalizeText(filtroEl.value).trim() : "";
      const coinciden = [];
      products.forEach((p, idx) => {
        if (!q || normalizeText(`${p.nombre || ""} ${p.codigo_barras || ""} ${p.codigo_interno || ""}`).includes(q)) coinciden.push(idx);
      });
      if (ordenGet("catalogo") !== "orig") coinciden.splice(0, coinciden.length, ...ordenarPor(coinciden, (i) => products[i].nombre, "catalogo"));
      const nota = document.getElementById("catalog-nota");
      if (nota) {
        nota.textContent = coinciden.length > 150 ? `Se muestran 150 de ${coinciden.length} productos: escribí en el buscador para encontrar otro.` : q ? `${coinciden.length} productos encontrados.` : "";
        nota.classList.toggle("hidden", !nota.textContent);
      }
      if (!coinciden.length) {
        catalogTbody.innerHTML = `<tr><td colspan="6" class="py-5 text-center text-slate-500">Ningún producto coincide con la búsqueda.</td></tr>`;
        return;
      }
      coinciden.slice(0, 150).forEach((idx) => {
        const p = products[idx];
        const tr = document.createElement("tr");
        tr.className = "hover:bg-slate-50/80 transition-colors";
        const offerVal = parseNumOrNull(p.precio_oferta);
        const estadoOferta = offerStatus(p);
        const offerBadge =
          (p.en_oferta || (offerVal !== null && offerVal > 0)) && estadoOferta !== "vigente"
            ? `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-slate-200 text-slate-600">${
                estadoOferta === "vencida" ? `Vencida ${escapeHtml(p.hasta || "")}`.trim() : `Desde ${escapeHtml(p.desde || "")}`.trim()
              }</span>`
            : p.en_oferta || (offerVal !== null && offerVal > 0)
            ? `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">${
                offerVal !== null && offerVal > 0 ? formatMoney(offerVal) : escapeHtml(p.concepto || "Promo")
              }</span>`
            : `<span class="text-xs text-slate-500">No</span>`;

        tr.innerHTML = `
          <td data-label="Código" class="py-2.5 pr-3 font-mono text-xs font-bold text-slate-700 whitespace-nowrap">${escapeHtml(p.codigo_barras)}</td>
          <td data-label="Artículo" class="py-2.5 pr-3 font-semibold text-slate-900">${escapeHtml(p.nombre)}</td>
          <td data-label="Origen" class="py-2.5 pr-3 text-xs text-slate-500 whitespace-nowrap">${escapeHtml(p.origen || "manual")}</td>
          <td data-label="Precio" class="py-2.5 pr-3 font-bold text-slate-800 whitespace-nowrap">${formatMoney(p.precio_regular)}</td>
          <td data-label="Oferta" class="py-2.5 pr-3 whitespace-nowrap">${offerBadge}</td>
          <td data-label="" class="py-2.5 text-right whitespace-nowrap">
            <button type="button" data-edit="${idx}" class="text-blue-600 hover:underline text-xs font-bold mr-2 cursor-pointer">Editar</button>
            <button type="button" data-del="${idx}" class="text-rose-600 hover:underline text-xs font-bold cursor-pointer">Borrar</button>
          </td>
        `;
        catalogTbody.appendChild(tr);
      });

      catalogTbody.querySelectorAll("[data-edit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = products[Number(btn.dataset.edit)];
          if (item) startEditProduct(item);
        });
      });

      catalogTbody.querySelectorAll("[data-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.del);
          if (i < 0 || i >= products.length) return;
          products.splice(i, 1);
          saveProducts(products);
          renderCatalogTable();
          renderQuickSamples();
        });
      });
    }

    /** Carga un producto en el formulario para editarlo (desde la tabla o desde el resultado del escáner). */
    function startEditProduct(item) {
      const secForm = document.getElementById("form-heading")?.closest("section");
      if (secForm && typeof abrirSeccionAdmin === "function") abrirSeccionAdmin(secForm);
      document.getElementById("p-code").value = item.codigo_barras || "";
      document.getElementById("p-name").value = item.nombre || "";
      document.getElementById("p-interno").value = item.codigo_interno || "";
      document.getElementById("p-price").value = item.precio_regular ?? "";
      document.getElementById("p-offer-price").value = item.precio_oferta ?? "";
      document.getElementById("p-offer-label").value = item.concepto || "";
      document.getElementById("p-offer-active").checked = Boolean(item.en_oferta);
      editingCode = String(item.codigo_barras).trim();
      formHeading.textContent = `Editando: ${item.nombre}`;
      btnCancelEdit.classList.remove("hidden");
      document.getElementById("p-code").focus();
      document.getElementById("product-form").scrollIntoView({ behavior: "smooth", block: "center" });
    }

    // =========================================================================
    // HISTORIAL, CÓDIGOS NO ENCONTRADOS Y RESPALDO (deshacer)
    // =========================================================================
    const HIST_KEY = "verificador_historial_v1";
    const NOHALLADOS_KEY = "verificador_no_encontrados_v1";

    function leerJson(key, vacio) {
      try {
        const v = JSON.parse(lsGet(key) || "null");
        return v ?? vacio;
      } catch {
        return vacio;
      }
    }

    /** Anota en este dispositivo lo que se consultó y los códigos que no estaban en el catálogo. */
    function registrarConsulta(hit, q, meta) {
      const crudo = String(meta.raw || q || "").trim();
      if (hit) {
        contarConsulta(hit.product);
        const hist = leerJson(HIST_KEY, []).filter((h) => h.c !== hit.product.codigo_barras);
        hist.unshift({ c: hit.product.codigo_barras, n: hit.product.nombre, t: Date.now() });
        lsSet(HIST_KEY, JSON.stringify(hist.slice(0, 20)));
      } else if (/^\d{6,}$/.test(crudo)) {
        const mapa = leerJson(NOHALLADOS_KEY, {});
        const prev = mapa[crudo] || { veces: 0 };
        mapa[crudo] = { veces: prev.veces + 1, t: Date.now() };
        // Máximo 200 códigos: se descartan los más viejos
        const claves = Object.keys(mapa).sort((a, b) => mapa[b].t - mapa[a].t).slice(0, 200);
        const nuevo = {};
        claves.forEach((k) => (nuevo[k] = mapa[k]));
        lsSet(NOHALLADOS_KEY, JSON.stringify(nuevo));
      }
    }

    function renderHistory() {
      const box = document.getElementById("history-list");
      const sec = document.getElementById("history-section");
      const hist = leerJson(HIST_KEY, []);
      sec.classList.toggle("hidden", !hist.length);
      box.innerHTML = "";
      hist.forEach((h) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-slate-50 transition cursor-pointer";
        const hora = new Date(h.t).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        btn.innerHTML = `<span class="min-w-0 text-sm font-semibold text-slate-800 truncate">${escapeHtml(h.n)}</span><span class="shrink-0 text-[11px] text-slate-500">${hora}</span>`;
        btn.addEventListener("click", () => {
          const p = productoGuardado(h.c);
          if (p) showProductCard(p, false);
          else renderResultCard(h.c, { raw: h.c, lookup: h.c, stripped: false, candidates: [h.c] });
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
        box.appendChild(btn);
      });
    }

    /** Se llama después de mostrar cada resultado: registra la consulta y agrega el botón de editar al administrador. */
    function afterResultCard(queryText, meta) {
      const q = String(queryText || "").trim();
      if (!q) return;
      const candidates = meta.candidates && meta.candidates.length ? meta.candidates : [q];
      const hit = findProduct(candidates, !meta.fromCamera);
      if (hit && inventarioActivo) invElegir(hit.product);
      registrarConsulta(hit, q, meta);
      renderHistory();
      if (hit) {
        const avisoCombo = comboAvisoHtml(hit.product);
        if (avisoCombo) {
          resultCard.insertAdjacentHTML("beforeend", avisoCombo);
          resultCard.querySelectorAll("[data-cartel-combo]").forEach((b) =>
            b.addEventListener("click", () => {
              const combo = products.find((x) => x.es_combo && x.codigo_barras === b.dataset.cartelCombo);
              if (!combo) return;
              cartelesAbierto = true;
              b.textContent = cartelesAgregar(combo) ? "✓ Cartel del combo agregado" : "Ya estaba en carteles";
              cartelesRender();
            })
          );
        }
      }
      if (hit && !hit.product.es_combo) {
        const fb = document.createElement("button");
        fb.type = "button";
        fb.id = "btn-faltante";
        const ya = () => faltantesLeer().some((x) => mismoArticulo(x, hit.product));
        const pinta = () => {
          fb.className = "mt-4 mr-2 px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer " + (ya() ? "bg-rose-600 text-white border-rose-600" : "bg-white border-slate-300 text-rose-700 hover:bg-rose-50");
          fb.textContent = ya() ? "✓ Falta en góndola (tocá para sacar)" : "⚠ Falta en góndola";
        };
        pinta();
        const dest = document.createElement("p");
        dest.className = "text-xs font-bold text-slate-600";
        fb.addEventListener("click", () => {
          const nuevo = faltantesToggle(hit.product);
          pinta();
          if (isAdmin) dest.textContent = !nuevo ? "Se sacó de las listas para imprimir." : faltanteUltimoDestino === "carteles" ? "Tiene oferta: se agregó a Carteles." : "Sin oferta: se agregó a Etiquetas de góndola.";
        });
        resultCard.appendChild(fb);
        resultCard.appendChild(dest);
        if (isAdmin) resultCard.appendChild(vencBoton(hit.product));
        if (isAdmin) resultCard.appendChild(stockBoton(hit.product));
      }
      if (hit && isAdmin) {
        const hp = historialDeProducto(hit.product);
        if (hp.length > 1)
          resultCard.insertAdjacentHTML("beforeend", `<details class="mt-3 text-left text-xs text-slate-600"><summary class="cursor-pointer font-bold text-slate-700">Historial de precio (${hp.length} cambios)</summary><ul class="mt-1 space-y-0.5">${hp.slice(0, 20).map((x) => `<li>${fechaCorta(x.t)}: ${formatMoney(x.a)} → <strong>${formatMoney(x.d)}</strong></li>`).join("")}</ul></details>`);
        const uc = ultimoCambioPrecio(hit.product);
        if (uc) resultCard.insertAdjacentHTML("beforeend", `<p class="mt-3 text-xs text-slate-500">Último cambio de precio (${fechaCorta(uc.t)}): ${formatMoney(uc.a)} → <strong>${formatMoney(uc.d)}</strong></p>`);
        const nota = document.createElement("p");
        nota.className = "mt-3 text-xs font-bold text-blue-700";
        if (cartelesAutoActivo()) {
          nota.textContent = cartelesAgregar(hit.product) ? "✓ Agregado a los carteles para imprimir" : "Este producto ya estaba en los carteles";
          resultCard.appendChild(nota);
        }
        const mas = document.createElement("button");
        mas.type = "button";
        mas.className = "mt-4 mr-2 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-blue-700 hover:bg-blue-50 transition cursor-pointer";
        mas.textContent = "＋ Agregar a carteles";
        mas.addEventListener("click", () => {
          cartelesAbierto = true;
          mas.textContent = cartelesAgregar(hit.product) ? "✓ Agregado a carteles" : "Ya estaba en carteles";
          cartelesRender();
        });
        resultCard.appendChild(mas);
      }
      if (hit && cuentaActiva && !meta.fromCamera) {
        const add = document.createElement("button");
        add.type = "button";
        add.className = "mt-4 mr-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition cursor-pointer";
        add.textContent = "＋ Agregar a la cuenta";
        add.addEventListener("click", () => {
          cuentaAgregar(hit.product);
          add.textContent = "✓ Agregado";
        });
        resultCard.appendChild(add);
      }
      if (hit) {
        const sh = document.createElement("button");
        sh.type = "button";
        sh.id = "btn-compartir-producto";
        sh.className = "oculto-cliente mt-4 mr-2 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 transition cursor-pointer";
        sh.textContent = "📤 Compartir";
        sh.addEventListener("click", () => compartirTexto(textoProducto(hit.product)));
        resultCard.appendChild(sh);
      }
      if (hit && isAdmin) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mt-4 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-blue-700 hover:bg-blue-50 transition cursor-pointer";
        btn.textContent = "✎ Editar este producto";
        btn.addEventListener("click", () => {
          tabAdmin.click();
          startEditProduct(hit.product);
        });
        resultCard.appendChild(btn);
        const cartel = document.createElement("button");
        cartel.type = "button";
        cartel.className = "mt-4 ml-2 px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition cursor-pointer";
        cartel.textContent = "🖨 Imprimir cartel";
        cartel.addEventListener("click", () => imprimirCartel(hit.product));
        resultCard.appendChild(cartel);
      }
    }

    function renderNotFound() {
      const mapa = leerJson(NOHALLADOS_KEY, {});
      // Si el código ya se cargó después, sale de la lista
      const pendientes = Object.keys(mapa).filter((c) => !findProduct(applyScanRule(c, true).candidates, false));
      const box = document.getElementById("notfound-list");
      const info = document.getElementById("notfound-info");
      pendientes.sort((a, b) => mapa[b].t - mapa[a].t);
      info.textContent = pendientes.length
        ? `${pendientes.length} códigos escaneados en este dispositivo que no están en el catálogo:`
        : "No hay códigos pendientes. Acá aparecen los códigos que se escanean y no se encuentran.";
      box.innerHTML = pendientes
        .map((c) => {
          const m = mapa[c];
          const fecha = new Date(m.t).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
          return `<li class="flex justify-between gap-3 py-1"><span class="font-mono text-slate-800">${escapeHtml(c)}</span><span class="text-slate-500">${m.veces} ${m.veces === 1 ? "vez" : "veces"} · ${fecha}</span></li>`;
        })
        .join("");
      document.getElementById("btn-notfound-copy").disabled = !pendientes.length;
      document.getElementById("btn-notfound-clear").disabled = !pendientes.length;
      return pendientes;
    }

    // ----- Respaldo antes de cada carga, para poder deshacer (se guarda en IndexedDB: tiene mucho más espacio) -----
    function idbAbrir() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open("verificador_respaldo", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("r");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async function idbGuardar(valor) {
      const db = await idbAbrir();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("r", "readwrite");
        const st = tx.objectStore("r");
        const gu = st.get("ultimo");
        const gh = st.get("hist");
        let n = 0;
        const fin = () => {
          if (++n < 2) return;
          const hist = Array.isArray(gh.result) ? gh.result : [];
          if (gu.result) hist.unshift(gu.result);
          st.put(hist.slice(0, 3), "hist");
          st.put(valor, "ultimo");
        };
        gu.onsuccess = fin;
        gh.onsuccess = fin;
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    async function idbHistorial() {
      const db = await idbAbrir();
      return new Promise((resolve, reject) => {
        const req = db.transaction("r").objectStore("r").get("hist");
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => reject(req.error);
      });
    }
    async function idbLeer() {
      const db = await idbAbrir();
      return new Promise((resolve, reject) => {
        const req = db.transaction("r").objectStore("r").get("ultimo");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    }
    /** Copia el catálogo tal como está ahora (antes de cambiarlo). */
    function tomarRespaldo() {
      return products.map((p) => ({ ...p }));
    }
    /** Guarda la copia como "la última", solo si la carga realmente cambió algo. */
    function confirmarRespaldo(copia, etiqueta) {
      if (!isAdmin || !copia || typeof indexedDB === "undefined") return;
      idbGuardar({ ts: Date.now(), etiqueta, productos: copia }).then(refreshUndoUI, () => {});
    }
    function refreshUndoUI() {
      const info = document.getElementById("undo-info");
      const btn = document.getElementById("btn-undo");
      if (typeof indexedDB === "undefined") {
        info.textContent = "Este navegador no permite guardar copias para deshacer.";
        btn.disabled = true;
        return;
      }
      idbHistorial().then((h) => {
        const box = document.getElementById("undo-hist");
        if (!box) return;
        box.innerHTML = h.length ? '<p class="text-xs font-bold text-slate-600">Versiones anteriores:</p>' : "";
        h.forEach((r, k) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "block w-full text-left px-3 py-2 rounded-lg text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 cursor-pointer";
          b.textContent = `↩ Antes de «${r.etiqueta}» (${formatPublishedDate(new Date(r.ts).toISOString())}, ${r.productos.length} productos)`;
          b.addEventListener("click", () => volverAVersion(r));
          box.appendChild(b);
        });
      }, () => {});
      idbLeer().then(
        (r) => {
          btn.disabled = !r;
          btn.classList.toggle("opacity-50", !r);
          info.textContent = r
            ? `Hay una copia del catálogo de antes de «${r.etiqueta}» (${formatPublishedDate(new Date(r.ts).toISOString())}, ${r.productos.length} productos).`
            : "Todavía no hay una copia: se guarda sola antes de cada carga de Excel.";
        },
        () => {
          info.textContent = "No se pudo leer la copia guardada.";
          btn.disabled = true;
        }
      );
    }

    /** Texto de aviso si la oferta termina hoy o en los próximos 3 días (vacío si no). */
    function venceTexto(p, now = new Date()) {
      const h = parseDateAR(p.hasta);
      if (!h) return "";
      const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const dias = Math.round((h.getTime() - hoy.getTime()) / 86400000);
      if (dias < 0 || dias > 3) return "";
      return dias === 0 ? "¡La oferta termina hoy!" : dias === 1 ? "La oferta termina mañana" : `La oferta termina en ${dias} días (${p.hasta})`;
    }
    /** Los productos "X KG" tienen el precio por kilo. */
    function esPorKg(nombre) {
      return /\bx\s*kg\b/i.test(String(nombre || ""));
    }

    /**
     * Por qué un producto no tiene precio regular, cuando es normal que no lo tenga:
     * "peso" (se vende por peso: el precio sale en la etiqueta de la balanza),
     * "interno" (insumos y comodatos: no se venden). "" si debería tener precio.
     */
    function sinPrecioMotivo(p) {
      const nombre = String(p.nombre || "");
      const sector = String(p.sector || "").toUpperCase();
      if (sector === "INSUMOS" || sector === "COMODATOS" || /^IN[A-Z]{2}\s/.test(nombre)) return "interno";
      if (esPorKg(nombre) || /^2\d{6}0{5}$/.test(String(p.codigo_barras || ""))) return "peso";
      return "";
    }
    /** Producto al que le falta el precio regular y debería tenerlo. */
    function faltaPrecio(p) {
      return !p.es_combo && !(parseNumOrNull(p.precio_regular) > 0) && !sinPrecioMotivo(p);
    }
    /** Lo que se muestra en lugar de $ 0,00 cuando no hay precio. */
    function textoSinPrecio(p) {
      const m = sinPrecioMotivo(p);
      return m === "peso" ? "Precio en la etiqueta de la balanza" : m === "interno" ? "Artículo de uso interno: no se vende" : "Sin precio cargado: consultá en caja";
    }

    /** Pone el precio regular y recalcula lo que depende de él en la oferta (ahorro y % de descuento). */
    function ponerPrecioRegular(p, precio) {
      p.precio_regular = precio;
      const oferta = parseNumOrNull(p.precio_oferta);
      if (oferta !== null && oferta > 0) {
        if (precio > oferta) {
          p.ahorro_cu = Math.round((precio - oferta) * 100) / 100;
          p.dtos_cu = `${Math.round(((precio - oferta) / precio) * 100)}%`;
        } else {
          p.ahorro_cu = null;
          p.dtos_cu = "";
        }
      }
    }

    /**
     * El catálogo de productos guarda los códigos de barras sin el último dígito (12 dígitos) y las hojas de
     * ofertas los traen completos (13). Si quedó el mismo producto dos veces, se junta en la fila de 12 dígitos
     * (al escanear se encuentra igual). El precio regular es el del catálogo de productos; si esa fila no
     * tenía precio u oferta, se toman de la otra. Cambia `lista`. Devuelve cuántos productos se juntaron.
     */
    function juntarCodigosRepetidos(lista) {
      const porBarras = new Map();
      lista.forEach((p) => {
        if (!p.es_combo) porBarras.set(String(p.codigo_barras || "").trim(), p);
      });
      const sobran = new Set();
      lista.forEach((largo) => {
        const b = String(largo.codigo_barras || "").trim();
        if (largo.es_combo || !/^\d{13}$/.test(b)) return;
        const corto = porBarras.get(b.slice(0, 12));
        if (!corto || corto === largo || sobran.has(corto)) return;
        const iL = internoDe(largo.codigo_interno);
        const iC = internoDe(corto.codigo_interno);
        if (iL && iC && iL !== iC) return; // otro artículo con un código parecido
        // Seguro que es el mismo: el último dígito es el verificador de los otros 12, o se llaman igual
        const mismoNombre = normalizeText(largo.nombre) === normalizeText(corto.nombre);
        if (digitoVerificadorEan(b.slice(0, 12)) !== Number(b[12]) && !mismoNombre) return;
        if (!tieneOferta(corto) && tieneOferta(largo)) OFFER_FIELDS.forEach((f) => (corto[f] = largo[f]));
        ["sector", "codigo_interno", "codigo_proveedor", "razon_social"].forEach((f) => {
          if (!corto[f] && largo[f]) corto[f] = largo[f];
        });
        const reg = parseNumOrNull(corto.precio_regular) > 0 ? parseNumOrNull(corto.precio_regular) : parseNumOrNull(largo.precio_regular);
        ponerPrecioRegular(corto, reg > 0 ? reg : corto.precio_regular);
        sobran.add(largo);
      });
      if (!sobran.size) return 0;
      const quedan = lista.filter((p) => !sobran.has(p));
      lista.length = 0;
      quedan.forEach((p) => lista.push(p));
      return sobran.size;
    }

    /**
     * Artículos (mismo código interno) cuyos códigos de barras tienen distinto precio regular.
     * Devuelve [{ interno, nombre, productos, opciones: [{ precio, n }] }]; las opciones van de la más
     * repetida a la menos (si empatan, primero la del producto cargado más recientemente).
     */
    function preciosDistintos(lista) {
      const porInterno = new Map();
      lista.forEach((p) => {
        const k = internoDe(p.codigo_interno);
        if (p.es_combo || !k) return;
        if (!porInterno.has(k)) porInterno.set(k, []);
        porInterno.get(k).push(p);
      });
      const res = [];
      porInterno.forEach((arr, interno) => {
        const cuenta = new Map();
        arr.forEach((p) => {
          const v = Math.round((parseNumOrNull(p.precio_regular) || 0) * 100) / 100;
          if (v > 0) cuenta.set(v, (cuenta.get(v) || 0) + 1); // los sin precio no compiten: reciben el elegido
        });
        const conCero = arr.some((p) => !(parseNumOrNull(p.precio_regular) > 0));
        if (cuenta.size > 1 || (cuenta.size === 1 && conCero)) {
          const opciones = [...cuenta].map(([precio, n]) => ({ precio, n })).sort((a, b) => b.n - a.n); // sort estable: empate = orden del catálogo
          res.push({ interno, nombre: arr[0].nombre || "", productos: arr, opciones });
        }
      });
      return res;
    }

    // =========================================================================
    // RESUMEN DEL CATÁLOGO, QUITAR VENCIDAS Y EXPORTAR A EXCEL (administrador)
    // =========================================================================
    function tieneOferta(p) {
      return Boolean(p.en_oferta) || parseNumOrNull(p.precio_oferta) > 0;
    }
    function resumenCatalogo(lista) {
      const r = { total: lista.length, vigentes: 0, futuras: 0, vencidas: 0, combos: 0, sinPrecio: 0, internos: new Set() };
      lista.forEach((p) => {
        if (p.es_combo) r.combos++;
        if (faltaPrecio(p)) r.sinPrecio++;
        if (p.codigo_interno) r.internos.add(String(p.codigo_interno).trim());
        if (!tieneOferta(p)) return;
        const e = offerStatus(p);
        if (e === "vigente") r.vigentes++;
        else if (e === "futura") r.futuras++;
        else r.vencidas++;
      });
      r.articulos = r.internos.size;
      return r;
    }
    /** Listas del resumen: se muestran en el panel de abajo y se baja la pantalla hasta ahí. */
    function verEnPanel(fn) {
      fn();
      const el = document.getElementById("extra-list");
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    /** Ofertas vigentes que terminan hoy (una por artículo). Las tildadas ya se retiraron. */
    function ofertasVencenHoy(lista, todas = false) {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      const ret = retiradosLeer();
      const vistos = new Set();
      const res = [];
      lista.forEach((p) => {
        if (!tieneOferta(p) || offerStatus(p) !== "vigente") return;
        const h = parseDateAR(p.hasta);
        if (!h || h.getTime() !== hoy0) return;
        const clave = String(p.codigo_interno || p.codigo_barras);
        if (vistos.has(clave)) return;
        vistos.add(clave);
        const retirado = Boolean(ret[clave]);
        if (retirado && !todas) return;
        res.push({ p, clave, retirado });
      });
      return res;
    }
    function mostrarVencenHoy() {
      const box = document.getElementById("extra-list");
      const l = ofertasVencenHoy(products, true);
      box.classList.remove("hidden");
      if (!l.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = "Hoy no vence ninguna oferta.";
        return;
      }
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `<p class="font-bold text-slate-900">Ofertas que vencen hoy</p><p id="hoy-cuenta" class="font-semibold text-slate-700"></p><div class="max-h-80 overflow-auto"><table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Listo</th><th class="pr-2">Cód. int.</th><th class="pr-2">Producto</th><th class="pr-2">Oferta</th></tr></thead><tbody>${l
        .map((x, k) => `<tr class="border-t border-slate-200"><td class="py-1.5 pr-2 align-top" data-label="Listo"><input type="checkbox" data-hoy="${k}" ${x.retirado ? "checked" : ""} aria-label="Ya la retiré" /></td><td class="py-1.5 pr-2 align-top" data-label="Cód. int.">${escapeHtml(String(x.p.codigo_interno || ""))}</td><td class="py-1.5 pr-2 align-top" data-label="Producto">${escapeHtml(x.p.nombre || "")}</td><td class="py-1.5 pr-2 align-top" data-label="Oferta">${escapeHtml(aMoneda(x.p.precio_oferta))}</td></tr>`)
        .join("")}</tbody></table></div>`;
      const cuenta = () => {
        document.getElementById("hoy-cuenta").textContent = `${l.filter((x) => !x.retirado).length} por retirar de ${l.length}`;
      };
      cuenta();
      box.querySelectorAll("[data-hoy]").forEach((c) =>
        c.addEventListener("change", () => {
          const x = l[Number(c.dataset.hoy)];
          x.retirado = c.checked;
          retiradoMarcar(x.clave, c.checked);
          cuenta();
          renderSummary();
        })
      );
    }
    /** Ofertas vigentes que terminan mañana (una por artículo). */
    const ofertasVencenManana = (lista, conProducto = false) => ofertasPorVencer(lista, 1, true).filter((x) => x.d === 1).map((x) => (conProducto ? x : x.fila));
    function mostrarVencenManana() {
      const l = ofertasVencenManana(products, true);
      mostrarLista("Ofertas que vencen mañana", ["Cód. int.", "Producto", "Oferta", "Hasta", "Termina"], l.map((x) => x.fila), nombreArchivoHoy("ofertas_vencen_manana"), "Mañana no vence ninguna oferta.", l.map((x) => x.p));
    }
    function filasUnicas(pred, fila) {
      const vistos = new Set();
      const res = [];
      products.forEach((p) => {
        if (!pred(p)) return;
        const k = String(p.codigo_interno || "").trim() || "b:" + p.codigo_barras;
        if (vistos.has(k)) return;
        vistos.add(k);
        res.push(fila(p));
      });
      return res;
    }
    const aMoneda = (v) => (parseNumOrNull(v) > 0 ? formatMoney(parseNumOrNull(v)) : "");
    function mostrarFuturas() {
      const l = filasUnicas((p) => tieneOferta(p) && offerStatus(p) === "futura", (p) => p);
      mostrarLista("Ofertas futuras (todavía no empezaron)", ["Cód. int.", "Producto", "Oferta", "Desde", "Hasta"], l.map((p) => [String(p.codigo_interno || ""), p.nombre || "", aMoneda(p.precio_oferta), p.desde || "", p.hasta || ""]), nombreArchivoHoy("ofertas_futuras"), "No hay ofertas futuras.", l);
    }
    function mostrarCombos() {
      const l = products.filter((p) => p.es_combo);
      mostrarLista("Combos", ["Cód. barras", "Combo", "Precio", "Hasta"], l.map((p) => [String(p.codigo_barras || ""), p.nombre || "", aMoneda(p.precio_oferta || p.precio_regular), p.hasta || ""]), nombreArchivoHoy("combos"), "No hay combos.", l);
    }
    function mostrarSinPrecio() {
      const l = products.filter(faltaPrecio);
      mostrarLista("Productos sin precio regular", ["Cód. int.", "Cód. barras", "Producto"], l.map((p) => [String(p.codigo_interno || ""), String(p.codigo_barras || ""), p.nombre || ""]), nombreArchivoHoy("sin_precio_regular"), "Todos los productos tienen precio regular (los que se venden por peso y los de uso interno no lo necesitan).", l);
    }
    /** Comparte un texto: con el menú de compartir del celular (WhatsApp, etc.) o, si no hay, abriendo WhatsApp. */
    function compartirTexto(texto) {
      try {
        if (navigator.share) {
          navigator.share({ text: texto }).catch(() => {});
          return "menu";
        }
      } catch {}
      window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank");
      return "whatsapp";
    }
    /** Texto para compartir un producto: nombre, precio y oferta. */
    function textoProducto(p) {
      const s = getPriceSummary(withSiblingOffer(p));
      const l = [p.nombre || ""];
      if (s.kind === "regular") l.push("Precio: " + formatMoney(s.price));
      else {
        l.push("OFERTA: " + formatMoney(s.price) + (s.label && !/^oferta$/i.test(s.label) ? " (" + s.label + ")" : ""));
        if (s.regular > s.price) l.push("Precio regular: " + formatMoney(s.regular));
        if (s.vence) l.push(s.vence);
      }
      return l.join("\n");
    }
    /** Texto con las ofertas vigentes, agrupadas por sector (o de un solo sector). */
    function textoOfertasDelDia(sector) {
      const l = filtrarVigentes(ofertasVigentes(products), sector, false, "nombre");
      if (!l.length) return "";
      const hoy = new Date();
      const fecha = String(hoy.getDate()).padStart(2, "0") + "/" + String(hoy.getMonth() + 1).padStart(2, "0") + "/" + hoy.getFullYear();
      const grupos = new Map();
      l.forEach((o) => {
        if (!grupos.has(o.sector)) grupos.set(o.sector, []);
        grupos.get(o.sector).push(o);
      });
      const partes = ["*Ofertas vigentes al " + fecha + "*"];
      [...grupos.keys()].sort().forEach((sec) => {
        partes.push("", "*" + sec + "*");
        grupos.get(sec).forEach((o) => partes.push("• " + o.p.nombre + ": " + formatMoney(o.s.price) + (o.s.regular > o.s.price ? " (antes " + formatMoney(o.s.regular) + ")" : "") + (o.s.pill ? " " + o.s.pill : "")));
      });
      return partes.join("\n");
    }
    function mostrarCompartirOfertas() {
      const box = document.getElementById("extra-list");
      box.classList.remove("hidden");
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      const sectores = [...new Set(ofertasVigentes(products).map((o) => o.sector))].sort();
      if (!sectores.length) {
        box.textContent = "No hay ofertas vigentes para compartir.";
        return;
      }
      box.innerHTML = `
        <p class="font-bold text-slate-900">Ofertas del día para compartir</p>
        <select id="comp-sector" class="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white"><option value="">Todos los sectores</option>${sectores.map((x) => `<option>${escapeHtml(x)}</option>`).join("")}</select>
        <textarea id="comp-texto" readonly rows="10" class="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"></textarea>
        <div class="flex flex-wrap items-center gap-2">
          <button id="comp-compartir" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">📤 Compartir</button>
          <button id="comp-copiar" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer">Copiar texto</button>
          <span id="comp-nota" class="font-semibold text-slate-600"></span>
        </div>`;
      const ta = document.getElementById("comp-texto");
      const nota = document.getElementById("comp-nota");
      const armar = () => {
        ta.value = textoOfertasDelDia(document.getElementById("comp-sector").value);
        const n = ta.value.split("\n").filter((x) => x.startsWith("• ")).length;
        nota.textContent = n + (n === 1 ? " oferta" : " ofertas");
      };
      armar();
      document.getElementById("comp-sector").addEventListener("change", armar);
      document.getElementById("comp-compartir").addEventListener("click", () => {
        // Un texto muy largo no entra en un link de WhatsApp: se copia para pegarlo
        if (!navigator.share && ta.value.length > 3500) {
          copiarTexto(ta.value, nota);
          nota.textContent = "El texto es largo: se copió. Pegalo en WhatsApp, o elegí un sector.";
          return;
        }
        compartirTexto(ta.value);
      });
      document.getElementById("comp-copiar").addEventListener("click", () => copiarTexto(ta.value, nota));
    }
    function copiarTexto(texto, nota) {
      const ok = () => (nota.textContent = "✓ Copiado. Pegalo en WhatsApp.");
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(texto).then(ok, () => (nota.textContent = "No se pudo copiar: mantené apretado el texto y copiá."));
          return;
        }
      } catch {}
      nota.textContent = "No se pudo copiar: mantené apretado el texto y copiá.";
    }
    /** Agrega a la lista de #extra-list un botón por fila para abrir el producto en el formulario. */
    /** Borra un producto del catálogo de este dispositivo, después de confirmar. Devuelve true si lo borró. */
    function borrarProductoConfirmando(p) {
      if (!window.confirm(`¿Borrar "${p.nombre}" (código ${p.codigo_barras}) del catálogo? Después hay que publicar para que se borre en los demás celulares.`)) return false;
      const i = products.indexOf(p);
      if (i < 0) return false;
      products.splice(i, 1);
      saveProducts(products);
      renderCatalogTable();
      renderQuickSamples();
      refreshPublishUI();
      return true;
    }
    function agregarBotonesEditar(lista, rehacer) {
      const box = document.getElementById("extra-list");
      const head = box.querySelector("thead tr");
      if (!head) return;
      head.insertAdjacentHTML("beforeend", "<th></th>");
      box.querySelectorAll("tbody tr").forEach((tr, i) => {
        const td = document.createElement("td");
        td.className = "py-1.5 align-top";
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("data-editar", "");
        b.className = "px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-slate-300 text-blue-700 hover:bg-blue-50 cursor-pointer";
        b.textContent = "✎ Editar";
        b.addEventListener("click", () => startEditProduct(lista[i]));
        td.appendChild(b);
        if (rehacer) {
          const del = document.createElement("button");
          del.type = "button";
          del.setAttribute("data-borrar", "");
          del.className = "ml-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 cursor-pointer";
          del.textContent = "🗑 Borrar";
          del.addEventListener("click", () => {
            if (borrarProductoConfirmando(lista[i])) rehacer();
          });
          td.appendChild(del);
        }
        tr.appendChild(td);
      });
    }
    function productosSinInterno() {
      return products.filter((p) => !p.es_combo && !String(p.codigo_interno ?? "").trim());
    }
    function mostrarSinInterno() {
      const l = productosSinInterno();
      mostrarLista("Productos sin código interno: no se actualizan con el archivo de precios del día", ["Cód. barras", "Producto", "Precio", "Origen"], l.map((p) => [String(p.codigo_barras || ""), p.nombre || "", aMoneda(p.precio_regular), p.origen === "manual" ? "Cargado a mano" : p.origen || ""]), nombreArchivoHoy("sin_codigo_interno"), "Todos los productos tienen código interno.");
      agregarBotonesEditar(l, mostrarSinInterno);
    }
    /** Grupos de productos con el mismo nombre y distinto código interno (o uno sin código): casi siempre el mismo artículo cargado dos veces. */
    function posiblesDuplicados() {
      const grupos = new Map();
      products.forEach((p) => {
        if (p.es_combo) return;
        const k = normalizeText(p.nombre || "").replace(/\s+/g, " ").trim();
        if (!k) return;
        if (!grupos.has(k)) grupos.set(k, []);
        grupos.get(k).push(p);
      });
      return [...grupos.values()].filter((g) => new Set(g.map((p) => String(p.codigo_interno ?? "").trim() || "(sin)")).size > 1).sort((a, b) => String(a[0].nombre).localeCompare(String(b[0].nombre)));
    }
    function mostrarDuplicados() {
      const g = posiblesDuplicados();
      const l = g.flat();
      mostrarLista(`Posibles duplicados: ${g.length} artículos con el mismo nombre y distinto código interno`, ["Producto", "Cód. int.", "Cód. barras", "Precio", "Origen"], l.map((p) => [p.nombre || "", String(p.codigo_interno || "(sin código)"), String(p.codigo_barras || ""), aMoneda(p.precio_regular), p.origen === "manual" ? "Cargado a mano" : p.origen || ""]), nombreArchivoHoy("posibles_duplicados"), "No hay productos con el mismo nombre y distinto código interno.");
      agregarBotonesEditar(l, mostrarDuplicados);
    }
    function mostrarVencidasLista() {
      const l = listaVencidas(products);
      mostrarLista(`${l.length} artículos con la oferta vencida`, ["Cód. int.", "Producto", "Oferta", "Venció"], l.map((o) => [o.interno, o.nombre, (o.oferta ? formatMoney(o.oferta) : "") + (o.llevando ? " (" + o.llevando + ")" : ""), o.hasta]), nombreArchivoHoy("ofertas_vencidas"), "No hay ofertas vencidas.");
    }
    function mostrarPorVencer() {
      const l = ofertasPorVencer(products, 7, true);
      mostrarLista("Ofertas que terminan en los próximos 7 días", ["Cód. int.", "Producto", "Oferta", "Hasta", "Termina"], l.map((x) => x.fila), nombreArchivoHoy("ofertas_por_vencer"), "No hay ofertas que terminen en los próximos 7 días.", l.map((x) => x.p));
    }
    /** Pone la oferta al mismo precio que el regular (queda como precio destacado), en todos los códigos de barras del artículo. Devuelve cuántos cambió. */
    function igualarOfertaAlRegular(p) {
      const i = String(p.codigo_interno || "").trim();
      const objetivos = i ? products.filter((x) => String(x.codigo_interno || "").trim() === i) : [p];
      let n = 0;
      objetivos.forEach((x) => {
        const reg = parseNumOrNull(x.precio_regular);
        const of = parseNumOrNull(x.precio_oferta);
        if (!tieneOferta(x) || !(reg > 0) || !(of > reg)) return;
        x.precio_oferta = reg;
        x.ahorro_cu = null;
        x.dtos_cu = "";
        n++;
      });
      return n;
    }
    function guardarIgualadas(copia, n, etiqueta) {
      if (!n) return;
      saveProducts(products);
      confirmarRespaldo(copia, etiqueta);
      renderCatalogTable();
      renderQuickSamples();
      refreshPublishUI();
      renderSummary();
    }
    function mostrarRaras() {
      const l = ofertasRaras(products, true);
      mostrarLista("Ofertas con precio mayor al regular", ["Cód. int.", "Producto", "Regular", "Oferta", "Problema", "Hasta"], l.map((x) => x.fila), nombreArchivoHoy("ofertas_raras"), "No hay ofertas con el precio mayor al regular. (Las que tienen el mismo precio son precios destacados y se muestran como vienen en el Excel.)", l.map((x) => x.p));
      if (!l.length) return;
      const box = document.getElementById("extra-list");
      // Un botón por producto: la oferta pasa a costar lo mismo que el regular
      box.querySelectorAll("tbody tr").forEach((tr, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("data-igualar", "");
        b.className = "ml-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-emerald-300 text-emerald-700 hover:bg-emerald-50 cursor-pointer";
        b.textContent = "= Poner precio regular";
        b.addEventListener("click", () => {
          const p = l[k].p;
          const copia = tomarRespaldo();
          guardarIgualadas(copia, igualarOfertaAlRegular(p), "igualar la oferta de " + p.nombre + " al regular");
          mostrarRaras();
          avisarIgualadas(1);
        });
        tr.lastElementChild.appendChild(b);
      });
      box.firstElementChild.insertAdjacentHTML("afterend", '<div class="flex flex-wrap items-center gap-2"><button id="raras-igualar-todas" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">= Poner el precio regular en todas</button><span id="raras-nota" class="font-semibold text-slate-700"></span></div>');
      document.getElementById("raras-igualar-todas").addEventListener("click", () => {
        if (!window.confirm(`Las ${l.length} ofertas van a quedar al mismo precio que el regular (como precio destacado). ¿Seguir? (Después se puede deshacer.)`)) return;
        const copia = tomarRespaldo();
        let n = 0;
        l.forEach((x) => (n += igualarOfertaAlRegular(x.p)));
        guardarIgualadas(copia, n, "igualar las ofertas raras al regular");
        mostrarRaras();
        avisarIgualadas(l.length);
      });
    }
    function avisarIgualadas(n) {
      const box = document.getElementById("extra-list");
      box.insertAdjacentHTML("afterbegin", `<p id="raras-hecho" class="font-bold text-emerald-700">✓ ${n === 1 ? "La oferta quedó" : n + " ofertas quedaron"} al mismo precio que el regular. Publicá el catálogo para que llegue a los demás celulares.</p>`);
    }
