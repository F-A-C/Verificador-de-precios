# Verificador de precios

Página para consultar precios y ofertas escaneando el código de barras con la cámara del celular, o buscando por código o por nombre. Funciona sin conexión una vez abierta y se publica con GitHub Pages: <https://f-a-c.github.io/Verificador-de-precios/>

## Cómo se usa

- **Consulta (todos):** se abre el link y se escanea o se busca. También se pueden escanear las etiquetas de la balanza (Kretz): `2` + código de 6 dígitos + cantidad en milésimas de kg o de unidad + dígito verificador; la app busca el producto `2` + esos 6 dígitos + `00000` y muestra el importe del paquete con el precio de hoy. El catálogo se baja solo y se actualiza cada 10 minutos (o al volver a la app). Si no cambió, no se vuelve a descargar.
- **Administrador:** se abre el link con `#admin` al final. Si hay un PIN de administrador publicado, se pide la primera vez en cada dispositivo. La app está dividida en secciones, con una barra abajo en el celular y arriba en la computadora: **Precios** (escáner y búsqueda), **Carteles** (carteles y etiquetas de góndola), **Productos** (catálogo, publicación, padrón y base maestra), **Gestión** (Excel de 5 hojas, precios del día y ofertas) y, en **Más**, **Stock y vencimientos** y **Herramientas**. Un usuario común ve solo Precios, Faltantes y Herramientas.
- **Precios:** se muestran como `$ 1,250,000.50` (miles con coma, decimales con punto, siempre 2 decimales), en pantalla, en los carteles y en los PDF. Es solo la forma de mostrarlos: los precios guardados no cambian.

## Publicar el catálogo

1. En **Catálogo compartido**, guardá una clave de GitHub *Fine-grained* que solo tenga acceso a este repositorio, con **Contents: Read and write** y un vencimiento de 3 a 6 meses. No uses una clave clásica (`ghp_...`): da acceso a todos tus repositorios.
2. Anotá la fecha de vencimiento: la app avisa dos semanas antes.
3. **Publicar catálogo ahora** guarda `catalogo.json` en este repositorio. Los demás lo reciben en unos minutos (hasta 10).
4. **Datos internos, en un repositorio privado.** El `catalogo.json` de este repositorio es público y solo lleva lo que usan los clientes: códigos, nombre, sector, precio y ofertas. Todo lo demás (proveedor, razón social, origen, stock, vencimientos, faltantes e historial de precios) se publica en `datos.json`, dentro de un repositorio **privado** (por defecto `F-A-C/Verificador-datos`; se cambia en *Catálogo compartido*). La clave tiene que tener acceso a los dos. Para un compañero que solo mira el stock: una clave con solo el privado y *Contents: Read-only*. Si el privado falla, se publica igual lo de los clientes y la app avisa.
5. **PIN de administrador:** se guarda en ese mismo apartado y llega a los demás al publicar. Se publica solo una huella cifrada (PBKDF2), nunca el número. Sirve para que nadie entre por casualidad. No reemplaza a la clave de GitHub, que es la que permite publicar.

## Cómo está armado

| Archivo | Qué tiene |
| --- | --- |
| `index.html` | La página, el número de versión (`APP_VERSION`) y la lista de archivos de `js/`, en orden. |
| `js/*.js` | El programa, por sección (ver abajo). Se cargan en el orden de `index.html` y comparten las mismas variables. |
| `css/estilos.css` | Estilos generados con Tailwind a partir de las clases usadas. **No se edita a mano.** |
| `sw.js` | Copia para usar sin conexión. |
| `catalogo.json` | El catálogo publicado (lo escribe la app). |
| `librerias/` | Cámara (html5-qrcode, se carga apenas se muestra la pantalla), Excel (SheetJS, se carga recién al usarlo) y la fuente Inter. |

Partes del programa, en orden de carga: `datos` (constantes, guardado y utilidades), `escaneo`, `catalogo`, `listas`, `vencimientos-admin`, `stock`, `revision`, `cuenta`, `gondola` (etiquetas de góndola, PDF y orden de las listas), `camara`, `importar`, `publicar`, `precios-del-dia`, `cambios-turno`, `padron`, `ofertas` e `inicio` (arranque).

## Para hacer un cambio

```sh
npm install      # una vez
npm run css      # después de agregar o cambiar clases de Tailwind en index.html o js/
npm test         # antes de subir: orden de js/, arranque de la página y datos del catálogo
```

Al publicar una versión nueva:

1. Subí `APP_VERSION` en `index.html`: los celulares abiertos ven el aviso "Hay una versión nueva".
2. Agregá lo nuevo al principio de `NOVEDADES` en `js/inicio.js`.
3. Subí `VERSION` en `sw.js`. Si agregaste un archivo a `js/`, sumalo a `index.html` y a `ARCHIVOS` en `sw.js` (`npm test` avisa si falta).

Lo que corre al arrancar no puede usar una función de un archivo que se carga después: `npm test` lo revisa (`test/orden.js`).

GitHub corre las mismas pruebas en cada cambio y también avisa si `css/estilos.css` quedó desactualizado.

## Copia para un kiosco

`npm run kiosco -- "Nombre del kiosco"` arma la carpeta `kiosco/` con la app sin productos y sin publicar en GitHub:
el catálogo queda guardado en el dispositivo donde se carga (conviene bajar una copia de seguridad cada tanto).
El nombre sale en los carteles. La carpeta se sube arrastrándola a [Netlify Drop](https://app.netlify.com/drop)
o a cualquier hosting de páginas estáticas. Para entrar como administrador, abrir el link con `#admin` al final.

