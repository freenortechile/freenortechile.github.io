// ==========================================
// DOCUMENTOS ADJUNTOS (factura, boleta, guía...)
// Se guarda el PDF o la foto del documento junto a la venta o la compra.
// Viajan por la nube igual que las fotos de productos (clave "p:docv_<id>" / "p:docc_<id>").
// ==========================================

const Documentos = {

    MAXIMO: 1.5 * 1024 * 1024,   // 1,5 MB por documento

    clave(tipo, id) { return (tipo === "compra" ? "docc_" : "docv_") + id; },

    // lista de claves de documentos que deben existir (para la nube)
    clavesConDocumento() {
        const claves = [];
        (DB.leer("ventas", []) || []).forEach(v => { if (v && v.documento) claves.push("docv_" + v.id); });
        (DB.leer("compras", []) || []).forEach(c => { if (c && c.documento) claves.push("docc_" + c.id); });
        return claves;
    },

    dato(tipo, id) { return Fotos.cache.get("p:" + this.clave(tipo, id)) || null; },

    registro(tipo, id) {
        return (tipo === "compra" ? Datos.compras() : Datos.ventas()).find(r => r.id === id) || null;
    },

    guardarRegistro(tipo, id, cambio) {
        const lista = tipo === "compra" ? Datos.compras() : Datos.ventas();
        const r = lista.find(x => x.id === id);
        if (!r) return false;
        cambio(r);
        r.actualizado = new Date().toISOString();
        return tipo === "compra" ? Datos.guardarCompras(lista) : Datos.guardarVentas(lista);
    },

    leerComoDataURL(archivo) {
        return new Promise((ok, mal) => {
            const r = new FileReader();
            r.onload = () => ok(r.result);
            r.onerror = () => mal(new Error("No se pudo leer el archivo."));
            r.readAsDataURL(archivo);
        });
    },

    // Abre el selector de archivos (PDF o foto; en celular permite usar la cámara)
    adjuntar(tipo, id, alListo) {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "application/pdf,image/*";
        input.style.display = "none";
        document.body.appendChild(input);
        input.addEventListener("change", async () => {
            const archivo = input.files && input.files[0];
            input.remove();
            if (!archivo) return;
            try {
                await this.guardarArchivo(tipo, id, archivo);
                avisar("Documento adjuntado.");
                if (alListo) alListo();
            } catch (error) {
                avisar(error.message || String(error), "error");
            }
        });
        input.click();
    },

    async guardarArchivo(tipo, id, archivo) {
        const esPDF = archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name || "");
        const esImagen = /^image\//.test(archivo.type);
        if (!esPDF && !esImagen) throw new Error("Elija un PDF o una foto del documento.");
        let dato;
        if (esImagen) {
            dato = await reducirImagen(archivo, 1600, "image/jpeg", 0.8);
        } else {
            if (archivo.size > this.MAXIMO) throw new Error("El PDF pesa más de 1,5 MB. Pruebe con una foto del documento o un PDF más liviano.");
            dato = await this.leerComoDataURL(archivo);
            if (!/^data:application\/pdf/.test(dato)) dato = "data:application/pdf;base64," + String(dato).split(",")[1];
        }
        await Fotos.guardar("p:" + this.clave(tipo, id), dato);
        const ok = this.guardarRegistro(tipo, id, r => {
            r.documento = { formato: esPDF ? "pdf" : "imagen", nombre: String(archivo.name || "documento").slice(0, 80), fecha: new Date().toISOString(), usuario: Sesion.nombre() };
        });
        if (!ok) throw new Error("No se pudo guardar el documento.");
    },

    async quitar(tipo, id, alListo) {
        const ok = await confirmar({ titulo: "Quitar documento", mensaje: "Se quitará el archivo adjunto en todos los equipos. El folio anotado no cambia.", textoSi: "Quitar", peligro: true });
        if (!ok) return;
        this.guardarRegistro(tipo, id, r => { delete r.documento; });
        await Fotos.borrar("p:" + this.clave(tipo, id));
        avisar("Documento quitado.");
        if (alListo) alListo();
    },

    aBlob(dato) {
        const [cab, b64] = String(dato).split(",");
        const tipo = (cab.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: tipo });
    },

    nombreArchivo(tipo, r) {
        const base = tipo === "compra"
            ? `compra-${String(r.numero || 0).padStart(6, "0")}-${r.numeroDocumento || ""}`
            : `venta-${String(r.numero || 0).padStart(6, "0")}${r.docSII ? "-" + r.docSII.tipo + "-" + r.docSII.folio : ""}`;
        const ext = r.documento && r.documento.formato === "pdf" ? ".pdf" : ".jpg";
        return base.replace(/[^A-Za-z0-9_-]+/g, "-") + ext;
    },

    // Guarda o comparte el archivo (en Android abre el menú para verlo con otra app)
    async guardarCopia(tipo, id) {
        const r = this.registro(tipo, id);
        const dato = this.dato(tipo, id);
        if (!r || !dato) return;
        const nombre = this.nombreArchivo(tipo, r);
        const cap = window.Capacitor;
        if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem && cap.Plugins.Share) {
            try {
                const g = await cap.Plugins.Filesystem.writeFile({ path: "documentos/" + nombre, data: String(dato).split(",")[1], directory: "CACHE", recursive: true });
                await cap.Plugins.Share.share({ title: nombre, files: [g.uri], dialogTitle: "Abrir o enviar el documento" });
            } catch (e) {
                if (!/cancel|abort|dismiss/i.test(String(e && e.message || e))) avisar("No se pudo abrir el documento: " + (e.message || e), "error");
            }
            return;
        }
        const url = URL.createObjectURL(this.aBlob(dato));
        const a = document.createElement("a");
        a.href = url; a.download = nombre;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
    },

    ver(tipo, id, alCambiar) {
        const r = this.registro(tipo, id);
        if (!r || !r.documento) return;
        const dato = this.dato(tipo, id);
        const titulo = (tipo === "compra" ? "Documento de compra N° " : "Documento de venta N° ") + String(r.numero || 0).padStart(6, "0");
        const esNativo = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

        if (!dato) {
            abrirModal({
                titulo, clase: "angosto",
                html: `<p style="margin:0">El documento <strong>${esc(r.documento.nombre || "")}</strong> todavía no llega a este equipo. Revise que la nube esté conectada y espere a que diga <strong>Al día</strong>.</p>`,
                botones: [{ texto: "Cerrar", clase: "btn-primario" }]
            });
            return;
        }

        let url = null;
        let cuerpo;
        if (r.documento.formato === "pdf") {
            cuerpo = `<div id="docPaginas" style="max-height:68vh;overflow:auto;background:var(--fondo-2, #f1f1f4);border:1px solid var(--borde);border-radius:8px;padding:8px;text-align:center"><p class="texto-2" style="margin:24px 0">Abriendo PDF…</p></div>`;
        } else {
            cuerpo = `<div style="text-align:center;max-height:68vh;overflow:auto"><img src="${dato}" alt="Documento" style="max-width:100%;height:auto;border:1px solid var(--borde);border-radius:8px"></div>`;
        }

        abrirModal({
            titulo,
            html: `<p class="chico texto-2" style="margin-top:0">${esc(r.documento.nombre || "")} · adjuntado el ${fechaCorta(r.documento.fecha)}${r.documento.usuario ? " por " + esc(r.documento.usuario) : ""}</p>${cuerpo}`,
            alAbrir: raiz => { if (r.documento.formato === "pdf") this.dibujarPDF(dato, $("#docPaginas", raiz)); },
            alCerrar: () => { if (url) URL.revokeObjectURL(url); },
            botones: [
                ...(Sesion.esAdmin() ? [{ texto: "Quitar", clase: "btn-peligro", accion: cerrar => { cerrar(); this.quitar(tipo, id, alCambiar); } }] : []),
                { texto: "Cambiar", accion: cerrar => { cerrar(); this.adjuntar(tipo, id, alCambiar); } },
                { texto: esNativo ? "Abrir" : "Guardar copia", icono: "descargar", accion: () => this.guardarCopia(tipo, id) },
                { texto: "Cerrar", clase: "btn-primario" }
            ]
        });
    },

    // PDF.js se carga solo la primera vez que se abre un PDF (funciona igual en PC, Android y iPhone)
    cargarLector() {
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        if (this._lector) return this._lector;
        this._lector = new Promise((ok, mal) => {
            const s = document.createElement("script");
            s.src = "js/vendor/pdfjs/pdf.min.js";
            s.onload = () => {
                if (!window.pdfjsLib) { mal(new Error("No se pudo cargar el lector de PDF.")); return; }
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = "js/vendor/pdfjs/pdf.worker.min.js";
                ok(window.pdfjsLib);
            };
            s.onerror = () => { this._lector = null; mal(new Error("No se pudo cargar el lector de PDF.")); };
            document.head.appendChild(s);
        });
        return this._lector;
    },

    async dibujarPDF(dato, caja) {
        if (!caja) return;
        try {
            const lib = await this.cargarLector();
            const bin = atob(String(dato).split(",")[1]);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            const pdf = await lib.getDocument({ data: bytes, isEvalSupported: false }).promise;
            caja.innerHTML = "";
            const ancho = Math.max(280, caja.clientWidth - 18);
            const max = Math.min(pdf.numPages, 20);
            for (let n = 1; n <= max; n++) {
                if (!caja.isConnected) return;
                const pagina = await pdf.getPage(n);
                const base = pagina.getViewport({ scale: 1 });
                const escala = ancho / base.width;
                const nitidez = Math.min(window.devicePixelRatio || 1, 2);
                const vista = pagina.getViewport({ scale: escala * nitidez });
                const lienzo = document.createElement("canvas");
                lienzo.width = Math.floor(vista.width);
                lienzo.height = Math.floor(vista.height);
                lienzo.style.cssText = `width:${Math.floor(vista.width / nitidez)}px;max-width:100%;height:auto;display:block;margin:0 auto 8px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.15)`;
                caja.appendChild(lienzo);
                await pagina.render({ canvasContext: lienzo.getContext("2d"), viewport: vista }).promise;
            }
            if (pdf.numPages > max) caja.insertAdjacentHTML("beforeend", `<p class="chico texto-2">Se muestran ${max} de ${pdf.numPages} páginas. Use Guardar copia para verlo completo.</p>`);
        } catch (error) {
            console.warn("No se pudo mostrar el PDF:", error);
            caja.innerHTML = `<p class="texto-2" style="margin:24px 8px">No se pudo mostrar el PDF aquí. Use <strong>${window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? "Abrir" : "Guardar copia"}</strong> para verlo con otro programa.</p>`;
        }
    },

    // Botón chico para listas: "Ver" si hay documento, "+ Adjuntar" si no
    boton(tipo, r) {
        return r.documento
            ? `<button class="btn btn-chico" data-doc-ver="${tipo}" data-id="${r.id}" title="Ver documento adjunto">${icono("ojo")} Ver doc.</button>`
            : `<button class="btn btn-chico" data-doc-adjuntar="${tipo}" data-id="${r.id}" title="Adjuntar PDF o foto del documento">${icono("subir")} Adjuntar</button>`;
    }
};

// Clics de los botones "Ver doc." / "Adjuntar" en cualquier pantalla
document.addEventListener("click", e => {
    const ver = e.target.closest("[data-doc-ver]");
    const adj = e.target.closest("[data-doc-adjuntar]");
    if (!ver && !adj) return;
    e.preventDefault();
    e.stopPropagation();
    const b = ver || adj;
    const tipo = b.dataset.docVer || b.dataset.docAdjuntar;
    const refrescar = () => { try { if (tipo === "compra" && typeof Compras !== "undefined") Compras.pintar(); if (tipo === "venta" && typeof Ventas !== "undefined") Ventas.pintar(); } catch (err) { /* pantalla cerrada */ } };
    if (ver) Documentos.ver(tipo, b.dataset.id, refrescar);
    else Documentos.adjuntar(tipo, b.dataset.id, refrescar);
}, true);
