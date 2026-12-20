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
