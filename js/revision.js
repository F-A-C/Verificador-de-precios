// Precios raros, consulta de varios códigos, revisión de datos, historial y contador.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // ----- Avisos de precios raros al cargar el archivo del día (administrador) -----
    /** Ofertas de esos artículos más caras que el precio regular (error de carga). Con iguales = true, las que quedaron igual al regular (precio destacado). */
    function ofertasMasCaras(internos, iguales = false) {
      const q = new Set(internos.map((x) => String(x || "").trim()).filter(Boolean));
      const res = [];
      const vistos = new Set();
      products.forEach((p) => {
        const i = String(p.codigo_interno || "").trim();
        if (!q.has(i) || vistos.has(i) || !tieneOferta(p)) return;
        const o = parseNumOrNull(p.precio_oferta);
        const r = parseNumOrNull(p.precio_regular);
        if (o === null || r === null) return;
        // Iguales: menos de medio centavo de diferencia (lo mismo que se ve en pantalla)
        const igual = Math.abs(o - r) < 0.005;
        if (iguales ? igual : o > r && !igual) {
          vistos.add(i);
          res.push(p);
        }
      });
      return res;
    }
    function historialDeProducto(p) {
      const i = String(p.codigo_interno || "").trim();
      return i ? historialPreciosLeer().filter((x) => x.i === i).reverse() : [];
    }
    function actualizarOffline() {
      const box = document.getElementById("aviso-offline");
      if (navigator.onLine === false) {
        const f = formatPublishedDate(lsGet(SHARED_KEY));
        box.textContent = "Sin conexión: estás viendo el catálogo " + (f ? "del " + f : "guardado en este dispositivo") + ". Los precios pueden no ser los de hoy.";
        box.classList.remove("hidden");
      } else box.classList.add("hidden");
    }
    // ----- Consulta de varios códigos a la vez (para todos) -----
    function consultarVarios(texto) {
      const lineas = [];
      String(texto || "")
        .split(/\r?\n|;/)
        .map((x) => x.trim())
        .filter(Boolean)
        .forEach((l) => (/^[\d\s]+$/.test(l) ? l.split(/\s+/) : [l]).forEach((x) => lineas.push(x)));
      return [...new Set(lineas)].slice(0, 200).map((l) => {
        const meta = applyScanRule(l, false);
        const hallado = findProduct(meta.candidates, false);
        let p = hallado ? hallado.product : null;
        let nota = "";
        if (!p) {
          const r = searchByText(l);
          if (r.length) {
            p = r[0];
            if (r.length > 1) nota = `${r.length} coincidencias: se muestra la primera`;
          }
        }
        if (!p) return { consulta: l, ok: false };
        const s = getPriceSummary(withSiblingOffer(p));
        let oferta = "";
        if (s.kind !== "regular") oferta = (s.destacada ? "DESTACADO" : s.pct ? s.pct + "% OFF" : "OFERTA") + (s.units ? ` llevando ${s.units}` : "") + (s.vence ? ` · ${s.vence}` : "");
        return { consulta: l, ok: true, nombre: p.nombre || "", interno: String(p.codigo_interno || ""), precio: s.price, regular: s.regular, oferta, nota, combo: Boolean(p.es_combo) };
      });
    }
    /** Imprime los carteles desde esta misma página (sin ventanas emergentes): 8 por hoja A4. */
    function abrirImpresion(bloques) {
      let area = document.getElementById("print-area");
      if (!area) {
        area = document.createElement("div");
        area.id = "print-area";
        document.body.appendChild(area);
      }
      const hojas = [];
      for (let i = 0; i < bloques.length; i += 8) hojas.push(`<div class="pag">${bloques.slice(i, i + 8).join("")}</div>`);
      area.innerHTML = hojas.join("");
      area.style.setProperty("--mm-cartel", margenCartelMm() + "mm");
      document.body.classList.add("imprimiendo");
      const limpiar = () => {
        document.body.classList.remove("imprimiendo");
        window.removeEventListener("afterprint", limpiar);
      };
      window.addEventListener("afterprint", limpiar);
      setTimeout(() => window.print(), 150);
    }
    function imprimirCartel(producto) {
      abrirImpresion([cartelBloque(producto)]);
    }
    /** Ofertas vigentes, una por artículo (la de mayor descuento si hay varias). */
    function ofertasVigentes(lista) {
      const mejor = new Map();
      lista.forEach((p) => {
        if (!tieneOferta(p)) return;
        const q = withSiblingOffer(p);
        const s = getPriceSummary(q);
        if (s.kind === "regular") return;
        const clave = String(p.codigo_interno || "").trim() || "b:" + p.codigo_barras;
        const pct = s.pct || 0;
        const prev = mejor.get(clave);
        if (!prev || pct > prev.pct) mejor.set(clave, { p: q, s, pct, sector: String(p.sector || "").trim() || "(sin sector)", desde: parseDateAR(q.desde) });
      });
      return [...mejor.values()];
    }
    /** Filtra por sector y por "nuevas esta semana" (empiezan entre 7 días antes y 7 días después de hoy) y ordena. */
    function filtrarVigentes(todas, sector, soloNuevas, orden) {
      const hoy = new Date();
      const hoy0 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
      let l = todas.filter((o) => (!sector || o.sector === sector) && (!soloNuevas || (o.desde && Math.abs(o.desde.getTime() - hoy0) <= 7 * 86400000)));
      l = l.slice().sort((a, b) => (orden === "nombre" ? String(a.p.nombre).localeCompare(String(b.p.nombre)) : b.pct - a.pct || String(a.p.nombre).localeCompare(String(b.p.nombre))));
      return l;
    }
    function mostrarVigentes() {
      const box = document.getElementById("extra-list");
      const todas = ofertasVigentes(products);
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      if (!todas.length) {
        box.textContent = "No hay ofertas vigentes.";
        return;
      }
      const sectores = [...new Set(todas.map((o) => o.sector))].sort();
      box.innerHTML = `
        <p class="font-bold text-slate-900">Ofertas vigentes</p>
        <div class="flex flex-wrap items-center gap-2">
          <select id="vig-sector" class="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white"><option value="">Todos los sectores</option>${sectores.map((s) => `<option>${escapeHtml(s)}</option>`).join("")}</select>
          <select id="vig-orden" class="border border-slate-300 rounded-lg px-2 py-1.5 text-xs bg-white"><option value="desc">Mayor descuento primero</option><option value="nombre">Por nombre</option></select>
          <label class="flex items-center gap-1.5 text-xs font-semibold text-slate-700"><input id="vig-nuevas" type="checkbox" /> Solo las nuevas de esta semana</label>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span id="vig-cuenta" class="font-semibold text-slate-700"></span>
          <button id="vig-xlsx" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">⬇ Descargar lista</button>
          <button id="vig-agregar" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white cursor-pointer">＋ Agregar a la lista de carteles</button>
          <button id="vig-print" type="button" class="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">🖨 Imprimir carteles</button>
        </div>
        <input id="vig-filtro" type="search" placeholder="Buscar en las ofertas…" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
        <div id="vig-tabla" class="max-h-80 overflow-auto"></div>`;
      const sel = () => {
        const q = normalizeText(document.getElementById("vig-filtro").value).trim();
        const l = filtrarVigentes(todas, document.getElementById("vig-sector").value, document.getElementById("vig-nuevas").checked, document.getElementById("vig-orden").value);
        return q ? l.filter((o) => normalizeText(`${o.p.nombre || ""} ${o.p.codigo_interno || ""} ${o.p.codigo_barras || ""} ${o.sector}`).includes(q)) : l;
      };
      const filaDe = (o) => [String(o.p.codigo_interno || ""), o.p.nombre || "", o.s.price > 0 ? formatMoney(o.s.price) : "", o.pct ? `${o.pct}%` : "", o.p.hasta || "", o.sector];
      const cab = ["Cód. int.", "Producto", "Oferta", "Descuento", "Hasta", "Sector"];
      function pintar() {
        const l = sel();
        document.getElementById("vig-cuenta").textContent = `${l.length} ofertas`;
        document.getElementById("vig-tabla").innerHTML = `<table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500">${cab.map((c) => `<th class="pr-2">${c}</th>`).join("")}</tr></thead><tbody>${l
          .map((o) => `<tr class="border-t border-slate-200">${filaDe(o).map((c, i) => `<td class="py-1.5 pr-2 align-top" data-label="${escapeHtml(cab[i])}">${escapeHtml(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`;
      }
      ["vig-sector", "vig-orden", "vig-nuevas"].forEach((id) => document.getElementById(id).addEventListener("change", pintar));
      document.getElementById("vig-filtro").addEventListener("input", pintar);
      document.getElementById("vig-xlsx").addEventListener("click", async () => {
        if (!(await cargarXLSX())) return;
        const ws = window.XLSX.utils.aoa_to_sheet([cab, ...sel().map(filaDe)]);
        ws["!cols"] = [{ wch: 12 }, { wch: 40 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 18 }];
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, "ofertas");
        window.XLSX.writeFile(wb, nombreArchivoHoy("ofertas_vigentes"));
      });
      document.getElementById("vig-agregar").addEventListener("click", () => {
        const l = sel();
        if (!l.length) return;
        const n = cartelesAgregarVarios(l.map((o) => o.p));
        cartelesAbierto = true;
        cartelesRender();
        document.getElementById("vig-cuenta").textContent = `${n} agregados a la lista de carteles${l.length - n ? ` (${l.length - n} ya estaban)` : ""}. Se imprimen desde Carteles.`;
      });
      document.getElementById("vig-print").addEventListener("click", () => {
        const l = sel();
        if (!l.length) return;
        if (l.length > 40 && !window.confirm(`Se van a imprimir ${l.length} carteles (8 por hoja: ${Math.ceil(l.length / 8)} hojas). ¿Seguir?`)) return;
        abrirImpresion(l.map((o) => cartelBloque(o.p)));
      });
      pintar();
    }
    /** Copia de seguridad: todo el catálogo de este dispositivo en un archivo. */
    function textoCopiaSeguridad() {
      return JSON.stringify({ tipo: "copia_catalogo", fecha: new Date().toISOString(), productos: products, historial: historialPreciosLeer(), stock: stockLeer() });
    }
    function restaurarCopia(texto) {
      let data;
      try {
        data = JSON.parse(texto);
      } catch {
        return { ok: false, msg: "El archivo no es una copia válida." };
      }
      const lista = Array.isArray(data) ? data : data && Array.isArray(data.productos) ? data.productos : null;
      if (!lista || !lista.length || !lista.every((x) => x && typeof x === "object" && (x.codigo_barras || x.codigo_interno))) {
        return { ok: false, msg: "El archivo no parece una copia del catálogo." };
      }
      const copia = tomarRespaldo();
      products = lista.map((p) => ({ ...PRODUCT_SHAPE, ...p }));
      const guardado = saveProducts(products);
      confirmarRespaldo(copia, "restaurar una copia de seguridad");
      if (data && !Array.isArray(data) && Array.isArray(data.historial)) lsSet(HISTPRECIOS_KEY, JSON.stringify(data.historial.slice(-HISTPRECIOS_MAX)));
      if (data && data.stock && typeof data.stock === "object" && !Array.isArray(data.stock)) stockGuardar(data.stock);
      stockRender();
      renderCatalogTable();
      renderQuickSamples();
      renderSummary();
      return { ok: true, msg: `Se restauraron ${products.length} productos.${guardado ? "" : " ⚠ No se pudo guardar en este dispositivo."}` };
    }
    const DIAS_AVISO_ADMIN = 2;
    const COPIA_KEY = "verificador_ultima_copia_v1";
    const PRIMER_USO_KEY = "verificador_primer_uso_v1";
    const DIAS_COPIA = 7;
    /** Aviso al administrador: cambios sin publicar o hace días que no publica. */
    function renderAvisoAdmin() {
      const box = document.getElementById("admin-aviso");
      if (!box) return;
      const iso = lsGet(SHARED_KEY);
      const dias = iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null;
      let msg = "";
      // Partes que llevan a una lista al tocarlas (data-ir)
      const partes = [];
      const conLista = (texto, ir) => {
        partes.push({ texto, ir });
        msg += (msg ? " " : "") + texto;
      };
      if (!PUBLICA || catalogoMasNuevo) msg = ""; // con un catálogo publicado más nuevo, el aviso es ese (abajo)
      else if (isDirty()) msg = "Hay cambios sin publicar: los demás celulares siguen viendo el catálogo anterior.";
      else if (lsGet(PUB_FALLO_KEY)) msg = "La última publicación no llegó a la página (falló GitHub): publicá de nuevo el catálogo.";
      else if (dias === null) msg = "Todavía no se publicó el catálogo compartido.";
      else if (dias >= DIAS_AVISO_ADMIN) msg = `Hace ${dias} días que no se publica el catálogo. Revisá que los precios y las ofertas estén al día.`;
      if (PUBLICA && catalogoMasNuevo) conLista(`${textoCatalogoMasNuevo(catalogoMasNuevo)} Tocá acá para traerlo antes de cargar o publicar.`, "traer");
      box.dataset.traer = catalogoMasNuevo ? "1" : "0";
      const vHoy = ofertasVencenHoy(products).length;
      const vManana = ofertasVencenManana(products).length;
      if (vHoy) conLista(`${vHoy} ${vHoy === 1 ? "oferta vence" : "ofertas vencen"} HOY: tocá acá para ${vHoy === 1 ? "verla" : "verlas"} y retirar los carteles al cierre.`, "hoy");
      if (vManana) conLista(`${vManana} ${vManana === 1 ? "oferta vence" : "ofertas vencen"} MAÑANA: tocá acá para ${vManana === 1 ? "verla" : "verlas"} y tener listo el cambio de carteles.`, "manana");
      box.dataset.hoy = String(vHoy);
      box.dataset.manana = String(vManana);
      box.dataset.vencen = String(vHoy + vManana);
      const retirar = ofertasVencidasRecientes(products, 3).length;
      if (retirar) msg += (msg ? " " : "") + `${retirar} ${retirar === 1 ? "oferta venció" : "ofertas vencieron"} en los últimos 3 días: retirá sus carteles de la góndola.`;
      box.dataset.retirar = String(retirar);
      const empiezan = ofertasQueEmpiezan(products, 2).length;
      if (empiezan) msg += (msg ? " " : "") + `${empiezan} ${empiezan === 1 ? "oferta empieza" : "ofertas empiezan"} en los próximos 2 días: tené listos sus carteles.`;
      box.dataset.empiezan = String(empiezan);
      if (!lsGet(PRIMER_USO_KEY)) lsSet(PRIMER_USO_KEY, new Date().toISOString());
      const baseCopia = lsGet(COPIA_KEY) || lsGet(PRIMER_USO_KEY);
      const diasCopia = baseCopia ? Math.floor((Date.now() - new Date(baseCopia).getTime()) / 86400000) : 0;
      if (diasCopia >= DIAS_COPIA) msg += (msg ? " " : "") + `Hace ${diasCopia} días que no bajás una copia de seguridad (catálogo e historial de precios): tocá acá para ir al botón.`;
      box.dataset.copia = diasCopia >= DIAS_COPIA ? "1" : "0";
      box.classList.toggle("hidden", !msg);
      // Las partes con lista quedan subrayadas y se pueden tocar por separado
      let html = msg ? escapeHtml("⚠ " + msg) : "";
      partes.forEach((x) => {
        html = html.replace(escapeHtml(x.texto), `<span data-ir="${x.ir}" class="block my-1 underline cursor-pointer">${escapeHtml(x.texto)}</span>`);
      });
      box.innerHTML = html;
      // Punto de aviso en el botón de Productos (donde está el aviso)
      tabAdmin.querySelector(".nav-txt").textContent = msg ? "Productos ●" : "Productos";
    }
    // ----- Revisión de datos del catálogo -----
    const TITULO_PRECIOS_DISTINTOS = "Mismo código interno con distinto precio regular";

    /** Busca problemas probables en los datos. Devuelve grupos { titulo, items }. No cambia nada. */
    function revisarCatalogo(lista) {
      const grupos = [];
      const add = (titulo, items) => {
        if (items.length) grupos.push({ titulo, items });
      };
      const porInterno = new Map();
      lista.forEach((p) => {
        const k = String(p.codigo_interno ?? "").trim();
        if (p.es_combo || !k) return;
        if (!porInterno.has(k)) porInterno.set(k, []);
        porInterno.get(k).push(p);
      });
      const distintos = preciosDistintos(lista).map((g) => `${g.nombre} (int. ${g.interno}): ${g.opciones.map((o) => formatMoney(o.precio)).join(" / ")}`);
      add(TITULO_PRECIOS_DISTINTOS, distintos);

      const combosRotos = [];
      lista.forEach((c) => {
        if (!c.es_combo) return;
        partesCombo(c.codigo_interno).forEach((i) => {
          if (!porInterno.has(i)) combosRotos.push(`${c.nombre}: no está en el catálogo el producto con código interno ${i}`);
        });
      });
      add("Combos con un producto que no está en el catálogo", combosRotos);

      const alReves = [];
      const fechaMala = [];
      const masCara = [];
      const sinPrecio = [];
      lista.forEach((p) => {
        const d = p.desde ? parseDateAR(p.desde) : null;
        const h = p.hasta ? parseDateAR(p.hasta) : null;
        if ((p.desde && !d) || (p.hasta && !h)) fechaMala.push(`${p.nombre}: ${p.desde || "—"} a ${p.hasta || "—"}`);
        else if (d && h && h.getTime() < d.getTime()) alReves.push(`${p.nombre}: desde ${p.desde} hasta ${p.hasta}`);
        const reg = parseNumOrNull(p.precio_regular);
        const of = parseNumOrNull(p.precio_oferta);
        if (tieneOferta(p) && reg > 0 && of > reg) masCara.push(`${p.nombre}: regular ${formatMoney(reg)}, oferta ${formatMoney(of)}`);
        if (faltaPrecio(p)) sinPrecio.push(p.nombre || p.codigo_barras);
      });
      add("Ofertas con la fecha Hasta anterior a la fecha Desde", alReves);
      add("Ofertas con una fecha que no se entiende", fechaMala);
      add("Ofertas con el precio más caro que el regular", masCara);
      add("Productos sin precio regular", sinPrecio);
      return grupos;
    }
    function mostrarRevision() {
      const box = document.getElementById("extra-list");
      box.classList.remove("hidden");
      const grupos = revisarCatalogo(products);
      if (!grupos.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = "✓ No se encontraron problemas en los datos del catálogo.";
        return;
      }
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-3";
      box.innerHTML =
        `<p class="font-bold text-slate-900">Revisión de datos: ${grupos.length} ${grupos.length === 1 ? "tema" : "temas"} para mirar</p>` +
        grupos
          .map(
            (g) => `<div><p class="font-bold text-amber-800">⚠ ${escapeHtml(g.titulo)}: ${g.items.length}</p>${g.titulo === TITULO_PRECIOS_DISTINTOS ? '<button type="button" data-elegir-precios class="mt-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">Elegir el precio de cada uno</button>' : ""}
            <ul class="list-disc pl-5 mt-1 text-slate-700 max-h-48 overflow-auto">${g.items.slice(0, 40).map((i) => `<li>${escapeHtml(i)}</li>`).join("")}${g.items.length > 40 ? `<li>y ${g.items.length - 40} más…</li>` : ""}</ul></div>`
          )
          .join("");
      box.querySelector("[data-elegir-precios]")?.addEventListener("click", mostrarPreciosDistintos);
    }

    /**
     * Artículos con varios precios regulares según el código de barras: se elige el correcto de cada uno
     * (viene marcado el más repetido) y se pone en todos sus códigos.
     */
    function mostrarPreciosDistintos() {
      const box = document.getElementById("extra-list");
      box.classList.remove("hidden");
      const grupos = preciosDistintos(products);
      if (!grupos.length) {
        box.className = "text-xs sm:text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3.5";
        box.textContent = "✓ Cada artículo tiene un solo precio regular en todos sus códigos de barras.";
        return;
      }
      const filas = grupos
        .map(
          (g, k) => `<tr class="border-t border-slate-200 align-top">
            <td class="py-2 pr-2" data-label="Producto"><span class="font-bold">${escapeHtml(g.nombre)}</span><br /><span class="text-slate-500">Int. ${escapeHtml(g.interno)} · ${g.productos.length} códigos</span></td>
            <td class="py-2" data-label="Precio correcto"><div class="flex flex-col">${g.opciones
              .map(
                (o, j) => `<label class="flex items-center gap-2 py-0.5 cursor-pointer"><input type="radio" name="precio-${k}" value="${o.precio}" ${j === 0 ? "checked" : ""} /> <strong>${formatMoney(o.precio)}</strong> <span class="text-slate-500">(${o.n} ${o.n === 1 ? "código" : "códigos"})</span></label>`
              )
              .join("")}<label class="flex items-center gap-2 py-0.5 cursor-pointer text-slate-500"><input type="radio" name="precio-${k}" value="" /> Dejar como está</label></div></td>
          </tr>`
        )
        .join("");
      box.className = "text-xs sm:text-sm bg-white border border-slate-200 rounded-xl p-3.5 space-y-2";
      box.innerHTML = `
        <p class="font-bold text-slate-900">Artículos con distinto precio según el código de barras: ${grupos.length}</p>
        <p class="text-slate-600">Elegí el precio correcto de cada uno (viene marcado el que más se repite) y se pone en todos sus códigos. Si no estás seguro, elegí "Dejar como está": el archivo de precios del día también los corrige cuando trae ese artículo.</p>
        <div class="max-h-96 overflow-auto"><table class="tabla-tarjetas w-full text-left"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Producto</th><th>Precio correcto</th></tr></thead><tbody>${filas}</tbody></table></div>
        <button id="btn-unificar-precios" type="button" class="w-full px-4 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">Poner los precios elegidos</button>
        <p id="unificar-msg" class="font-bold"></p>`;
      document.getElementById("btn-unificar-precios").addEventListener("click", () => {
        const elegidos = grupos.map((g, k) => ({ g, precio: Number(box.querySelector(`input[name="precio-${k}"]:checked`)?.value || 0) })).filter((x) => x.precio > 0);
        const msg = document.getElementById("unificar-msg");
        if (!elegidos.length) {
          msg.className = "font-bold text-slate-600";
          msg.textContent = "No elegiste ningún precio para cambiar.";
          return;
        }
        const copia = tomarRespaldo();
        const cambios = [];
        elegidos.forEach(({ g, precio }) => {
          g.productos.forEach((p) => {
            const antes = parseNumOrNull(p.precio_regular);
            ponerPrecioRegular(p, precio); // también en los que ya lo tenían: así el ahorro de la oferta queda igual en todos
            if (antes !== precio) cambios.push({ nombre: p.nombre, interno: p.codigo_interno, antes, despues: precio });
          });
        });
        confirmarRespaldo(copia, "unificar precios por código interno");
        registrarHistorialPrecios(cambios);
        const guardado = saveProducts(products);
        renderCatalogTable();
        refreshPublishUI();
        msg.className = `font-bold ${guardado ? "text-emerald-700" : "text-rose-700"}`;
        msg.textContent = guardado
          ? `✓ Listo: ${elegidos.length} ${elegidos.length === 1 ? "artículo quedó" : "artículos quedaron"} con un solo precio (${cambios.length} códigos cambiados). Publicá el catálogo para que llegue a los demás.`
          : "⚠ No se pudo guardar: el celular no tiene espacio.";
      });
    }

    // ----- Historial de precios (se guarda en este dispositivo cada vez que se suben los precios del día) -----
    const HISTPRECIOS_KEY = "verificador_historial_precios_v1";
    const HISTPRECIOS_MAX = 2000;
    function historialPreciosLeer() {
      const l = leerJson(HISTPRECIOS_KEY, []);
      return Array.isArray(l) ? l : [];
    }
    function registrarHistorialPrecios(cambios) {
      if (!cambios || !cambios.length) return;
      const l = historialPreciosLeer();
      const t = Date.now();
      cambios.forEach((c) => l.push({ i: String(c.interno || ""), n: String(c.nombre || "").slice(0, 48), a: c.antes, d: c.despues, t }));
      lsSet(HISTPRECIOS_KEY, JSON.stringify(l.slice(-HISTPRECIOS_MAX)));
    }
    function fechaCorta(t) {
      return new Date(t).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" });
    }
    /** Último cambio de precio guardado de un artículo (por código interno). */
    function ultimoCambioPrecio(p) {
      const i = String(p.codigo_interno || "").trim();
      if (!i) return null;
      const l = historialPreciosLeer();
      for (let k = l.length - 1; k >= 0; k--) if (l[k].i === i) return l[k];
      return null;
    }
    function renderHistorialPrecios() {
      const q = normalizeText(document.getElementById("histp-buscar").value || "");
      const box = document.getElementById("histp-lista");
      const l = historialPreciosLeer()
        .filter((x) => !q || normalizeText(x.n).includes(q) || x.i === q)
        .reverse()
        .slice(0, 60);
      document.getElementById("histp-info").textContent = historialPreciosLeer().length
        ? `${historialPreciosLeer().length} cambios guardados en este dispositivo${q ? ` · ${l.length} coinciden` : ""}`
        : "Todavía no hay cambios guardados. Se anotan solos cada vez que subís el Excel de precios del día.";
      box.innerHTML = l
        .map((x) => {
          const sube = x.d > x.a;
          const pct = x.a > 0 ? Math.round(((x.d - x.a) / x.a) * 1000) / 10 : null;
          return `<li class="flex justify-between gap-3 py-1.5"><span class="min-w-0"><span class="block font-semibold text-slate-800 truncate">${escapeHtml(x.n)}</span><span class="text-[11px] text-slate-500">${fechaCorta(x.t)} · int. ${escapeHtml(x.i)}</span></span><span class="shrink-0 text-right"><span class="block text-slate-500">${formatMoney(x.a)} → <strong class="text-slate-900">${formatMoney(x.d)}</strong></span><span class="block text-[11px] font-bold ${sube ? "text-rose-700" : "text-emerald-700"}">${sube ? "▲" : "▼"} ${pct === null ? "" : Math.abs(pct).toLocaleString("es-AR") + " %"}</span></span></li>`;
        })
        .join("");
    }

    // ----- Contador de consultas (en este dispositivo) -----
    const CONSULTAS_KEY = "verificador_consultas_v1";
    function contarConsulta(producto) {
      const k = String(producto.codigo_interno || "").trim() || producto.codigo_barras;
      const mapa = leerJson(CONSULTAS_KEY, {});
      const prev = mapa[k] || { c: 0 };
      mapa[k] = { n: String(producto.nombre || "").slice(0, 48), c: prev.c + 1, t: Date.now() };
      const claves = Object.keys(mapa);
      if (claves.length > 600) {
        claves.sort((a, b) => mapa[a].c - mapa[b].c || mapa[a].t - mapa[b].t).slice(0, claves.length - 500).forEach((x) => delete mapa[x]);
      }
      lsSet(CONSULTAS_KEY, JSON.stringify(mapa));
    }
    function renderConsultas() {
      const mapa = leerJson(CONSULTAS_KEY, {});
      const top = Object.values(mapa).sort((a, b) => b.c - a.c || b.t - a.t).slice(0, 20);
      document.getElementById("cons-lista").innerHTML = top.length
        ? top.map((x) => `<li class="flex justify-between gap-3 py-1.5"><span class="min-w-0 truncate font-semibold text-slate-800">${escapeHtml(x.n)}</span><span class="shrink-0 text-slate-500"><strong class="text-slate-900">${x.c}</strong> ${x.c === 1 ? "vez" : "veces"}</span></li>`).join("")
        : '<li class="py-2 text-slate-500">Todavía no hay consultas en este dispositivo.</li>';
      const nf = leerJson(NOHALLADOS_KEY, {});
      const noEnc = Object.keys(nf).filter((c) => !findProduct(applyScanRule(c, true).candidates, false)).sort((a, b) => nf[b].veces - nf[a].veces).slice(0, 10);
      document.getElementById("cons-noenc").innerHTML = noEnc.length
        ? noEnc.map((c) => `<li class="flex justify-between gap-3 py-1.5"><span class="font-mono text-slate-800">${escapeHtml(c)}</span><span class="shrink-0 text-slate-500"><strong class="text-slate-900">${nf[c].veces}</strong> ${nf[c].veces === 1 ? "vez" : "veces"}</span></li>`).join("")
        : '<li class="py-2 text-slate-500">No hay códigos sin encontrar.</li>';
    }

    function quitarOfertasVencidas(lista) {
      let n = 0;
      lista.forEach((p) => {
        if (!tieneOferta(p) || offerStatus(p) !== "vencida") return;
        p.en_oferta = false;
        p.precio_oferta = null;
        p.ahorro_cu = null;
        p.dtos_cu = "";
        p.llevando = "";
        p.concepto = p.es_combo ? "COMBO" : "";
        p.desde = "";
        p.hasta = "";
        n++;
      });
      return n;
    }
    /** Filas para el Excel exportado: una por código de barras. */
    function catalogoAFilas(lista) {
      const cab = ["Código interno", "Código de barras", "Descripción", "Precio regular", "Precio oferta", "Llevando", "Concepto", "Desde", "Hasta", "Sector", "Combo"];
      const filas = lista.map((p) => [
        p.codigo_interno || "",
        p.codigo_barras || "",
        p.nombre || "",
        parseNumOrNull(p.precio_regular) ?? "",
        tieneOferta(p) ? parseNumOrNull(p.precio_oferta) ?? "" : "",
        tieneOferta(p) ? p.llevando || "" : "",
        tieneOferta(p) ? p.concepto || "" : "",
        tieneOferta(p) ? p.desde || "" : "",
        tieneOferta(p) ? p.hasta || "" : "",
        p.sector || "",
        p.es_combo ? "SI" : ""
      ]);
      return [cab, ...filas];
    }
