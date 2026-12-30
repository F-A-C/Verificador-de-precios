// Inicialización.
// Parte del programa de index.html: los archivos de js/ se cargan en el orden de index.html
// y comparten las mismas variables. No cambies el orden sin correr npm test.

    // =========================================================================
    // INICIALIZACIÓN
    // =========================================================================
    // ----- Aviso de versión nueva: si hay una versión más nueva publicada, se ofrece actualizar -----
    /** Novedades por versión (la más nueva primero). Al publicar un cambio, sumar una entrada acá. */
    const NOVEDADES = [
      { v: 76, t: "La cámara no repite el mismo producto", items: ["Después de leer un código, la cámara espera 3 segundos antes de leer otro. Y si seguís apuntando al mismo producto, no lo vuelve a tomar."], admin: [] },
      { v: 75, t: "Vista previa de las etiquetas de góndola", items: [], admin: ["Nuevo botón \"Ver e imprimir\" en Etiquetas de góndola: muestra las hojas tal cual van a salir, y desde ahí imprimís o bajás el PDF. El botón \"atrás\" del celular la cierra.", "Después de imprimir o bajar el PDF, te pregunta si ya imprimiste las etiquetas, para vaciar la lista con un toque y no repetirlas."] },
      { v: 74, t: "Aviso de oferta al escanear para góndola", items: [], admin: ["Si escaneás para góndola un producto que está en oferta, te avisa que está en oferta y te sugiere hacerle un cartel de oferta. Con un toque lo pasás a carteles, o lo agregás igual a góndola."] },
      { v: 73, t: "Etiquetas de góndola como las del sistema", items: [], admin: ["El precio de las etiquetas de góndola sale con la misma letra que las etiquetas del sistema.", "Las etiquetas van con 1 mm de espacio entre ellas, siempre del tamaño de las del sistema (ya no hay que elegir el tamaño)."] },
      { v: 72, t: "Etiquetas de góndola del tamaño del sistema", items: [], admin: ["Las etiquetas de góndola salen por defecto del mismo tamaño que las del sistema: 60 × 34.6 mm, 21 por hoja.", "Si querés, elegís otro tamaño: Grande (la de antes, 21 por hoja) o Chica (36 por hoja). El diseño es el mismo."] },
      { v: 71, t: "Etiquetas de góndola más prolijas", items: [], admin: ["En el PDF de etiquetas de góndola los nombres ya no se salen del cuadro en ningún celular: si no entran en un renglón, van en dos.", "Las etiquetas tienen un poco de espacio entre ellas para recortarlas cómodas. Siguen siendo 21 por hoja."] },
      { v: 70, t: "Textos de los PDF siempre dentro del cuadro", items: [], admin: ["En los PDF de carteles y de etiquetas de góndola, los nombres y precios muy largos se achican para quedar dentro de su cuadro, con un poco de aire en los bordes."] },
      { v: 69, t: "Escanear desde Carteles", items: [], admin: ["En Carteles hay dos botones de cámara: \"📷 Escanear para cartelería\" suma lo que escaneás a la lista de carteles, y \"📷 Escanear para góndola\" lo suma a las etiquetas de góndola. Cada uno va a su lista y no cambia lo que ves en Precios."] },
      { v: 68, t: "App ordenada por secciones", items: ["La app ahora está dividida en secciones con una barra abajo (en la computadora, arriba): Precios, Stock y Herramientas. Ya no hay que bajar por una página larga.", "Los precios se ven con coma para los miles y punto para los centavos: $ 1,250.50."], admin: ["Secciones del administrador: Precios, Carteles, Productos, Gestión y \"Más\" (Stock y vencimientos, Herramientas). Lo que dejás cargado en una sección sigue ahí al volver.", "Los carteles y las etiquetas de góndola (en pantalla, impresos y en PDF) usan el mismo formato de precio: $ 1,250.50."] },
      { v: 67, t: "Datos internos en un repositorio privado", items: [], admin: ["Al publicar se guardan dos cosas: lo de los clientes (códigos, nombre, sector, precio y ofertas) en el repositorio público, y todo completo (proveedores, stock, vencimientos, faltantes e historial de precios) en un repositorio privado de GitHub. \"Traer el catálogo publicado\" en otro celular de administrador trae todo. Se configura en \"Catálogo compartido\"."] },
      { v: 66, t: "Modo inventario y pedido por proveedor", items: [], admin: ["Nuevo botón \"📋 Inventario\" (en Escáner y Precios): escaneás, ponés cuántas unidades contaste, Enter, y al siguiente. Si el mismo producto está en dos lugares, se suma. El stock queda con lo contado, cada carga se puede deshacer y bajás el Excel del conteo. También anda con lector de mano.", "En \"📦 Stock\", el \"Pedido por proveedor\": junta lo que está sin stock, con poco stock y los faltantes de góndola, agrupado por proveedor (del padrón). Lo bajás en Excel, con una hoja por proveedor, o copiás el pedido de cada uno para mandarlo por WhatsApp."] },
      { v: 65, t: "Stock de los productos", items: [], admin: ["Nuevo: al ver un producto, tocá \"📦 Stock\" y poné cuántas unidades hay (con − y + para ajustar).", "En \"📦 Stock\" (pestaña Escáner y Precios) ves la lista con los que están sin stock y con poco stock (3 o menos), y la bajás en Excel.", "En Excel y Gestión, \"Cargar stock\": subís un Excel con código interno o de barras y stock, y se carga todo junto.", "El stock queda guardado en este dispositivo y entra en la copia de seguridad."] },
      { v: 64, t: "No se pierden cambios al publicar", items: [], admin: ["Si el catálogo se publicó desde otro lado (otro celular o una carga directa), el aviso de arriba te lo dice al abrir la app. Tocándolo lo traés.", "Antes de publicar, la app se fija en GitHub si lo publicado es más nuevo que lo de este dispositivo. Si es así, no publica solo: te avisa para que lo traigas primero, o te pregunta si querés reemplazarlo igual."] },
      { v: 63, t: "Las ofertas también actualizan el precio regular", items: [], admin: ["Al cargar el Excel de ofertas (\"Cargar Ofertas\"), si un producto trae otro precio regular, también se cambia en el catálogo, en todos los códigos de barras del artículo. Te muestra cuáles cambiaron y quedan en \"Cambios de precio del turno\" y en el historial de precios."] },
      { v: 62, t: "Listas ordenadas y etiquetas de góndola", items: ["La lista de faltantes se puede ordenar de la A a la Z o de la Z a la A."], admin: ["Nuevo: etiquetas de góndola con código de barras (21 por hoja A4), para bajar en PDF o Excel. \"Falta en góndola\" manda el producto solo: si tiene oferta va a Carteles, si no a Etiquetas de góndola.", "Los carteles también se bajan en PDF (para imprimir desde cualquier lado o mandar por WhatsApp) y en Excel.", "Nuevo en Administrar: \"Cambios de precio del turno\". Junta todos los cambios de precio del día: lo que subió (cambiarlo ya en la góndola) y lo que bajó, con buscador, sector, casilla de listo, Excel, y botones para pasarlos a carteles o etiquetas.", "\"Actualizar precios del día\" también acepta el Padrón de Artículos Simplificado: reconoce sus columnas por el encabezado.", "Nuevo en Administrar: \"Base maestra de artículos\". Agrega los códigos de barras alternativos (cod1, cod2) con el precio de su artículo, así el producto aparece con cualquiera de sus códigos. Los artículos sin precio no se agregan, salvo que lo marques.", "Ideas tomadas de la copia de la app de un compañero."] },
      { v: 61, t: "Carteles más prolijos", items: [], admin: ["En los carteles el precio queda centrado en su recuadro: los de precio regular ya no dejan medio cartel en blanco abajo."] },
      { v: 60, t: "Cámara más rápida", items: ["La cámara lee los códigos de barras más rápido y desde más lejos: usa el lector propio del celular cuando lo tiene y busca solo códigos de productos.", "La pantalla aparece antes al abrir la app.", "Textos grises más fáciles de leer."], admin: ["Al subir el Excel de ofertas (o el Excel completo), las fechas mal cargadas se corrigen solas: día y mes dados vuelta por Excel (01/06/2027 → 06/01/2027), año equivocado en Hasta (06/01/2026 → 2027) y fechas escritas de otras formas (6-1-27, 06-ene-2027). Te muestra en verde qué corrigió, y eso no frena la publicación automática."] },
      { v: 59, t: "Precios con 2 decimales", items: [], admin: ["Los precios del catálogo quedan guardados con 2 decimales (por ejemplo, $ 2.530,257 pasa a $ 2.530,26). Se hace solo al abrir la app y cada vez que se carga o edita algo. Publicá el catálogo para que llegue a todos."] },
      { v: 58, t: "Etiquetas de la balanza", items: ["Ahora se pueden escanear las etiquetas de la balanza (fiambres, quesos, carnes, frutas, verduras, panadería): muestra el precio de ese paquete con el precio de hoy, y si el producto está en oferta, cuánto sale con la oferta.", "La app abre mucho más rápido en los celulares de consulta."] },
      { v: 57, t: "Precios más prolijos", items: ["Los productos que se venden por peso dicen \"Precio en la etiqueta de la balanza\" en vez de $ 0,00, y los insumos dicen que son de uso interno."], admin: ["Si quedaba el mismo producto dos veces (con el código de 12 y de 13 dígitos), ahora se junta solo, con el precio regular del catálogo de productos. Publicá el catálogo para que llegue a todos.", "En \"Temas para revisar\", los artículos con distinto precio según el código de barras tienen el botón \"Elegir el precio de cada uno\": elegís el correcto y se pone en todos sus códigos.", "\"Sin precio regular\" ya no cuenta los productos por peso ni los insumos."] },
      { v: 56, t: "La app abre más rápido", items: ["La página baja muchos menos datos al abrir y, si el catálogo no cambió, no lo vuelve a descargar. Un catálogo recién publicado puede tardar hasta 10 minutos en llegar."], admin: ["Nuevo en Catálogo compartido: \"PIN de administrador\". Si lo ponés y publicás, quien abra el link con #admin en un celular nuevo tiene que escribirlo. Los celulares que ya son administradores no lo piden.", "Anotá cuándo vence la clave de GitHub: la app te avisa dos semanas antes. Al guardar una clave nueva se comprueba que GitHub la acepte."] },
      { v: 55, t: "Vencen hoy y vencen mañana, por separado", items: [], admin: ["En el Resumen del catálogo hay un cuadro nuevo, \"vencen mañana\", con su lista para ir marcando y su Excel, aparte de \"vencen hoy\".", "El aviso de arriba dice por separado cuántas ofertas vencen hoy y cuántas mañana. Tocá cada parte para ver su lista."] },
      { v: 54, t: "Más lugar para el catálogo", items: [], admin: ["Arreglado: con el padrón cargado, el catálogo no se podía guardar en el celular (\"sin espacio\"). Ahora se guarda en un formato que ocupa menos de la mitad. Si te salió ese aviso, volvé a cargar el padrón."] },
      { v: 53, t: "Cargar el padrón de artículos", items: [], admin: ["Nuevo en Administrar: \"Cargar padrón de artículos\". Subís el Excel del padrón (por ejemplo, la planilla de próximos a vencer) y los productos del catálogo quedan con su sector, razón social y código de proveedor. No cambia precios ni ofertas.", "El Excel de vencimientos sale con el sector, la razón social y el código de proveedor completos.", "Vencimientos y faltantes van por código interno: si el artículo tiene varios códigos de barras, cualquiera de ellos muestra lo ya cargado.", "Las ofertas van por código interno: al cargar el Excel de ofertas, todos los códigos de barras del artículo reciben la oferta, aunque el archivo traiga uno solo. Volvé a cargar el Excel de ofertas para corregir los que quedaron sin oferta."] },
      { v: 52, t: "Vencimientos", items: [], admin: ["Nuevo: al ver un producto, tocá \"📅 Vencimiento\" y cargá la fecha y cuántas unidades son.", "En \"📅 Vencimientos\" (debajo de Faltantes) ves la lista ordenada por fecha, con aviso de los que vencen en 7 días o menos, y la bajás en Excel con el formato de la planilla de próximos a vencer (Semana 1 a 4).", "Si contás el mismo producto otra semana, cargalo con la misma fecha: se anota en la columna de esa semana."] },
      { v: 51, t: "Arreglar ofertas con precio raro", items: [], admin: ["En \"precio raro\", el botón \"= Poner precio regular\" deja la oferta al mismo precio que el regular (queda como precio destacado). También hay uno para hacerlo en todas, y se puede deshacer."] },
      { v: 50, t: "Editar desde las listas", items: [], admin: ["Las listas de precio raro, por vencer, futuras, empiezan pronto, combos y sin precio regular tienen el botón ✎ Editar en cada producto."] },
      { v: 49, t: "Avisos más claros al cargar los precios", items: [], admin: ["Al subir los precios del día, las ofertas que quedan iguales al regular ya no frenan la publicación: son precios destacados. Solo avisa y frena por las que quedan más caras.", "Un precio que cambia menos de un centavo ya no cuenta como cambio ni se agrega a carteles."] },
      { v: 48, t: "Resumen con cuadros y casillas", items: [], admin: ["Todas las listas del resumen son cuadros con su cantidad: sin código interno, duplicados, precio raro, temas para revisar, sectores y ofertas para WhatsApp.", "Las listas tienen casillas para ir marcando lo que ya revisaste, con \"Marcar todos\" y \"Desmarcar\". Quedan guardadas en el celular."] },
      { v: 47, t: "Micrófono: avisa qué pasa", items: ["Al buscar hablando, la app dice \"Escuchando…\" y, si el micrófono no funciona, explica por qué y qué hacer."], admin: [] },
      { v: 46, t: "Cuenta guardada, búsqueda por voz y letra grande", items: ["La cuenta rápida queda guardada aunque se cierre la app, hasta tocar Vaciar.", "Botón 🎤 al lado del buscador para buscar hablando.", "Botón \"Letra grande\" para agrandar los textos."], admin: ["Después de publicar, la app revisa que la página muestre el catálogo nuevo y avisa si GitHub falló.", "En \"Posibles duplicados\" y \"Sin código interno\" se puede borrar el producto.", "Buscador y vista de tarjetas en las ofertas vigentes y en la tabla del catálogo."] },
      { v: 45, t: "Ahorro en la cuenta y compartir", items: ["La cuenta rápida muestra cuánto se ahorra con las ofertas.", "Botón \"Compartir\" en el producto: manda nombre, precio y oferta por WhatsApp."], admin: ["Lista de productos sin código interno, con botón para completarlos.", "Lista de posibles duplicados: mismo nombre con distinto código interno.", "Ofertas del día para compartir por WhatsApp, por sector."] },
      { v: 44, t: "Fecha de la última publicación", items: [], admin: ["Al publicar el catálogo se guarda la fecha de esa publicación: el aviso \"hace N días que no se publica\" y la \"Última versión\" ya no quedan con una fecha vieja."] },
      { v: 43, t: "Cuenta rápida: las ofertas en verde", items: ["En la cuenta rápida, los productos que se cobran con precio de oferta se ven en verde y con la etiqueta OFERTA."], admin: [] },
      { v: 42, t: "Código interno al agregar un producto", items: [], admin: ["Al agregar o editar un producto a mano hay un campo para el código interno. Con él, el producto se actualiza con el archivo de precios del día y se une a su artículo."] },
      { v: 41, t: "Ofertas que vencen hoy con tilde", items: [], admin: ["En 'Ofertas que vencen hoy' podés tildar las que ya retiraste o dejaste listas. El contador baja y, mañana, ya figuran como retiradas."] },
      { v: 40, t: "Retiro de carteles, ofertas que arrancan y copias", items: [], admin: ["Las listas largas tienen una caja para buscar por nombre, y en el celular se ven como tarjetas.", "En 'Carteles a retirar' podés tildar los que ya sacaste de la góndola: salen de la lista y del contador.", "Nuevo: 'Empiezan pronto'. Ofertas que arrancan en los próximos 2 días, con botón para agregar sus carteles a la lista y tenerlos impresos antes.", "Nuevo: 'Resumen por sector' con vigentes, por vencer y sin precio de cada sector. Tocando un sector se abre su lista.", "Se guardan las 3 versiones anteriores del catálogo, además de la última, para poder volver atrás más de una vez."] },
      { v: 39, t: "Resumen del catálogo con acciones", items: [], admin: ["Los cuadros del Resumen del catálogo ahora son botones: al tocarlos se abre la lista (ofertas vigentes, futuras, vencidas, combos, sin precio regular).", "Nuevos: 'Ofertas que vencen hoy' y 'Vencen en 7 días', con su contador y su botón."] },
      { v: 38, t: "Faltantes, avisos y historial", items: ["Nuevo: botón 'Falta en góndola' al ver un producto. Arma una lista de faltantes que se baja en Excel para pasársela a depósito.", "Si no hay internet, aparece un aviso arriba con la fecha del catálogo que estás viendo."], admin: ["Al cargar los precios del día, avisa si alguna oferta quedó más cara o igual que el precio regular, y no publica sola hasta que lo revises.", "Al ver un producto, el administrador ve todo el historial de cambios de su precio.", "Paquete de cambios: quien no tiene la clave de GitHub baja la copia de seguridad y se la pasa a quien la tiene, que la restaura y publica."] },
      { v: 37, t: "Consulta de varios códigos y más herramientas", items: ["Nuevo: 'Consultar varios códigos a la vez'. Pegás una lista de códigos o nombres y ves todos los precios juntos."], admin: ["Después de cargar los precios del día, un botón agrega a la lista de carteles los productos que cambiaron de precio.", "Nuevo botón 'Carteles a retirar': ofertas que ya vencieron y siguen en la góndola, con cartel de precio regular para reemplazarlos. También hay un botón REG en cada cartel de la lista.", "Márgenes de impresión (chico, normal, grande) y hoja de prueba para ver si los 8 carteles entran en tu impresora.", "Recordatorio semanal de copia de seguridad, que ahora incluye el historial de precios.", "En 'Consultar varios códigos' podés descargar el resultado en Excel."] },
      { v: 36, t: "Arreglo del aviso de vencimientos", admin: ["Al tocar el aviso de ofertas que vencen hoy o mañana, ahora se abre la sección y se muestra la lista."] },
      { v: 35, t: "Carteles más cómodos y avisos", admin: ["En Excel y gestión > Ofertas vigentes hay un botón nuevo para agregar todas las ofertas del filtro (por sector o las nuevas de la semana) a la lista de carteles.", "La lista de carteles marca lo que ya imprimiste, imprime solo lo pendiente y tiene un botón para quitar lo impreso.", "El aviso del administrador te dice cuántas ofertas vencen hoy o mañana, y tocándolo las ves."] },
      { v: 34, t: "Arreglo de botones", items: ["Se arregló un error que dejaba sin funcionar varios botones de la app (Excel y gestión, cámara, etc.)."] },
      { v: 33, t: "Novedades al actualizar", items: ["Cuando la app se actualiza, te aparece este aviso en toda la pantalla con lo que cambió.", "Tocando el número de versión (arriba, al lado del nombre) volvés a ver las novedades."] },
      { v: 32, t: "Carteles como el sistema Depot", admin: ["La etiqueta de arriba sale del concepto del Excel: 20% OFF, 2DO AL 50%, 2X$2500, LLEVA 2 PAGA 1, DESTACADO.", "La línea LLEVANDO copia el texto del Excel y los precios van siempre en C/U.", "El cartel de combo muestra el nombre completo y el SKU como 2349|1187."] },
      { v: 31, t: "Destacados, revisión y carteles", admin: ["Los precios destacados se toman como están en el Excel de ofertas.", "Aviso de versión nueva, revisión de datos del catálogo, historial de precios y productos más consultados.", "Carteles con cantidad de copias y cartel de combo."] }
    ];
    const NOVEDADES_KEY = "verificador_novedades_vista_v1";
    function mostrarNovedades(desde) {
      const lista = NOVEDADES.map((n) => ({ ...n, items: (n.items || []).concat(isAdmin ? n.admin || [] : []) })).filter((n) => n.v > desde && n.items.length);
      if (!lista.length) return false;
      document.getElementById("novedades-ver").textContent = "v" + APP_VERSION;
      document.getElementById("novedades-lista").innerHTML = lista
        .map((n) => `<div><h3 class="font-extrabold text-slate-900 text-lg">${escapeHtml(n.t)} <span class="text-xs font-bold text-slate-500">v${n.v}</span></h3><ul class="mt-1.5 space-y-1.5 text-slate-700 list-disc pl-5">${n.items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul></div>`)
        .join("");
      document.getElementById("novedades-pantalla").classList.remove("hidden");
      return true;
    }
    function cerrarNovedades() {
      document.getElementById("novedades-pantalla").classList.add("hidden");
      try { localStorage.setItem(NOVEDADES_KEY, APP_VERSION); } catch (e) {}
    }
    document.getElementById("novedades-ok").addEventListener("click", cerrarNovedades);
    document.getElementById("app-version").addEventListener("click", () => mostrarNovedades(NOVEDADES[0].v - 1));
    document.getElementById("app-version").style.cursor = "pointer";
    (function () {
      let vista = null;
      try { vista = localStorage.getItem(NOVEDADES_KEY); } catch (e) {}
      if (vista === null) { try { localStorage.setItem(NOVEDADES_KEY, APP_VERSION); } catch (e) {} return; }
      if (Number(vista) < Number(APP_VERSION) && !mostrarNovedades(Number(vista))) { try { localStorage.setItem(NOVEDADES_KEY, APP_VERSION); } catch (e) {} }
    })();
    async function buscarVersionNueva() {
      if (window.location.protocol === "file:") return;
      try {
        const resp = await fetch("index.html?chequeo=" + Date.now(), { cache: "no-store" });
        if (!resp.ok) return;
        const m = (await resp.text()).match(/const APP_VERSION = "(\d+)"/);
        if (!m || Number(m[1]) <= Number(APP_VERSION)) return;
        const aviso = document.getElementById("aviso-version");
        document.getElementById("aviso-version-txt").textContent = `Hay una versión nueva (v${m[1]}). Tocá acá para actualizar.`;
        aviso.classList.remove("hidden");
      } catch {}
    }
    document.getElementById("aviso-version").addEventListener("click", async () => {
      try {
        if (window.caches) (await caches.keys()).forEach((k) => caches.delete(k));
      } catch {}
      window.location.reload();
    });
    setTimeout(buscarVersionNueva, 4000);
    setInterval(buscarVersionNueva, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) buscarVersionNueva();
    });

    // ----- Resumen, quitar vencidas, exportar -----
    document.getElementById("btn-show-live").addEventListener("click", mostrarVigentes);
    document.getElementById("btn-backup").addEventListener("click", () => {
      const fb = document.getElementById("summary-feedback");
      try {
        const blob = new Blob([textoCopiaSeguridad()], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = nombreArchivoHoy("copia_catalogo").replace(/\.xlsx$/, ".json");
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        lsSet(COPIA_KEY, new Date().toISOString());
        renderAvisoAdmin();
        fb.className = "text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 mt-3";
        fb.textContent = `Se descargó la copia con ${products.length} productos. Guardala en un lugar seguro.`;
      } catch {
        fb.textContent = "No se pudo armar la copia de seguridad.";
      }
    });
    document.getElementById("restore-input").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const fb = document.getElementById("summary-feedback");
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (!window.confirm("Se va a reemplazar el catálogo de este dispositivo por el de la copia. ¿Seguir? (Después se puede deshacer.)")) {
          e.target.value = "";
          return;
        }
        const r = restaurarCopia(String(evt.target.result));
        fb.className = "text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl p-3.5 mt-3 " + (r.ok ? "text-slate-600" : "text-rose-700");
        fb.textContent = r.ok ? r.msg + " Si está bien, publicá con el botón Publicar catálogo." : r.msg;
        e.target.value = "";
      };
      reader.readAsText(file);
    });
    document.getElementById("btn-revisar").addEventListener("click", mostrarRevision);
    document.getElementById("histp-buscar").addEventListener("input", renderHistorialPrecios);
    document.getElementById("histp-section").children[0].addEventListener("click", renderHistorialPrecios);
    document.getElementById("cons-section").children[0].addEventListener("click", renderConsultas);
    document.getElementById("btn-cons-clear").addEventListener("click", () => {
      lsRemove(CONSULTAS_KEY);
      renderConsultas();
    });
    document.getElementById("btn-show-weird").addEventListener("click", mostrarRaras);
    document.getElementById("btn-show-retirar").addEventListener("click", mostrarARetirar);
    document.getElementById("admin-aviso").addEventListener("click", (e) => {
      const d = document.getElementById("admin-aviso").dataset;
      const ir = e.target.closest && e.target.closest("[data-ir]") ? e.target.closest("[data-ir]").dataset.ir : d.traer === "1" ? "traer" : Number(d.hoy) > 0 ? "hoy" : Number(d.manana) > 0 ? "manana" : "";
      if (ir === "traer") {
        const s = seccionesAdmin.find((x) => x.cuerpo.contains(btnPull));
        if (s) abrirSeccionAdmin(s.seccion);
        btnPull.scrollIntoView({ behavior: "smooth", block: "center" });
        btnPull.click();
        return;
      }
      const id = ir === "hoy" ? "btn-show-today" : ir === "manana" ? "btn-show-tomorrow" : Number(d.retirar) > 0 ? "btn-show-retirar" : Number(d.empiezan) > 0 ? "btn-show-empiezan" : d.copia === "1" ? "btn-backup" : "";
      if (!id) return;
      const btn = document.getElementById(id);
      const s = seccionesAdmin.find((x) => x.cuerpo.contains(btn));
      if (s) abrirSeccionAdmin(s.seccion);
      if (id === "btn-backup") btn.scrollIntoView({ behavior: "smooth", block: "center" });
      else {
        btn.click();
        document.getElementById("extra-list").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
    document.getElementById("btn-show-today").addEventListener("click", mostrarVencenHoy);
    document.getElementById("btn-show-tomorrow").addEventListener("click", mostrarVencenManana);
    document.getElementById("btn-show-empiezan").addEventListener("click", mostrarEmpiezan);
    document.getElementById("btn-show-sector").addEventListener("click", mostrarPorSector);
    document.getElementById("btn-show-sininterno").addEventListener("click", mostrarSinInterno);
    document.getElementById("btn-show-duplicados").addEventListener("click", mostrarDuplicados);
    document.getElementById("btn-show-compartir").addEventListener("click", mostrarCompartirOfertas);
    document.getElementById("btn-show-ending").addEventListener("click", mostrarPorVencer);
    document.getElementById("btn-notfound-xlsx").addEventListener("click", async () => {
      if (!(await cargarXLSX())) return;
      const mapa = leerJson(NOHALLADOS_KEY, {});
      const filas = renderNotFound().map((c) => [c, mapa[c].veces, new Date(mapa[c].t).toLocaleString("es-AR")]);
      const ws = window.XLSX.utils.aoa_to_sheet([["Código", "Veces escaneado", "Última vez"], ...filas]);
      ws["!cols"] = [{ wch: 18 }, { wch: 16 }, { wch: 22 }];
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "no_encontrados");
      window.XLSX.writeFile(wb, nombreArchivoHoy("codigos_no_encontrados"));
    });
    document.getElementById("btn-show-expired").addEventListener("click", () => {
      const box = document.getElementById("expired-list");
      if (!box.classList.contains("hidden") && box.dataset.abierta === "1") {
        box.classList.add("hidden");
        box.dataset.abierta = "0";
        return;
      }
      renderVencidas();
      box.classList.remove("hidden");
      box.dataset.abierta = "1";
    });
    document.getElementById("btn-clean-expired").addEventListener("click", () => {
      const fb = document.getElementById("summary-feedback");
      const r = resumenCatalogo(products);
      if (!r.vencidas) return;
      if (!window.confirm(`Se van a quitar las ${r.vencidas} ofertas vencidas. Los precios regulares no cambian.\n\n¿Seguir? (Después se puede deshacer.)`)) return;
      const copia = tomarRespaldo();
      const n = quitarOfertasVencidas(products);
      const guardado = saveProducts(products);
      confirmarRespaldo(copia, "quitar las ofertas vencidas");
      renderCatalogTable();
      renderQuickSamples();
      fb.className = "text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 mt-3";
      fb.innerHTML = `<strong>${n}</strong> ofertas vencidas quitadas.${guardado ? "" : ' <strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo.</strong>'}`;
      autoPublish(fb);
    });
    document.getElementById("btn-export").addEventListener("click", async () => {
      const fb = document.getElementById("summary-feedback");
      if (!(await cargarXLSX())) {
        fb.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }
      try {
        const ws = window.XLSX.utils.aoa_to_sheet(catalogoAFilas(products));
        ws["!cols"] = [{ wch: 12 }, { wch: 16 }, { wch: 40 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 8 }];
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, "catalogo");
        const hoy = new Date();
        const nombre = `catalogo_${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}.xlsx`;
        window.XLSX.writeFile(wb, nombre);
        fb.className = "text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5 mt-3";
        fb.textContent = `Se descargó ${nombre} con ${products.length} filas.`;
      } catch (err) {
        console.error("Error exportando:", err);
        fb.textContent = "No se pudo armar el archivo de Excel.";
      }
    });

    // ----- Cuenta rápida y modo cliente -----
    document.getElementById("btn-carteles").addEventListener("click", () => mostrarVista("carteles"));
    // Atajos de Gestión a los listados de ofertas (están en Productos > Resumen del catálogo)
    document.querySelectorAll("[data-atajo]").forEach((b) =>
      b.addEventListener("click", () => {
        const btn = document.getElementById(b.dataset.atajo);
        const s = seccionesAdmin.find((x) => x.cuerpo.contains(btn));
        if (s) abrirSeccionAdmin(s.seccion);
        btn.click();
        const lista = document.getElementById(b.dataset.atajo === "btn-show-expired" ? "expired-list" : "extra-list");
        lista.scrollIntoView({ behavior: "smooth", block: "start" });
      })
    );
    document.getElementById("btn-ver-novedades").addEventListener("click", () => mostrarNovedades(Number(APP_VERSION) - 6));
    document.getElementById("btn-carteles-print").addEventListener("click", () => {
      const aImprimir = cartelesAImprimir();
      if (!aImprimir.length) return;
      const copias = aImprimir.reduce((a, x) => a + x.q, 0);
      if (copias > 80 && !window.confirm(`Se van a imprimir ${copias} carteles. ¿Seguir?`)) return;
      abrirImpresion(aImprimir.flatMap(({ p, q, r }) => Array(q).fill(cartelBloque(p, { regular: Boolean(r) }))));
      const hechos = new Set(aImprimir.map((x) => x.p.codigo_barras));
      cartelesGuardar(cartelesLeer().map((x) => (hechos.has(x.c) ? { ...x, i: 1 } : x)));
      cartelesRender();
    });
    document.getElementById("carteles-margen").value = String(margenCartelMm());
    document.getElementById("carteles-margen").addEventListener("change", (e) => lsSet(MARGEN_KEY, e.target.value));
    document.getElementById("btn-carteles-prueba").addEventListener("click", imprimirHojaPrueba);
    document.getElementById("btn-carteles-pdf").addEventListener("click", cartelesDescargarPdf);
    document.getElementById("btn-carteles-xlsx").addEventListener("click", cartelesDescargarExcel);
    document.getElementById("btn-gondola-pdf").addEventListener("click", gondolaDescargarPdf);
    document.getElementById("btn-gondola-ver").addEventListener("click", gondolaVistaPrevia);
    document.getElementById("btn-gondola-impresas-vaciar").addEventListener("click", () => {
      gondolaGuardar([]);
      gondolaImpresasOcultar();
    });
    document.getElementById("btn-gondola-impresas-no").addEventListener("click", gondolaImpresasOcultar);
    document.getElementById("btn-gondola-xlsx").addEventListener("click", gondolaDescargarExcel);
    document.getElementById("btn-gondola-vaciar").addEventListener("click", () => {
      if (window.confirm("¿Vaciar la lista de etiquetas de góndola?")) gondolaGuardar([]);
    });
    gondolaRender();
    ordenInit();
    // ----- Stock -----
    document.querySelectorAll("[data-stock-filtro]").forEach((b) =>
      b.addEventListener("click", () => {
        stockFiltro = b.dataset.stockFiltro;
        stockRender();
      })
    );
    document.getElementById("stock-xlsx").addEventListener("click", stockExcel);
    document.getElementById("stock-vaciar").addEventListener("click", () => {
      if (Object.keys(stockLeer()).length && !window.confirm("¿Vaciar toda la lista de stock?")) return;
      lsRemove(STOCK_KEY);
      stockRender();
    });
    document.getElementById("stock-file-input").addEventListener("change", async (e) => {
      const input = e.target;
      const file = input.files?.[0];
      if (!file) return;
      const fb = document.getElementById("stock-feedback");
      if (!(await cargarXLSX())) {
        fb.textContent = "No se pudo cargar el lector de Excel. Revisá la conexión y probá de nuevo.";
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const wb = window.XLSX.read(new Uint8Array(evt.target.result), { type: "array" });
          const filas = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "", raw: true });
          const st = stockCargarFilas(filas);
          fb.innerHTML = !st
            ? '<strong class="text-rose-700">No se encontraron los encabezados.</strong> La primera hoja tiene que tener una columna "Código interno" o "Código de barras" y una "Stock" (o "Existencia", "Saldo", "Cantidad").'
            : `<strong>Stock cargado (${escapeHtml(file.name)}):</strong> ${st.articulos} ${st.articulos === 1 ? "artículo" : "artículos"} (${st.cargados} de ${st.leidos} filas; si un artículo aparece varias veces, queda la última).${
                st.noEncontrados.length ? `<br/>• ${st.noEncontrados.length} códigos no están en el catálogo: ${escapeHtml(st.noEncontrados.slice(0, 5).join(", "))}${st.noEncontrados.length > 5 ? "…" : ""}` : ""
              }<br/>Lo ves en 📦 Stock (sección Stock y vencimientos).`;
        } catch (err) {
          console.error("Error leyendo el Excel de stock:", err);
          fb.textContent = "Error al leer el archivo. Verificá que sea un Excel.";
        } finally {
          input.value = "";
        }
      };
      reader.readAsArrayBuffer(file);
    });
    stockRender();
    // ----- Modo inventario y pedido por proveedor -----
    document.getElementById("btn-inventario").addEventListener("click", () => {
      inventarioActivo = !inventarioActivo;
      if (inventarioActivo && cuentaActiva) document.getElementById("btn-cuenta").click(); // no las dos a la vez
      invActual = null;
      invRender();
      // Se cuenta escaneando en Precios
      if (inventarioActivo) {
        mostrarVista("precios");
        document.getElementById("inv-section").scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    document.getElementById("inv-terminar").addEventListener("click", () => {
      inventarioActivo = false;
      invActual = null;
      invRender();
    });
    document.getElementById("inv-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const err = invSumar(document.getElementById("inv-cant").value);
      const msg = document.getElementById("inv-msg");
      msg.className = "text-xs font-bold " + (err ? "text-rose-700" : "text-emerald-700");
      msg.textContent = err || "✓ Sumado. Escaneá el siguiente.";
      if (err) return;
      document.getElementById("inv-cant").value = "";
      // El próximo código (lector de mano o teclado) va al buscador
      searchInput.value = "";
      try {
        searchInput.focus({ preventScroll: true });
      } catch {}
    });
    document.getElementById("inv-xlsx").addEventListener("click", invExcel);
    document.getElementById("inv-nuevo").addEventListener("click", () => {
      if (Object.keys(invLeer().items).length && !window.confirm("¿Empezar un conteo nuevo? Lo contado ya quedó en el stock; solo se vacía la lista de este conteo.")) return;
      lsRemove(INV_KEY);
      invActual = null;
      invRender();
    });
    document.getElementById("pedido-xlsx").addEventListener("click", pedidoExcel);
    invRender();

    // ----- Cambios de precio del turno -----
    document.querySelectorAll("[data-turno]").forEach((b) =>
      b.addEventListener("click", () => {
        cambiosTurnoVista = b.dataset.turno;
        cambiosTurnoRender();
      })
    );
    document.getElementById("turno-filtro").addEventListener("input", cambiosTurnoRender);
    document.getElementById("turno-sector").addEventListener("change", cambiosTurnoRender);
    document.getElementById("turno-carteles").addEventListener("click", () => {
      const l = cambiosTurnoProductos();
      const n = cartelesAgregarVarios(l);
      cartelesAbierto = true;
      cartelesRender();
      document.getElementById("turno-msg").textContent = `${n} agregados a carteles${l.length - n ? ` (${l.length - n} ya estaban)` : ""}. Se imprimen desde Carteles.`;
    });
    document.getElementById("turno-gondola").addEventListener("click", () => {
      const l = cambiosTurnoProductos();
      const n = gondolaAgregarVarios(l);
      document.getElementById("turno-msg").textContent = `${n} etiquetas agregadas${l.length - n ? ` (${l.length - n} ya estaban)` : ""}. Se bajan desde Carteles.`;
    });
    document.getElementById("turno-xlsx").addEventListener("click", cambiosTurnoExcel);
    cambiosTurnoRender();
    document.getElementById("btn-carteles-impresos").addEventListener("click", () => {
      cartelesGuardar(cartelesLeer().filter((x) => !x.i));
      cartelesRender();
    });
    document.getElementById("btn-carteles-clear").addEventListener("click", () => {
      lsRemove(CARTELES_KEY);
      cartelesRender();
    });
    document.getElementById("btn-carteles").classList.toggle("hidden", !isAdmin);
    cartelesRender();
    cuentaCargar();
    document.getElementById("btn-cuenta").textContent = cuentaActiva ? "🧾 Cuenta rápida: activada" : "🧾 Cuenta rápida";
    cuentaRender();
    // Letra grande: se guarda en el dispositivo
    const LETRA_KEY = "verificador_letra_grande_v1";
    function aplicarLetra() {
      const on = lsGet(LETRA_KEY) === "1";
      document.documentElement.classList.toggle("letra-grande", on);
      document.getElementById("btn-letra").textContent = on ? "🔠 Letra normal" : "🔠 Letra grande";
    }
    aplicarLetra();
    document.getElementById("btn-letra").addEventListener("click", () => {
      if (lsGet(LETRA_KEY) === "1") lsRemove(LETRA_KEY);
      else lsSet(LETRA_KEY, "1");
      aplicarLetra();
    });
    // Buscar hablando (si el navegador lo permite)
    const btnVoz = document.getElementById("btn-voz");
    const reconocedorVoz = () => window.SpeechRecognition || window.webkitSpeechRecognition;
    btnVoz.classList.toggle("hidden", !reconocedorVoz());
    const vozEstado = document.getElementById("voz-estado");
    const TECLADO = "Podés usar el micrófono del teclado: tocá el buscador y después el 🎤 del teclado.";
    /** Mensaje debajo del buscador: "escuchando" (azul), "error" (rojo) o vacío para ocultarlo. */
    function vozMensaje(texto, tipo) {
      vozEstado.textContent = texto || "";
      vozEstado.className = "oculto-cliente text-xs sm:text-sm font-semibold rounded-xl px-3 py-2 " + (!texto ? "hidden" : tipo === "error" ? "bg-rose-50 text-rose-800 border border-rose-200" : "bg-blue-50 text-blue-800 border border-blue-200");
    }
    /** Explicación de cada error del reconocimiento de voz. */
    function vozError(codigo) {
      if (codigo === "not-allowed" || codigo === "service-not-allowed")
        return "El navegador no deja usar el micrófono. Permitilo en el candado de la barra de direcciones (Permisos → Micrófono) o usá Chrome. " + TECLADO;
      if (codigo === "network") return "Este navegador no puede reconocer la voz (Brave y algunos otros lo bloquean). Abrí la app en Chrome, o: " + TECLADO;
      if (codigo === "no-speech") return "No se escuchó nada. Tocá 🎤 y hablá enseguida, cerca del celular.";
      if (codigo === "audio-capture") return "No se encontró el micrófono del celular. " + TECLADO;
      return "No se pudo buscar por voz (" + (codigo || "error desconocido") + "). " + TECLADO;
    }
    btnVoz.addEventListener("click", () => {
      const SR = reconocedorVoz();
      if (!SR) {
        vozMensaje("Este navegador no permite buscar por voz. " + TECLADO, "error");
        return;
      }
      let oyo = false;
      let fallo = false;
      try {
        const r = new SR();
        r.lang = "es-AR";
        r.interimResults = false;
        r.maxAlternatives = 1;
        btnVoz.textContent = "👂";
        vozMensaje("Escuchando… decí el nombre del producto.", "info");
        r.onresult = (e) => {
          const texto = String(e.results[0][0].transcript || "").trim().replace(/\.$/, "");
          if (!texto) return;
          oyo = true;
          vozMensaje("");
          searchInput.value = texto;
          searchForm.dispatchEvent(new Event("submit", { cancelable: true }));
        };
        r.onerror = (e) => {
          fallo = true;
          btnVoz.textContent = "🎤";
          vozMensaje(vozError(e && e.error), "error");
        };
        r.onend = () => {
          btnVoz.textContent = "🎤";
          if (!oyo && !fallo) vozMensaje(vozError("no-speech"), "error");
        };
        r.start();
      } catch (err) {
        btnVoz.textContent = "🎤";
        vozMensaje(vozError(err && err.name === "NotAllowedError" ? "not-allowed" : ""), "error");
      }
    });
    document.getElementById("btn-cuenta").addEventListener("click", () => {
      cuentaActiva = !cuentaActiva;
      if (cuentaActiva && inventarioActivo) {
        inventarioActivo = false; // no las dos a la vez
        invRender();
      }
      document.getElementById("btn-cuenta").textContent = cuentaActiva ? "🧾 Cuenta rápida: activada" : "🧾 Cuenta rápida";
      cuentaRender();
      // La cuenta se arma escaneando en Precios
      if (cuentaActiva) mostrarVista("precios");
    });
    document.getElementById("btn-cuenta-clear").addEventListener("click", () => {
      cuenta = [];
      cuentaRender();
    });
    document.getElementById("btn-cliente").addEventListener("click", () => setModoCliente(true));
    // Para salir del modo cliente hay que tocar 3 veces seguidas la esquina (así un cliente no sale sin querer)
    (() => {
      let toques = 0;
      let t0 = 0;
      document.getElementById("btn-salir-cliente").addEventListener("click", () => {
        const ahora = Date.now();
        toques = ahora - t0 < 1500 ? toques + 1 : 1;
        t0 = ahora;
        if (toques >= 3) {
          toques = 0;
          setModoCliente(false);
        }
      });
    })();
    if (/cliente/i.test(window.location.hash)) setModoCliente(true);
    // ----- Secciones de "Excel y gestión": cada una es un botón que se abre y se cierra -----
    const seccionesAdmin = [];
    function abrirSeccionAdmin(seccion) {
      // Si la sección está en otra parte de la app, se pasa a esa parte
      if (seccion && vistaDe(seccion) && vistaDe(seccion) !== vistaActual) mostrarVista(vistaDe(seccion));
      seccionesAdmin.forEach((s) => {
        const abrir = s.seccion === seccion;
        s.cuerpo.classList.toggle("hidden", !abrir);
        s.boton.setAttribute("aria-expanded", abrir ? "true" : "false");
        s.flecha.textContent = abrir ? "▴" : "▾";
      });
    }
    function prepararSeccionesAdmin() {
      document.querySelectorAll("#view-admin > section, #view-gestion > section, #view-stock > section[data-plegable]").forEach((seccion) => {
        const h2 = seccion.querySelector("h2");
        if (!h2) return;
        const titulo = h2.textContent.replace(/\s+/g, " ").trim();
        const cuerpo = document.createElement("div");
        cuerpo.className = "hidden space-y-3";
        while (seccion.firstChild) cuerpo.appendChild(seccion.firstChild);
        const boton = document.createElement("button");
        boton.type = "button";
        boton.setAttribute("aria-expanded", "false");
        boton.className = "w-full flex items-center justify-between gap-3 text-left cursor-pointer";
        const flecha = document.createElement("span");
        flecha.className = "text-slate-500 text-lg shrink-0";
        flecha.textContent = "▾";
        const txt = document.createElement("span");
        txt.className = "text-base sm:text-lg font-bold text-slate-900";
        // El título pasa al botón (con sus partes que cambian, como la cantidad de productos) y adentro no se repite.
        // El del formulario queda adentro también, porque cambia al editar un producto.
        if (h2.id) txt.textContent = titulo;
        else {
          txt.append(...h2.childNodes);
          h2.remove();
        }
        boton.append(txt, flecha);
        seccion.append(boton, cuerpo);
        seccion.classList.remove("space-y-2", "space-y-3", "space-y-4");
        cuerpo.classList.add("mt-3");
        const item = { seccion, cuerpo, boton, flecha };
        seccionesAdmin.push(item);
        boton.addEventListener("click", () => {
          const estabaAbierta = !cuerpo.classList.contains("hidden");
          abrirSeccionAdmin(estabaAbierta ? null : seccion);
        });
      });
    }
    prepararSeccionesAdmin();
    renderSummary();

    document.getElementById("btn-undo").addEventListener("click", async () => {
      try {
        await volverAVersion(await idbLeer());
      } catch (err) {
        document.getElementById("undo-feedback").textContent = "No se pudo volver atrás.";
      }
    });
    async function volverAVersion(r) {
      const fb = document.getElementById("undo-feedback");
      try {
        if (!r) return;
        const fecha = formatPublishedDate(new Date(r.ts).toISOString());
        if (!window.confirm(`¿Volver al catálogo de antes de «${r.etiqueta}» (${fecha})?\n\nLos cambios hechos desde entonces se pierden (podés volver a deshacer para recuperarlos).`)) return;
        const actual = tomarRespaldo();
        products = r.productos.map((p) => ({ ...PRODUCT_SHAPE, ...p }));
        const guardado = saveProducts(products);
        await idbGuardar({ ts: Date.now(), etiqueta: "volver atrás", productos: actual });
        renderCatalogTable();
        renderQuickSamples();
        refreshUndoUI();
        fb.className = "text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3.5";
        fb.innerHTML = `<strong>Listo:</strong> el catálogo volvió a la versión de antes de «${escapeHtml(r.etiqueta)}» (${r.productos.length} productos).${
          guardado ? "" : ' <strong class="text-rose-700">⚠ No se pudo guardar en este dispositivo.</strong>'
        }`;
        autoPublish(fb);
      } catch (err) {
        console.error("Error al deshacer:", err);
        fb.textContent = "No se pudo volver atrás.";
      }
    }

    document.getElementById("btn-notfound-copy").addEventListener("click", async () => {
      const lista = renderNotFound().join("\n");
      try {
        await navigator.clipboard.writeText(lista);
        document.getElementById("notfound-info").textContent = "Lista copiada. Pegala donde la necesites.";
      } catch {
        window.prompt("Copiá la lista de códigos:", lista.replace(/\n/g, " "));
      }
    });
    document.getElementById("btn-notfound-clear").addEventListener("click", () => {
      lsRemove(NOHALLADOS_KEY);
      renderNotFound();
    });
    document.getElementById("btn-history-clear").addEventListener("click", () => {
      lsRemove(HIST_KEY);
      renderHistory();
    });

    // ----- Linterna y zoom de la cámara -----
    const camTools = document.getElementById("cam-tools");
    const btnTorch = document.getElementById("btn-torch");
    const zoomRange = document.getElementById("zoom-range");
    let torchOn = false;
    function setupCamTools() {
      camTools.classList.add("hidden");
      btnTorch.classList.add("hidden");
      zoomRange.parentElement.classList.add("hidden");
      torchOn = false;
      try {
        const caps = html5QrCode.getRunningTrackCameraCapabilities();
        const torch = caps.torchFeature();
        if (torch.isSupported()) {
          btnTorch.classList.remove("hidden");
          btnTorch.textContent = "🔦 Linterna: apagada";
          btnTorch.onclick = async () => {
            try {
              torchOn = !torchOn;
              await torch.apply(torchOn);
              btnTorch.textContent = `🔦 Linterna: ${torchOn ? "encendida" : "apagada"}`;
            } catch {
              torchOn = !torchOn;
            }
          };
        }
        const zoom = caps.zoomFeature();
        if (zoom.isSupported()) {
          zoomRange.min = zoom.min();
          zoomRange.max = zoom.max();
          zoomRange.step = zoom.step() || 0.1;
          zoomRange.value = zoom.value() ?? zoom.min();
          zoomRange.parentElement.classList.remove("hidden");
          zoomRange.oninput = () => zoom.apply(Number(zoomRange.value)).catch(() => {});
        }
        if (torch.isSupported() || zoom.isSupported()) camTools.classList.remove("hidden");
      } catch {
        // Esta cámara o navegador no permite linterna ni zoom
      }
    }

    // ----- Instalar la app en el celular -----
    let eventoInstalar = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      eventoInstalar = e;
      document.getElementById("btn-install").classList.remove("hidden");
    });
    document.getElementById("btn-install").addEventListener("click", async () => {
      if (!eventoInstalar) return;
      eventoInstalar.prompt();
      await eventoInstalar.userChoice.catch(() => {});
      eventoInstalar = null;
      document.getElementById("btn-install").classList.add("hidden");
    });
    window.addEventListener("appinstalled", () => document.getElementById("btn-install").classList.add("hidden"));

    renderHistory();
    refreshUndoUI();
    renderNotFound();

    // Administrador: si quedó el mismo producto con el código de 12 y de 13 dígitos, se junta, y los precios
    // quedan con 2 decimales (se publica con el catálogo)
    if (isAdmin && juntarCodigosRepetidos(products) + redondearPrecios(products) > 0) saveProducts(products);
    renderQuickSamples();
    renderCatalogTable();
    let catalogFiltroTimer = null;
    document.getElementById("catalog-filtro").addEventListener("input", () => {
      clearTimeout(catalogFiltroTimer);
      catalogFiltroTimer = setTimeout(renderCatalogTable, 200);
    });

    // Catálogo compartido: modo administrador y sincronización
    if (!PUBLICA) document.getElementById("publicar-box").hidden = true;
    const repoPrivadoInput = document.getElementById("repo-privado-input");
    repoPrivadoInput.value = repoPrivado();
    repoPrivadoInput.addEventListener("change", () => {
      const v = repoPrivadoInput.value.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\/+$/, "");
      if (v && !/^[\w.-]+\/[\w.-]+$/.test(v)) {
        repoPrivadoInput.value = repoPrivado();
        return;
      }
      if (v && v.toLowerCase() === GH_REPO.toLowerCase()) {
        repoPrivadoInput.value = repoPrivado(); // el público no puede ser el privado
        return;
      }
      lsSet(REPO_PRIVADO_KEY, v);
      repoPrivadoInput.value = v;
    });
    document.getElementById("share-link").textContent = window.location.origin + window.location.pathname;
    autoPublishBox.checked = lsGet(AUTO_KEY) !== "0";
    refreshPublishUI();
    if (isAdmin) {
      revisarPublicacion();
      revisarCatalogoMasNuevo();
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && Date.now() - ultimaRevisionMasNuevo > 5 * 60000) revisarCatalogoMasNuevo();
      });
    }
    if (pedirPinAlIniciar) pedirPinAdmin();
    if (!isAdmin) {
      // Los demás dispositivos solo consultan: no ven Carteles, Productos ni Gestión (ver navRender)
      syncSharedCatalog();
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden && Date.now() - lastSharedSync > 60000) syncSharedCatalog();
      });
      setInterval(syncSharedCatalog, 10 * 60 * 1000);
    }
    // La librería de la cámara se prepara apenas se muestra la pantalla, para que "Iniciar cámara" responda al instante
    if (document.readyState === "complete") setTimeout(cargarLibCamara, 300);
    else window.addEventListener("load", () => setTimeout(cargarLibCamara, 300));
