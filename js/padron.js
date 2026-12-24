// Padrón de artículos.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // PADRÓN DE ARTÍCULOS: sector, razón social y código de proveedor
    // =========================================================================
    const padronLimpio = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
    const padronSinCeros = (c) => padronLimpio(c).replace(/^0+(?=\d)/, "");
    /** Busca la fila de encabezados (en las primeras 10) y la posición de cada columna. Devuelve null si no la encuentra. */
    function padronColumnas(filas) {
      const nombres = {
        barras: ["codigo scanner", "codigo de barras", "codigo barras", "cod. barras", "cod barras", "ean"],
        interno: ["codigo interno", "cod. int.", "cod. interno", "cod interno"],
        proveedor: ["codigo interno proveedor", "codigo proveedor", "codigo de proveedor", "cod. proveedor", "cod proveedor"],
        sector: ["descrip sector", "descripcion sector", "sector"],
        razon: ["razon social"]
      };
      for (let r = 0; r < Math.min(10, filas.length); r++) {
        const cab = (filas[r] || []).map((c) => normalizeText(padronLimpio(c)));
        const col = {};
        Object.entries(nombres).forEach(([k, ns]) => (col[k] = cab.findIndex((c) => ns.includes(c))));
        if ((col.barras >= 0 || col.interno >= 0) && (col.sector >= 0 || col.razon >= 0 || col.proveedor >= 0)) return { fila: r, col };
      }
      return null;
    }
    /**
     * Completa sector, razón social y código de proveedor de los productos del catálogo (modifica `products`).
     * Busca por código de barras y, si no está, por código interno. No agrega productos ni toca precios.
     */
    function aplicarPadron(filas) {
      const enc = padronColumnas(filas);
      if (!enc) return null;
      const { col } = enc;
      const porBarras = new Map();
      const porInterno = new Map();
      const agregar = (m, k, p) => {
        if (!k) return;
        if (!m.has(k)) m.set(k, []);
        m.get(k).push(p);
      };
      products.forEach((p) => {
        agregar(porBarras, padronSinCeros(p.codigo_barras), p);
        agregar(porInterno, padronSinCeros(p.codigo_interno), p);
      });
      const st = { filas: 0, productos: 0, sector: 0, razon: 0, proveedor: 0, sinCatalogo: 0, noEncontrados: [] };
      const tocados = new Set();
      const celda = (fila, c) => (c >= 0 ? padronLimpio(fila[c]) : "");
      filas.slice(enc.fila + 1).forEach((fila) => {
        const barras = celda(fila, col.barras);
        const interno = celda(fila, col.interno);
        if (!barras && !interno) return;
        st.filas++;
        const datos = { sector: celda(fila, col.sector), razon_social: celda(fila, col.razon), codigo_proveedor: celda(fila, col.proveedor) };
        // Por código interno (todos los códigos de barras del artículo). Por código de barras solo si la fila no trae un interno que esté en el catálogo.
        const destino = new Set(porInterno.get(padronSinCeros(interno)) || porBarras.get(padronSinCeros(barras)) || []);
        if (!destino.size) {
          st.sinCatalogo++;
          if (st.noEncontrados.length < 5) st.noEncontrados.push(barras || interno);
          return;
        }
        destino.forEach((p) => {
          let cambio = false;
          [["sector", "sector"], ["razon_social", "razon"], ["codigo_proveedor", "proveedor"]].forEach(([campo, cuenta]) => {
            if (datos[campo] && padronLimpio(p[campo]) !== datos[campo]) {
              p[campo] = datos[campo];
              st[cuenta]++;
              cambio = true;
            }
          });
          if (cambio && !tocados.has(p)) {
            tocados.add(p);
            st.productos++;
          }
        });
      });
      return st;
    }
    const padronFeedback = document.getElementById("padron-feedback");
    document.getElementById("padron-file-input").addEventListener("change", async (e) => {
      const input = e.target;
      const file = input.files?.[0];
      if (!file) return;
      if (!(await cargarXLSX())) {
        padronFeedback.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }
      padronFeedback.textContent = "Leyendo el padrón...";
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const wb = window.XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
          const filas = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true });
          const copia = tomarRespaldo();
          const st = aplicarPadron(filas);
          if (!st) {
            padronFeedback.innerHTML = '<strong class="text-rose-700">No se encontraron los encabezados.</strong> La primera hoja tiene que tener una columna "codigo scanner" o "Codigo Interno", y al menos una de "Descrip Sector", "Razon Social" o "Codigo Interno Proveedor".';
            return;
          }
          const guardado = st.productos ? saveProducts(products) : true;
          if (st.productos) {
            confirmarRespaldo(copia, "cargar el padrón de artículos");
            renderCatalogTable();
            renderQuickSamples();
            refreshPublishUI();
          }
          const nf = st.sinCatalogo;
          padronFeedback.innerHTML = `
            <strong>Padrón cargado (${escapeHtml(file.name)}):</strong> ${st.filas} filas leídas.<br/>
            • <strong>${st.productos}</strong> productos completados o corregidos${st.productos ? `: ${st.sector} con sector, ${st.razon} con razón social, ${st.proveedor} con código de proveedor` : " (ya estaban al día)"}.
            ${nf ? `<br/>• <strong>${nf}</strong> filas del padrón no están en el catálogo (se ignoraron): ${escapeHtml(st.noEncontrados.slice(0, 5).join(", "))}${nf > 5 ? "…" : ""}` : ""}
            ${st.productos && st.sector ? "<br/>Para que todos vean el sector, el catálogo se tiene que publicar (si no se publica solo, tocá <strong>Publicar catálogo</strong>)." : ""}
            ${guardado ? "" : '<br/><strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo (sin espacio). Funciona ahora, pero se perderá al recargar.</strong>'}
          `;
          if (st.sector) autoPublish(padronFeedback);
        } catch (err) {
          console.error("Error leyendo el padrón:", err);
          padronFeedback.textContent = "Error al leer el archivo del padrón. Verificá que sea un Excel.";
        } finally {
          input.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    });

    // =========================================================================
    // BASE MAESTRA DE ARTÍCULOS: los códigos de barras alternativos de cada artículo
    // (Excel sin precios, por ejemplo "base de datos.xlsx": codigo_productos, producto, cod1, cod2, Grupo, activo)
    // =========================================================================
    const limpioCodigo = (v) => String(v ?? "").trim().replace(/\.0+$/, "");
    const sinSubsector = (v) => padronLimpio(v).split("\\")[0].trim(); // "ALMACEN\ACEITES" → "ALMACEN"
    /** Encabezados de la base maestra (en las primeras 10 filas). Devuelve null si no están. */
    function baseMaestraColumnas(filas) {
      const es = (c, ns) => ns.includes(c);
      for (let r = 0; r < Math.min(10, filas.length); r++) {
        const cab = (filas[r] || []).map((c) => normalizeText(padronLimpio(c)));
        const col = {
          interno: cab.findIndex((c) => es(c, ["codigo_productos", "codigo productos", "codigo interno", "cod interno", "cod. interno", "codigo"])),
          nombre: cab.findIndex((c) => es(c, ["producto", "productod", "descripcion", "articulo"])),
          sector: cab.findIndex((c) => es(c, ["grupo", "sector", "descrip sector"])),
          activo: cab.findIndex((c) => es(c, ["activo"])),
          barras: cab.map((c, i) => (/^cod\d$/.test(c) || es(c, ["codigo barras", "codigo de barras", "codigo scanner", "ean"]) ? i : -1)).filter((i) => i >= 0)
        };
        if (col.interno >= 0 && col.barras.length) return { fila: r, col };
      }
      return null;
    }
    /**
     * Agrega al catálogo los códigos de barras de la base que todavía no están, copiando precio y oferta
     * de otro código del mismo artículo (mismo código interno). Así se encuentra el producto con cualquiera
     * de sus códigos. No cambia precios ni nombres. Los artículos sin precio en el catálogo solo se agregan
     * si `conSinPrecio` (se ven como "sin precio"). Modifica `products`. Devuelve null si faltan columnas.
     */
    function aplicarBaseMaestra(filas, conSinPrecio) {
      const enc = baseMaestraColumnas(filas);
      if (!enc) return null;
      const { col } = enc;
      const porInterno = new Map();
      const conocidos = new Set();
      const conocer = (codigo) => {
        const n = normalizeCode(codigo);
        if (!n) return;
        conocidos.add(n);
        if (/^\d{13}$/.test(String(codigo).trim())) conocidos.add(normalizeCode(String(codigo).trim().slice(0, 12))); // el gemelo de 12 dígitos
      };
      products.forEach((p) => {
        conocer(p.codigo_barras);
        const i = internoDe(p.codigo_interno);
        if (i && !p.es_combo) {
          if (!porInterno.has(i)) porInterno.set(i, []);
          porInterno.get(i).push(p);
        }
      });
      const yaEsta = (b) => conocidos.has(normalizeCode(b)) || (/^\d{13}$/.test(b) && conocidos.has(normalizeCode(b.slice(0, 12))));
      const st = { filas: 0, nuevos: 0, articulos: 0, sinPrecio: 0, sinPrecioAgregados: 0, inactivos: 0, ejemplos: [] };
      const celda = (fila, c) => (c >= 0 ? fila[c] : "");
      filas.slice(enc.fila + 1).forEach((fila) => {
        const interno = limpioCodigo(celda(fila, col.interno));
        if (!interno) return;
        st.filas++;
        const act = normalizeText(padronLimpio(celda(fila, col.activo)));
        if (col.activo >= 0 && /^(0|n|no|false|falso|inactivo)$/.test(act)) {
          st.inactivos++;
          return;
        }
        const nuevos = [...new Set(col.barras.map((c) => limpioCodigo(celda(fila, c))).filter((b) => b && b !== "0"))].filter((b) => !yaEsta(b));
        if (!nuevos.length) return;
        const hermanos = porInterno.get(internoDe(interno)) || [];
        const modelo = hermanos.find((p) => Number(p.precio_regular) > 0) || hermanos[0];
        if (!modelo || !(Number(modelo.precio_regular) > 0)) {
          st.sinPrecio += nuevos.length;
          if (!conSinPrecio) return;
        }
        nuevos.forEach((b) => {
          const nuevo = modelo
            ? { ...modelo, codigo_barras: b, origen: "base_maestra" }
            : { ...PRODUCT_SHAPE, codigo_interno: interno, codigo_barras: b, nombre: padronLimpio(celda(fila, col.nombre)) || `Artículo ${interno}`, sector: sinSubsector(celda(fila, col.sector)), origen: "base_maestra" };
          products.push(nuevo);
          conocer(b);
          if (!modelo || !(Number(modelo.precio_regular) > 0)) st.sinPrecioAgregados++;
          else st.nuevos++;
          if (st.ejemplos.length < 5) st.ejemplos.push(`${nuevo.nombre} (${b})`);
        });
        st.articulos++;
      });
      return st;
    }
    const baseFeedback = document.getElementById("base-feedback");
    document.getElementById("base-file-input").addEventListener("change", async (e) => {
      const input = e.target;
      const file = input.files?.[0];
      if (!file) return;
      if (!(await cargarXLSX())) {
        baseFeedback.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }
      baseFeedback.textContent = "Leyendo la base maestra...";
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const wb = window.XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
          const filas = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true });
          const copia = tomarRespaldo();
          const st = aplicarBaseMaestra(filas, document.getElementById("base-sin-precio").checked);
          if (!st) {
            baseFeedback.innerHTML = '<strong class="text-rose-700">No se encontraron los encabezados.</strong> La primera hoja tiene que tener una columna de código interno ("codigo_productos" o "Codigo Interno") y al menos una de códigos de barras ("cod1", "cod2" o "Codigo de barras").';
            return;
          }
          const agregados = st.nuevos + st.sinPrecioAgregados;
          if (agregados) {
            confirmarRespaldo(copia, "cargar la base maestra");
            juntarCodigosRepetidos(products);
          }
          const guardado = agregados ? saveProducts(products) : true;
          if (agregados) {
            renderCatalogTable();
            renderQuickSamples();
            refreshPublishUI();
          }
          baseFeedback.innerHTML = `
            <strong>Base maestra cargada (${escapeHtml(file.name)}):</strong> ${st.filas} artículos leídos.<br/>
            • <strong>${st.nuevos}</strong> códigos de barras nuevos agregados a ${st.articulos} artículos, con el precio y la oferta de su artículo${st.ejemplos.length ? ` (por ejemplo: ${escapeHtml(st.ejemplos.slice(0, 3).join("; "))})` : ""}.
            ${st.sinPrecio ? `<br/>• <strong>${st.sinPrecio}</strong> códigos son de artículos que no tienen precio en el catálogo: ${st.sinPrecioAgregados ? `se agregaron ${st.sinPrecioAgregados} (aparecen como "sin precio")` : "no se agregaron"}.` : ""}
            ${st.inactivos ? `<br/>• ${st.inactivos} artículos inactivos se ignoraron.` : ""}
            ${agregados ? "" : "<br/>El catálogo ya tenía todos los códigos."}
            ${guardado ? "" : '<br/><strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo (sin espacio). Funciona ahora, pero se perderá al recargar.</strong>'}
          `;
          if (agregados) autoPublish(baseFeedback);
        } catch (err) {
          console.error("Error leyendo la base maestra:", err);
          baseFeedback.textContent = "Error al leer la base maestra. Verificá que sea un Excel.";
        } finally {
          input.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    });

