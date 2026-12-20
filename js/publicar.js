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
    const isDirty = () => lsGet(DIRTY_KEY) === "1";

    function toBase64Utf8(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      }
      return btoa(bin);
    }

    /** Arma el contenido a publicar. No incluye el código de proveedor ni la razón social. */
    function buildSharedPayload(list) {
      const productos = list.map((p) => {
        const c = compactProduct(p);
        delete c.codigo_proveedor;
        delete c.razon_social;
        return c;
      });
      return { version: 1, actualizado: new Date().toISOString(), total: productos.length, productos };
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

    /** Sube catalogo.json al repositorio. Devuelve { ok, msg }. */
    async function publishCatalog() {
      const token = getGhToken();
      if (!token) return { ok: false, msg: "Falta la clave de GitHub." };
      if (!products.length) return { ok: false, msg: "No hay productos para publicar." };

      const payload = buildSharedPayload(products);
      const content = toBase64Utf8(JSON.stringify(payload));
      const base = `https://api.github.com/repos/${GH_REPO}/contents`;
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      };

      try {
        for (let intento = 0; intento < 2; intento++) {
          // Se lista la carpeta raíz para obtener el "sha" del archivo actual (sirve aunque el archivo sea grande)
          const lista = await fetch(`${base}/?ref=${GH_BRANCH}&t=${Date.now()}`, { headers, cache: "no-store" });
          if (!lista.ok) return { ok: false, msg: ghErrorMessage(lista.status) };
          const archivos = await lista.json();
          const actual = Array.isArray(archivos) ? archivos.find((f) => f.name === GH_PATH) : null;

          const put = await fetch(`${base}/${GH_PATH}`, {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              message: `Actualizar catálogo (${payload.total} productos)`,
              content,
              branch: GH_BRANCH,
              ...(actual ? { sha: actual.sha } : {})
            })
          });
          if (put.ok) {
            lsRemove(DIRTY_KEY);
            lsSet(SHARED_KEY, payload.actualizado);
            lsSet(PUB_PEND_KEY, JSON.stringify({ a: payload.actualizado, t: Date.now() }));
            clearTimeout(revisionTimer);
            revisionTimer = setTimeout(revisarPublicacion, 60000);
            mostrarRevisionPublicacion("espera");
            return { ok: true, msg: `Catálogo publicado: ${payload.total} productos. Los demás lo verán en unos minutos (hasta 10).` };
          }
          if (put.status !== 409 && put.status !== 422) return { ok: false, msg: ghErrorMessage(put.status) };
        }
        return { ok: false, msg: ghErrorMessage(409) };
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
      renderCatalogTable();
      renderQuickSamples();
    }

    function formatPublishedDate(iso) {
      const d = new Date(iso);
      return Number.isNaN(d.getTime())
        ? ""
        : d.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    let lastSharedSync = 0;
    /** Dispositivos que no son administrador: se quedan con el catálogo publicado más reciente. */
    const DIAS_AVISO_CATALOGO = 3;
    /** Texto con la fecha del catálogo y, si es viejo, un aviso en color. */
    function showCatalogAge(prefijo, iso) {
      const fecha = formatPublishedDate(iso);
      catalogStatus.className = "mt-3 text-[11px] text-slate-400";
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

    function refreshPublishUI() {
      renderSummary();
      const hayClave = Boolean(getGhToken());
      tokenStatus.textContent = hayClave ? "✓ Clave guardada en este dispositivo." : "Todavía no hay una clave guardada.";
      tokenStatus.className = `text-xs font-semibold ${hayClave ? "text-emerald-700" : "text-slate-500"}`;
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

    btnSaveToken.addEventListener("click", () => {
      const t = ghTokenInput.value.trim();
      if (!t) return;
      lsSet(TOKEN_KEY, t);
      lsSet(ADMIN_KEY, "1");
      isAdmin = true;
      document.getElementById("btn-carteles").classList.remove("hidden");
      ghTokenInput.value = "";
      refreshPublishUI();
    });

    btnRemoveToken.addEventListener("click", () => {
      lsRemove(TOKEN_KEY);
      refreshPublishUI();
    });

    autoPublishBox.addEventListener("change", () => lsSet(AUTO_KEY, autoPublishBox.checked ? "1" : "0"));

    btnPublish.addEventListener("click", async () => {
      publishFeedback.textContent = "Publicando...";
      btnPublish.disabled = true;
      const r = await publishCatalog();
      refreshPublishUI();
      publishFeedback.innerHTML = r.ok
        ? `<strong class="text-emerald-700">✓ ${escapeHtml(r.msg)}</strong>`
        : `<strong class="text-rose-700">⚠ No se publicó:</strong> ${escapeHtml(r.msg)}`;
    });

    btnPull.addEventListener("click", async () => {
      if (!window.confirm("Se reemplazará el catálogo de este dispositivo por el que está publicado. ¿Continuar?")) return;
      publishFeedback.textContent = "Buscando el catálogo publicado...";
      const data = await fetchSharedCatalog(true);
      if (!data) {
        publishFeedback.textContent = "No hay un catálogo publicado o no se pudo leer.";
        return;
      }
      applySharedCatalog(data);
      refreshPublishUI();
      publishFeedback.innerHTML = `<strong class="text-emerald-700">✓ Catálogo traído: ${data.productos.length} productos (${escapeHtml(formatPublishedDate(data.actualizado))}).</strong>`;
    });

    document.getElementById("btn-copy-link").addEventListener("click", async () => {
      const link = document.getElementById("share-link").textContent;
      try {
        await navigator.clipboard.writeText(link);
        document.getElementById("btn-copy-link").textContent = "¡Copiado!";
        setTimeout(() => (document.getElementById("btn-copy-link").textContent = "Copiar"), 1500);
      } catch {}
    });
