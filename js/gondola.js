// Etiquetas de góndola, carteles en PDF y orden de las listas.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.
// Idea y primera versión: la copia de un compañero de trabajo (con su autorización).

    // =========================================================================
    // ORDEN DE LAS LISTAS (original / A → Z / Z → A), recordado en cada dispositivo
    // =========================================================================
    const ORDEN_PREFIX = "verificador_orden_";
    const ORDEN_TXT = { orig: "Orden original", az: "A → Z", za: "Z → A" };
    function ordenGet(id) {
      const v = lsGet(ORDEN_PREFIX + id);
      return ORDEN_TXT[v] ? v : "orig";
    }
    /** Devuelve la lista ordenada según lo elegido para `id` (por el texto que da `nombre`). */
    function ordenarPor(arr, nombre, id) {
      const m = ordenGet(id);
      if (m === "orig") return arr;
      const c = [...arr].sort((a, b) => String(nombre(a) || "").localeCompare(String(nombre(b) || ""), "es", { sensitivity: "base", numeric: true }));
      return m === "za" ? c.reverse() : c;
    }
    /** Botón "↕ Orden original / A → Z / Z → A" que vuelve a dibujar la lista al tocarlo. */
    function ordenBoton(id, alCambiar) {
      const d = document.createElement("div");
      d.className = "my-1.5";
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.orden = id;
      b.className = "px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer";
      const pinta = () => (b.textContent = "↕ " + ORDEN_TXT[ordenGet(id)]);
      pinta();
      b.addEventListener("click", () => {
        lsSet(ORDEN_PREFIX + id, { orig: "az", az: "za", za: "orig" }[ordenGet(id)]);
        pinta();
        alCambiar();
      });
      d.appendChild(b);
      return d;
    }
    function ordenInit() {
      const pon = (id, ref, donde, fn) => {
        const e = document.getElementById(ref);
        if (e && !document.querySelector(`[data-orden="${id}"]`)) e[donde](ordenBoton(id, fn));
      };
      pon("faltantes", "faltantes-lista", "before", faltantesRender);
      pon("carteles", "carteles-list", "before", cartelesRender);
      pon("gondola", "gondola-list", "before", gondolaRender);
      pon("stock", "stock-lista", "before", stockRender);
      pon("catalogo", "catalog-nota", "after", renderCatalogTable);
    }

    // =========================================================================
    // PDF PROPIO (sin librerías): hoja A4, texto y códigos de barras dibujados
    // =========================================================================
    const PDF_W = 595.28; // A4 en puntos
    const PDF_H = 841.89;
    const pdfN = (n) => Number(n).toFixed(2);
    // Anchos de la Helvetica negrita del PDF (en milésimas del tamaño), del espacio (32) a "~" (126).
    // Son los del propio PDF: así el ancho da igual en cualquier celular (antes se medía con la letra del
    // celular, que en Android es más angosta, y algunos nombres se salían de la etiqueta).
    const HELV_B = "278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584".split(" ").map(Number);
    const HELV_B_EXTRA = { "¡": 333, "¿": 611, "°": 400, "º": 365, "ª": 370, "´": 333, "¨": 333 };
    function anchoLetraHelv(ch) {
      const c = ch.charCodeAt(0);
      if (c >= 32 && c <= 126) return HELV_B[c - 32];
      if (HELV_B_EXTRA[ch]) return HELV_B_EXTRA[ch];
      const base = ch.normalize("NFD")[0]; // Á → A, ñ → n
      const b = base.charCodeAt(0);
      return b >= 32 && b <= 126 ? HELV_B[b - 32] : 611;
    }
    /** Ancho de un texto en el PDF. F1/F3 Helvetica negrita, F2/F4 Courier y F5 JetBrains Mono (las tres de ancho fijo). */
    function pdfAncho(t, s, f) {
      t = String(t ?? "");
      if (f === "F2" || f === "F4" || f === "F5") return t.length * 0.6 * s;
      let w = 0;
      for (const ch of t) w += anchoLetraHelv(ch);
      return (w * s) / 1000;
    }
    // El PDF usa la codificación de Windows: acentos y ñ andan; lo demás se reemplaza
    const pdfLimpio = (t) =>
      String(t ?? "")
        .replace(/[\u00a0\u202f]/g, " ")
        .replace(/[‘’´`]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/[–—]/g, "-")
        .replace(/[^\x20-\x7e\xa1-\xff]/g, "?");
    /** Texto. o: f (fuente F1-F4), max (ancho de la caja: si no entra se angosta), al ("c" centrado, "r" derecha), color [r,g,b]. */
    function pdfTxt(t, x, y, s, o = {}) {
      t = pdfLimpio(t);
      if (!t) return "";
      const f = o.f || "F1";
      let w = pdfAncho(t, s, f);
      let z = 100;
      if (o.max && w > o.max) {
        z = Math.max(50, (o.max / w) * 100);
        // Si ni angostándolo a la mitad entra (una palabra muy larga), también se achica la letra
        if ((w * z) / 100 > o.max) {
          s = (s * o.max) / ((w * z) / 100);
          w = pdfAncho(t, s, f);
        }
        w = (w * z) / 100;
      }
      let px = x;
      if (o.al === "c") px = x + ((o.max || w) - w) / 2;
      else if (o.al === "r") px = x + (o.max || w) - w;
      const c = o.color ? o.color.join(" ") : "0 0 0";
      return `q ${c} rg BT /${f} ${pdfN(s)} Tf ${z.toFixed(1)} Tz ${pdfN(px)} ${pdfN(y)} Td (${t.replace(/[\\()]/g, "\\$&")}) Tj ET Q\n`;
    }
    /** Parte un texto en 2 líneas parejas si no entra en una. */
    function pdfLineas(t, s, f, max, n) {
      const pal = pdfLimpio(t).split(/\s+/).filter(Boolean);
      if (pdfAncho(pal.join(" "), s, f) <= max || n < 2 || pal.length < 2) return [pal.join(" ")];
      let corte = 1;
      let dif = Infinity;
      for (let i = 1; i < pal.length; i++) {
        const d = Math.abs(pdfAncho(pal.slice(0, i).join(" "), s, f) - pdfAncho(pal.slice(i).join(" "), s, f));
        if (d < dif) {
          dif = d;
          corte = i;
        }
      }
      return [pal.slice(0, corte).join(" "), pal.slice(corte).join(" ")];
    }
    const pdfLin = (x1, y1, x2, y2, g = 0.6) => `${g} w ${pdfN(x1)} ${pdfN(y1)} m ${pdfN(x2)} ${pdfN(y2)} l S\n`;
    const pdfCaja = (x, y, w, h, g = 0.8) => `${g} w ${pdfN(x)} ${pdfN(y)} ${pdfN(w)} ${pdfN(h)} re S\n`;
    const pdfRelleno = (x, y, w, h, c) => `q ${c.join(" ")} rg ${pdfN(x)} ${pdfN(y)} ${pdfN(w)} ${pdfN(h)} re f Q\n`;

    // Códigos de barras: EAN-13 (y UPC-A de 12 dígitos) o, si no, Code 128
    const EAN_L = "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split(" ");
    const EAN_G = "0100111 0110011 0011011 0100001 0011101 0111001 0000101 0010001 0001001 0010111".split(" ");
    const EAN_R = "1110010 1100110 1101100 1000010 1011100 1001110 1010000 1000100 1001000 1110100".split(" ");
    const EAN_P = "LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL".split(" ");
    const C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
    /**
     * El código como EAN-13 válido, o null. En el catálogo, los códigos de 12 dígitos son el EAN-13 sin el
     * dígito verificador (779089564049 es 7790895640490): se le agrega, así la etiqueta trae el código del producto.
     */
    function ean13De(codigo) {
      const c = String(codigo || "").trim();
      if (/^\d{12}$/.test(c)) return c + digitoVerificadorEan(c);
      if (!/^\d{13}$/.test(c)) return null;
      return digitoVerificadorEan(c.slice(0, 12)) === Number(c[12]) ? c : null;
    }
    /** Barras del código: cadena de 1 (negro) y 0 (blanco), y el texto que va abajo. */
    function barrasDe(codigo) {
      const ean = ean13De(codigo);
      if (ean) {
        const par = EAN_P[Number(ean[0])];
        let bits = "101";
        for (let i = 1; i <= 6; i++) bits += (par[i - 1] === "L" ? EAN_L : EAN_G)[Number(ean[i])];
        bits += "01010";
        for (let i = 7; i <= 12; i++) bits += EAN_R[Number(ean[i])];
        return { bits: bits + "101", texto: ean };
      }
      const v = [...String(codigo || "")].map((c) => c.charCodeAt(0) - 32).filter((n) => n >= 0 && n < 95);
      if (!v.length) return { bits: "", texto: "" };
      const suma = v.reduce((a, n, i) => a + n * (i + 1), 104);
      let bits = "";
      [...[104, ...v, suma % 103, 106].map((n) => C128[n]).join("")].forEach((d, i) => (bits += (i % 2 ? "0" : "1").repeat(Number(d))));
      return { bits, texto: String(codigo) };
    }
    /** Dibuja las barras centradas en [x, x + w]. */
    function pdfBarras(codigo, x, y, w, h) {
      const { bits, texto } = barrasDe(codigo);
      if (!bits) return { ops: "", texto: "" };
      const m = Math.min(1.15, w / bits.length);
      const x0 = x + (w - bits.length * m) / 2;
      let ops = "0 0 0 rg\n";
      for (let i = 0; i < bits.length; ) {
        let j = i;
        while (j < bits.length && bits[j] === bits[i]) j++;
        if (bits[i] === "1") ops += `${pdfN(x0 + i * m)} ${pdfN(y)} ${pdfN((j - i) * m)} ${pdfN(h)} re f\n`;
        i = j;
      }
      return { ops, texto };
    }
    // Letra del precio de las etiquetas de góndola (F5), la misma de las etiquetas del sistema: JetBrains Mono Bold,
    // solo con "$", los números, la coma, el punto y el espacio (2 KB). Licencia SIL Open Font License 1.1,
    // Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono).
    const FUENTE_PRECIO = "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";
    /** Arma el archivo PDF con una cadena de dibujo por página. */
    function pdfDocumento(paginas) {
      const fuentes = ["Helvetica-Bold", "Courier-Bold", "Helvetica-BoldOblique", "Courier"];
      const ttf = atob(FUENTE_PRECIO);
      const obj = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "",
        ...fuentes.map((f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`),
        // 7: F5 (JetBrains Mono Bold), 8: su descripción, 9: el archivo de la letra. Todas las letras miden 600.
        `<< /Type /Font /Subtype /TrueType /BaseFont /JetBrainsMono-Bold /FirstChar 32 /LastChar 57 /Widths [${Array(26).fill(600).join(" ")}] /Encoding /WinAnsiEncoding /FontDescriptor 8 0 R >>`,
        "<< /Type /FontDescriptor /FontName /JetBrainsMono-Bold /Flags 32 /FontBBox [-50 -300 650 1020] /ItalicAngle 0 /Ascent 1020 /Descent -300 /CapHeight 730 /StemV 140 /FontFile2 9 0 R >>",
        `<< /Length ${ttf.length} /Length1 ${ttf.length} >>\nstream\n${ttf}\nendstream`
      ];
      const kids = [];
      paginas.forEach((s) => {
        const n = obj.length + 1;
        kids.push(`${n} 0 R`);
        obj.push(
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W} ${PDF_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R /F5 7 0 R >> >> /Contents ${n + 1} 0 R >>`,
          `<< /Length ${s.length} >>\nstream\n${s}endstream`
        );
      });
      obj[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;
      let pdf = "%PDF-1.4\n";
      const pos = obj.map((o, i) => {
        const at = pdf.length;
        pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
        return at;
      });
      const xref = pdf.length;
      pdf += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")}`;
      pdf += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
      return Uint8Array.from(pdf, (c) => c.charCodeAt(0) & 255);
    }
    function descargarArchivo(bytes, nombre, tipo) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: tipo }));
      a.download = nombre;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    const nombrePdfHoy = (base) => nombreArchivoHoy(base).replace(/\.xlsx$/, ".pdf");
    async function excelGuardar(nombre, hoja, aoa, anchos) {
      if (!(await cargarXLSX())) {
        window.alert("No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.");
        return;
      }
      const ws = window.XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = anchos.map((wch) => ({ wch }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, hoja);
      window.XLSX.writeFile(wb, nombre);
    }
    /** Precio en dos partes: "1,234" y "56" (los decimales van chicos, después de un punto). */
    function precioPartes(n) {
      const t = formatMoney(n).replace(/^\$\s*/, "");
      const i = t.lastIndexOf(".");
      return i < 0 ? [t, "00"] : [t.slice(0, i), t.slice(i + 1)];
    }

    // =========================================================================
    // CARTELES EN PDF (mismo diseño que los que se imprimen) Y EN EXCEL
    // =========================================================================
    /** Lo que va escrito en un cartel (el mismo contenido que cartelBloque). */
    function cartelDatos(producto, opts) {
      const num = (n) => formatMoney(n).replace(/^\$\s*/, "");
      const validez = (p) => (p.desde || p.hasta ? `OFERTA VÁLIDA ${p.desde ? `DESDE ${p.desde} ` : ""}${p.hasta ? `HASTA ${p.hasta}` : ""}`.trim() : "");
      if (producto.es_combo) {
        const s = getPriceSummary(producto);
        const ahorro = s.regular > s.price ? Math.round((s.regular - s.price) * 100) / 100 : 0;
        return {
          arriba: "COMBO",
          nombre: String(producto.nombre || "").split("+").map((x) => x.trim()).filter(Boolean).join(" + "),
          sku: "SKU " + partesCombo(producto.codigo_interno).join("|"),
          linea: "",
          precio: s.price,
          precioTxt: num(s.price),
          lista: ahorro ? s.regular : 0,
          ahorro,
          validez: validez(producto),
          desde: producto.desde || "",
          hasta: producto.hasta || ""
        };
      }
      const p = opts && opts.regular ? { ...producto, en_oferta: false, precio_oferta: null, concepto: "", llevando: "", dtos_cu: null, ahorro_cu: null } : withSiblingOffer(producto);
      const s = getPriceSummary(p);
      const esOferta = s.kind !== "regular";
      const lle = String(p.llevando ?? "").trim();
      const ahorro = esOferta && s.regular > s.price ? Math.round((s.regular - s.price) * 100) / 100 : 0;
      return {
        arriba: esOferta ? cartelEtiqueta(s, p.concepto) : "PRECIO",
        nombre: p.nombre || "",
        sku: "SKU " + String(p.codigo_interno || p.codigo_barras || ""),
        linea: esOferta && lle ? `LLEVANDO ${lle.toUpperCase().replace(/^X\s*KG\.?$/, "X KG")} PAGAS:` : "",
        precio: s.price,
        precioTxt: num(s.price),
        lista: ahorro ? s.regular : 0,
        ahorro,
        validez: esOferta ? validez(p) : "",
        desde: esOferta ? p.desde || "" : "",
        hasta: esOferta ? p.hasta || "" : ""
      };
    }
    function pdfCartel(d, x, y, cw, ch) {
      const OSCURO = [0.17, 0.18, 0.15];
      const filas = [["h", 0.15], ["n", 0.17], ["s", 0.08], ["p", 0.3]];
      if (d.lista) filas.push(["l", 0.2]);
      if (d.validez) filas.push(["v", 0.08]);
      const tot = filas.reduce((a, f) => a + f[1], 0);
      const ys = {};
      let top = y + ch;
      filas.forEach(([k, w]) => {
        const h = (w / tot) * ch;
        ys[k] = [top - h, h];
        top -= h;
      });
      let s = pdfCaja(x, y, cw, ch, 1.2);
      const corte = x + cw * 0.6;
      const [hy, hh] = ys.h;
      s += pdfRelleno(x, hy, cw * 0.6, hh, OSCURO) + pdfLin(corte, hy, corte, hy + hh, 0.6);
      s += pdfTxt(d.arriba, x + 4, hy + hh * 0.3, Math.min(20, hh * 0.62), { al: "c", max: cw * 0.6 - 8, color: [1, 1, 1] });
      s += pdfTxt(MARCA_CARTEL, corte + 4, hy + hh * 0.28, Math.min(17, hh * 0.58), { al: "c", max: cw * 0.4 - 8 });
      Object.keys(ys).slice(1).forEach((k) => (s += pdfLin(x, ys[k][0] + ys[k][1], x + cw, ys[k][0] + ys[k][1], 0.6)));
      const [ny, nh] = ys.n;
      const ln = pdfLineas(d.nombre, 12, "F1", cw - 16, 2); // se mide con la letra de un renglón (12)
      const tam = ln.length > 1 ? 10 : 12;
      ln.forEach((l, k) => (s += pdfTxt(l, x + 8, ny + nh / 2 + (ln.length > 1 ? 3 - k * 11 : -4), tam, { al: "c", max: cw - 16 })));
      const [sy, sh] = ys.s;
      s += pdfTxt(d.sku, x + 6, sy + sh * 0.32, 7, { f: "F3", max: cw * 0.4 });
      s += pdfTxt(d.linea, x + cw * 0.4, sy + sh * 0.32, 7.5, { f: "F3", al: "r", max: cw * 0.6 - 6 });
      const [py, ph] = ys.p;
      let S = 44;
      const ancho = (S) => pdfAncho("$", S * 0.6, "F1") + S * 0.1 + pdfAncho(d.precioTxt, S, "F1") + S * 0.06 + pdfAncho("c/u", S * 0.3, "F1");
      while (S > 14 && ancho(S) > cw - 20) S -= 1;
      let px = x + (cw - ancho(S)) / 2;
      const base = py + (ph - S * 0.72) / 2;
      s += pdfTxt("$", px, base, S * 0.6);
      px += pdfAncho("$", S * 0.6, "F1") + S * 0.1;
      s += pdfTxt(d.precioTxt, px, base, S);
      px += pdfAncho(d.precioTxt, S, "F1") + S * 0.06;
      s += pdfTxt("c/u", px, base, S * 0.3);
      if (d.lista) {
        const [ly, lh] = ys.l;
        const mid = x + cw / 2;
        s += pdfLin(mid, ly, mid, ly + lh, 0.6);
        s += pdfTxt("PRECIO DE LISTA", x, ly + lh * 0.68, 6.5, { al: "c", max: cw / 2 }) + pdfTxt(formatMoney(d.lista) + " C/U", x + 3, ly + lh * 0.22, 11, { f: "F2", al: "c", max: cw / 2 - 6 });
        s += pdfTxt("AHORRASTE", mid, ly + lh * 0.68, 6.5, { al: "c", max: cw / 2 }) + pdfTxt(formatMoney(d.ahorro) + " C/U", mid + 3, ly + lh * 0.22, 11, { f: "F2", al: "c", max: cw / 2 - 6 });
      }
      if (d.validez) {
        const [vy, vh] = ys.v;
        s += pdfTxt(d.validez, x + 4, vy + vh * 0.3, 6.5, { al: "c", max: cw - 8 });
      }
      return s;
    }
    /** PDF de carteles: 8 por hoja A4 (2 columnas x 4 filas), con el margen elegido para imprimir. */
    function cartelesPdf(cartas) {
      const M = (margenCartelMm() * 72) / 25.4;
      const G = 6;
      const cw = (PDF_W - 2 * M - G) / 2;
      const ch = (PDF_H - 2 * M - 3 * G) / 4;
      const paginas = [];
      for (let i = 0; i < cartas.length; i += 8) {
        let s = "";
        cartas.slice(i, i + 8).forEach((d, k) => {
          const fila = Math.floor(k / 2);
          s += pdfCartel(d, M + (k % 2) * (cw + G), PDF_H - M - (fila + 1) * ch - fila * G, cw, ch);
        });
        paginas.push(s);
      }
      return pdfDocumento(paginas);
    }
    function cartelesDescargarPdf() {
      const aImprimir = cartelesAImprimir();
      if (!aImprimir.length) return;
      const cartas = aImprimir.flatMap(({ p, q, r }) => Array(q).fill(cartelDatos(p, { regular: Boolean(r) })));
      if (cartas.length > 80 && !window.confirm(`El PDF va a tener ${cartas.length} carteles (${Math.ceil(cartas.length / 8)} hojas). ¿Seguir?`)) return;
      descargarArchivo(cartelesPdf(cartas), nombrePdfHoy("carteles"), "application/pdf");
      const hechos = new Set(aImprimir.map((x) => x.p.codigo_barras));
      cartelesGuardar(cartelesLeer().map((x) => (hechos.has(x.c) ? { ...x, i: 1 } : x)));
      cartelesRender();
    }
    function cartelesDescargarExcel() {
      const filas = ordenarPor(cartelesItems(), (x) => x.p.nombre, "carteles").map(({ p, q, i, r }) => {
        const d = cartelDatos(p, { regular: Boolean(r) });
        return [String(p.codigo_barras || ""), String(p.codigo_interno || ""), d.nombre, d.arriba, d.precio, d.lista || "", d.ahorro || "", d.desde, d.hasta, q, i ? "Sí" : "No"];
      });
      if (!filas.length) return;
      excelGuardar(nombreArchivoHoy("carteles"), "carteles", [["Cód. barras", "SKU", "Producto", "Cartel", "Precio", "Precio de lista", "Ahorro", "Desde", "Hasta", "Copias", "Impreso"], ...filas], [16, 10, 44, 14, 12, 14, 12, 12, 12, 8, 8]);
    }

    // =========================================================================
    // ETIQUETAS DE PRECIO DE GÓNDOLA (21 por hoja A4, del tamaño de las del sistema: ver GONDOLA_HOJA)
    // =========================================================================
    const GONDOLA_KEY = "verificador_gondola_v1";
    function gondolaLeer() {
      const l = leerJson(GONDOLA_KEY, []);
      return Array.isArray(l) ? l.filter((x) => x && typeof x.c === "string").map((x) => ({ c: x.c, q: Math.max(1, Math.min(99, Number(x.q) || 1)) })) : [];
    }
    function gondolaGuardar(l) {
      lsSet(GONDOLA_KEY, JSON.stringify(l));
      gondolaRender();
    }
    /** ¿La entrada guardada (código de barras c) es del mismo artículo que p? */
    function mismaEntrada(c, p) {
      if (c === p.codigo_barras) return true;
      const q = productoGuardado(c);
      return Boolean(q && internoDe(q.codigo_interno) && internoDe(q.codigo_interno) === internoDe(p.codigo_interno));
    }
    /** Devuelve true si se agregó, false si ya estaba. */
    function gondolaAgregar(p) {
      const l = gondolaLeer();
      if (l.some((x) => mismaEntrada(x.c, p))) return false;
      gondolaGuardar([...l, { c: p.codigo_barras, q: 1 }]);
      return true;
    }
    function gondolaAgregarVarios(lista) {
      let n = 0;
      lista.forEach((p) => {
        if (!p.es_combo && gondolaAgregar(p)) n++;
      });
      return n;
    }
    function gondolaQuitar(p) {
      gondolaGuardar(gondolaLeer().filter((x) => !mismaEntrada(x.c, p)));
    }
    function cartelesQuitar(p) {
      cartelesGuardar(cartelesLeer().filter((x) => !mismaEntrada(x.c, p)));
      cartelesRender();
    }
    function gondolaItems() {
      const l = gondolaLeer()
        .map((x) => ({ ...x, p: productoGuardado(x.c) }))
        .filter((x) => x.p);
      return ordenarPor(l, (x) => x.p.nombre, "gondola");
    }
    function gondolaRender() {
      const el = (id) => document.getElementById(id);
      if (!el("gondola-list")) return;
      const items = gondolaItems();
      const total = items.reduce((a, x) => a + x.q, 0);
      el("gondola-section").classList.toggle("hidden", !isAdmin);
      el("gondola-cuenta").textContent = `(${total})`;
      if (!total) gondolaImpresasOcultar();
      el("btn-gondola-ver").disabled = !total;
      el("btn-gondola-pdf").disabled = !total;
      el("btn-gondola-xlsx").disabled = !total;
      el("btn-gondola-ver").textContent = `👁 Ver e imprimir ${total} ${total === 1 ? "etiqueta" : "etiquetas"}`;
      const box = el("gondola-list");
      box.innerHTML = "";
      items.forEach(({ p, q }) => {
        const fila = document.createElement("div");
        fila.className = "flex items-center gap-1 py-2";
        const b = 'type="button" class="w-7 h-7 rounded-lg bg-slate-100 font-black text-slate-700 cursor-pointer"';
        fila.innerHTML = `<span class="min-w-0 flex-1 text-sm font-semibold text-slate-800 truncate">${escapeHtml(p.nombre)}</span>
          <button ${b} data-d="-1" aria-label="Menos copias">−</button><span class="w-6 text-center text-sm font-bold">${q}</span><button ${b} data-d="1" aria-label="Más copias">+</button>
          <button type="button" data-car class="ml-1 px-1.5 h-7 rounded-lg text-[10px] font-black bg-slate-100 text-slate-600 cursor-pointer" title="Pasar a carteles">CARTEL</button>
          <button ${b} data-d="0" aria-label="Quitar">✕</button>`;
        fila.querySelectorAll("[data-d]").forEach((bt) =>
          bt.addEventListener("click", () => {
            const d = Number(bt.dataset.d);
            gondolaGuardar(gondolaLeer().map((x) => (x.c !== p.codigo_barras ? x : d ? { ...x, q: Math.max(1, Math.min(99, x.q + d)) } : null)).filter(Boolean));
          })
        );
        fila.querySelector("[data-car]").addEventListener("click", () => {
          cartelesAgregar(p);
          gondolaQuitar(p);
        });
        box.appendChild(fila);
      });
    }
    function gondolaEtiquetas() {
      const etiquetas = [];
      const sinPrecio = [];
      gondolaItems().forEach(({ p, q }) => {
        const precio = parseNumOrNull(p.precio_regular);
        if (!(precio > 0)) return sinPrecio.push(p.nombre);
        for (let i = 0; i < q; i++) etiquetas.push({ barras: String(p.codigo_barras || ""), interno: String(p.codigo_interno || ""), nombre: p.nombre || "", precio });
      });
      document.getElementById("gondola-aviso").textContent = sinPrecio.length ? `Sin precio cargado, no salen en el PDF: ${sinPrecio.join(", ")}` : "";
      return etiquetas;
    }
    /** Una etiqueta: nombre, precio grande con los centavos chicos, marca, código interno, barras y fecha. */
    function pdfEtiquetaGondola(e, x, y, cw, ch, fecha, k = 1) {
      // Con k < 1 se dibuja la misma etiqueta y se achica toda junta (letras, barras y líneas), sin cambiar el diseño
      if (k !== 1) return `q ${pdfN(k)} 0 0 ${pdfN(k)} ${pdfN(x)} ${pdfN(y)} cm\n` + pdfEtiquetaGondola(e, 0, 0, cw / k, ch / k, fecha, 1) + "Q\n";
      let s = pdfCaja(x + 1, y + 1, cw - 2, ch - 2, 0.7);
      const yb = y + ch * 0.26;
      s += pdfLin(x + 1, yb, x + cw - 1, yb, 0.7);
      // En un renglón va con letra 11; si no entra así, en dos renglones con letra 9.5
      let nombre = pdfLineas(e.nombre, 11, "F1", cw - 14, 1);
      if (pdfAncho(nombre[0], 11, "F1") > cw - 14) nombre = pdfLineas(e.nombre, 9.5, "F1", 0, 2); // (0: partirlo siempre)
      const tn = nombre.length > 1 ? 9.5 : 11;
      nombre.forEach((l, k) => (s += pdfTxt(l, x + 7, y + ch - 14 - k * 11, tn, { al: "c", max: cw - 14 })));
      // Precio con la letra de las etiquetas del sistema (F5): "$ 2,485" grande y los centavos chicos arriba
      const [ent, dec] = precioPartes(e.precio);
      const grande = "$ " + ent;
      let S = 32; // en la hoja queda de unos 7 mm de alto, como en las etiquetas del sistema
      const ancho = (S) => pdfAncho(grande, S, "F5") + pdfAncho("." + dec, S * 0.45, "F5");
      while (S > 14 && ancho(S) > cw - 20) S -= 1;
      let px = x + (cw - ancho(S)) / 2;
      const base = yb + (ch * 0.48) * 0.28 + (nombre.length > 1 ? 0 : 3);
      s += pdfTxt(grande, px, base, S, { f: "F5" });
      px += pdfAncho(grande, S, "F5");
      s += pdfTxt("." + dec, px, base + S * 0.33, S * 0.45, { f: "F5" });
      s += pdfTxt(MARCA_CARTEL, x + cw - 8 - pdfAncho(MARCA_CARTEL, 9, "F1"), yb + 5, 9);
      const cod = e.interno ? "Cod: " + e.interno : "";
      const wf = pdfAncho(fecha, 6.5, "F4");
      const wc = pdfAncho(cod, 6.5, "F4");
      s += pdfTxt(cod, x + 6, y + 13, 6.5, { f: "F4" }) + pdfTxt(fecha, x + cw - 6 - wf, y + 13, 6.5, { f: "F4" });
      const bx = x + 6 + wc + 6;
      const bw = x + cw - 6 - wf - 6 - bx;
      const b = pdfBarras(e.barras, bx, y + 9, bw, ch * 0.26 - 13);
      s += b.ops + pdfTxt(b.texto, bx, y + 3, 5.5, { f: "F4", al: "c", max: bw });
      return s;
    }
    // Hoja de etiquetas como la del sistema de la empresa: recuadros de 59.8 × 34.6 mm, 21 por hoja (3 × 7),
    // con 1 mm entre etiquetas, centrada a lo ancho y a 10 mm del borde de arriba.
    const MM = 72 / 25.4;
    const GONDOLA_HOJA = { cols: 3, filas: 7, caja: [59.8 * MM, 34.6 * MM], espacio: 1 * MM, arriba: 10.1 * MM };
    /** Medidas de la hoja de etiquetas: columnas, filas, tamaño de cada una, márgenes y escala del dibujo. */
    function gondolaGrilla() {
      const t = GONDOLA_HOJA;
      const base = 111.13; // alto de la etiqueta tal como se dibuja; se achica toda junta hasta la medida de la hoja
      // El recuadro se dibuja 1 punto (achicado) hacia adentro: se agranda la celda para que se vea justo de la medida
      const ch = t.caja[1] / (1 - 2 / base);
      const k = ch / base;
      const cw = t.caja[0] + 2 * k;
      const gx = t.espacio - 2 * k;
      const gy = t.espacio - 2 * k;
      const mx = (PDF_W - t.cols * cw - (t.cols - 1) * gx) / 2;
      const my = t.arriba - k;
      return { cols: t.cols, filas: t.filas, porHoja: t.cols * t.filas, cw, ch, gx, gy, mx, my, k };
    }
    function gondolaPdf(etiquetas, fecha) {
      return pdfDocumento(gondolaPaginas(etiquetas, fecha));
    }
    function fechaHoyTexto() {
      const h = new Date();
      return `${String(h.getDate()).padStart(2, "0")}/${String(h.getMonth() + 1).padStart(2, "0")}/${h.getFullYear()}`;
    }
    function gondolaDescargarPdf() {
      const etiquetas = gondolaEtiquetas();
      if (!etiquetas.length) return;
      descargarArchivo(gondolaPdf(etiquetas, fechaHoyTexto()), nombrePdfHoy("etiquetas_gondola"), "application/pdf");
      gondolaPreguntarVaciar();
    }
    /** Después de imprimir o bajar el PDF: pregunta si ya se imprimieron, para vaciar la lista y no repetirlas. */
    function gondolaPreguntarVaciar() {
      const box = document.getElementById("gondola-impresas");
      if (!box || !gondolaItems().length) return;
      box.classList.remove("hidden");
      box.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    function gondolaImpresasOcultar() {
      document.getElementById("gondola-impresas")?.classList.add("hidden");
    }

    // VISTA PREVIA DE LAS ETIQUETAS: se dibujan en pantalla las mismas hojas del PDF (las mismas órdenes de
    // dibujo), así se ve exactamente lo que va a salir, y desde ahí se imprime o se baja el PDF.
    let fuentePrecioLista = null;
    function cargarFuentePrecio() {
      if (!fuentePrecioLista) {
        fuentePrecioLista = (async () => {
          try {
            const bin = atob(FUENTE_PRECIO);
            const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
            const f = new FontFace("PrecioEtiqueta", bytes.buffer);
            await f.load();
            document.fonts.add(f);
          } catch {}
        })();
      }
      return fuentePrecioLista;
    }
    const FUENTES_PANTALLA = {
      F1: (s) => `bold ${s}px Arial, Helvetica, sans-serif`,
      F2: (s) => `bold ${s}px "Courier New", Courier, monospace`,
      F3: (s) => `italic bold ${s}px Arial, Helvetica, sans-serif`,
      F4: (s) => `${s}px "Courier New", Courier, monospace`,
      F5: (s) => `${s}px PrecioEtiqueta, "Courier New", monospace`
    };
    /** Dibuja en un canvas las órdenes de una página del PDF (las pocas que usa esta app). */
    function pdfDibujarPagina(ctx, ops, esc) {
      ctx.setTransform(esc, 0, 0, -esc, 0, PDF_H * esc);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, PDF_W, PDF_H);
      ctx.fillStyle = ctx.strokeStyle = "#000";
      const pila = [];
      let txt = { f: "F1", s: 10, z: 100, x: 0, y: 0 };
      const tokens = ops.match(/\((?:\\.|[^\\)])*\)|\/[A-Za-z0-9]+|-?\d*\.?\d+|[A-Za-z*]+/g) || [];
      const n = (i) => Number(pila[pila.length - i]);
      const color = () => `rgb(${n(3) * 255}, ${n(2) * 255}, ${n(1) * 255})`;
      for (const t of tokens) {
        if (t[0] === "(" || t[0] === "/" || /^-?\d*\.?\d+$/.test(t)) {
          pila.push(t);
          continue;
        }
        switch (t) {
          case "q": ctx.save(); break;
          case "Q": ctx.restore(); break;
          case "cm": ctx.transform(n(6), n(5), n(4), n(3), n(2), n(1)); break;
          case "rg": ctx.fillStyle = color(); break;
          case "RG": ctx.strokeStyle = color(); break;
          case "w": ctx.lineWidth = n(1); break;
          case "m": ctx.beginPath(); ctx.moveTo(n(2), n(1)); break;
          case "l": ctx.lineTo(n(2), n(1)); break;
          case "re": ctx.beginPath(); ctx.rect(n(4), n(3), n(2), n(1)); break;
          case "f": ctx.fill(); break;
          case "S": ctx.stroke(); break;
          case "BT": txt = { ...txt, x: 0, y: 0, z: 100 }; break;
          case "Tf": txt.f = pila[pila.length - 2].slice(1); txt.s = n(1); break;
          case "Tz": txt.z = n(1); break;
          case "Td": txt.x += n(2); txt.y += n(1); break;
          case "Tj": {
            const s = pila[pila.length - 1].slice(1, -1).replace(/\\(.)/g, "$1");
            ctx.save();
            ctx.translate(txt.x, txt.y);
            ctx.scale(1, -1);
            ctx.font = (FUENTES_PANTALLA[txt.f] || FUENTES_PANTALLA.F1)(txt.s);
            // Mismo ancho que en el PDF, aunque la letra de la pantalla sea un poco distinta
            const medida = ctx.measureText(s).width;
            const ancho = (pdfAncho(s, txt.s, txt.f) * txt.z) / 100;
            if (medida > 0) ctx.scale(ancho / medida, 1);
            ctx.fillText(s, 0, 0);
            ctx.restore();
            break;
          }
        }
        pila.length = 0;
      }
    }
    function gondolaPaginas(etiquetas, fecha) {
      const g = gondolaGrilla();
      const paginas = [];
      for (let i = 0; i < etiquetas.length; i += g.porHoja) {
        let s = "";
        etiquetas.slice(i, i + g.porHoja).forEach((e, n) => {
          s += pdfEtiquetaGondola(e, g.mx + (n % g.cols) * (g.cw + g.gx), PDF_H - g.my - Math.floor(n / g.cols) * (g.ch + g.gy) - g.ch, g.cw, g.ch, fecha, g.k);
        });
        paginas.push(s);
      }
      return paginas;
    }
    function hojaCanvas(ops, esc) {
      const c = document.createElement("canvas");
      c.width = Math.round(PDF_W * esc);
      c.height = Math.round(PDF_H * esc);
      pdfDibujarPagina(c.getContext("2d"), ops, esc);
      return c;
    }
    /** Imprime las hojas ya dibujadas (como imágenes de una hoja A4 cada una), sin ventanas emergentes. */
    function imprimirHojas(paginas, alTerminar) {
      let area = document.getElementById("print-area");
      if (!area) {
        area = document.createElement("div");
        area.id = "print-area";
        document.body.appendChild(area);
      }
      area.innerHTML = "";
      paginas.forEach((ops) => {
        const img = document.createElement("img");
        img.className = "hoja-img";
        img.alt = "";
        img.src = hojaCanvas(ops, 300 / 72).toDataURL("image/png"); // 300 puntos por pulgada: barras nítidas
        area.append(img);
      });
      document.body.classList.add("imprimiendo");
      const limpiar = () => {
        document.body.classList.remove("imprimiendo");
        area.innerHTML = "";
        window.removeEventListener("afterprint", limpiar);
        if (alTerminar) alTerminar();
      };
      window.addEventListener("afterprint", limpiar);
      setTimeout(() => window.print(), 250);
    }
    async function gondolaVistaPrevia() {
      const etiquetas = gondolaEtiquetas();
      if (!etiquetas.length) return;
      await cargarFuentePrecio();
      const fecha = fechaHoyTexto();
      const paginas = gondolaPaginas(etiquetas, fecha);
      document.getElementById("gondola-preview")?.remove();
      const fondo = document.createElement("div");
      fondo.id = "gondola-preview";
      fondo.className = "fixed inset-0 z-50 bg-slate-600 flex flex-col";
      fondo.setAttribute("role", "dialog");
      fondo.setAttribute("aria-label", "Vista previa de las etiquetas de góndola");
      const barra = document.createElement("div");
      barra.className = "flex flex-wrap items-center gap-2 bg-white px-3 py-2 shadow";
      const titulo = document.createElement("p");
      titulo.className = "flex-1 min-w-[10rem] text-xs sm:text-sm font-bold text-slate-800";
      titulo.textContent = `Vista previa · ${etiquetas.length} ${etiquetas.length === 1 ? "etiqueta" : "etiquetas"} · ${paginas.length} ${paginas.length === 1 ? "hoja" : "hojas"} A4`;
      const boton = (texto, clase, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "px-3 py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer " + clase;
        b.textContent = texto;
        b.addEventListener("click", fn);
        return b;
      };
      // El botón "atrás" del celular cierra la vista previa (y no sale de la pantalla de la app)
      let conHistoria = false;
      try {
        history.pushState({ vistaPrevia: 1 }, "");
        conHistoria = true;
      } catch {}
      const quitar = () => {
        fondo.remove();
        document.removeEventListener("keydown", tecla);
        window.removeEventListener("popstate", quitar);
      };
      const cerrar = () => {
        if (conHistoria && history.state && history.state.vistaPrevia) history.back(); // dispara popstate → quitar
        else quitar();
      };
      const tecla = (e) => {
        if (e.key === "Escape") cerrar();
      };
      document.addEventListener("keydown", tecla);
      window.addEventListener("popstate", quitar);
      barra.append(
        titulo,
        boton("🖨 Imprimir", "bg-blue-600 hover:bg-blue-700 text-white", () =>
          imprimirHojas(paginas, () => {
            cerrar();
            gondolaPreguntarVaciar();
          })
        ),
        boton("⬇ Bajar PDF", "bg-slate-800 hover:bg-slate-900 text-white", () => {
          descargarArchivo(gondolaPdf(etiquetas, fecha), nombrePdfHoy("etiquetas_gondola"), "application/pdf");
          cerrar();
          gondolaPreguntarVaciar();
        }),
        boton("✕ Cerrar", "bg-slate-100 hover:bg-slate-200 text-slate-700", cerrar)
      );
      barra.lastChild.dataset.cerrar = "";
      const hojas = document.createElement("div");
      hojas.className = "flex-1 overflow-auto p-3 sm:p-6 flex flex-col items-center gap-4";
      const esc = Math.min(3, Math.max(1.5, (Math.min(window.innerWidth, 900) * (window.devicePixelRatio || 1)) / PDF_W));
      paginas.forEach((ops, i) => {
        const c = hojaCanvas(ops, esc);
        c.className = "w-full max-w-[900px] h-auto bg-white shadow-lg";
        c.setAttribute("aria-label", `Hoja ${i + 1}`);
        hojas.append(c);
      });
      fondo.append(barra, hojas);
      document.body.append(fondo);
    }
    function gondolaDescargarExcel() {
      const filas = gondolaItems().map(({ p, q }) => [String(p.codigo_barras || ""), String(p.codigo_interno || ""), p.nombre || "", parseNumOrNull(p.precio_regular) ?? "", q]);
      if (filas.length) excelGuardar(nombreArchivoHoy("etiquetas_gondola"), "etiquetas", [["Cód. barras", "Cód. int.", "Producto", "Precio", "Copias"], ...filas], [16, 10, 44, 12, 8]);
    }

    /**
     * "Falta en góndola" (administrador): con oferta vigente el producto va a la lista de carteles;
     * sin oferta, a la de etiquetas de góndola. Devuelve "carteles" o "gondola".
     */
    function faltanteEnrutar(p) {
      if (getPriceSummary(withSiblingOffer(p)).kind !== "regular") {
        gondolaQuitar(p);
        cartelesAgregar(p);
        return "carteles";
      }
      cartelesQuitar(p);
      gondolaAgregar(p);
      return "gondola";
    }
    function faltanteDesenrutar(p) {
      gondolaQuitar(p);
      cartelesQuitar(p);
    }
