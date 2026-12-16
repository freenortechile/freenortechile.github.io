// ==========================================
// VENTAFÁCIL — MODO SIN CONEXIÓN
// Con internet usa siempre la versión nueva; sin
// internet abre la última versión guardada.
// Al publicar cambios, subir el número de VERSION.
// Solo borra sus propias versiones viejas (no las de otros sistemas del mismo sitio).
// ==========================================

const VERSION = "vftienda-v9";

const ARCHIVOS = [
    "./",
    "index.html",
    "manifest.webmanifest",
    "css/estilos.css",
    "css/tema-rosa.css",
    "css/paletas.css",
    "js/paleta.js",
    "js/trazabilidad.js",
    "js/tema.js",
    "js/base.js",
    "js/datos.js",
    "js/codigos-barras.js",
    "js/fotos.js",
    "js/documentos.js",
    "js/vendor/pdfjs/pdf.min.js",
    "js/vendor/pdfjs/pdf.worker.min.js",
    "js/movil.js",
    "js/lib/zxing-browser.min.js",
    "js/impresion.js",
    "js/datos-ejemplo.js",
    "js/modulos/inicio.js",
    "js/modulos/vender.js",
    "js/modulos/ventas.js",
    "js/modulos/clientes.js",
    "js/modulos/caja.js",
    "js/modulos/productos.js",
    "js/modulos/inventario.js",
    "js/modulos/compras.js",
    "js/modulos/reportes.js",
    "js/modulos/configuracion.js",
    "js/app.js",
    "js/vendor/jspdf.umd.min.js",
    "js/vendor/html2canvas.min.js",
    "js/android-pdf.js",
    "js/vendor/supabase.js",
    "js/vendor/exceljs.min.js",
    "js/nube-config.js",
    "js/nube.js",
    "iconos/icono-192.png",
    "iconos/icono-512.png",
    "iconos/apple-touch-icon.png"
];


self.addEventListener("install", evento => {

    evento.waitUntil(
        caches.open(VERSION)
            .then(cache => cache.addAll(ARCHIVOS))
            .then(() => self.skipWaiting())
    );
});


self.addEventListener("activate", evento => {

    evento.waitUntil(
        caches.keys()
            .then(claves => Promise.all(claves.filter(c => c !== VERSION && c.startsWith(VERSION.replace(/v\d+$/, ""))).map(c => caches.delete(c))))
            .then(() => self.clients.claim())
    );
});


self.addEventListener("fetch", evento => {

    const pedido = evento.request;

    if (pedido.method !== "GET") {
        return;
    }

    const url = new URL(pedido.url);

    // Lector de códigos (CDN): se guarda la primera vez que se usa
    const esLector = url.hostname === "cdn.jsdelivr.net";

    if (url.origin !== self.location.origin && !esLector) {
        return;
    }

    // Con internet usa la versión nueva. Si la red tarda más de 4 segundos
    // (wifi lento o a medias), abre la última versión guardada.
    const red = fetch(pedido).then(respuesta => {

        if (respuesta.status === 200) {
            const copia = respuesta.clone();
            caches.open(VERSION).then(cache => cache.put(pedido, copia));
        }

        return respuesta;
    });

    const espera = new Promise(resolver => setTimeout(() => resolver(null), 4000));

    evento.respondWith(
        Promise.race([red.catch(() => null), espera])
            .then(respuesta => respuesta || caches.match(pedido, { ignoreSearch: true })
                .then(guardada => guardada || red.catch(() => caches.match("index.html"))))
    );
});
