// Vencimientos (administrador).
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // ----- Vencimientos de productos (solo administrador) -----
    const VENC_KEY = "verificador_vencimientos_v1";
    function vencLeer() {
      const l = leerJson(VENC_KEY, []);
      return Array.isArray(l) ? l.filter((x) => x && x.c && /^\d{4}-\d{2}-\d{2}$/.test(x.f)) : [];
    }
    function vencGuardarLista(l) {
      lsSet(VENC_KEY, JSON.stringify(l.slice(-1000)));
      marcarDatosInternosCambiados();
    }
    /** Días que faltan para la fecha (AAAA-MM-DD): 0 = hoy, negativo = ya venció. */
    function vencDias(fecha) {
      const [y, m, d] = fecha.split("-").map(Number);
      const hoy = new Date();
      return Math.round((new Date(y, m - 1, d).getTime() - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime()) / 86400000);
    }
    const vencFechaAR = (fecha) => fecha.split("-").reverse().join("/");
    const vencTexto = (dias) => (dias < 0 ? (dias === -1 ? "venció ayer" : "venció hace " + -dias + " días") : dias === 0 ? "vence hoy" : dias === 1 ? "vence mañana" : "vence en " + dias + " días");
    /** Lista ordenada por fecha (la que vence antes primero). */
    function vencOrdenados() {
      return vencLeer().sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : a.t - b.t));
    }
    /** Semana del mes (1 a 4; del 29 en adelante cuenta como semana 4), como en la planilla de próximos a vencer. */
    const vencSemana = (t = Date.now()) => Math.min(4, Math.ceil(new Date(t).getDate() / 7));
    /** Cantidades contadas por semana: { "1": 15, "2": 12 }. */
    const vencSemanas = (x) => (x.w && typeof x.w === "object" ? x.w : { [vencSemana(x.t)]: x.q });
    const vencMismo = (p, fecha) => (x) => mismoArticulo(x, p) && x.f === fecha;
    /** Agrega un vencimiento. Si el producto ya está con esa fecha, actualiza la cantidad de esta semana. Devuelve un texto de error o "" si se guardó. */
    function vencAgregar(p, fecha, cantidad) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ""))) return "Elegí la fecha de vencimiento.";
      const q = Number(cantidad);
      if (!Number.isInteger(q) || q < 1) return "Poné cuántas unidades son (1 o más).";
      const l = vencLeer();
      const sem = vencSemana();
      const ya = l.find(vencMismo(p, fecha));
      if (ya) {
        ya.w = { ...vencSemanas(ya), [sem]: q };
        ya.q = q;
      } else l.push({ c: String(p.codigo_barras || ""), i: String(p.codigo_interno || ""), n: String(p.nombre || "").slice(0, 60), f: fecha, q, w: { [sem]: q }, t: Math.max(Date.now(), ...l.map((x) => x.t + 1)) });
      vencGuardarLista(l);
      vencRender();
      return "";
    }
    const VENC_SUCURSAL_KEY = "verificador_sucursal_v1";
    /** Filas del Excel con las columnas de la planilla de próximos a vencer. */
    function vencFilasPlanilla(l) {
      const suc = String(lsGet(VENC_SUCURSAL_KEY) || "").trim();
      return [
        ["Sucursal", "codigo scanner", "Codigo Interno", "Codigo Interno Proveedor", "Descripcion", "Descrip Sector", "Razon Social", "Fecha vto", "Semana 1", "Semana 2", "Semana 3", "Semana 4", "obs"],
        ...l.map((x) => {
          const p = productoDeRegistro(x) || {};
          const w = vencSemanas(x);
          const sem = (k) => (w[k] === undefined ? "" : w[k]);
          return [suc, x.c, /^\d+$/.test(x.i) ? Number(x.i) : x.i, String(p.codigo_proveedor || "").trim(), String(p.nombre || x.n), String(p.sector || "").trim(), String(p.razon_social || "").trim(), vencFechaAR(x.f), sem(1), sem(2), sem(3), sem(4), ""];
        }),
      ];
    }
    function vencRender() {
      const box = document.getElementById("venc-lista");
      if (!box) return;
      document.getElementById("venc-box").classList.toggle("hidden", !isAdmin);
      const l = vencOrdenados();
      const pronto = l.filter((x) => vencDias(x.f) <= 7).length;
      document.getElementById("venc-cuenta").textContent = "(" + l.length + ")";
      const al = document.getElementById("venc-alerta");
      al.textContent = pronto ? pronto + (pronto === 1 ? " vence pronto" : " vencen pronto") : "";
      al.classList.toggle("hidden", !pronto);
      al.title = "En 7 días o menos";
      box.innerHTML = l.length
        ? l
            .map((x) => {
              const d = vencDias(x.f);
              const color = d < 0 ? "text-rose-700" : d <= 7 ? "text-amber-700" : "text-slate-500";
              return `<div class="flex justify-between items-start gap-2 border-t border-slate-200 py-1.5"><span>${escapeHtml(x.n)} <span class="text-slate-500">${escapeHtml(x.i || x.c)}</span><br/><strong>${vencFechaAR(x.f)}</strong> · ${x.q} ${x.q === 1 ? "unidad" : "unidades"}${Object.keys(vencSemanas(x)).length > 1 ? " (" + Object.entries(vencSemanas(x)).map(([k, v]) => "sem. " + k + ": " + v).join(", ") + ")" : ""} · <span class="font-bold ${color}">${vencTexto(d)}</span></span><button type="button" data-vq="${x.t}" class="text-rose-600 font-bold cursor-pointer" aria-label="Sacar de la lista">✕</button></div>`;
            })
            .join("")
        : '<p class="text-slate-500">Todavía no cargaste vencimientos.</p>';
      box.querySelectorAll("[data-vq]").forEach((b) =>
        b.addEventListener("click", () => {
          vencGuardarLista(vencLeer().filter((x) => String(x.t) !== b.dataset.vq));
          vencRender();
        })
      );
    }
    /** Botón "Vencimiento" de la tarjeta del producto, con el formulario de fecha y cantidad. */
    function vencBoton(p) {
      const cont = document.createElement("div");
      cont.className = "mt-3 oculto-cliente";
      const yaHay = () => vencLeer().filter((x) => mismoArticulo(x, p));
      cont.innerHTML = `<button id="btn-venc" type="button" class="px-4 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer">📅 Vencimiento</button>
        <span id="venc-ya" class="ml-1 text-xs text-slate-500"></span>
        <div id="venc-form" class="hidden mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-left">
          <div class="flex flex-wrap items-end gap-2">
            <label class="text-xs font-bold text-slate-700">Vence el<br/><input id="venc-fecha" type="date" class="mt-1 border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white" /></label>
            <label class="text-xs font-bold text-slate-700">Cantidad<br/><input id="venc-cant" type="number" min="1" step="1" inputmode="numeric" value="1" class="mt-1 w-20 border border-slate-300 rounded-lg px-2 py-1.5 text-sm bg-white" /></label>
            <button id="venc-guardar" type="button" class="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">Guardar</button>
            <button id="venc-cancelar" type="button" class="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-700 cursor-pointer">Cancelar</button>
          </div>
          <p id="venc-msg" class="text-xs font-bold"></p>
        </div>`;
      const q = (id) => cont.querySelector("#" + id);
      const ya = () => {
        const l = yaHay();
        q("venc-ya").textContent = l.length ? "Cargado: " + l.map((x) => vencFechaAR(x.f) + " (" + x.q + ")").join(", ") : "";
      };
      ya();
      q("btn-venc").addEventListener("click", () => {
        q("venc-form").classList.toggle("hidden");
        q("venc-msg").textContent = "";
        if (!q("venc-form").classList.contains("hidden")) q("venc-fecha").focus();
      });
      q("venc-cancelar").addEventListener("click", () => q("venc-form").classList.add("hidden"));
      q("venc-guardar").addEventListener("click", () => {
        const repetido = vencLeer().some(vencMismo(p, q("venc-fecha").value));
        const err = vencAgregar(p, q("venc-fecha").value, q("venc-cant").value);
        const msg = q("venc-msg");
        if (err) {
          msg.className = "text-xs font-bold text-rose-700";
          msg.textContent = err;
          return;
        }
        msg.className = "text-xs font-bold text-emerald-700";
        msg.textContent = (repetido ? "✓ Actualizado (semana " + vencSemana() + ")" : "✓ Guardado") + ": vence el " + vencFechaAR(q("venc-fecha").value) + ". Lo ves en 📅 Vencimientos.";
        q("venc-fecha").value = "";
        q("venc-cant").value = "1";
        ya();
      });
      return cont;
    }
