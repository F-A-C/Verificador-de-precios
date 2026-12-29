// Catálogo compartido: publicar en GitHub y leer lo publicado.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // CATÁLOGO COMPARTIDO (publicar en GitHub / leer lo publicado)
    // =========================================================================
    const publishFeedback = document.getElementById("publish-feedback");
    const ghTokenInput = document.getElementById("gh-token-input");
    const tokenStatus = document.getElementById("token-status");
    const btnSaveToken = document.getElementById("btn-save-token");
    const btnRemoveToken = document.getElementById("btn-remove-token");
    const autoPublishBox = document.getElementById("auto-publish");
    const btnPublish = document.getElementById("btn-publish");
    const btnPull = document.getElementById("btn-pull");
    const catalogStatus = document.getElementById("catalog-status");

    const getGhToken = () => (lsGet(TOKEN_KEY) || "").trim();
    const isDirty = () => PUBLICA && lsGet(DIRTY_KEY) === "1";

    function toBase64Utf8(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    }

    /**
     * Arma el contenido PÚBLICO (lo que usan los clientes): códigos, nombre, sector, precio y oferta.
     * Sin proveedor, razón social ni origen: eso va solo al repositorio privado.
     */
    function buildSharedPayload(list, actualizado = new Date().toISOString()) {
      const productos = list.map((p) => {
        const c = compactProduct(p);
        delete c.codigo_proveedor;
        delete c.razon_social;
        delete c.origen;
        return c;
      });
      return { version: 1, actualizado, total: productos.length, productos };
    }
    /** Contenido PRIVADO: todo completo (productos con proveedor, stock, vencimientos, faltantes e historial). */
    function buildDatosCompletos(list, actualizado) {
      const productos = list.map(compactProduct);
      return {
        version: 1,
        tipo: "datos_completos",
        actualizado,
        total: productos.length,
        productos,
        stock: stockLeer(),
        vencimientos: vencLeer(),
        faltantes: faltantesLeer(),
        historial: historialPreciosLeer()
      };
    }
    /** Pone en este dispositivo los datos completos traídos del repositorio privado. */
    function aplicarDatosCompletos(data) {
      products = data.productos.map((p) => ({ ...PRODUCT_SHAPE, ...p }));
      saveProducts(products);
      lsSet(STOCK_KEY, JSON.stringify(data.stock && typeof data.stock === "object" && !Array.isArray(data.stock) ? data.stock : {}));
      lsSet(VENC_KEY, JSON.stringify(Array.isArray(data.vencimientos) ? data.vencimientos : []));
      lsSet(FALTANTES_KEY, JSON.stringify(Array.isArray(data.faltantes) ? data.faltantes : []));
      if (Array.isArray(data.historial)) lsSet(HISTPRECIOS_KEY, JSON.stringify(data.historial.slice(-HISTPRECIOS_MAX)));
      lsSet(SHARED_KEY, data.actualizado);
      lsRemove(DIRTY_KEY);
      if (isAdmin) anotarCatalogoMasNuevo(null);
      renderCatalogTable();
      renderQuickSamples();
      stockRender();
      vencRender();
      faltantesRender();
    }
    /** Lee un archivo de un repositorio con la clave (sin la demora de la página). { estado: "ok"|"no-existe"|"sin-acceso"|"error", data } */
    async function leerArchivoGitHub(repo, path, headers) {
      try {
        const r = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${GH_BRANCH}&t=${Date.now()}`, {
          headers: { ...headers, Accept: "application/vnd.github.raw+json" },
          cache: "no-store"
        });
        if (r.ok) {
          const data = await r.json();
          return data && data.actualizado ? { estado: "ok", data } : { estado: "error", data: null };
        }
        // 404: no existe el archivo, o la clave no tiene acceso al repositorio (GitHub no distingue los privados)
        if (r.status === 404) return { estado: "no-existe", data: null };
        return { estado: r.status === 401 || r.status === 403 ? "sin-acceso" : "error", data: null, status: r.status };
      } catch {
        return { estado: "error", data: null };
      }
    }
    /** Sube (crea o reemplaza) un archivo. Devuelve { ok, status }. */
    async function subirArchivoGitHub(repo, path, content, mensaje, headers) {
      const base = `https://api.github.com/repos/${repo}/contents`;
      for (let intento = 0; intento < 2; intento++) {
        // Se lista la carpeta raíz para obtener el "sha" del archivo actual (sirve aunque el archivo sea grande).
        // Un repositorio recién creado y vacío responde 404: entonces se crea el archivo.
        const lista = await fetch(`${base}/?ref=${GH_BRANCH}&t=${Date.now()}`, { headers, cache: "no-store" });
        if (!lista.ok && lista.status !== 404) return { ok: false, status: lista.status };
        const archivos = lista.ok ? await lista.json() : [];
        const actual = Array.isArray(archivos) ? archivos.find((f) => f.name === path) : null;
        const put = await fetch(`${base}/${path}`, {
          method: "PUT",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ message: mensaje, content, branch: GH_BRANCH, ...(actual ? { sha: actual.sha } : {}) })
        });
        if (put.ok) return { ok: true, status: put.status };
        if (put.status !== 409 && put.status !== 422) return { ok: false, status: put.status };
      }
      return { ok: false, status: 409 };
    }

    function ghErrorMessage(status) {
      if (status === 401) return "La clave no es válida o venció. Creá una nueva y guardala.";
      if (status === 403 || status === 404) return "La clave no tiene permiso de escritura sobre el repositorio (Contents: Read and write).";
      if (status === 409 || status === 422) return "El archivo cambió mientras se publicaba. Probá de nuevo.";
      return `GitHub respondió con el error ${status}.`;
    }

    // ----- Después de publicar: revisar que la página ya muestre el catálogo nuevo -----
    const PUB_PEND_KEY = "verificador_publicacion_pendiente_v1";
    const PUB_FALLO_KEY = "verificador_publicacion_fallida_v1";
    const PUB_ESPERA_MS = 6 * 60 * 1000; // GitHub tarda 1 o 2 minutos; pasados 6, algo falló
    let revisionTimer = null;
    function mostrarRevisionPublicacion(estado) {
      const el = document.getElementById("publish-check");
      if (!el) return;
      const textos = {
        espera: ["⏳ Revisando que la página muestre el catálogo nuevo (tarda uno o dos minutos)...", "bg-slate-50 text-slate-600 border border-slate-200"],
        ok: ["✓ La página ya muestra el catálogo nuevo.", "bg-emerald-50 text-emerald-800 border border-emerald-200"],
        fallo: ["⚠ La página no se actualizó: GitHub falló al publicar. Publicá de nuevo el catálogo.", "bg-rose-50 text-rose-800 border border-rose-200"]
      };
      const t = textos[estado];
      el.className = "text-xs sm:text-sm font-bold rounded-xl p-3 " + (t ? t[1] : "hidden");
      el.textContent = t ? t[0] : "";
    }
    /** Compara la fecha del catálogo que sirve la página con la de la última publicación. */
    async function revisarPublicacion(ahora = Date.now()) {
      clearTimeout(revisionTimer);
      const pend = leerJson(PUB_PEND_KEY, null);
      if (!pend || !pend.a) {
        if (lsGet(PUB_FALLO_KEY)) mostrarRevisionPublicacion("fallo");
        return "nada";
      }
      const data = await fetchSharedCatalog(true);
      if (data && String(data.actualizado) >= String(pend.a)) {
        lsRemove(PUB_PEND_KEY);
        lsRemove(PUB_FALLO_KEY);
        mostrarRevisionPublicacion("ok");
        renderSummary();
        return "ok";
      }
      if (ahora - Number(pend.t || 0) > PUB_ESPERA_MS) {
        lsRemove(PUB_PEND_KEY);
        lsSet(PUB_FALLO_KEY, "1");
        mostrarRevisionPublicacion("fallo");
        renderSummary();
        return "fallo";
      }
      mostrarRevisionPublicacion("espera");
      revisionTimer = setTimeout(revisarPublicacion, 45000);
      return "espera";
    }

    // ----- Catálogo publicado desde otro lado -----
    // Este dispositivo recuerda la fecha del último catálogo que publicó o trajo (SHARED_KEY). Si el publicado
    // tiene otra fecha, lo publicó otro dispositivo (o se cargó directo en GitHub): publicar encima lo borraría.
    /** El catálogo publicado en este momento, leído de GitHub sin la demora de la página. { data, exacto } */
    async function catalogoPublicadoAhora(headers) {
      // Primero el privado (tiene lo mismo y más); si no está o no hay acceso, el público
      if (repoPrivado()) {
        const priv = await leerArchivoGitHub(repoPrivado(), GH_PATH_PRIVADO, headers);
        if (priv.estado === "ok") return { data: priv.data, exacto: true };
      }
      try {
        const r = await fetch(`https://api.github.com/repos/${GH_REPO}/contents/${GH_PATH}?ref=${GH_BRANCH}&t=${Date.now()}`, {
          headers: { ...headers, Accept: "application/vnd.github.raw+json" },
          cache: "no-store"
        });
        if (r.status === 404) return { data: null, exacto: true };
        if (r.ok) {
          const data = await r.json();
          if (data && data.actualizado) return { data, exacto: true };
        }
      } catch {}
      // Sin GitHub: la página (puede tener hasta 10 minutos de demora, por eso solo cuenta si es más nuevo)
      return { data: await fetchSharedCatalog(true), exacto: false };
    }
    /** ¿El catálogo publicado es de una publicación que este dispositivo no conoce? */
    function esOtraPublicacion(data, exacto) {
      if (!data || !data.actualizado) return false;
      const conocido = lsGet(SHARED_KEY);
      if (!conocido) return true;
      return exacto ? String(data.actualizado) !== conocido : String(data.actualizado) > conocido;
    }
    function anotarCatalogoMasNuevo(data) {
      catalogoMasNuevo = data ? { actualizado: data.actualizado, total: Array.isArray(data.productos) ? data.productos.length : Number(data.total) || 0 } : null;
      renderAvisoAdmin();
    }
    /** Al abrir la app (y al volver a ella): avisa si hay un catálogo publicado más nuevo que el de este dispositivo. */
    let ultimaRevisionMasNuevo = 0;
    async function revisarCatalogoMasNuevo() {
      if (!isAdmin || !PUBLICA) return;
      ultimaRevisionMasNuevo = Date.now();
      const data = await fetchSharedCatalog();
      if (data) anotarCatalogoMasNuevo(esOtraPublicacion(data, false) ? data : null);
    }
    function textoCatalogoMasNuevo(m) {
      return `Hay un catálogo publicado más nuevo que el de este dispositivo (${formatPublishedDate(m.actualizado)}, ${m.total} productos), publicado desde otro lado.`;
    }

    /**
     * Sube catalogo.json al repositorio. Devuelve { ok, msg } (y masNuevo si había un catálogo publicado
     * desde otro lado: en ese caso no publica, salvo con { forzar: true }).
     */
    async function publishCatalog(opciones = {}) {
      const token = getGhToken();
      if (!token) return { ok: false, msg: "Falta la clave de GitHub." };
      if (!products.length) return { ok: false, msg: "No hay productos para publicar." };
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      };

      const remoto = await catalogoPublicadoAhora(headers);
      if (!opciones.forzar && esOtraPublicacion(remoto.data, remoto.exacto)) {
        anotarCatalogoMasNuevo(remoto.data);
        return {
          ok: false,
          masNuevo: catalogoMasNuevo,
          msg: `${textoCatalogoMasNuevo(catalogoMasNuevo)} Si publicás este, se pierde lo de esa publicación. Tocá "Traer catálogo publicado" y después volvé a cargar tus cambios.`
        };
      }

      const actualizado = new Date().toISOString();
      const payload = buildSharedPayload(products, actualizado);
      const pinPropio = lsGet(PIN_PROPIO_KEY);
      if (pinPropio === null) {
        // Este dispositivo no cambió el PIN: se mantiene el que ya está publicado
        const publicado = remoto.data;
        if (publicado && publicado.admin_pin) payload.admin_pin = publicado.admin_pin;
      } else if (pinPropio !== "no") {
        const pin = leerJson(PIN_PROPIO_KEY, null);
        if (pin && pin.h) payload.admin_pin = pin;
      }
      try {
        // 1) Los datos completos, al repositorio privado (si falla, se publica igual lo de los clientes y se avisa)
        let avisoPrivado = "";
        const privado = repoPrivado();
        if (privado) {
          const completo = buildDatosCompletos(products, actualizado);
          const rp = await subirArchivoGitHub(privado, GH_PATH_PRIVADO, toBase64Utf8(JSON.stringify(completo)), `Datos completos (${completo.total} productos)`, headers);
          avisoPrivado = rp.ok
            ? ` Los datos completos (stock, proveedores, vencimientos) quedaron en el repositorio privado.`
            : ` ⚠ No se guardaron los datos completos en el repositorio privado ${privado}: ${
                rp.status === 404 || rp.status === 403 ? "no existe o la clave no tiene acceso (Contents: Read and write)." : ghErrorMessage(rp.status)
              }`;
        }
        // 2) Lo de los clientes, al repositorio público
        const r = await subirArchivoGitHub(GH_REPO, GH_PATH, toBase64Utf8(JSON.stringify(payload)), `Actualizar catálogo (${payload.total} productos)`, headers);
        if (!r.ok) return { ok: false, msg: ghErrorMessage(r.status) };
        lsRemove(DIRTY_KEY);
        lsSet(SHARED_KEY, payload.actualizado);
        anotarCatalogoMasNuevo(null);
        lsSet(PUB_PEND_KEY, JSON.stringify({ a: payload.actualizado, t: Date.now() }));
        clearTimeout(revisionTimer);
        revisionTimer = setTimeout(revisarPublicacion, 60000);
        mostrarRevisionPublicacion("espera");
        return { ok: true, privadoOk: !avisoPrivado.includes("⚠"), msg: `Catálogo publicado: ${payload.total} productos. Los demás lo verán en unos minutos (hasta 10).${avisoPrivado}` };
      } catch (err) {
        console.error("Error publicando el catálogo:", err);
        return { ok: false, msg: "No se pudo conectar con GitHub. Revisá la conexión." };
      }
    }

    /**
     * Lee el catálogo publicado. Devuelve el objeto o null si no existe / no hay conexión.
     * Normal: el navegador pregunta si cambió y, si no, usa su copia sin volver a bajarlo
     * (GitHub puede tardar hasta 10 minutos en entregar uno nuevo).
     * fresco = true: siempre lo último publicado (para revisar una publicación o traerla a mano).
     */
    async function fetchSharedCatalog(fresco = false) {
      try {
        const r = fresco ? await fetch(`${GH_PATH}?t=${Date.now()}`, { cache: "no-store" }) : await fetch(GH_PATH, { cache: "no-cache" });
        if (!r.ok) return null;
        const data = await r.json();
        return data && Array.isArray(data.productos) && data.actualizado ? data : null;
      } catch {
        return null;
      }
    }

    function applySharedCatalog(data) {
      products = data.productos.map((p) => ({ ...PRODUCT_SHAPE, ...p }));
      saveProducts(products);
      lsSet(SHARED_KEY, data.actualizado);
      lsRemove(DIRTY_KEY);
      if (isAdmin) anotarCatalogoMasNuevo(null);
      renderCatalogTable();
      renderQuickSamples();
    }

    let lastSharedSync = 0;
    /** Dispositivos que no son administrador: se quedan con el catálogo publicado más reciente. */
    const DIAS_AVISO_CATALOGO = 3;
    /** Texto con la fecha del catálogo y, si es viejo, un aviso en color. */
    function showCatalogAge(prefijo, iso) {
      const fecha = formatPublishedDate(iso);
      catalogStatus.className = "mt-3 text-[11px] text-slate-500";
      if (!fecha) {
        catalogStatus.textContent = "";
        return;
      }
      const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
      if (dias >= DIAS_AVISO_CATALOGO) {
        catalogStatus.className = "mt-3 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2";
        catalogStatus.textContent = `⚠ ${prefijo} (${fecha}). Hace ${dias} días que no se actualiza: los precios pueden estar desactualizados.`;
      } else {
        catalogStatus.textContent = `${prefijo} (${fecha})`;
      }
    }
    async function syncSharedCatalog() {
      if (isAdmin) return;
      lastSharedSync = Date.now();
      const data = await fetchSharedCatalog();
      const fecha = formatPublishedDate(data ? data.actualizado : lsGet(SHARED_KEY));
      if (data) {
        if (lsGet(SHARED_KEY) !== data.actualizado) applySharedCatalog(data);
        showCatalogAge("Catálogo actualizado el", data.actualizado);
      } else {
        showCatalogAge("Sin conexión: se usa la última copia del", lsGet(SHARED_KEY));
      }
    }

    /** Después de importar un Excel: publica solo si hay clave, está activado y hay cambios sin publicar. */
    function autoPublish(feedbackEl) {
      if (!isAdmin || !getGhToken() || !autoPublishBox.checked || !isDirty()) return;
      const linea = document.createElement("p");
      linea.className = "mt-2 text-xs font-semibold text-slate-600";
      linea.textContent = "Publicando el catálogo compartido...";
      feedbackEl.appendChild(linea);
      publishCatalog().then((r) => {
        linea.className = `mt-2 text-xs font-bold ${r.ok ? "text-emerald-700" : "text-rose-700"}`;
        linea.textContent = r.ok ? `✓ ${r.msg}` : `⚠ No se publicó: ${r.msg}`;
        refreshPublishUI();
      });
    }

    /** Prueba la clave contra GitHub. estado: "ok", "mala" (no la acepta) o "sin-conexion". */
    async function comprobarClaveGitHub(token) {
      try {
        const r = await fetch(`https://api.github.com/repos/${GH_REPO}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
          cache: "no-store"
        });
        if (r.status === 401) return { estado: "mala" };
        // GitHub informa el vencimiento en este encabezado (solo si el navegador lo deja leer)
        const v = (r.headers && r.headers.get && r.headers.get("github-authentication-token-expiration")) || "";
        const m = v.match(/^(\d{4}-\d{2}-\d{2})/);
        return { estado: "ok", vence: m ? m[1] : null };
      } catch {
        return { estado: "sin-conexion" };
      }
    }

    /** Aviso si la clave vence en 14 días o menos (o ya venció). null si no hay nada que avisar. */
    function avisoVencimientoClave(vence, hoy = new Date()) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(vence || "");
      if (!m) return null;
      const dias = Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
      if (dias < 0) return { vencida: true, texto: `⚠ La clave de GitHub venció el ${fechaCortaIso(vence)}: creá una nueva y guardala para poder publicar.` };
      if (dias <= 14) return { vencida: false, texto: `⚠ La clave de GitHub vence ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`} (${fechaCortaIso(vence)}): creá una nueva antes.` };
      return null;
    }
    function fechaCortaIso(iso) {
      const [y, mm, dd] = String(iso).split("-");
      return `${dd}/${mm}/${y}`;
    }

    // ----- PIN: se guarda solo una huella (PBKDF2), así el número no queda escrito en el catálogo -----
    const PIN_VUELTAS = 150000;
    function aBase64(bytes) {
      return btoa(String.fromCharCode(...new Uint8Array(bytes)));
    }
    async function huellaPin(pin, salB64, vueltas) {
      const sal = Uint8Array.from(atob(salB64), (c) => c.charCodeAt(0));
      const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: sal, iterations: vueltas, hash: "SHA-256" }, clave, 256);
      return aBase64(bits);
    }
    /** Devuelve { s, h, i } para publicar, o null si el navegador no tiene criptografía (sin https). */
    async function crearHuellaPin(pin) {
      if (!window.crypto || !crypto.subtle) return null;
      const s = aBase64(crypto.getRandomValues(new Uint8Array(16)));
      return { s, h: await huellaPin(pin, s, PIN_VUELTAS), i: PIN_VUELTAS };
    }
    async function pinCorrecto(pin, guardado) {
      if (!guardado || !guardado.s || !guardado.h || !window.crypto || !crypto.subtle) return false;
      return (await huellaPin(String(pin).trim(), guardado.s, Number(guardado.i) || PIN_VUELTAS)) === guardado.h;
    }

    /** Ventana para escribir el PIN. Devuelve lo escrito, o null si se cancela. */
    function preguntarPin(mensaje) {
      return new Promise((listo) => {
        const fondo = document.createElement("div");
        fondo.id = "pin-ventana";
        fondo.className = "fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4";
        fondo.innerHTML = `
          <form class="bg-white rounded-2xl shadow-xl p-5 w-full max-w-xs space-y-3">
            <p class="font-bold text-slate-900">PIN de administrador</p>
            <p class="text-xs text-slate-600"></p>
            <input type="password" inputmode="numeric" autocomplete="off" maxlength="8" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-lg font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <div class="flex gap-2 justify-end">
              <button type="button" class="px-4 py-2 rounded-xl text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer">Cancelar</button>
              <button type="submit" class="px-4 py-2 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">Entrar</button>
            </div>
          </form>`;
        fondo.querySelector("p.text-xs").textContent = mensaje;
        const inp = fondo.querySelector("input");
        const cerrar = (v) => {
          fondo.remove();
          listo(v);
        };
        fondo.querySelector("button[type=button]").addEventListener("click", () => cerrar(null));
        fondo.querySelector("form").addEventListener("submit", (e) => {
          e.preventDefault();
          cerrar(inp.value);
        });
        document.body.appendChild(fondo);
        inp.focus();
      });
    }

    let recargarPagina = () => window.location.reload(); // (las pruebas la reemplazan)
    /** Link con #admin en un dispositivo que todavía no es administrador: pide el PIN publicado (si hay). */
    async function pedirPinAdmin() {
      const data = await fetchSharedCatalog(true);
      if (!data) {
        window.alert("Sin conexión: no se pudo revisar el PIN de administrador. Probá de nuevo con conexión.");
        return false;
      }
      const guardado = data.admin_pin;
      if (guardado) {
        let mensaje = "Escribí el PIN para usar este dispositivo como administrador.";
        for (let intento = 0; intento < 3; intento++) {
          const pin = await preguntarPin(mensaje);
          if (pin === null) return false;
          if (await pinCorrecto(pin, guardado)) break;
          if (intento === 2) {
            window.alert("PIN incorrecto. Sigue en modo consulta.");
            return false;
          }
          mensaje = "PIN incorrecto. Probá de nuevo.";
        }
      }
      lsSet(ADMIN_KEY, "1");
      recargarPagina();
      return true;
    }

    function refreshPublishUI() {
      renderSummary();
      const hayClave = Boolean(getGhToken());
      tokenStatus.textContent = hayClave ? "✓ Clave guardada en este dispositivo." : "Todavía no hay una clave guardada.";
      tokenStatus.className = `text-xs font-semibold ${hayClave ? "text-emerald-700" : "text-slate-500"}`;
      const vence = lsGet(TOKEN_VENCE_KEY) || "";
      document.getElementById("token-vence").value = vence;
      const aviso = hayClave ? avisoVencimientoClave(vence) : null;
      if (aviso) {
        tokenStatus.textContent = aviso.texto;
        tokenStatus.className = `text-xs font-bold ${aviso.vencida ? "text-rose-700" : "text-amber-700"}`;
      } else if (hayClave && vence) {
        tokenStatus.textContent += ` Vence el ${fechaCortaIso(vence)}.`;
      }
      if (hayClave && getGhToken().startsWith("ghp_")) {
        tokenStatus.textContent += " Es una clave clásica: da acceso a todos tus repositorios. Mejor creá una «Fine-grained» solo para este (ver abajo).";
      }
      const pinPropio = lsGet(PIN_PROPIO_KEY);
      const pinEstado = document.getElementById("pin-admin-estado");
      pinEstado.className = "text-xs font-semibold text-slate-500";
      pinEstado.textContent =
        pinPropio === null
          ? "Se mantiene el PIN publicado, si hay uno."
          : pinPropio === "no"
          ? "Sin PIN: cualquiera con el link #admin entra como administrador."
          : "✓ PIN guardado en este dispositivo. Se aplica a los demás al publicar el catálogo.";
      btnRemoveToken.classList.toggle("hidden", !hayClave);
      btnPublish.disabled = !hayClave;
      btnPublish.classList.toggle("opacity-50", !hayClave);
      const ultima = lsGet(SHARED_KEY);
      publishFeedback.textContent = isDirty()
        ? "Hay cambios sin publicar."
        : ultima
        ? `Todo publicado. Última versión: ${formatPublishedDate(ultima)}`
        : "Guardá la clave y publicá el catálogo para compartirlo.";
    }

    btnSaveToken.addEventListener("click", async () => {
      const t = ghTokenInput.value.trim();
      if (!t) return;
      tokenStatus.className = "text-xs font-semibold text-slate-500";
      tokenStatus.textContent = "Comprobando la clave con GitHub...";
      const r = await comprobarClaveGitHub(t);
      if (r.estado === "mala") {
        tokenStatus.className = "text-xs font-bold text-rose-700";
        tokenStatus.textContent = "⚠ GitHub no aceptó la clave (no es válida o venció). No se guardó.";
        return;
      }
      lsSet(TOKEN_KEY, t);
      lsSet(ADMIN_KEY, "1");
      if (r.vence) lsSet(TOKEN_VENCE_KEY, r.vence);
      isAdmin = true;
      document.getElementById("btn-carteles").classList.remove("hidden");
      navRender();
      ghTokenInput.value = "";
      renderCatalogTable();
      refreshPublishUI();
      if (r.estado === "sin-conexion") tokenStatus.textContent += " (No se pudo comprobar con GitHub: sin conexión.)";
    });

    btnRemoveToken.addEventListener("click", () => {
      lsRemove(TOKEN_KEY);
      lsRemove(TOKEN_VENCE_KEY);
      refreshPublishUI();
    });

    document.getElementById("token-vence").addEventListener("change", (e) => {
      if (e.target.value) lsSet(TOKEN_VENCE_KEY, e.target.value);
      else lsRemove(TOKEN_VENCE_KEY);
      refreshPublishUI();
    });

    // ----- PIN de administrador -----
    document.getElementById("btn-guardar-pin").addEventListener("click", async () => {
      const inp = document.getElementById("pin-admin-input");
      const pin = inp.value.trim();
      const estado = document.getElementById("pin-admin-estado");
      if (!/^\d{4,8}$/.test(pin)) {
        estado.className = "text-xs font-bold text-rose-700";
        estado.textContent = "⚠ El PIN tiene que tener de 4 a 8 números.";
        return;
      }
      const huella = await crearHuellaPin(pin);
      if (!huella) {
        estado.className = "text-xs font-bold text-rose-700";
        estado.textContent = "⚠ Este navegador no puede guardar el PIN de forma segura (hace falta abrir la página con https).";
        return;
      }
      lsSet(PIN_PROPIO_KEY, JSON.stringify(huella));
      lsSet(DIRTY_KEY, "1");
      inp.value = "";
      refreshPublishUI();
    });
    document.getElementById("btn-quitar-pin").addEventListener("click", () => {
      if (!window.confirm("¿Quitar el PIN? Cualquiera con el link #admin va a poder entrar como administrador.")) return;
      lsSet(PIN_PROPIO_KEY, "no");
      lsSet(DIRTY_KEY, "1");
      refreshPublishUI();
    });

    autoPublishBox.addEventListener("change", () => lsSet(AUTO_KEY, autoPublishBox.checked ? "1" : "0"));

    btnPublish.addEventListener("click", async () => {
      publishFeedback.textContent = "Publicando...";
      btnPublish.disabled = true;
      let r = await publishCatalog();
      if (r.masNuevo && window.confirm(`${textoCatalogoMasNuevo(r.masNuevo)}\n\nSi publicás el de este dispositivo, se pierde lo de esa publicación.\n\n¿Publicar igual y reemplazarlo?`)) {
        publishFeedback.textContent = "Publicando...";
        r = await publishCatalog({ forzar: true });
      }
      refreshPublishUI();
      publishFeedback.innerHTML = r.ok
        ? `<strong class="${r.privadoOk === false ? "text-amber-700" : "text-emerald-700"}">✓ ${escapeHtml(r.msg)}</strong>`
        : `<strong class="text-rose-700">⚠ No se publicó:</strong> ${escapeHtml(r.msg)}`;
    });

    btnPull.addEventListener("click", async () => {
      const conPrivado = Boolean(getGhToken() && repoPrivado());
      if (!window.confirm(conPrivado
        ? "Se reemplazará lo de este dispositivo (catálogo, stock, vencimientos y faltantes) por lo publicado. ¿Continuar?"
        : "Se reemplazará el catálogo de este dispositivo por el que está publicado. ¿Continuar?")) return;
      publishFeedback.textContent = "Buscando el catálogo publicado...";
      const token = getGhToken();
      let notaPrivado = "";
      if (token && repoPrivado()) {
        const priv = await leerArchivoGitHub(repoPrivado(), GH_PATH_PRIVADO, { Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" });
        if (priv.estado === "ok" && Array.isArray(priv.data.productos)) {
          aplicarDatosCompletos(priv.data);
          refreshPublishUI();
          publishFeedback.innerHTML = `<strong class="text-emerald-700">✓ Datos completos traídos del repositorio privado: ${priv.data.productos.length} productos, ${Object.keys(priv.data.stock || {}).length} con stock, ${(priv.data.vencimientos || []).length} vencimientos (${escapeHtml(formatPublishedDate(priv.data.actualizado))}).</strong>`;
          return;
        }
        notaPrivado = priv.estado === "no-existe" ? " (El repositorio privado todavía no tiene datos o la clave no tiene acceso: se trajo solo lo público, sin stock ni proveedores.)" : " (No se pudo leer el repositorio privado: se trajo solo lo público.)";
      }
      const data = await fetchSharedCatalog(true);
      if (!data) {
        publishFeedback.textContent = "No hay un catálogo publicado o no se pudo leer.";
        return;
      }
      applySharedCatalog(data);
      refreshPublishUI();
      publishFeedback.innerHTML = `<strong class="text-emerald-700">✓ Catálogo traído: ${data.productos.length} productos (${escapeHtml(formatPublishedDate(data.actualizado))}).</strong>${escapeHtml(notaPrivado)}`;
    });

    document.getElementById("btn-copy-link").addEventListener("click", async () => {
      const link = document.getElementById("share-link").textContent;
      try {
        await navigator.clipboard.writeText(link);
        document.getElementById("btn-copy-link").textContent = "¡Copiado!";
        setTimeout(() => (document.getElementById("btn-copy-link").textContent = "Copiar"), 1500);
      } catch {}
    });
