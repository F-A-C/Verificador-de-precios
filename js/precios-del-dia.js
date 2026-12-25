// Actualización diaria de precios.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // ACTUALIZACIÓN DIARIA DE PRECIOS (Excel de 6 columnas)
    // =========================================================================
    const priceFileInput = document.getElementById("price-file-input");
    const priceAddNew = document.getElementById("price-add-new");
    const priceFeedback = document.getElementById("price-feedback");

    function parsePrecioRow(row) {
      // 0: Código interno, 1: Código de barras, 2: Descripción, 3: Precio, 4: Fecha, 5: Sector
      const codInterno = String(row[0] ?? "").trim();
      const codBarras = String(row[1] ?? "").trim();
      if (!codInterno && !codBarras) return null;
      return {
        codInterno,
        codBarras,
        nombre: String(row[2] ?? "").trim(),
        precio: parseNumOrNull(row[3]),
        fecha: formatDateCell(row[4]),
        sector: String(row[5] ?? "").trim()
      };
    }

    /**
     * Columnas por encabezado (por ejemplo, el "Padrón de Artículos Simplificado": Codigo Interno, Codigo de barras,
     * Descripcion, Precio, Fecha, Sector, Familia...). Las columnas "Precio diferenciado" y "Sucursal diferenciada"
     * se ignoran. Busca en las primeras 10 filas; devuelve { fila, col } o null (entonces se lee por posición).
     */
    function preciosColumnas(filas) {
      for (let r = 0; r < Math.min(10, filas.length); r++) {
        const cab = (filas[r] || []).map((c) => normalizeText(String(c ?? "").replace(/\s+/g, " ").trim()));
        const busca = (f) => cab.findIndex(f);
        const col = {
          interno: busca((c) => ["codigo interno", "cod interno", "cod. interno", "cod. int.", "codigo_productos"].includes(c)),
          barras: busca((c) => /barras|scanner|^ean$/.test(c)),
          nombre: busca((c) => (/descrip|^articulo$|^producto$/.test(c)) && !/sector|familia/.test(c)),
          precio: busca((c) => ["precio", "pvp", "precio regular", "precio venta", "precio de venta", "pvp cu"].includes(c)),
          fecha: busca((c) => /fecha/.test(c)),
          sector: busca((c) => ["sector", "descrip sector", "descripcion sector"].includes(c))
        };
        if (col.interno >= 0 && col.precio >= 0) return { fila: r, col };
      }
      return null;
    }
    function filasDePrecios(sheet) {
      const crudas = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
      const enc = preciosColumnas(crudas);
      if (!enc) return { rows: sheetToMatrix(sheet).map(parsePrecioRow).filter(Boolean), porEncabezado: false };
      const { col } = enc;
      const v = (fila, c) => (c >= 0 ? fila[c] : "");
      const rows = crudas
        .slice(enc.fila + 1)
        .map((f) => parsePrecioRow([v(f, col.interno), v(f, col.barras), v(f, col.nombre), v(f, col.precio), v(f, col.fecha), String(v(f, col.sector) ?? "").split("\\")[0]]))
        .filter(Boolean);
      return { rows, porEncabezado: true };
    }

    /**
     * Aplica los precios del archivo al catálogo (modifica `products`).
     * Solo toca el precio regular (y lo que depende de él), el sector y el código interno si faltaba.
     */
    function applyPriceUpdates(rows, addNew) {
      const stats = { actualizados: 0, sinCambios: 0, nuevos: 0, sinPrecio: 0, noEncontrados: [], cambios: [], repetidos: 0 };

      // Productos del catálogo agrupados por código interno (un artículo puede tener varios códigos de barras)
      const porInterno = new Map();
      products.forEach((p) => {
        const k = internoDe(p.codigo_interno);
        if (!k) return;
        if (!porInterno.has(k)) porInterno.set(k, []);
        porInterno.get(k).push(p);
      });

      // 1) Agrupar las filas del archivo por código interno
      const grupos = new Map();
      rows.forEach((r) => {
        if (r.precio === null || r.precio <= 0) {
          stats.sinPrecio++;
          return;
        }
        const candidatos = [...codeCandidates(r.codBarras), r.codInterno].filter(Boolean);
        const hit = findProduct(candidatos, false);
        const internoHit = hit ? internoDe(hit.product.codigo_interno) : "";
        const interno = internoHit || internoDe(r.codInterno);
        const clave = interno ? "i:" + interno : "b:" + (r.codBarras || r.nombre);
        if (!grupos.has(clave)) grupos.set(clave, { interno, filas: [], hit: null });
        const g = grupos.get(clave);
        g.filas.push(r);
        if (hit && !g.hit) g.hit = hit;
      });

      // 2) Por cada artículo, gana la fila con la fecha más reciente (si empatan, la última del archivo)
      const tiempo = (r) => {
        const d = parseDateAR(r.fecha);
        return d ? d.getTime() : -1;
      };
      grupos.forEach((g) => {
        let ganadora = g.filas[0];
        g.filas.forEach((r) => {
          if (tiempo(r) >= tiempo(ganadora)) ganadora = r;
        });
        if (new Set(g.filas.map((r) => r.precio)).size > 1) stats.repetidos++;

        const objetivos = g.interno ? [...(porInterno.get(g.interno) || [])] : [];
        if (g.hit && !objetivos.includes(g.hit.product)) objetivos.push(g.hit.product);

        if (!objetivos.length) {
          if (!addNew) {
            stats.noEncontrados.push(ganadora.nombre || ganadora.codBarras || ganadora.codInterno);
            return;
          }
          const barras = [...new Set(g.filas.map((r) => r.codBarras || r.codInterno))];
          barras.forEach((codigo) => {
            products.unshift({
              ...PRODUCT_SHAPE,
              codigo_interno: ganadora.codInterno,
              codigo_barras: codigo,
              nombre: ganadora.nombre || `Artículo ${codigo}`,
              precio_regular: ganadora.precio,
              sector: ganadora.sector,
              origen: "precios"
            });
            stats.nuevos++;
          });
          return;
        }

        const r = ganadora;
        let registrado = false;
        objetivos.forEach((p) => {
          let cambio = false;
          if (Number(p.precio_regular) !== r.precio && formatMoney(Number(p.precio_regular)) === formatMoney(r.precio)) {
            p.precio_regular = r.precio;
          } else if (Number(p.precio_regular) !== r.precio) {
            if (!registrado) {
              stats.cambios.push({ nombre: p.nombre, interno: p.codigo_interno, barras: p.codigo_barras, sector: r.sector || p.sector || "", antes: p.precio_regular, despues: r.precio });
              registrado = true;
            }
            // El ahorro y el descuento de una oferta dependen del precio regular
            ponerPrecioRegular(p, r.precio);
            cambio = true;
          }
          if (r.sector && r.sector !== p.sector) {
            p.sector = r.sector;
            cambio = true;
          }
          if (r.codInterno && !p.codigo_interno) {
            p.codigo_interno = r.codInterno;
            cambio = true;
          }
          if (cambio) stats.actualizados++;
          else stats.sinCambios++;
        });
      });

      return stats;
    }

    priceFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      if (!(await cargarXLSX())) {
        priceFeedback.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }

      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const workbook = window.XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const { rows } = filasDePrecios(sheet);

          if (!rows.length) {
            priceFeedback.textContent = "No se encontraron filas con código en la primera hoja del archivo.";
            return;
          }

          const copiaPrecios = tomarRespaldo();
          const stats = applyPriceUpdates(rows, priceAddNew.checked);
          registrarHistorialPrecios(stats.cambios);
          registrarCambiosTurno(stats.cambios, file.name);
          const huboCambios = stats.actualizados + stats.nuevos > 0;
          if (huboCambios) confirmarRespaldo(copiaPrecios, "actualizar los precios del día");
          if (huboCambios) juntarCodigosRepetidos(products); // el mismo producto con el código de 12 y de 13 dígitos
          const guardado = huboCambios ? saveProducts(products) : true;
          renderCatalogTable();
          renderQuickSamples();

          // Fechas que trae el archivo, y aviso si alguna no es de hoy
          const fechas = [...new Set(rows.map((r) => r.fecha).filter(Boolean))];
          const hoy = new Date();
          const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
          const noEsHoy = fechas.some((f) => {
            const d = parseDateAR(f);
            return !d || d.getTime() !== hoy0;
          });
          const fechaHtml = fechas.length
            ? `<br/>• Fecha del archivo: <strong>${escapeHtml(fechas.slice(0, 3).join(", "))}${fechas.length > 3 ? "…" : ""}</strong>${
                noEsHoy ? ' <span class="font-bold text-amber-700">(no es de hoy, revisá que sea el archivo correcto)</span>' : ""
              }`
            : "";

          const lineas = stats.cambios
            .slice(0, 10)
            .map((c) => `<li>${escapeHtml(c.nombre)}: ${formatMoney(c.antes)} → <strong>${formatMoney(c.despues)}</strong></li>`)
            .join("");
          const resto = stats.cambios.length - 10;

          const bruscos = stats.cambios.filter((c) => Number(c.antes) > 0 && Math.abs(c.despues - c.antes) / c.antes > 0.5);
          const avisosPrecios = [];
          if (bruscos.length) {
            avisosPrecios.push(
              `<strong>${bruscos.length}</strong> precios cambiaron más de 50 %: ${escapeHtml(
                bruscos
                  .slice(0, 3)
                  .map((c) => `${c.nombre} (${formatMoney(c.antes)} → ${formatMoney(c.despues)})`)
                  .join("; ")
              )}${bruscos.length > 3 ? "…" : ""}`
            );
          }
          const caras = ofertasMasCaras(stats.cambios.map((c) => c.interno));
          if (caras.length) avisosPrecios.push(`<strong>${caras.length}</strong> ofertas quedaron MÁS CARAS que el precio regular (revisalas en el cuadro "precio raro"): ${escapeHtml(caras.slice(0, 3).map((p) => p.nombre).join("; "))}${caras.length > 3 ? "…" : ""}`);
          const igualesReg = ofertasMasCaras(stats.cambios.map((c) => c.interno), true);
          const igualesHtml = igualesReg.length ? `<br/>• <span id="precios-iguales"><strong>${igualesReg.length}</strong> ofertas quedaron iguales al precio regular: se muestran como precio destacado, está bien (${escapeHtml(igualesReg.slice(0, 3).map((p) => p.nombre).join("; "))}${igualesReg.length > 3 ? "…" : ""})</span>` : "";
          if (stats.sinPrecio) avisosPrecios.push(`<strong>${stats.sinPrecio}</strong> filas sin un precio válido (se ignoraron)`);
          if (noEsHoy) avisosPrecios.push("la fecha del archivo no es la de hoy");
          priceFeedback.innerHTML = `
            <strong>Precios cargados (${escapeHtml(file.name)}):</strong><br/>
            • <strong>${stats.actualizados}</strong> actualizados (${stats.cambios.length} con cambio de precio) ·
            <strong>${stats.sinCambios}</strong> sin cambios${stats.nuevos ? ` · <strong>${stats.nuevos}</strong> productos nuevos` : ""}
            ${stats.sinPrecio ? `<br/>• <strong>${stats.sinPrecio}</strong> filas sin un precio válido (se ignoraron)` : ""}
            ${stats.repetidos ? `<br/>• <strong>${stats.repetidos}</strong> artículos venían repetidos con distinto precio: se usó el de la fecha más reciente` : ""}
            ${
              stats.noEncontrados.length
                ? `<br/>• <strong>${stats.noEncontrados.length}</strong> no están en el catálogo (se ignoraron): ${escapeHtml(stats.noEncontrados.slice(0, 5).join(", "))}${stats.noEncontrados.length > 5 ? "…" : ""}`
                : ""
            }
            ${igualesHtml}
            ${fechaHtml}
            ${lineas ? `<ul class="list-disc pl-5 mt-1.5 text-slate-700">${lineas}${resto > 0 ? `<li>y ${resto} cambios de precio más</li>` : ""}</ul>` : ""}
            ${guardado ? "" : '<br/><strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo (sin espacio). Funciona ahora, pero se perderá al recargar.</strong>'}
            ${avisosHtml(avisosPrecios, "<p class='mt-1'>No se publicó automáticamente. Si el archivo está bien, publicá con el botón <strong>Publicar catálogo</strong>.</p>")}
          `;
          const aCartel = isAdmin ? productosPorInterno(stats.cambios.map((c) => c.interno)) : [];
          if (aCartel.length) {
            const bc = document.createElement("button");
            bc.id = "btn-cambios-carteles";
            bc.type = "button";
            bc.className = "mt-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer";
            bc.textContent = `＋ Agregar a carteles los ${aCartel.length} productos que cambiaron de precio`;
            bc.addEventListener("click", () => {
              const n = cartelesAgregarVarios(aCartel);
              cartelesAbierto = true;
              cartelesRender();
              bc.disabled = true;
              bc.textContent = `${n} agregados a la lista de carteles${aCartel.length - n ? ` (${aCartel.length - n} ya estaban)` : ""}. Se imprimen desde Escáner y Precios.`;
            });
            priceFeedback.appendChild(bc);
          }
          if (!avisosPrecios.length) autoPublish(priceFeedback);
        } catch (err) {
          console.error("Error leyendo el Excel de precios:", err);
          priceFeedback.textContent = "Error al leer el archivo. Verificá que tenga las 6 columnas: código interno, código de barras, descripción, precio, fecha y sector.";
        } finally {
          priceFileInput.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    });
