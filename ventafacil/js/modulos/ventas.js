// ==========================================
// VENTAFÁCIL — VENTAS
// Historial, detalle, reimpresión y anulación
// ==========================================

"use strict";

const Ventas = {

    desde: null,
    hasta: null,
    texto: "",
    metodo: "",


    render(vista) {

        if (!this.desde) {
            this.desde = hoyISO();
            this.hasta = hoyISO();
        }

        const esAdmin = Sesion.esAdmin();

        vista.innerHTML = `
            <div class="kpis" id="vtKpis"></div>
            <div class="tarjeta">
                <div class="barra-herramientas">
                    <div class="buscar">
                        ${icono("buscar")}
                        <input id="vtBuscar" placeholder="Buscar por N°, producto o cliente" value="${esc(this.texto)}">
                    </div>
                    <input type="date" id="vtDesde" value="${this.desde}" aria-label="Desde">
                    <input type="date" id="vtHasta" value="${this.hasta}" aria-label="Hasta">
                    <select id="vtDoc" aria-label="Documento SII">
                        <option value="">Con y sin documento SII</option>
                        <option value="sin" ${this.doc === "sin" ? "selected" : ""}>Sin documento SII</option>
                        <option value="con" ${this.doc === "con" ? "selected" : ""}>Con documento SII</option>
                    </select>
                    <select id="vtMetodo" aria-label="Forma de pago">
                        <option value="">Todas las formas de pago</option>
                        ${Object.entries(METODOS_PAGO).map(([k, m]) => `<option value="${k}" ${k === this.metodo ? "selected" : ""}>${m.texto}</option>`).join("")}
                    </select>
                    ${esAdmin ? `<button class="btn" id="vtExportar">${icono("descargar")} Exportar</button>` : ""}
                </div>
                <div id="vtTabla"></div>
            </div>
            ${!esAdmin ? '<p class="chico texto-3" style="margin-top:10px">Usted ve solo sus ventas y puede anular las del día.</p>' : ""}
        `;

        const filtrar = () => {
            this.texto = $("#vtBuscar").value;
            this.desde = $("#vtDesde").value || hoyISO();
            this.hasta = $("#vtHasta").value || this.desde;
            this.metodo = $("#vtMetodo").value;
            this.doc = $("#vtDoc").value;
            this.pintar();
        };

        $("#vtBuscar").addEventListener("input", filtrar);
        $("#vtDesde").addEventListener("change", filtrar);
        $("#vtHasta").addEventListener("change", filtrar);
        $("#vtMetodo").addEventListener("change", filtrar);
        $("#vtDoc").addEventListener("change", filtrar);

        if (esAdmin) $("#vtExportar").addEventListener("click", () => this.exportar());

        $("#vtTabla").addEventListener("click", evento => {
            const boton = evento.target.closest("[data-accion]");
            if (!boton) return;
            const venta = Datos.ventas().find(v => v.id === boton.dataset.id);
            if (!venta) return;
            if (boton.dataset.accion === "ver") this.verDetalle(venta);
            if (boton.dataset.accion === "imprimir") Impresion.comprobante(venta);
            if (boton.dataset.accion === "anular") this.anular(venta);
            if (boton.dataset.accion === "doc") this.registrarDocumento(venta);
        });

        this.pintar();
    },


    filtradas() {

        const usuario = Sesion.usuario();
        const palabras = normalizar(this.texto).split(/\s+/).filter(Boolean);
        const desde = this.desde <= this.hasta ? this.desde : this.hasta;
        const hasta = this.desde <= this.hasta ? this.hasta : this.desde;

        return Datos.ventas().filter(v => {
            const dia = fechaISO(new Date(v.fecha));
            if (dia < desde || dia > hasta) return false;
            if (usuario.rol !== "admin" && v.usuarioId !== usuario.id) return false;
            if (this.metodo && !(this.metodo === "mixto" ? v.metodo === "mixto" : pagosDe(v).some(p => p.metodo === this.metodo))) return false;
            if (this.doc === "sin" && (v.docSII || v.estado === "anulada")) return false;
            if (this.doc === "con" && !v.docSII) return false;
            if (palabras.length) {
                const pajar = normalizar(String(v.numero) + " " + (v.clienteNombre || "") + " " + (v.docSII ? this.textoDoc(v.docSII) : "") + " " + v.items.map(i => i.nombre).join(" "));
                if (!palabras.every(p => pajar.includes(p))) return false;
            }
            return true;
        });
    },


    puedeAnular(venta) {

        const usuario = Sesion.usuario();

        if (venta.estado === "anulada") return false;
        if (usuario.rol === "admin") return true;

        return venta.usuarioId === usuario.id && fechaISO(new Date(venta.fecha)) === hoyISO();
    },


    pintar() {

        const lista = this.filtradas();
        const validas = lista.filter(v => v.estado !== "anulada");
        const total = validas.reduce((s, v) => s + v.total, 0);

        $("#vtKpis").innerHTML = `
            <div class="kpi"><div class="kpi-icono verde">${icono("tendencia")}</div>
                <div><div class="etiqueta">Total vendido</div><div class="valor">${dinero(total)}</div><div class="detalle">${plural(validas.length, "venta", "ventas")}</div></div></div>
            <div class="kpi"><div class="kpi-icono">${icono("boleta")}</div>
                <div><div class="etiqueta">Venta promedio</div><div class="valor">${dinero(validas.length ? total / validas.length : 0)}</div></div></div>
            <div class="kpi"><div class="kpi-icono rojo">${icono("prohibido")}</div>
                <div><div class="etiqueta">Anuladas</div><div class="valor">${numero(lista.length - validas.length)}</div></div></div>
        `;

        if (!lista.length) {
            $("#vtTabla").innerHTML = vacioHTML("boleta", "No hay ventas en este período", "Cambie las fechas o la búsqueda.");
            return;
        }

        const mostrar = lista.slice(0, 300);

        $("#vtTabla").innerHTML = `
            <div class="tabla-contenedor">
                <table class="tabla">
                    <thead><tr><th>N°</th><th>Fecha</th><th>Productos</th><th>Vendedor</th><th>Pago</th><th>Documento SII</th><th class="num">Total</th><th>Estado</th><th></th></tr></thead>
                    <tbody>
                        ${mostrar.map(v => {
                            const resumen = v.items.map(i => i.nombre + (i.cantidad > 1 ? " x" + i.cantidad : "")).join(", ");
                            return `
                                <tr class="${v.estado === "anulada" ? "anulada" : ""}">
                                    <td class="negrita">${String(v.numero).padStart(6, "0")}</td>
                                    <td class="nowrap">${fechaHora(v.fecha)}</td>
                                    <td style="max-width:300px"><div class="tachado" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(resumen)}">${esc(resumen)}</div></td>
                                    <td>${esc(v.usuarioNombre)}</td>
                                    <td>${esc(textoPago(v))}</td>
                                    <td class="nowrap">${v.docSII ? `<span class="badge b-ok">${esc(this.textoDoc(v.docSII))}</span>` : v.estado === "anulada" ? '<span class="texto-3">—</span>' : `<button class="btn btn-chico" data-accion="doc" data-id="${v.id}">+ Anotar</button>`}${v.documento ? " " + Documentos.boton("venta", v) : ""}</td>
                                    <td class="num negrita"><span class="tachado">${dinero(v.total)}</span>${v.porMayor ? '<div><span class="badge b-azul">Por mayor</span></div>' : ""}</td>
                                    <td>${v.estado === "anulada" ? '<span class="badge b-peligro">Anulada</span>' : '<span class="badge b-ok">Válida</span>'}</td>
                                    <td class="acciones">
                                        <button class="btn btn-chico" data-accion="ver" data-id="${v.id}">${icono("ojo")} Ver</button>
                                        <button class="btn btn-chico btn-icono" data-accion="imprimir" data-id="${v.id}" title="Imprimir" aria-label="Imprimir">${icono("impresora")}</button>
                                        ${this.puedeAnular(v) ? `<button class="btn btn-chico btn-peligro" data-accion="anular" data-id="${v.id}">Anular</button>` : ""}
                                    </td>
                                </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>
            <div class="pie-tabla">
                <span>${lista.length > mostrar.length ? `Mostrando ${mostrar.length} de ${lista.length}. Acote las fechas para ver más.` : plural(lista.length, "venta", "ventas")}</span>
                <span>Total válido: <strong>${dinero(total)}</strong></span>
            </div>
        `;
    },


    verDetalle(venta) {

        abrirModal({
            titulo: "Venta N° " + String(venta.numero).padStart(6, "0"),
            clase: "ancho",
            html: `
                <div class="ficha-datos">
                    <div><div class="etiqueta">Fecha</div><div class="dato">${fechaHora(venta.fecha)}</div></div>
                    <div><div class="etiqueta">Vendedor</div><div class="dato">${esc(venta.usuarioNombre)}</div></div>
                    <div><div class="etiqueta">Documento SII</div><div class="dato">${venta.docSII ? esc(this.textoDoc(venta.docSII)) + (venta.docSII.fecha ? " · " + fechaCorta(venta.docSII.fecha) : "") : '<span class="amarillo">Sin documento</span>'}</div></div>
                </div>
                ${venta.estado === "anulada" ? `<div class="mensaje-error" style="margin-bottom:14px">Anulada el ${fechaHora(venta.anulacion.fecha)} por ${esc(venta.anulacion.usuario)}. Motivo: ${esc(venta.anulacion.motivo)}</div>` : ""}
                <div class="tarjeta">
                    <table class="tabla">
                        <thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Subtotal</th></tr></thead>
                        <tbody>
                            ${venta.items.map(i => `<tr><td class="celda-titulo">${esc(i.nombre)}</td><td class="num">${i.cantidad}</td><td class="num">${dinero(i.precio)}${i.tipoPrecio === "mayor" ? '<div class="chico texto-2">por mayor</div>' : ""}</td><td class="num negrita">${dinero(i.subtotal)}</td></tr>`).join("")}
                        </tbody>
                    </table>
                </div>
                <div style="max-width:300px;margin:14px 0 0 auto">
                    ${venta.descuento ? `<div class="linea-total"><span>Subtotal</span><span>${dinero(venta.subtotal)}</span></div><div class="linea-total"><span>Descuento</span><span class="rojo">-${dinero(venta.descuento)}</span></div>` : ""}
                    ${venta.iva ? `${venta.descuento ? "" : `<div class="linea-total"><span>Neto</span><span>${dinero(venta.total - venta.iva)}</span></div>`}<div class="linea-total"><span>IVA (19%)</span><span>${dinero(venta.iva)}</span></div>` : ""}
                    <div class="linea-total" style="font-size:18px;font-weight:700;color:var(--texto)"><span>Total</span><span>${dinero(venta.total)}</span></div>
                    ${pagosDe(venta).map(p => `<div class="linea-total"><span>${esc((METODOS_PAGO[p.metodo] || {}).texto || "")}</span><span>${dinero(venta.metodo === "efectivo" ? venta.recibido : p.monto)}</span></div>`).join("")}
                    ${venta.metodo === "efectivo" || venta.vuelto > 0 ? `<div class="linea-total"><span>Vuelto</span><span>${dinero(venta.vuelto)}</span></div>` : ""}
                </div>
            `,
            botones: [
                ...(this.puedeAnular(venta) ? [{ texto: "Anular venta", clase: "btn-peligro", accion: cerrar => { cerrar(); this.anular(venta); } }] : []),
                ...(venta.estado !== "anulada" ? [{ texto: venta.docSII ? "Editar documento SII" : "Anotar documento SII", accion: cerrar => { cerrar(); this.registrarDocumento(venta); } }] : []),
                ...(venta.documento ? [{ texto: "Ver documento", icono: "ojo", accion: cerrar => { cerrar(); Documentos.ver("venta", venta.id, () => this.pintar()); } }]
                    : venta.estado !== "anulada" ? [{ texto: "Adjuntar documento", icono: "subir", accion: cerrar => { cerrar(); Documentos.adjuntar("venta", venta.id, () => this.pintar()); } }] : []),
                { texto: "Imprimir", icono: "impresora", accion: () => Impresion.comprobante(venta) },
                { texto: "Cerrar", clase: "btn-primario" }
            ]
        });
    },


    TIPOS_DOC: { boleta: "Boleta", factura: "Factura", guia: "Guía de despacho", nota: "Nota de crédito" },

    textoDoc(d) {
        const corto = { boleta: "BOL", factura: "FAC", guia: "GD", nota: "NC" }[d.tipo] || "DOC";
        return corto + " " + d.folio;
    },


    // Folio del documento emitido en el SII para esta venta (boleta, factura, guía)
    registrarDocumento(venta) {

        const d = venta.docSII || { tipo: venta.tipoComprobante === "factura" ? "factura" : "boleta", folio: "", fecha: fechaISO(new Date(venta.fecha)) };

        abrirModal({
            titulo: "Documento SII · Venta N° " + String(venta.numero).padStart(6, "0"),
            clase: "angosto",
            html: `
                <p class="chico texto-2" style="margin-top:0">Anote el documento que emitió en el SII por esta venta de <strong>${dinero(venta.total)}</strong>${venta.clienteNombre ? " a " + esc(venta.clienteNombre) : ""}.</p>
                <div class="rejilla rejilla-2">
                    <div class="campo"><label for="dsTipo">Tipo</label><select id="dsTipo">${Object.entries(this.TIPOS_DOC).map(([k, t]) => `<option value="${k}" ${k === d.tipo ? "selected" : ""}>${t}</option>`).join("")}</select></div>
                    <div class="campo"><label class="requerido" for="dsFolio">Folio</label><input id="dsFolio" inputmode="numeric" value="${esc(d.folio || "")}" placeholder="Ej: 1520"></div>
                    <div class="campo col-todo"><label for="dsFecha">Fecha de emisión</label><input id="dsFecha" type="date" value="${d.fecha || hoyISO()}"></div>
                    <div class="campo col-todo"><label for="dsArchivo">PDF o foto del documento (opcional)</label><input id="dsArchivo" type="file" accept="application/pdf,image/*"><span class="ayuda">${venta.documento ? "Ya tiene un documento adjunto: si elige otro, lo reemplaza." : "Así se puede ver la factura desde cualquier equipo."}</span></div>
                </div>
                <div id="dsError" class="mensaje-error oculto" style="margin-top:10px"></div>
            `,
            botones: [
                ...(venta.docSII ? [{ texto: "Quitar", clase: "btn-peligro", accion: cerrar => this.guardarDocumento(venta, null, cerrar) }] : []),
                { texto: "Cancelar" },
                {
                    texto: "Guardar", clase: "btn-primario", icono: "check",
                    accion: (cerrar, raiz) => {
                        const tipo = $("#dsTipo", raiz).value;
                        const folio = String($("#dsFolio", raiz).value).replace(/\D/g, "");
                        const error = t => { const e = $("#dsError", raiz); e.textContent = t; e.classList.remove("oculto"); };
                        if (!folio) { error("Escriba el folio del documento."); return; }
                        const repetida = Datos.ventas().find(x => x.id !== venta.id && x.docSII && x.docSII.tipo === tipo && String(x.docSII.folio) === folio);
                        if (repetida) { error(`Ese folio ya está anotado en la venta N° ${String(repetida.numero).padStart(6, "0")}.`); return; }
                        const archivo = $("#dsArchivo", raiz).files[0];
                        if (archivo) Documentos.guardarArchivo("venta", venta.id, archivo).then(() => { avisar("Documento adjuntado."); try { this.pintar(); } catch (e) { /* pantalla cerrada */ } }).catch(err => avisar(err.message || String(err), "error"));
                        this.guardarDocumento(venta, { tipo, folio, fecha: $("#dsFecha", raiz).value || hoyISO(), registro: new Date().toISOString(), usuario: Sesion.nombre() }, cerrar);
                    }
                }
            ]
        });
    },


    guardarDocumento(venta, doc, cerrar) {
        const ventas = Datos.ventas();
        const registro = ventas.find(v => v.id === venta.id);
        if (!registro) return;
        if (doc) registro.docSII = doc; else delete registro.docSII;
        if (!Datos.guardarVentas(ventas)) return;
        if (cerrar) cerrar();
        avisar(doc ? "Documento anotado: " + this.textoDoc(doc) : "Documento quitado.");
        this.pintar();
    },


    async anular(venta) {

        if (!this.puedeAnular(venta)) {
            avisar("No tiene permiso para anular esta venta.", "error");
            return;
        }

        const motivo = await pedirTexto({
            titulo: "Anular venta N° " + String(venta.numero).padStart(6, "0"),
            mensaje: `Se anulará la venta por <strong>${dinero(venta.total)}</strong> y los productos volverán al stock.`,
            etiqueta: "Motivo de la anulación",
            opciones: ["Error al registrar", "Cliente se arrepintió", "Cambio de producto", "Error en el cobro", "Otro"],
            textoSi: "Anular venta",
            peligro: true
        });

        if (!motivo) return;

        const ventas = Datos.ventas();
        const registro = ventas.find(v => v.id === venta.id);

        if (!registro || registro.estado === "anulada") return;

        const productos = Datos.productos();

        registro.items.forEach(i => devolverStock(productos, i.productoId, i.cantidad));

        registro.estado = "anulada";
        registro.anulacion = { motivo, fecha: new Date().toISOString(), usuario: Sesion.nombre() };

        if (!Datos.guardarVentas(ventas)) return;

        Datos.guardarProductos(productos);

        avisar("Venta anulada. Los productos volvieron al stock.");

        this.pintar();
    },


    exportar() {

        const filas = [["N°", "Fecha", "Hora", "Vendedor", "Cliente", "Producto", "Categoría", "Cantidad", "Precio", "Tipo de precio", "Subtotal", "Documento SII", "Descuento venta", "IVA venta", "Total venta", "Pago", "Estado"]];

        this.filtradas().forEach(v => v.items.forEach(i => filas.push([
            v.numero, fechaCorta(v.fecha), hora(v.fecha), v.usuarioNombre, v.clienteNombre || "",
            i.nombre, i.categoria || "", String(i.cantidad).replace(".", ","), i.precio, i.tipoPrecio === "mayor" ? "Por mayor" : "Detalle", i.subtotal, v.docSII ? this.textoDoc(v.docSII) : "",
            v.descuento, v.iva || 0, v.total, textoPago(v), v.estado === "anulada" ? "Anulada" : "Válida"
        ])));

        descargarArchivo(`ventas-${this.desde}-a-${this.hasta}.csv`, aCSV(filas), "text/csv");
    }
};


Modulos.ventas = {
    titulo: "Ventas",
    icono: "boleta",
    roles: ["admin", "vendedor"],
    render: vista => Ventas.render(vista)
};
