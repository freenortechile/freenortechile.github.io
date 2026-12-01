// ==========================================
// VENTAFÁCIL — IMPRESIÓN
// Comprobantes, orden de trabajo, hoja de
// laboratorio, receta, cierre y listados
// ==========================================

"use strict";

const Impresion = {

    cabecera(config, centrado = true) {

        return `
            <div class="cab ${centrado ? "centro" : ""}">
                ${config.logo ? `<img src="${config.logo}" class="logo" alt="">` : ""}
                <div class="nombre">${esc(config.nombre || "Tienda")}</div>
                ${config.razonSocial ? `<div>${esc(config.razonSocial)}</div>` : ""}
                ${config.rut ? `<div>RUT ${esc(config.rut)}</div>` : ""}
                ${config.direccion ? `<div>${esc(config.direccion)}${config.comuna ? ", " + esc(config.comuna) : ""}</div>` : ""}
                ${config.telefono ? `<div>Tel. ${esc(config.telefono)}</div>` : ""}
            </div>
        `;
    },


    ticket(cuerpo, ancho) {

        const mm = ancho === "58" ? 58 : 80;

        return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Comprobante</title>
<style>
    @page { size: ${mm}mm auto; margin: 3mm; }
    * { box-sizing: border-box; }
    body { font-family: "Consolas", "Courier New", monospace; font-size: ${mm === 58 ? 10 : 11.5}px; color: #000; margin: 0; width: ${mm - 6}mm; }
    .centro { text-align: center; }
    .cab .nombre { font-size: 1.35em; font-weight: 700; margin: 2px 0; }
    .logo { max-width: 60%; max-height: 60px; margin-bottom: 4px; }
    hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td, th { vertical-align: top; padding: 1px 0; }
    .d { text-align: right; white-space: nowrap; }
    .total td { font-size: 1.3em; font-weight: 700; padding-top: 4px; }
    .peq { font-size: 0.88em; }
    .titulo { font-weight: 700; font-size: 1.1em; }
    .grad th, .grad td { border: 1px solid #000; text-align: center; padding: 2px; font-size: 0.9em; }
</style></head><body>${cuerpo}</body></html>`;
    },


    boleta(venta) {

        const config = Datos.config();

        const cuerpo = `
            ${this.cabecera(config)}
            <hr>
            <div class="centro titulo">COMPROBANTE DE VENTA</div>
            <div class="centro">N° ${String(venta.numero).padStart(6, "0")}</div>
            <div class="centro peq">${fechaHora(venta.fecha)} · Atendió: ${esc(venta.usuarioNombre)}</div>
            ${venta.clienteNombre ? `<div class="centro peq">Cliente: ${esc(venta.clienteNombre)}</div>` : ""}
            ${venta.estado === "anulada" ? '<div class="centro titulo">*** VENTA ANULADA ***</div>' : ""}
            <hr>
            <table>
                ${venta.items.map(i => `
                    <tr><td colspan="2">${esc(i.nombre)}</td></tr>
                    <tr><td class="peq">&nbsp;${i.cantidad} x ${dinero(i.precio)}</td><td class="d">${dinero(i.subtotal)}</td></tr>`).join("")}
            </table>
            <hr>
            <table>
                ${venta.descuento ? `<tr><td>Subtotal</td><td class="d">${dinero(venta.subtotal)}</td></tr><tr><td>Descuento</td><td class="d">-${dinero(venta.descuento)}</td></tr>` : ""}
                <tr><td>Neto</td><td class="d">${dinero(venta.total - ivaDe(venta))}</td></tr><tr><td>IVA (19%)</td><td class="d">${dinero(ivaDe(venta))}</td></tr>
                <tr class="total"><td>TOTAL</td><td class="d">${dinero(venta.total)}</td></tr>
                <tr><td>${esc((METODOS_PAGO[venta.metodo] || {}).texto || venta.metodo)}</td><td class="d">${dinero(venta.metodo === "efectivo" ? venta.recibido : venta.total)}</td></tr>
                ${venta.metodo === "efectivo" ? `<tr><td>Vuelto</td><td class="d">${dinero(venta.vuelto)}</td></tr>` : ""}
            </table>
            <div class="peq">IVA incluido en el total</div>
            <hr>
            <div class="centro">${esc(config.mensajeBoleta || "Gracias por su compra")}</div>
            <div class="centro peq" style="margin-top:4px">Documento interno, no válido como boleta</div>
        `;

        imprimirHTML(this.ticket(cuerpo, config.anchoPapel));
    },


    facturaHTML(venta) {

        const config = Datos.config();
        const cliente = venta.cliente || Datos.cliente(venta.clienteId) || {
            rut: "",
            razonSocial: venta.clienteNombre || "",
            giro: "",
            direccion: "",
            comuna: "",
            region: "",
            telefono: "",
            email: ""
        };
        const folio = Number(venta.folio || venta.numero) || 0;
        const iva = ivaDe(venta);
        const neto = Number(venta.total) - iva;
        const direccionEmisor = [config.direccion, config.comuna].filter(Boolean).join(", ");
        const direccionCliente = [cliente.direccion, cliente.comuna, cliente.region].filter(Boolean).join(", ");
        const giroEmisor = config.quimico || config.giro || "";

        return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Factura N° ${String(folio).padStart(6, "0")}</title>
<style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 11px; color: #111; margin: 0; }
    .cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 14px; border-bottom: 2px solid #111; }
    .emisor { flex: 1; min-width: 0; }
    .emisor img { max-width: 110px; max-height: 55px; margin-bottom: 8px; }
    .razon { font-size: 16px; font-weight: 700; margin-bottom: 4px; }
    .documento { min-width: 190px; text-align: right; }
    .titulo { font-size: 26px; font-weight: 700; letter-spacing: 1px; margin-bottom: 8px; }
    .folio { font-size: 15px; font-weight: 700; }
    .datos { color: #333; line-height: 1.45; }
    .bloque { margin-top: 14px; border: 1px solid #999; }
    .bloque-titulo { padding: 6px 8px; background: #eee; font-weight: 700; text-transform: uppercase; font-size: 10px; letter-spacing: .4px; }
    .bloque-cuerpo { padding: 8px; line-height: 1.5; }
    .cliente-nombre { font-size: 13px; font-weight: 700; margin-bottom: 3px; }
    .anulada { margin-top: 12px; padding: 8px; border: 2px solid #b91c1c; color: #b91c1c; text-align: center; font-weight: 700; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th { padding: 7px 6px; border: 1px solid #777; background: #eee; text-align: left; font-size: 10px; text-transform: uppercase; }
    td { padding: 7px 6px; border: 1px solid #aaa; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .cant { text-align: center; white-space: nowrap; }
    .totales { width: 285px; margin: 14px 0 0 auto; border-collapse: collapse; }
    .totales td { border: none; padding: 4px 8px; }
    .totales .total td { border-top: 2px solid #111; border-bottom: 2px solid #111; font-size: 14px; font-weight: 700; padding-top: 7px; padding-bottom: 7px; }
    .pago { margin-top: 14px; padding-top: 8px; border-top: 1px solid #999; line-height: 1.5; }
    .pie { margin-top: 24px; padding-top: 9px; border-top: 1px solid #999; text-align: center; color: #555; font-size: 9.5px; line-height: 1.4; }
</style></head><body>
    <div class="cabecera">
        <div class="emisor">
            ${config.logo ? `<img src="${config.logo}" alt="">` : ""}
            <div class="razon">${esc(config.razonSocial || config.nombre || "Tienda")}</div>
            <div class="datos">
                ${config.nombre && config.razonSocial ? `<div>${esc(config.nombre)}</div>` : ""}
                <div>RUT: ${esc(config.rut || "—")}</div>
                <div>Giro: ${esc(giroEmisor || "—")}</div>
                <div>Dirección: ${esc(direccionEmisor || "—")}</div>
                <div>Teléfono: ${esc(config.telefono || "—")}</div>
                ${config.correo ? `<div>Correo: ${esc(config.correo)}</div>` : ""}
            </div>
        </div>
        <div class="documento">
            <div class="titulo">FACTURA</div>
            <div class="folio">N° ${String(folio).padStart(6, "0")}</div>
            <div class="datos">Fecha: ${fechaHora(venta.fecha)}</div>
            <div class="datos">Vendedor: ${esc(venta.usuarioNombre)}</div>
            ${config.resolucion ? `<div class="datos">${esc(config.resolucion)}</div>` : ""}
        </div>
    </div>

    ${venta.estado === "anulada" ? '<div class="anulada">VENTA ANULADA</div>' : ""}

    <div class="bloque">
        <div class="bloque-titulo">Datos del cliente</div>
        <div class="bloque-cuerpo">
            <div class="cliente-nombre">Señor(es): ${esc(cliente.razonSocial || "—")}</div>
            <div>RUT: ${esc(cliente.rut || "—")}</div>
            <div>Giro: ${esc(cliente.giro || "—")}</div>
            <div>Dirección: ${esc(direccionCliente || "—")}</div>
            <div>Teléfono: ${esc(cliente.telefono || "—")}</div>
            ${cliente.email ? `<div>Correo: ${esc(cliente.email)}</div>` : ""}
        </div>
    </div>

    <table>
        <thead><tr><th class="cant">Cant.</th><th>Descripción</th><th class="num">Precio unitario</th><th class="num">Subtotal</th></tr></thead>
        <tbody>
            ${venta.items.map(i => `<tr><td class="cant">${i.cantidad}</td><td>${esc(i.nombre)}</td><td class="num">${dinero(i.precio)}</td><td class="num">${dinero(i.subtotal)}</td></tr>`).join("")}
        </tbody>
    </table>

    <table class="totales">
        <tr><td>Subtotal</td><td class="num">${dinero(venta.subtotal)}</td></tr>
        ${venta.descuento ? `<tr><td>Descuento</td><td class="num">-${dinero(venta.descuento)}</td></tr>` : ""}
        <tr><td>Neto</td><td class="num">${dinero(neto)}</td></tr>
        <tr><td>IVA (19%)</td><td class="num">${dinero(iva)}</td></tr>
        <tr class="total"><td>TOTAL</td><td class="num">${dinero(venta.total)}</td></tr>
    </table>

    <div class="pago">
        <strong>Forma de pago:</strong> ${esc((METODOS_PAGO[venta.metodo] || {}).texto || venta.metodo)}
        ${venta.metodo === "efectivo" ? ` · Recibido: ${dinero(venta.recibido)} · Vuelto: ${dinero(venta.vuelto)}` : ""}
    </div>

    <div class="pie">
        Documento interno de venta. No es un documento tributario electrónico autorizado por el SII.<br>
        ${esc(config.mensajeBoleta || "Gracias por su compra")}
    </div>
</body></html>`;
    },


    factura(venta) {
        imprimirHTML(this.facturaHTML(venta));
    },


    comprobante(venta) {
        if (venta && (venta.tipoComprobante === "factura" || venta.tipo === "factura")) {
            this.factura(venta);
        } else {
            this.boleta(venta);
        }
    },


    cierre(cierre) {

        const config = Datos.config();
        const r = cierre.resumen;

        const cuerpo = `
            ${this.cabecera(config)}
            <hr>
            <div class="centro titulo">CIERRE DE CAJA N° ${cierre.numero}</div>
            <hr>
            <table>
                <tr><td>Apertura</td><td class="d">${fechaHora(cierre.abiertaEn)}</td></tr>
                <tr><td>Abrió</td><td class="d">${esc(cierre.abiertaPor)}</td></tr>
                <tr><td>Cierre</td><td class="d">${fechaHora(cierre.cerradaEn)}</td></tr>
                <tr><td>Cerró</td><td class="d">${esc(cierre.cerradaPor)}</td></tr>
            </table>
            <hr>
            <table>
                <tr><td>Ventas (${r.cantidadVentas})</td><td class="d">${dinero(r.totalVentas)}</td></tr>
                <tr><td>&nbsp;Efectivo</td><td class="d">${dinero(r.porMetodo.efectivo)}</td></tr>
                <tr><td>&nbsp;Débito</td><td class="d">${dinero(r.porMetodo.debito)}</td></tr>
                <tr><td>&nbsp;Crédito</td><td class="d">${dinero(r.porMetodo.credito)}</td></tr>
                <tr><td>&nbsp;Transferencia</td><td class="d">${dinero(r.porMetodo.transferencia)}</td></tr>
            </table>
            <hr>
            <table>
                <tr><td>Fondo inicial</td><td class="d">${dinero(cierre.fondoInicial)}</td></tr>
                <tr><td>+ Efectivo</td><td class="d">${dinero(r.porMetodo.efectivo)}</td></tr>
                <tr><td>+ Ingresos</td><td class="d">${dinero(r.ingresos)}</td></tr>
                <tr><td>- Retiros</td><td class="d">${dinero(r.retiros)}</td></tr>
                <tr class="total"><td>Esperado</td><td class="d">${dinero(r.efectivoEsperado)}</td></tr>
                <tr><td>Contado</td><td class="d">${dinero(cierre.contado)}</td></tr>
                <tr class="total"><td>Diferencia</td><td class="d">${dinero(cierre.diferencia)}</td></tr>
            </table>
            ${cierre.observacion ? `<hr><div class="peq">Obs.: ${esc(cierre.observacion)}</div>` : ""}
            <hr><br><br>
            <div class="centro">______________________</div>
            <div class="centro peq">Firma</div>
        `;

        imprimirHTML(this.ticket(cuerpo, config.anchoPapel));
    },


    documento(titulo, subtitulo, contenido) {

        const config = Datos.config();

        imprimirHTML(`<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
<style>
    @page { size: letter; margin: 14mm; }
    body { font-family: "Segoe UI", Arial, sans-serif; font-size: 11px; color: #111; margin: 0; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #db2777; padding-bottom: 10px; margin-bottom: 14px; gap: 20px; }
    .cab .nombre { font-size: 16px; font-weight: 700; }
    .logo { max-height: 50px; max-width: 120px; float: left; margin-right: 10px; }
    h1 { font-size: 17px; margin: 0; color: #9d174d; text-align: right; }
    .sub { color: #555; text-align: right; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #fdf2f8; text-align: left; padding: 6px; font-size: 10.5px; border-bottom: 1px solid #fbcfe8; }
    td { padding: 5px 6px; border-bottom: 1px solid #e0e6ef; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .pie { margin-top: 18px; color: #777; font-size: 10px; }
</style></head><body>
    <div class="top">
        <div>${this.cabecera(config, false)}</div>
        <div><h1>${esc(titulo)}</h1><div class="sub">${esc(subtitulo || "")}</div></div>
    </div>
    ${contenido}
    <div class="pie">Impreso el ${fechaHora(new Date().toISOString())} por ${esc(Sesion.nombre())} · ${SISTEMA.nombre}</div>
</body></html>`);
    }
};

// IVA de una venta u orden: el guardado, o el que viene incluido en el total (19 %)
function ivaDe(doc) {
    return doc.iva > 0 ? doc.iva : Math.round(doc.total - doc.total / 1.19);
}
