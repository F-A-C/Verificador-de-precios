// Cambios de precio del turno.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.
// Idea: la copia de un compañero de trabajo (con su autorización), que comparaba el último padrón con el anterior.

    // =========================================================================
    // CAMBIOS DE PRECIO DEL TURNO: lo que subió (cambiar el precio en góndola ya) y lo que bajó
    // Se juntan los cambios de todas las cargas de precios del mismo día; al día siguiente empieza de nuevo.
    // =========================================================================
    const CAMBIOS_TURNO_KEY = "verificador_cambios_turno_v1";
    let cambiosTurnoVista = "subieron";
    const hoyClave = () => {
      const h = new Date();
      return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
    };
    function cambiosTurnoLeer() {
      const d = leerJson(CAMBIOS_TURNO_KEY, null);
      if (!d || typeof d !== "object" || d.dia !== hoyClave() || typeof d.items !== "object") return { dia: hoyClave(), archivos: [], items: {}, ok: {} };
      return { archivos: [], ok: {}, ...d };
    }
    function cambiosTurnoGuardar(d) {
      lsSet(CAMBIOS_TURNO_KEY, JSON.stringify(d));
    }
    /** Suma los cambios de una carga de precios: guarda el precio de antes (el de la primera carga del día) y el último. */
    function registrarCambiosTurno(cambios, archivo) {
      const d = cambiosTurnoLeer();
      if (archivo) d.archivos = [...d.archivos.filter((a) => a !== archivo), archivo].slice(-6);
      (cambios || []).forEach((c) => {
        const k = internoDe(c.interno) || "b:" + String(c.barras || c.nombre || "");
        const prev = d.items[k];
        const antes = prev ? prev.a : Number(c.antes) || 0;
        const ahora = Number(c.despues) || 0;
        if (Math.abs(ahora - antes) < 0.01) {
          delete d.items[k];
          return;
        }
        d.items[k] = { i: String(c.interno || ""), b: String(c.barras || ""), n: String(c.nombre || "").slice(0, 60), s: String(c.sector || ""), a: antes, d: ahora };
        delete d.ok[k]; // cambió otra vez: hay que revisarlo de nuevo
      });
      cambiosTurnoGuardar(d);
      cambiosTurnoRender();
    }
    /** Los cambios del día, de mayor a menor variación. */
    function cambiosTurnoLista() {
      const d = cambiosTurnoLeer();
      return Object.entries(d.items)
        .map(([k, x]) => {
          const dif = Math.round((x.d - x.a) * 100) / 100;
          return { k, ...x, dif, pct: x.a > 0 ? Math.round((dif / x.a) * 1000) / 10 : 0, subio: dif > 0, ok: Boolean(d.ok[k]), sector: x.s || "(sin sector)" };
        })
        .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
    }
    function cambiosTurnoVisibles() {
      const q = normalizeText(document.getElementById("turno-filtro").value).trim();
      const sec = document.getElementById("turno-sector").value;
      return cambiosTurnoLista().filter(
        (x) =>
          (cambiosTurnoVista === "todos" || x.subio === (cambiosTurnoVista === "subieron")) &&
          (!sec || x.sector === sec) &&
          (!q || normalizeText(`${x.n} ${x.i} ${x.b} ${x.sector}`).includes(q))
      );
    }
    function cambiosTurnoRender() {
      const box = document.getElementById("turno-box");
      if (!box) return;
      const todos = cambiosTurnoLista();
      const d = cambiosTurnoLeer();
      box.classList.toggle("hidden", !isAdmin);
      document.getElementById("turno-info").textContent = todos.length
        ? `${todos.length} cambios de precio hoy${d.archivos.length ? ` (${d.archivos.join(", ")})` : ""}. Lo que subió hay que cambiarlo ya en la góndola; lo que bajó, sin apuro.`
        : "Todavía no hubo cambios de precio hoy. Aparecen acá al cargar los precios del día (o el padrón simplificado).";
      const n = { subieron: todos.filter((x) => x.subio).length, bajaron: todos.filter((x) => !x.subio).length, todos: todos.length };
      box.querySelectorAll("[data-turno]").forEach((b) => {
        b.querySelector("span").textContent = n[b.dataset.turno];
        b.classList.toggle("ring-2", b.dataset.turno === cambiosTurnoVista);
        b.classList.toggle("ring-blue-500", b.dataset.turno === cambiosTurnoVista);
      });
      const sel = document.getElementById("turno-sector");
      const elegido = sel.value;
      const sectores = [...new Set(todos.map((x) => x.sector))].sort();
      sel.innerHTML = '<option value="">Todos los sectores</option>' + sectores.map((x) => `<option>${escapeHtml(x)}</option>`).join("");
      if (sectores.includes(elegido)) sel.value = elegido;
      const l = cambiosTurnoVisibles();
      const tabla = document.getElementById("turno-tabla");
      tabla.innerHTML = l.length
        ? `<table class="tabla-tarjetas w-full text-left text-xs sm:text-sm"><thead><tr class="text-[11px] uppercase text-slate-500"><th class="pr-2">Listo</th><th class="pr-2">Producto</th><th class="pr-2">Antes</th><th class="pr-2">Ahora</th><th class="pr-2">Cambio</th></tr></thead><tbody>${l
            .slice(0, 300)
            .map(
              (x) => `<tr class="border-t border-slate-200 ${x.ok ? "opacity-50" : ""}"><td class="py-1.5 pr-2" data-label="Listo"><input type="checkbox" data-turno-ok="${escapeHtml(x.k)}" ${x.ok ? "checked" : ""} aria-label="Ya está en la góndola" /></td>
              <td class="py-1.5 pr-2" data-label="Producto"><span class="font-semibold text-slate-900">${escapeHtml(x.n)}</span> <span class="text-slate-500">${escapeHtml(x.i || x.b)} · ${escapeHtml(x.sector)}</span></td>
              <td class="py-1.5 pr-2 text-slate-500" data-label="Antes">${formatMoney(x.a)}</td>
              <td class="py-1.5 pr-2 font-black" data-label="Ahora">${formatMoney(x.d)}</td>
              <td class="py-1.5 pr-2 font-bold ${x.subio ? "text-rose-700" : "text-emerald-700"}" data-label="Cambio">${x.subio ? "▲" : "▼"} ${Math.abs(x.pct).toLocaleString("es-AR")}%</td></tr>`
            )
            .join("")}</tbody></table>${l.length > 300 ? `<p class="mt-1 text-xs text-slate-500">Se muestran 300 de ${l.length}: usá el buscador o el sector.</p>` : ""}`
        : `<p class="text-xs text-slate-500 py-2">${todos.length ? "No hay cambios en esta vista." : ""}</p>`;
      tabla.querySelectorAll("[data-turno-ok]").forEach((cb) =>
        cb.addEventListener("change", () => {
          const dd = cambiosTurnoLeer();
          if (cb.checked) dd.ok[cb.dataset.turnoOk] = 1;
          else delete dd.ok[cb.dataset.turnoOk];
          cambiosTurnoGuardar(dd);
          cb.closest("tr").classList.toggle("opacity-50", cb.checked);
        })
      );
    }
    function cambiosTurnoProductos() {
      return productosPorInterno(cambiosTurnoVisibles().map((x) => x.i));
    }
    function cambiosTurnoExcel() {
      const l = cambiosTurnoVisibles();
      if (!l.length) return;
      excelGuardar(
        nombreArchivoHoy("cambios_precio_turno"),
        "cambios",
        [["Cód. interno", "Cód. barras", "Producto", "Sector", "Antes", "Ahora", "Diferencia", "% variación", "Tipo", "Listo"], ...l.map((x) => [x.i, x.b, x.n, x.sector, x.a, x.d, x.dif, x.pct, x.subio ? "SUBIÓ" : "BAJÓ", x.ok ? "Sí" : "No"])],
        [12, 16, 42, 18, 12, 12, 12, 12, 8, 7]
      );
    }
