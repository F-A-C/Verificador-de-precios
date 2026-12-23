// Constantes, guardado en el dispositivo, estado y utilidades de formato.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // CONSTANTES Y DATOS DE EJEMPLO
    // =========================================================================
    const STORAGE_KEY = "verificador_precios_productos_v2";
    // Catálogo compartido (se publica en el repositorio de GitHub y se lee desde la misma página)
    const GH_REPO = "F-A-C/Verificador-de-precios";
    const GH_BRANCH = "main";
    const GH_PATH = "catalogo.json";
    const ADMIN_KEY = "verificador_admin_v1";
    const TOKEN_KEY = "verificador_gh_token_v1";
    const AUTO_KEY = "verificador_auto_publicar_v1";
    // La versión de la app (APP_VERSION) está en index.html: así los celulares detectan que hay una nueva
    document.getElementById("app-version").textContent = "v" + APP_VERSION;
    const SHARED_KEY = "verificador_catalogo_publicado_v1";
    const DIRTY_KEY = "verificador_cambios_sin_publicar_v1";

    function lsGet(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    }
    function lsSet(key, val) {
      try {
        localStorage.setItem(key, val);
      } catch {}
    }
    function lsRemove(key) {
      try {
        localStorage.removeItem(key);
      } catch {}
    }

    // SheetJS (Excel) pesa casi 900 KB: se carga recién la primera vez que se lee o arma un Excel
    let xlsxCargando = null;
    /** Carga SheetJS si hace falta. Devuelve true si quedó disponible. */
    function cargarXLSX() {
      if (window.XLSX) return Promise.resolve(true);
      if (!xlsxCargando) {
        xlsxCargando = new Promise((ok) => {
          const s = document.createElement("script");
          s.src = "librerias/xlsx.full.min.js";
          s.onload = () => ok(Boolean(window.XLSX));
          s.onerror = () => {
            xlsxCargando = null; // se puede reintentar (por ejemplo, al volver la conexión)
            ok(false);
          };
          document.head.appendChild(s);
        });
      }
      return xlsxCargando;
    }

    // Librería de la cámara (html5-qrcode, 370 KB): se carga después de mostrar la pantalla,
    // así no demora el inicio. startCamera la espera si todavía no terminó.
    let camaraCargando = null;
    function cargarLibCamara() {
      if (window.Html5Qrcode) return Promise.resolve(true);
      if (!camaraCargando) {
        camaraCargando = new Promise((ok) => {
          const s = document.createElement("script");
          s.src = "librerias/html5-qrcode.min.js";
          s.onload = () => ok(Boolean(window.Html5Qrcode));
          s.onerror = () => {
            camaraCargando = null; // se puede reintentar
            ok(false);
          };
          document.head.appendChild(s);
        });
      }
      return camaraCargando;
    }

    // PIN de administrador: se publica junto con el catálogo (solo su huella, nunca el número)
    const PIN_PROPIO_KEY = "verificador_pin_admin_v1"; // en el administrador: el PIN a publicar ({s,h,i}), "no" o nada (mantener el publicado)
    const TOKEN_VENCE_KEY = "verificador_gh_token_vence_v1"; // fecha en que vence la clave de GitHub (AAAA-MM-DD)

    // Modo administrador: se activa abriendo el link con #admin (o si ya hay una clave guardada).
    // Si este dispositivo todavía no es administrador, primero se revisa si hay un PIN publicado (ver pedirPinAdmin).
    let pedirPinAlIniciar = false;
    if (/admin/i.test(window.location.hash)) {
      if (lsGet(ADMIN_KEY) !== "1" && !lsGet(TOKEN_KEY)) pedirPinAlIniciar = true;
      try {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch {}
    }
    let isAdmin = lsGet(ADMIN_KEY) === "1" || Boolean(lsGet(TOKEN_KEY));
    
    const DEFAULT_PRODUCTS = [
      {
        codigo_interno: "1001",
        codigo_proveedor: "P-01",
        codigo_barras: "1234567",
        nombre: "Aceite Girasol 900ml (ejemplo 7 dígitos)",
        precio_regular: 2200,
        en_oferta: true,
        precio_oferta: 1850,
        ahorro_cu: 350,
        dtos_cu: "16%",
        llevando: "",
        concepto: "OFERTA DEL DÍA",
        desde: "01/12/2026",
        hasta: "31/12/2026",
        sector: "Almacén",
        origen: "mensual",
        es_combo: false
      },
      {
        codigo_interno: "1002",
        codigo_proveedor: "P-02",
        codigo_barras: "779089500099",
        nombre: "Gaseosa Cola 2.25L (ejemplo 12 dígitos)",
        precio_regular: 3100,
        en_oferta: false,
        precio_oferta: null,
        ahorro_cu: null,
        dtos_cu: "",
        llevando: "",
        concepto: "",
        desde: "",
        hasta: "",
        sector: "Bebidas",
        origen: "destacado",
        es_combo: false
      },
      {
        codigo_interno: "C-50",
        codigo_proveedor: "P-10",
        codigo_barras: "200123456789",
        nombre: "Combo Desayuno Yerba + Galletitas",
        precio_regular: 4500,
        en_oferta: true,
        precio_oferta: 3800,
        ahorro_cu: 700,
        dtos_cu: "",
        llevando: "",
        concepto: "COMBO PROMO",
        desde: "01/12/2026",
        hasta: "20/12/2026",
        sector: "Combos",
        origen: "combo",
        es_combo: true
      },
      {
        codigo_interno: "1004",
        codigo_proveedor: "P-04",
        codigo_barras: "779123400551",
        nombre: "Galletitas Surtidas 400g",
        precio_regular: 1650,
        en_oferta: true,
        precio_oferta: 1320,
        ahorro_cu: 330,
        dtos_cu: "20%",
        llevando: "3",
        concepto: "Llevá 3",
        desde: "01/12/2026",
        hasta: "15/12/2026",
        sector: "Almacén",
        origen: "pdp",
        es_combo: false
      }
    ];

    // =========================================================================
    // PERSISTENCIA EN LOCALSTORAGE
    // =========================================================================
    // Forma completa de un producto. Al guardar se omiten los campos vacíos para ocupar menos espacio.
    const PRODUCT_SHAPE = {
      codigo_interno: "",
      codigo_proveedor: "",
      codigo_barras: "",
      nombre: "",
      precio_regular: 0,
      en_oferta: false,
      precio_oferta: null,
      ahorro_cu: null,
      dtos_cu: "",
      llevando: "",
      concepto: "",
      desde: "",
      hasta: "",
      sector: "",
      origen: "",
      es_combo: false
    };

    function compactProduct(p) {
      const out = {};
      Object.keys(p).forEach((k) => {
        const v = p[k];
        if (v === "" || v === null || v === undefined || v === false) return;
        out[k] = v;
      });
      return out;
    }

    // Formato compacto para guardar el catálogo en el celular (ocupa menos de la mitad que una lista de objetos):
    // { formato: 3, campos: [...], dic: [...], t: [textos], f: [[valores de cada producto]] }.
    // Los campos de "dic" (que se repiten mucho) guardan el número de su texto en "t"; un valor que no es texto va entre corchetes.
    const CAMPOS_DICCIONARIO = ["sector", "razon_social", "origen", "codigo_proveedor", "concepto", "desde", "hasta", "llevando", "dtos_cu"];
    function codificarProductos(list) {
      const compactos = list.map(compactProduct);
      const campos = [...new Set(compactos.flatMap(Object.keys))];
      const t = [];
      const pos = new Map();
      const f = compactos.map((p) => {
        const fila = campos.map((c) => {
          const v = p[c];
          if (v === undefined) return null;
          if (!CAMPOS_DICCIONARIO.includes(c)) return v;
          if (typeof v !== "string") return [v];
          if (!pos.has(v)) {
            pos.set(v, t.length);
            t.push(v);
          }
          return pos.get(v);
        });
        while (fila.length && fila[fila.length - 1] === null) fila.pop();
        return fila;
      });
      return JSON.stringify({ formato: 3, campos, dic: CAMPOS_DICCIONARIO.filter((c) => campos.includes(c)), t, f });
    }
    /** Lee lo guardado: el formato compacto o el anterior (lista de productos). Devuelve null si no se entiende. */
    function decodificarProductos(raw) {
      const datos = JSON.parse(raw);
      if (Array.isArray(datos)) return datos.map((p) => ({ ...PRODUCT_SHAPE, ...p }));
      if (!datos || datos.formato !== 3 || !Array.isArray(datos.campos) || !Array.isArray(datos.f)) return null;
      const dic = new Set(datos.dic || []);
      return datos.f.map((fila) => {
        const p = { ...PRODUCT_SHAPE };
        fila.forEach((v, k) => {
          if (v === null || v === undefined) return;
          const c = datos.campos[k];
          p[c] = !dic.has(c) ? v : Array.isArray(v) ? v[0] : datos.t[v];
        });
        return p;
      });
    }
    function loadProducts() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PRODUCTS));
          return DEFAULT_PRODUCTS.map((p) => ({ ...p }));
        }
        return decodificarProductos(raw) || DEFAULT_PRODUCTS.map((p) => ({ ...p }));
      } catch (err) {
        console.error("Error leyendo productos desde localStorage:", err);
        return DEFAULT_PRODUCTS.map((p) => ({ ...p }));
      }
    }

    /** Redondea a 2 decimales (1,005 → 1,01: se redondea el número escrito, no su versión binaria). */
    function aDosDecimales(v) {
      if (typeof v !== "number" || !Number.isFinite(v)) return v;
      const r = /e/i.test(String(v)) ? Math.round(v * 100) / 100 : Number(Math.round(Number(v + "e2")) + "e-2");
      return Object.is(r, -0) ? 0 : r;
    }
    /** Deja los precios del catálogo con 2 decimales. Cambia `list`; devuelve cuántos valores cambió. */
    function redondearPrecios(list) {
      let n = 0;
      list.forEach((p) => {
        ["precio_regular", "precio_oferta", "ahorro_cu"].forEach((f) => {
          const r = aDosDecimales(p[f]);
          if (r !== p[f]) {
            p[f] = r;
            n++;
          }
        });
      });
      return n;
    }

    // Devuelve true si se guardó; false si el navegador no tiene espacio.
    // En el administrador, los precios se guardan (y se publican) con 2 decimales.
    function saveProducts(list) {
      try {
        if (isAdmin) redondearPrecios(list);
        localStorage.setItem(STORAGE_KEY, codificarProductos(list));
        if (isAdmin) lsSet(DIRTY_KEY, "1");
        return true;
      } catch (err) {
        console.error("Error guardando productos en localStorage:", err);
        return false;
      }
    }

    // =========================================================================
    // ESTADO Y ELEMENTOS DEL DOM
    // =========================================================================
    let products = loadProducts();
    let html5QrCode = null;
    let isScanning = false;
    let lastScanCode = "";
    let lastScanTime = 0;

    const tabScanner = document.getElementById("tab-scanner");
    const tabAdmin = document.getElementById("tab-admin");
    const viewScanner = document.getElementById("view-scanner");
    const viewAdmin = document.getElementById("view-admin");
    const protocolBanner = document.getElementById("protocol-banner");

    const btnStartCam = document.getElementById("btn-start-cam");
    const btnStopCam = document.getElementById("btn-stop-cam");
    const scannerStatus = document.getElementById("scanner-status");
    const readerWrapper = document.getElementById("reader-wrapper");

    const searchForm = document.getElementById("search-form");
    const searchInput = document.getElementById("search-input");
    const resultCard = document.getElementById("result-card");
    const quickSamples = document.getElementById("quick-samples");


    const excelFileInput = document.getElementById("excel-file-input");
    const importFeedback = document.getElementById("import-feedback");
    const importReplaceAll = document.getElementById("import-replace-all");
    const btnDownloadTemplate = document.getElementById("btn-download-template");
    const btnClearOffers = document.getElementById("btn-clear-offers");
    const btnResetDemo = document.getElementById("btn-reset-demo");

    const productForm = document.getElementById("product-form");
    const formHeading = document.getElementById("form-heading");
    const btnCancelEdit = document.getElementById("btn-cancel-edit");
    const catalogTbody = document.getElementById("catalog-tbody");
    const productCount = document.getElementById("product-count");

    // Mostrar aviso si se abre desde file://
    if (window.location.protocol === "file:") {
      protocolBanner.classList.remove("hidden");
    }

    // =========================================================================
    // UTILIDADES DE FORMATO Y REGLA DE ESCANEO
    // =========================================================================
    /** Fecha y hora de una publicación (ISO) en formato argentino. */
    function formatPublishedDate(iso) {
      const d = new Date(iso);
      return Number.isNaN(d.getTime())
        ? ""
        : d.toLocaleString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    function escapeHtml(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function formatMoney(num) {
      const n = Number(num);
      if (!Number.isFinite(n)) return "$0";
      return n.toLocaleString("es-AR", {
        style: "currency",
        currency: "ARS",
        maximumFractionDigits: 2
      });
    }

    function parseNumOrNull(val) {
      if (val === undefined || val === null || String(val).trim() === "") return null;
      if (typeof val === "number") return Number.isFinite(val) ? val : null;
      const cleaned = String(val)
        .replace(/\$/g, "")
        .replace(/\s+/g, "")
        .replace(/\.(?=\d{3}(?:,|$))/g, "")
        .replace(",", ".");
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }

    /**
     * Descuentos: una celda de Excel con formato % llega como 0.16 y debe mostrarse "16%".
     * Los números menores a 1 se multiplican por 100; los demás ya se entienden como porcentaje (16 → "16%").
     * Un texto que ya trae el símbolo ("16%") se deja igual.
     */
    function formatPercentCell(val) {
      if (val === undefined || val === null) return "";
      let num = null;
      if (typeof val === "number") num = val;
      else if (/^\s*\d+([.,]\d+)?\s*$/.test(String(val))) num = Number(String(val).replace(",", "."));
      if (num === null) return String(val).trim();
      if (!Number.isFinite(num) || num <= 0) return "";
      const pct = num < 1 ? num * 100 : num;
      return `${Math.round(pct * 100) / 100}%`;
    }

    function formatDateCell(val) {
      if (val === undefined || val === null || val === "") return "";
      if (val instanceof Date && !Number.isNaN(val.getTime())) {
        return val.toLocaleDateString("es-AR");
      }
      if (typeof val === "number" && val > 20000 && val < 90000 && window.XLSX?.SSF?.parse_date_code) {
        const d = window.XLSX.SSF.parse_date_code(val);
        if (d) {
          const dd = String(d.d).padStart(2, "0");
          const mm = String(d.m).padStart(2, "0");
          return `${dd}/${mm}/${d.y}`;
        }
      }
      return String(val).trim();
    }

    /**
     * Interpreta fechas dd/mm/aaaa (o aaaa-mm-dd). Devuelve Date local o null.
     */
    function parseDateAR(str) {
      const s = String(str ?? "").trim();
      let y, mo, d;
      let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
      if (m) {
        d = Number(m[1]);
        mo = Number(m[2]);
        y = Number(m[3]);
        if (y < 100) y += 2000;
      } else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
        y = Number(m[1]);
        mo = Number(m[2]);
        d = Number(m[3]);
      } else {
        return null;
      }
      const date = new Date(y, mo - 1, d);
      return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
    }

    /**
     * Estado de vigencia de la oferta de un producto según Desde/Hasta (inclusive).
     * Devuelve "vigente", "vencida" o "futura". Sin fechas válidas se considera vigente.
     */
    /** Precio destacado: la oferta del Excel tiene el mismo precio que el regular (se toma tal cual está cargado). */
    function esDestacada(p) {
      const reg = parseNumOrNull(p.precio_regular);
      const of = parseNumOrNull(p.precio_oferta);
      return of !== null && of > 0 && reg !== null && reg > 0 && of === reg && (Boolean(p.en_oferta) || /destac|destad/i.test(String(p.concepto || "")));
    }
    function offerStatus(p, now = new Date()) {
      const desde = parseDateAR(p.desde);
      const hasta = parseDateAR(p.hasta);
      const hoy = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (hasta && hoy > hasta) return "vencida";
      if (desde && hoy < desde) return "futura";
      return "vigente";
    }

    /**
     * Códigos a probar para un código leído o escrito: primero el completo y, si es un código
     * numérico largo (8 dígitos o más), también sin el último dígito. El mínimo de 8 evita que un
     * código interno corto ("1001") termine coincidiendo con otro producto ("100").
     */
    /** Dígito verificador EAN-13 de los primeros 12 dígitos. */
    function digitoVerificadorEan(d12) {
      let suma = 0;
      for (let i = 0; i < 12; i++) suma += Number(d12[i]) * (i % 2 ? 3 : 1);
      return (10 - (suma % 10)) % 10;
    }

    /**
     * Etiqueta de la balanza (Kretz): 2 + código de 6 dígitos (0 + PLU) + cantidad en milésimas (5) + verificador.
     * Ej.: 2 008536 00470 5 = PLU 8536, 0,470 kg; 2 006724 01000 2 = PLU 6724, 1 unidad.
     * En el catálogo el producto está como 2 + los mismos 6 dígitos + 00000 (ej. 200853600000).
     * Devuelve { base, plu, cantidad } o null si no es una etiqueta de balanza.
     */
    function leerEtiquetaBalanza(code) {
      const c = String(code || "").trim();
      if (!/^2\d{12}$/.test(c) || digitoVerificadorEan(c.slice(0, 12)) !== Number(c[12])) return null;
      const cantidad = Number(c.slice(7, 12)) / 1000;
      if (!(cantidad > 0)) return null;
      return { base: c.slice(0, 7) + "00000", plu: String(Number(c.slice(1, 7))), cantidad };
    }

    function codeCandidates(code) {
      const cleaned = String(code || "").trim();
      const lista = /^\d{8,}$/.test(cleaned) ? [cleaned, cleaned.slice(0, -1)] : [cleaned];
      // Etiqueta de balanza: también el código del producto en el catálogo y su código interno (PLU)
      const etiqueta = leerEtiquetaBalanza(cleaned);
      if (etiqueta) lista.push(etiqueta.base, etiqueta.plu);
      return lista;
    }

    function applyScanRule(rawCode, fromCamera) {
      const cleaned = String(rawCode || "").trim();
      const candidates = codeCandidates(cleaned);
      return {
        raw: cleaned,
        lookup: candidates[1] ?? candidates[0],
        stripped: candidates.length > 1,
        fromCamera: Boolean(fromCamera),
        candidates
      };
    }

    /** Para comparar códigos numéricos ignorando ceros a la izquierda ("0779..." = "779..."). */
    function normalizeCode(c) {
      const t = String(c ?? "").trim().toLowerCase();
      return /^\d+$/.test(t) ? t.replace(/^0+(?=\d)/, "") : t;
    }

    /**
     * Producto de un código guardado en una lista (cuenta, carteles, historial). Si el código ya no está
     * tal cual (por ejemplo, se juntó el de 13 dígitos con el de 12), se busca como al escanearlo.
     */
    function productoGuardado(codigo) {
      return products.find((x) => x.codigo_barras === codigo) || findProduct(codeCandidates(codigo), false)?.product;
    }

    /**
     * Busca un producto probando cada código candidato:
     * 1) coincidencia exacta de código de barras o interno, 2) igual pero ignorando ceros a la izquierda,
     * 3) por nombre (solo en búsquedas manuales, nunca con la cámara).
     * Devuelve { product, matched } o null.
     */
    function findProduct(candidates, allowNameSearch) {
      const lista = candidates.map((c) => String(c ?? "").trim()).filter(Boolean);
      for (const c of lista) {
        const l = c.toLowerCase();
        const p =
          products.find((x) => String(x.codigo_barras || "").trim().toLowerCase() === l) ||
          products.find((x) => String(x.codigo_interno || "").trim().toLowerCase() === l);
        if (p) return { product: p, matched: c };
      }
      for (const c of lista) {
        const nc = normalizeCode(c);
        const p =
          products.find((x) => normalizeCode(x.codigo_barras) === nc) ||
          products.find((x) => normalizeCode(x.codigo_interno) === nc);
        if (p) return { product: p, matched: c };
      }
      if (allowNameSearch && lista.length) {
        const l = lista[0].toLowerCase();
        const p = products.find((x) => String(x.nombre || "").toLowerCase().includes(l));
        if (p) return { product: p, matched: lista[0] };
      }
      return null;
    }
