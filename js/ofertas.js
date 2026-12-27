// Cargar solo las ofertas.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // CARGAR SOLO LAS OFERTAS (4 hojas)
    // =========================================================================
    const offersFileInput = document.getElementById("offers-file-input");
    const offersClearOld = document.getElementById("offers-clear-old");
    const offersFeedback = document.getElementById("offers-feedback");

    /**
     * Revisa las filas de ofertas de un Excel y devuelve avisos (texto HTML) sobre errores probables.
     * Solo avisa: no cambia ni descarta nada.
     */
    function checkOfferRows(rows) {
      const grupos = {
        masCara: { txt: "con la oferta más cara que el precio regular", items: [] },
        sinPrecio: { txt: "marcadas como oferta pero sin precio de oferta", items: [] },
        fechaMala: { txt: "con una fecha que no se entiende (Desde/Hasta)", items: [] },
        fechasAlReves: { txt: "donde la fecha Hasta es anterior a la fecha Desde", items: [] },
        descuentoGrande: { txt: "con más de 60 % de descuento (revisá que no sea un error de tipeo)", items: [] }
      };
      rows.forEach((r) => {
        const nombre = String(r.nombre || r.codigo_barras || "").trim();
        const reg = parseNumOrNull(r.precio_regular);
        const of = parseNumOrNull(r.precio_oferta);
        if (of !== null && of > 0 && reg !== null && reg > 0) {
          if (of > reg) grupos.masCara.items.push(nombre);
          else if ((reg - of) / reg > 0.6) grupos.descuentoGrande.items.push(nombre);
        }
        if (r.en_oferta && !(of !== null && of > 0)) grupos.sinPrecio.items.push(nombre);
        const d = r.desde ? parseDateAR(r.desde) : null;
        const h = r.hasta ? parseDateAR(r.hasta) : null;
        if ((r.desde && !d) || (r.hasta && !h)) grupos.fechaMala.items.push(nombre);
        else if (d && h && h.getTime() < d.getTime()) grupos.fechasAlReves.items.push(nombre);
      });
      return Object.values(grupos)
        .filter((g) => g.items.length)
        .map((g) => `<strong>${g.items.length}</strong> filas ${g.txt}: ${escapeHtml(g.items.slice(0, 3).join("; "))}${g.items.length > 3 ? "…" : ""}`);
    }

    /** Arma el bloque de avisos para mostrar en el resumen (vacío si no hay avisos). */
    function avisosHtml(lista, extra) {
      if (!lista.length) return "";
      return `<div class="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-amber-900">
        <p class="font-bold">⚠ Revisá estos puntos del archivo:</p>
        <ul class="list-disc pl-5 mt-1">${lista.map((l) => `<li>${l}</li>`).join("")}</ul>
        ${extra || ""}
      </div>`;
    }

    /**
     * Aplica las ofertas del archivo al catálogo (modifica `products`): cambian los campos de oferta y,
     * si el archivo trae otro precio regular, también el precio regular (en todos los códigos del artículo).
     * El nombre y el resto de los datos no se tocan.
     */
    function applyOffersOnly(rows, clearOthers) {
      // Una sola oferta por producto aunque esté en varias hojas (gana la vigente y la más barata)
      const porCodigo = new Map();
      rows.forEach((it) => {
        const k = productKey(it);
        porCodigo.set(k, porCodigo.has(k) ? mergeProducts(porCodigo.get(k), it) : it);
      });

      const stats = { actualizados: 0, sinCambios: 0, nuevos: 0, quitadas: 0, otrosCodigos: 0, total: porCodigo.size, cambios: [] };
      const articulosConCambio = new Set();
      const tocados = new Set();
      const hits = [];

      porCodigo.forEach((item) => {
        const candidatos = [...codeCandidates(item.codigo_barras), item.codigo_interno].filter(Boolean);
        const hit = findProduct(candidatos, false);

        if (!hit) {
          const nuevo = {
            ...PRODUCT_SHAPE,
            ...item,
            nombre: item.nombre || `${item.es_combo ? "Combo" : "Artículo"} ${item.codigo_barras}`
          };
          products.unshift(nuevo);
          tocados.add(nuevo);
          stats.nuevos++;
          return;
        }

        hits.push({ item, p: hit.product });
      });

      const aplicar = (p, item) => {
        tocados.add(p);
        const antes = compactProduct(p);
        OFFER_FIELDS.forEach((f) => {
          p[f] = item[f];
        });
        p.es_combo = Boolean(p.es_combo || item.es_combo);
        if (!p.sector && item.sector) p.sector = item.sector;
        if (!p.codigo_interno && item.codigo_interno) p.codigo_interno = item.codigo_interno;
        const regArchivo = Math.round((Number(item.precio_regular) || 0) * 100) / 100;
        const regAntes = Number(p.precio_regular) || 0;
        if (regArchivo > 0 && Math.abs(regArchivo - regAntes) >= 0.01) {
          // Un cambio por artículo (aunque tenga varios códigos de barras), para el historial y los cambios del turno
          const art = internoDe(p.codigo_interno) || "b:" + p.codigo_barras;
          if (regAntes > 0 && !articulosConCambio.has(art)) {
            articulosConCambio.add(art);
            stats.cambios.push({ nombre: p.nombre, interno: p.codigo_interno, barras: p.codigo_barras, sector: p.sector || "", antes: regAntes, despues: regArchivo });
          }
          p.precio_regular = regArchivo;
        }
        if (sameProduct(antes, p)) stats.sinCambios++;
        else stats.actualizados++;
      };
      // La oferta va por código interno: los otros códigos de barras del artículo que no vienen en el archivo
      // reciben la misma oferta (si varias filas son del mismo artículo, gana la vigente y la más barata).
      const porArticulo = new Map();
      hits.forEach(({ item, p }) => {
        if (p.es_combo || item.es_combo) return;
        const i = internoDe(p.codigo_interno || item.codigo_interno);
        if (i) porArticulo.set(i, porArticulo.has(i) ? mergeProducts(porArticulo.get(i), item) : item);
      });
      hits.forEach(({ item, p }) => aplicar(p, item));
      products.forEach((p) => {
        if (tocados.has(p) || p.es_combo) return;
        const item = porArticulo.get(internoDe(p.codigo_interno));
        if (!item) return;
        aplicar(p, item);
        stats.otrosCodigos++;
      });

      if (clearOthers) {
        products.forEach((p) => {
          if (tocados.has(p)) return;
          const tieneOferta =
            p.en_oferta || p.precio_oferta !== null || p.ahorro_cu !== null || p.dtos_cu || p.llevando || p.concepto || p.desde || p.hasta;
          if (!tieneOferta) return;
          p.en_oferta = false;
          p.precio_oferta = null;
          p.ahorro_cu = null;
          p.dtos_cu = "";
          p.llevando = "";
          p.concepto = "";
          p.desde = "";
          p.hasta = "";
          stats.quitadas++;
        });
      }
      return stats;
    }

    offersFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!(await cargarXLSX())) {
        offersFeedback.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const workbook = window.XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
          const hoja = (nombre, i) => findSheetByNameOrIndex(workbook, nombre, i);
          const leer13 = (sheet, etiqueta) =>
            sheetToMatrix(sheet)
              .map((r) => parse13ColRow(r, etiqueta))
              .filter(Boolean);

          const rowsMensual = leer13(hoja("mensual", 0), "mensual");
          const rowsDestacado = leer13(hoja("destacado", 1), "destacado");
          const rowsCombo = sheetToMatrix(hoja("combo", 2))
            .map((r) => parseCombo10ColRow(r, "combo"))
            .filter(Boolean);
          const rowsPdp = leer13(hoja("pdp", 3), "pdp");
          const todas = [...rowsMensual, ...rowsDestacado, ...rowsCombo, ...rowsPdp];

          if (!todas.length) {
            offersFeedback.textContent = "No se encontraron ofertas en las hojas del archivo (mensual, destacado, combo y pdp).";
            return;
          }

          const copiaOfertas = tomarRespaldo();
          const stats = applyOffersOnly(todas, offersClearOld.checked);
          const huboCambios = stats.nuevos + stats.actualizados + stats.quitadas > 0;
          if (huboCambios) confirmarRespaldo(copiaOfertas, "cargar las ofertas");
          if (huboCambios) juntarCodigosRepetidos(products); // el mismo producto con el código de 12 y de 13 dígitos
          if (stats.cambios.length) {
            registrarHistorialPrecios(stats.cambios);
            registrarCambiosTurno(stats.cambios, file.name);
          }
          const guardado = huboCambios ? saveProducts(products) : true;
          renderCatalogTable();
          renderQuickSamples();

          const vencidas = todas.filter((r) => offerStatus(r) === "vencida").length;
          const avisos = checkOfferRows(todas);
          offersFeedback.innerHTML = `
            <strong>Ofertas cargadas (${escapeHtml(file.name)}):</strong><br/>
            • <strong>mensual:</strong> ${rowsMensual.length} ·
            <strong>destacado:</strong> ${rowsDestacado.length} ·
            <strong>combo:</strong> ${rowsCombo.length} ·
            <strong>pdp:</strong> ${rowsPdp.length} filas<br/>
            • <strong>${stats.actualizados}</strong> productos con la oferta actualizada ·
            <strong>${stats.sinCambios}</strong> sin cambios${stats.nuevos ? ` · <strong>${stats.nuevos}</strong> productos nuevos` : ""}${
              stats.quitadas ? ` · <strong>${stats.quitadas}</strong> ofertas anteriores quitadas` : ""
            }
            ${
              stats.cambios.length
                ? `<br/>• <strong>${stats.cambios.length}</strong> artículos con el precio regular actualizado (venía distinto en el archivo): ${escapeHtml(
                    stats.cambios
                      .slice(0, 3)
                      .map((c) => `${c.nombre} ${formatMoney(c.antes)} → ${formatMoney(c.despues)}`)
                      .join("; ")
                  )}${stats.cambios.length > 3 ? "…" : ""}. Están en "Cambios de precio del turno".`
                : ""
            }
            ${stats.otrosCodigos ? `<br/>• <strong>${stats.otrosCodigos}</strong> códigos de barras más recibieron la oferta de su artículo (mismo código interno)` : ""}
            ${vencidas ? `<br/><span class="font-bold text-amber-700">⚠ ${vencidas} filas del archivo ya tienen la oferta vencida (según su fecha "Hasta").</span>` : ""}
            ${guardado ? "" : '<br/><strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo (sin espacio). Funciona ahora, pero se perderá al recargar.</strong>'}
            ${fechasArregladasHtml(todas)}
            ${avisosHtml(avisos, "<p class='mt-1'>No se publicó automáticamente. Si el archivo está bien, publicá con el botón <strong>Publicar catálogo</strong>.</p>")}
          `;
          if (!avisos.length) autoPublish(offersFeedback);
        } catch (err) {
          console.error("Error leyendo el Excel de ofertas:", err);
          offersFeedback.textContent = "Error al leer el archivo. Verificá que tenga las hojas mensual, destacado, combo y pdp.";
        } finally {
          offersFileInput.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    });

    btnClearOffers.addEventListener("click", () => {
      confirmarRespaldo(tomarRespaldo(), "limpiar las ofertas");
      products = products.map((p) => ({
        ...p,
        en_oferta: false,
        precio_oferta: null,
        ahorro_cu: null,
        dtos_cu: "",
        llevando: "",
        concepto: p.es_combo ? "COMBO" : ""
      }));
      saveProducts(products);
      renderCatalogTable();
      importFeedback.textContent = "Se limpiaron las ofertas vigentes de todos los productos.";
    });

    btnDownloadTemplate.addEventListener("click", async () => {
      if (!(await cargarXLSX())) {
        importFeedback.textContent = "No se pudo generar la plantilla sin SheetJS.";
        return;
      }

      try {
        const wb = window.XLSX.utils.book_new();

        const mensualData = [
          [
            "Código interno",
            "Código proveedor",
            "Código de barras",
            "Artículo",
            "Precio regular",
            "Precio con oferta",
            "Ahorro CU",
            "Dtos. CU",
            "Llevando",
            "Concepto",
            "Desde",
            "Hasta",
            "Sector"
          ],
          ["1001", "P-01", "1234567", "Aceite Girasol 900ml", 2200, 1850, 350, "16%", "", "Promo Mes", "01/12/2026", "31/12/2026", "Almacén"]
        ];

        const destacadoData = [
          [
            "Código Interno",
            "Código Proveedor",
            "Código de Barras",
            "Artículo",
            "PVP CU",
            "Oferta CU",
            "Ahorro CU",
            "Dtos. CU",
            "Llevando",
            "Concepto",
            "Desde",
            "Hasta",
            "Sector"
          ],
          ["1002", "P-02", "779089500099", "Gaseosa Cola 2.25L", 3100, "", "", "", "", "", "", "", "Bebidas"]
        ];

        const comboData = [
          [
            "Código Interno",
            "Código Proveedor",
            "Código Proveedor",
            "Código de Barras",
            "Artículo",
            "PVP CU",
            "Oferta CU",
            "Ahorro CU",
            "Desde",
            "HASTA"
          ],
          ["C-50", "P-10", "P-11", "200123456789", "Combo Desayuno", 4500, 3800, 700, "01/12/2026", "20/12/2026"]
        ];

        const pdpData = [
          [
            "Código Interno",
            "Código Proveedor",
            "Código de Barras",
            "Artículo",
            "PVP CU",
            "Oferta CU",
            "Ahorro CU",
            "Dtos. CU",
            "Llevando",
            "Concepto",
            "Desde",
            "Hasta",
            "Sector"
          ],
          ["1004", "P-04", "779123400551", "Galletitas Surtidas 400g", 1650, 1320, 330, "20%", "3", "Llevá 3", "01/12/2026", "15/12/2026", "Almacén"]
        ];

        const productosData = [
          ["Código interno", "Código de barras", "Descripción", "Precio"],
          ["2001", "779000000011", "Fideos Spaghetti 500g", 1450],
          ["2002", "779000000028", "Arroz Largo Fino 1kg", 1900]
        ];

        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(mensualData), "mensual");
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(destacadoData), "destacado");
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(comboData), "combo");
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(pdpData), "pdp");
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(productosData), "productos");

        window.XLSX.writeFile(wb, "plantilla_5_hojas_verificador.xlsx");
        importFeedback.textContent = "Plantilla plantilla_5_hojas_verificador.xlsx descargada con las 5 hojas.";
      } catch (err) {
        console.error("Error generando plantilla Excel:", err);
        importFeedback.textContent = "No se pudo descargar la plantilla Excel.";
      }
    });

    btnResetDemo.addEventListener("click", () => {
      confirmarRespaldo(tomarRespaldo(), "restaurar los productos de ejemplo");
      products = DEFAULT_PRODUCTS.map((p) => ({ ...p }));
      saveProducts(products);
      renderCatalogTable();
      renderQuickSamples();
      resetProductForm();
      importFeedback.textContent = "Se restauraron los productos de ejemplo.";
    });
