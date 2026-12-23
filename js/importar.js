// Alta y edición manual, importación de Excel de varias hojas.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // ALTA / EDICIÓN MANUAL E IMPORTACIÓN MULTI-HOJA (4 HOJAS)
    // =========================================================================
    // Código del producto que se está editando (para poder cambiarle el código sin duplicarlo)
    let editingCode = null;

    /**
     * Arma el producto a guardar desde el formulario.
     * Si ya existe, se conservan todos los datos que el formulario no muestra
     * (código interno, sector, fechas, descuento, llevando, origen...) y solo se cambian los campos editados.
     */
    function buildProductFromForm(existing, f) {
      if (!existing) {
        return {
          ...PRODUCT_SHAPE,
          codigo_barras: f.codigo,
          codigo_interno: f.interno || "",
          nombre: f.nombre,
          precio_regular: f.precioRegular,
          en_oferta: f.enOferta,
          precio_oferta: f.precioOferta,
          concepto: f.concepto,
          origen: "manual"
        };
      }

      const merged = {
        ...PRODUCT_SHAPE,
        ...existing,
        codigo_barras: f.codigo,
        codigo_interno: f.interno || "",
        nombre: f.nombre,
        precio_regular: f.precioRegular,
        en_oferta: f.enOferta,
        precio_oferta: f.precioOferta,
        concepto: f.concepto
      };

      const preciosCambiaron =
        (Number(existing.precio_regular) || 0) !== f.precioRegular || parseNumOrNull(existing.precio_oferta) !== f.precioOferta;

      if (!f.enOferta) {
        // Se sacó la oferta: no deben quedar restos que sigan mostrándola
        merged.concepto = "";
        merged.ahorro_cu = null;
        merged.dtos_cu = "";
        merged.llevando = "";
        merged.desde = "";
        merged.hasta = "";
      } else if (preciosCambiaron) {
        // El ahorro y el descuento que venían del Excel ya no corresponden a los precios nuevos
        if (f.precioOferta > 0 && f.precioRegular > f.precioOferta) {
          merged.ahorro_cu = Math.round((f.precioRegular - f.precioOferta) * 100) / 100;
          merged.dtos_cu = `${Math.round(((f.precioRegular - f.precioOferta) / f.precioRegular) * 100)}%`;
        } else {
          merged.ahorro_cu = null;
          merged.dtos_cu = "";
        }
      }
      return merged;
    }

    productForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const codigo = document.getElementById("p-code").value.trim();
      const nombre = document.getElementById("p-name").value.trim();
      const interno = document.getElementById("p-interno").value.trim();
      const precioRegular = parseNumOrNull(document.getElementById("p-price").value) ?? 0;
      const precioOferta = parseNumOrNull(document.getElementById("p-offer-price").value);
      const concepto = document.getElementById("p-offer-label").value.trim();
      const enOferta = document.getElementById("p-offer-active").checked || (precioOferta !== null && precioOferta > 0);

      if (!codigo || !nombre) return;

      const mismoCodigo = (p, c) => String(p.codigo_barras).trim() === c;
      const idx = products.findIndex((p) => mismoCodigo(p, editingCode ?? codigo));

      // Si al editar se cambió el código por uno que ya usa otro producto, no se guarda
      if (editingCode !== null && codigo !== editingCode && products.some((p) => mismoCodigo(p, codigo))) {
        importFeedback.textContent = `No se guardó: el código ${codigo} ya pertenece a otro producto.`;
        return;
      }

      const entry = buildProductFromForm(idx >= 0 ? products[idx] : null, {
        codigo,
        nombre,
        interno,
        precioRegular,
        precioOferta,
        concepto,
        enOferta
      });

      if (idx >= 0) products[idx] = entry;
      else products.unshift(entry);

      const guardado = saveProducts(products);
      renderCatalogTable();
      renderQuickSamples();
      resetProductForm();
      importFeedback.textContent = guardado
        ? `Producto "${nombre}" ${idx >= 0 ? "actualizado" : "agregado"} correctamente.`
        : "No se pudo guardar en este dispositivo (sin espacio). El cambio se perderá al recargar.";
    });

    function findSheetByNameOrIndex(workbook, targetName, fallbackIndex) {
      const normalizedTarget = targetName.trim().toLowerCase();
      const byName = workbook.SheetNames.find((name) => String(name).trim().toLowerCase() === normalizedTarget);
      if (byName) return workbook.Sheets[byName];
      const fallbackName = workbook.SheetNames[fallbackIndex];
      return fallbackName ? workbook.Sheets[fallbackName] : null;
    }

    function sheetToMatrix(sheet) {
      if (!sheet || typeof window.XLSX === "undefined") return [];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
      if (!rows.length) return [];

      const firstRow = rows[0].map((c) => String(c).trim().toLowerCase());
      const looksLikeHeader = firstRow.some((cell) =>
        ["código", "codigo", "barras", "artículo", "articulo", "pvp", "precio", "oferta", "concepto", "sector"].some((k) =>
          cell.includes(k)
        )
      );
      return looksLikeHeader ? rows.slice(1) : rows;
    }

    function parse13ColRow(row, sheetLabel) {
      // 0: Código interno, 1: Código proveedor, 2: Código de barras, 3: Artículo,
      // 4: Precio regular / PVP CU, 5: Precio con oferta / Oferta CU,
      // 6: Ahorro CU, 7: Dtos. CU, 8: Llevando, 9: Concepto, 10: Desde, 11: Hasta, 12: Sector
      const codInterno = String(row[0] ?? "").trim();
      const codProv = String(row[1] ?? "").trim();
      const codBarrasRaw = String(row[2] ?? "").trim();
      const nombre = String(row[3] ?? "").trim();
      const precioRegular = parseNumOrNull(row[4]);
      const precioOferta = parseNumOrNull(row[5]);
      const ahorroCu = parseNumOrNull(row[6]);
      const dtosCu = formatPercentCell(row[7]);
      const llevando = String(row[8] ?? "").trim();
      const concepto = String(row[9] ?? "").trim();
      const { desde, hasta, ...fechas } = arreglarFechasOferta(row[10], row[11]);
      const sector = String(row[12] ?? "").trim();

      const keyCode = codBarrasRaw || codInterno;
      if (!keyCode && !nombre) return null;

      const enOferta = Boolean(
        (precioOferta !== null && precioOferta > 0 && (precioRegular === null || precioOferta !== precioRegular)) ||
          concepto ||
          llevando ||
          dtosCu ||
          (ahorroCu !== null && ahorroCu > 0)
      );

      return anotarFechasArregladas({
        codigo_interno: codInterno,
        codigo_proveedor: codProv,
        codigo_barras: keyCode || nombre,
        nombre,
        precio_regular: precioRegular ?? 0,
        en_oferta: enOferta,
        precio_oferta: precioOferta,
        ahorro_cu: ahorroCu,
        dtos_cu: dtosCu,
        llevando,
        concepto,
        desde,
        hasta,
        sector,
        origen: sheetLabel,
        es_combo: false
      }, fechas);
    }

    function parseProductosRow(row, sheetLabel) {
      // 0: Código interno, 1: Código de barras, 2: Descripción, 3: Precio
      const codInterno = String(row[0] ?? "").trim();
      const codBarrasRaw = String(row[1] ?? "").trim();
      const nombre = String(row[2] ?? "").trim();
      const precio = parseNumOrNull(row[3]);

      const keyCode = codBarrasRaw || codInterno;
      if (!keyCode) return null;

      return {
        codigo_interno: codInterno,
        codigo_proveedor: "",
        codigo_barras: keyCode,
        nombre,
        precio_regular: precio ?? 0,
        en_oferta: false,
        precio_oferta: null,
        ahorro_cu: null,
        dtos_cu: "",
        llevando: "",
        concepto: "",
        desde: "",
        hasta: "",
        sector: "",
        origen: sheetLabel,
        es_combo: false
      };
    }

    function parseCombo10ColRow(row, sheetLabel) {
      // 0: Código Interno, 1: Código Proveedor, 2: Código Proveedor, 3: Código de Barras,
      // 4: Artículo, 5: PVP CU, 6: Oferta CU, 7: Ahorro CU, 8: Desde, 9: HASTA
      const codInterno = String(row[0] ?? "").trim();
      const codProv1 = String(row[1] ?? "").trim();
      const codProv2 = String(row[2] ?? "").trim();
      const codBarrasRaw = String(row[3] ?? "").trim();
      const nombre = String(row[4] ?? "").trim();
      const pvpCu = parseNumOrNull(row[5]);
      const ofertaCu = parseNumOrNull(row[6]);
      const ahorroCu = parseNumOrNull(row[7]);
      const { desde, hasta, ...fechas } = arreglarFechasOferta(row[8], row[9]);

      const keyCode = codBarrasRaw || codInterno;
      if (!keyCode && !nombre) return null;

      const hasOffer =
        (ofertaCu !== null && ofertaCu > 0 && (pvpCu === null || ofertaCu !== pvpCu)) ||
        (ahorroCu !== null && ahorroCu > 0);

      return anotarFechasArregladas({
        codigo_interno: codInterno,
        codigo_proveedor: [codProv1, codProv2].filter(Boolean).join(" / "),
        codigo_barras: keyCode || nombre,
        nombre,
        precio_regular: pvpCu ?? 0,
        en_oferta: true,
        precio_oferta: ofertaCu !== null && ofertaCu > 0 ? ofertaCu : hasOffer ? ofertaCu : null,
        ahorro_cu: ahorroCu,
        dtos_cu: "",
        llevando: "",
        concepto: "COMBO",
        desde,
        hasta,
        sector: "Combos",
        origen: sheetLabel,
        es_combo: true
      }, fechas);
    }

    // Campos que describen la oferta: viajan siempre juntos desde UNA sola hoja
    // para no mezclar, por ejemplo, el precio de una hoja con las fechas de otra.
    const OFFER_FIELDS = ["en_oferta", "precio_oferta", "ahorro_cu", "dtos_cu", "llevando", "concepto", "desde", "hasta"];

    // Prioridad de una oferta: 0 sin oferta, 1 vencida, 2 futura, 3 vigente.
    function offerRank(p) {
      if (!p.en_oferta) return 0;
      const estado = offerStatus(p);
      return estado === "vencida" ? 1 : estado === "futura" ? 2 : 3;
    }

    function pickOffer(a, b) {
      const ra = offerRank(a);
      const rb = offerRank(b);
      if (ra !== rb) return ra > rb ? a : b;
      const pa = parseNumOrNull(a.precio_oferta);
      const pb = parseNumOrNull(b.precio_oferta);
      // Con ambas vigentes gana la más barata para el cliente; si no hay precio, la de la hoja más nueva
      if (ra === 3 && pa > 0 && pb > 0 && pa !== pb) return pa < pb ? a : b;
      return b;
    }

    /** Une dos filas del mismo producto sin pisar datos reales con celdas vacías. */
    function mergeProducts(prev, item) {
      const winner = pickOffer(prev, item);
      const merged = {
        ...prev,
        nombre: item.nombre || prev.nombre,
        codigo_interno: item.codigo_interno || prev.codigo_interno,
        codigo_proveedor: item.codigo_proveedor || prev.codigo_proveedor,
        sector: item.sector || prev.sector,
        precio_regular: item.precio_regular > 0 ? item.precio_regular : prev.precio_regular,
        es_combo: prev.es_combo || item.es_combo,
        origen: `${prev.origen}+${item.origen}`
      };
      OFFER_FIELDS.forEach((f) => {
        merged[f] = winner[f];
      });
      return merged;
    }

    function productKey(p) {
      return String(p.codigo_barras ?? "").trim().toLowerCase();
    }

    /** true si los dos productos tienen exactamente los mismos datos (ignora campos vacíos). */
    function sameProduct(a, b) {
      const ca = compactProduct(a);
      const cb = compactProduct(b);
      const ka = Object.keys(ca).sort();
      const kb = Object.keys(cb).sort();
      if (ka.length !== kb.length) return false;
      return ka.every((k, i) => k === kb[i] && String(ca[k]) === String(cb[k]));
    }

    /** El catálogo es solo el de ejemplo que trae la app (nadie cargó datos propios todavía). */
    function catalogIsDemo(list) {
      return (
        list.length > 0 &&
        list.every((p) => DEFAULT_PRODUCTS.some((d) => d.codigo_barras === p.codigo_barras && d.nombre === p.nombre))
      );
    }

    /**
     * Compara lo importado con el catálogo actual:
     * agrega los nuevos, reemplaza solo los que cambiaron y deja intactos los demás.
     */
    function mergeCatalog(current, incoming) {
      const result = current.slice();
      const index = new Map();
      result.forEach((p, i) => index.set(productKey(p), i));
      const stats = { nuevos: 0, actualizados: 0, sinCambios: 0, cambiosPrecio: [] };

      incoming.forEach((item) => {
        const k = productKey(item);
        const i = index.get(k);
        if (i === undefined) {
          result.push(item);
          index.set(k, result.length - 1);
          stats.nuevos++;
          return;
        }
        const old = result[i];
        if (sameProduct(old, item)) {
          stats.sinCambios++;
          return;
        }
        result[i] = item;
        stats.actualizados++;

        const detalle = [];
        if (Number(old.precio_regular) !== Number(item.precio_regular)) {
          detalle.push(`regular ${formatMoney(old.precio_regular)} → ${formatMoney(item.precio_regular)}`);
        }
        const o1 = parseNumOrNull(old.precio_oferta);
        const o2 = parseNumOrNull(item.precio_oferta);
        if (o1 !== o2) {
          detalle.push(`oferta ${o1 === null ? "sin oferta" : formatMoney(o1)} → ${o2 === null ? "sin oferta" : formatMoney(o2)}`);
        }
        if (detalle.length) stats.cambiosPrecio.push({ nombre: item.nombre, detalle: detalle.join(" · ") });
      });

      return { lista: result, stats };
    }

    excelFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!(await cargarXLSX())) {
        importFeedback.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = new Uint8Array(evt.target.result);
          const workbook = window.XLSX.read(data, { type: "array", cellDates: false });

          const sheetMensual = findSheetByNameOrIndex(workbook, "mensual", 0);
          const sheetDestacado = findSheetByNameOrIndex(workbook, "destacado", 1);
          const sheetCombo = findSheetByNameOrIndex(workbook, "combo", 2);
          const sheetPdp = findSheetByNameOrIndex(workbook, "pdp", 3);
          const sheetProductos = findSheetByNameOrIndex(workbook, "productos", 4);

          const rowsMensual = sheetToMatrix(sheetMensual)
            .map((r) => parse13ColRow(r, "mensual"))
            .filter(Boolean);
          const rowsDestacado = sheetToMatrix(sheetDestacado)
            .map((r) => parse13ColRow(r, "destacado"))
            .filter(Boolean);
          const rowsCombo = sheetToMatrix(sheetCombo)
            .map((r) => parseCombo10ColRow(r, "combo"))
            .filter(Boolean);
          const rowsPdp = sheetToMatrix(sheetPdp)
            .map((r) => parse13ColRow(r, "pdp"))
            .filter(Boolean);

          const rowsProductos = sheetToMatrix(sheetProductos)
            .map((r) => parseProductosRow(r, "productos"))
            .filter(Boolean);

          const mergedMap = new Map();
          // Las ofertas van primero y la lista de productos al final: así su descripción y su
          // precio regular son los que quedan, y las ofertas se conservan encima.
          const allParsed = [...rowsMensual, ...rowsDestacado, ...rowsCombo, ...rowsPdp, ...rowsProductos];

          allParsed.forEach((item) => {
            const k = String(item.codigo_barras).trim().toLowerCase();
            mergedMap.set(k, mergedMap.has(k) ? mergeProducts(mergedMap.get(k), item) : item);
          });

          // Nombre de respaldo recién después de unir las hojas (así un nombre vacío no pisa uno real)
          const finalList = Array.from(mergedMap.values()).map((p) => ({
            ...p,
            nombre: p.nombre || `${p.es_combo ? "Combo" : "Artículo"} ${p.codigo_barras}`
          }));
          if (finalList.length === 0) {
            importFeedback.textContent = "No se encontraron registros válidos en las hojas del archivo.";
            return;
          }

          const reemplazarTodo = importReplaceAll.checked || catalogIsDemo(products);
          let stats = null;
          const copiaImport = tomarRespaldo();
          if (reemplazarTodo) {
            products = finalList;
          } else {
            const r = mergeCatalog(products, finalList);
            products = r.lista;
            stats = r.stats;
          }
          const huboCambios = reemplazarTodo || stats.nuevos > 0 || stats.actualizados > 0;
          if (huboCambios) confirmarRespaldo(copiaImport, "importar el Excel de 5 hojas");
          if (huboCambios) juntarCodigosRepetidos(products); // el mismo producto con el código de 12 y de 13 dígitos
          const guardado = huboCambios ? saveProducts(products) : true;
          renderCatalogTable();
          renderQuickSamples();

          let resumenHtml;
          if (reemplazarTodo) {
            resumenHtml = `• <strong>Catálogo reemplazado:</strong> ${finalList.length} artículos/combos.`;
          } else if (!huboCambios) {
            resumenHtml = `• <strong>Sin diferencias:</strong> los ${stats.sinCambios} productos del archivo ya estaban cargados igual. No se modificó nada.`;
          } else {
            const lineas = stats.cambiosPrecio
              .slice(0, 8)
              .map((c) => `<li>${escapeHtml(c.nombre)}: ${escapeHtml(c.detalle)}</li>`)
              .join("");
            const resto = stats.cambiosPrecio.length - 8;
            resumenHtml = `
              • <strong>${stats.nuevos}</strong> nuevos ·
              <strong>${stats.actualizados}</strong> actualizados ·
              <strong>${stats.sinCambios}</strong> sin cambios.
              Catálogo total: <strong>${products.length}</strong>.
              ${
                lineas
                  ? `<ul class="list-disc pl-5 mt-1.5 text-slate-700">${lineas}${resto > 0 ? `<li>y ${resto} cambios de precio más</li>` : ""}</ul>`
                  : ""
              }`;
          }

          const avisosImport = checkOfferRows([...rowsMensual, ...rowsDestacado, ...rowsCombo, ...rowsPdp]);
          importFeedback.innerHTML = `
            <strong>Importación completada (${escapeHtml(file.name)}):</strong><br/>
            • <strong>mensual:</strong> ${rowsMensual.length} filas ·
            <strong>destacado:</strong> ${rowsDestacado.length} filas ·
            <strong>combo:</strong> ${rowsCombo.length} filas ·
            <strong>pdp:</strong> ${rowsPdp.length} filas ·
            <strong>productos:</strong> ${rowsProductos.length} filas<br/>
            ${resumenHtml}
            ${
              guardado
                ? ""
                : '<br/><strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo (catálogo demasiado grande). Funciona ahora, pero se perderá al cerrar o recargar la página.</strong>'
            }
            ${fechasArregladasHtml([...rowsMensual, ...rowsDestacado, ...rowsCombo, ...rowsPdp])}
            ${avisosHtml(avisosImport, "<p class='mt-1'>No se publicó automáticamente. Si el archivo está bien, publicá con el botón <strong>Publicar catálogo</strong>.</p>")}
          `;
          if (!avisosImport.length) autoPublish(importFeedback);
        } catch (err) {
          console.error("Error importando Excel:", err);
          importFeedback.textContent = "Error al leer el archivo .xlsx. Verificá que las hojas y columnas coincidan con el formato esperado.";
        } finally {
          excelFileInput.value = "";
        }
      };

      reader.readAsArrayBuffer(file);
    });
