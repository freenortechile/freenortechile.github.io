// ==========================================
// SPORTPOS — RESERVAS
// Ventas ya pagadas que el cliente retira otro día.
// El stock se descontó al vender; aquí se entregan o se anulan.
// ==========================================

"use strict";

const Reservas = {

    estado: "pendiente",
    texto: "",


    render(vista) {

        vista.innerHTML = `
            <div class="cabecera-vista">
                <div>
                    <h1>Reservas</h1>
                    <p class="sub">Productos pagados que el cliente retira otro día. Se crean al cobrar, marcando "Es una reserva".</p>
                </div>
                <a class="btn btn-primario" href="#vender">${icono("carro")} Nueva venta</a>
            </div>
            <div class="kpis" id="rsKpis"></div>
            <div class="tarjeta">
                <div class="barra-herramientas">
                    <div class="buscar">
                        ${icono("buscar")}
                        <input id="rsBuscar" placeholder="Buscar por cliente, teléfono, N° o producto" value="${esc(this.texto)}">
                    </div>
                    <select id="rsEstado" aria-label="Estado">
                        <option value="pendiente">Por retirar</option>
                        <option value="entregada">Entregadas</option>
                        <option value="anulada">Anuladas</option>
                        <option value="">Todas</option>
                    </select>
                </div>
                <div id="rsTabla"></div>
            </div>
        `;

        $("#rsEstado").value = this.estado;

        $("#rsBuscar").addEventListener("input", e => { this.texto = e.target.value; this.pintar(); });
        $("#rsEstado").addEventListener("change", e => { this.estado = e.target.value; this.pintar(); });

        $("#rsTabla").addEventListener("click", evento => {
            const boton = evento.target.closest("[data-accion]");
            if (!boton) return;
            const venta = Datos.ventas().find(v => v.id === boton.dataset.id);
            if (!venta) return;
            if (boton.dataset.accion === "entregar") this.entregar(venta, () => this.pintar());
            if (boton.dataset.accion === "ver") Ventas.verDetalle(venta);
            if (boton.dataset.accion === "imprimir") Impresion.boleta(venta);
            if (boton.dataset.accion === "anular") this.anular(venta, () => this.pintar());
        });

        this.pintar();
    },


    estadoDe(v) {
        return v.estado === "anulada" ? "anulada" : v.reserva.estado;
    },


    pintar() {

        const todas = Datos.ventas().filter(v => v.reserva);
        const pendientes = todas.filter(esReservaPendiente);
        const hoy = pendientes.filter(v => plazoReserva(v.reserva) === "hoy").length;
        const atrasadas = pendientes.filter(v => plazoReserva(v.reserva) === "atrasada").length;
        const unidades = Object.values(unidadesReservadas()).reduce((s, n) => s + n, 0);

        $("#rsKpis").innerHTML = `
            <div class="kpi"><div class="kpi-icono">${icono("calendario")}</div>
                <div><div class="etiqueta">Por retirar</div><div class="valor">${pendientes.length}</div><div class="detalle">${plural(unidades, "unidad reservada", "unidades reservadas")}</div></div></div>
            <div class="kpi"><div class="kpi-icono ${hoy ? "amarillo" : "verde"}">${icono("reloj")}</div>
                <div><div class="etiqueta">Retiran hoy</div><div class="valor">${hoy}</div></div></div>
            <div class="kpi"><div class="kpi-icono ${atrasadas ? "rojo" : "verde"}">${icono("alerta")}</div>
                <div><div class="etiqueta">Atrasadas</div><div class="valor">${atrasadas}</div><div class="detalle">El día de retiro ya pasó</div></div></div>
        `;

        const palabras = normalizar(this.texto).split(/\s+/).filter(Boolean);

        const lista = todas
            .filter(v => !this.estado || this.estadoDe(v) === this.estado)
            .filter(v => !palabras.length || palabras.every(p => normalizar([v.numero, v.reserva.cliente, v.reserva.telefono, v.observacion, ...v.items.map(i => i.nombre)].join(" ")).includes(p)))
            .sort((a, b) => {
                const ka = a.reserva.fecha + " " + a.reserva.hora, kb = b.reserva.fecha + " " + b.reserva.hora;
                return this.estado === "pendiente" ? ka.localeCompare(kb) : kb.localeCompare(ka);
            });

        if (!lista.length) {
            $("#rsTabla").innerHTML = this.estado === "pendiente" && !palabras.length
                ? vacioHTML("calendario", "No hay reservas por retirar", 'Para crear una, al cobrar marque "Es una reserva" y elija el día y la hora de retiro.')
                : vacioHTML("calendario", "No hay reservas con ese filtro");
            return;
        }

        $("#rsTabla").innerHTML = `
            <div class="tabla-contenedor">
                <table class="tabla">
                    <thead><tr><th>Retiro</th><th>Cliente</th><th>Productos</th><th class="num">Venta</th><th></th></tr></thead>
                    <tbody>
                        ${lista.map(v => {
                            const r = v.reserva, est = this.estadoDe(v), plazo = plazoReserva(r);
                            const insignia = est === "anulada" ? '<span class="badge b-peligro">Anulada</span>'
                                : est === "entregada" ? '<span class="badge b-ok">Entregada</span>'
                                : plazo === "atrasada" ? '<span class="badge b-peligro">Atrasada</span>'
                                : plazo === "hoy" ? '<span class="badge b-aviso">Hoy</span>' : '<span class="badge b-azul">Por retirar</span>';
                            return `
                                <tr class="${est === "anulada" ? "anulada" : ""}">
                                    <td class="nowrap"><div class="negrita">${esc(textoRetiro(r))}</div><div style="margin-top:3px">${insignia}</div>
                                        ${est === "entregada" && r.entregadaEn ? `<div class="chico texto-2" style="margin-top:3px">Entregada ${fechaHora(r.entregadaEn)}</div>` : ""}</td>
                                    <td style="min-width:140px"><div class="negrita">${esc(r.cliente)}</div>${r.telefono ? `<div class="chico texto-2 nowrap">${esc(r.telefono)}</div>` : ""}</td>
                                    <td style="min-width:200px;max-width:320px">${v.items.map(i => `<div>${esc(i.nombre)}${i.cantidad > 1 ? " x" + i.cantidad : ""}</div>`).join("")}
                                        ${v.observacion ? `<div class="chico texto-2" style="margin-top:3px">Obs.: ${esc(v.observacion)}</div>` : ""}</td>
                                    <td class="num nowrap"><div class="negrita">${dinero(v.total)}</div><div class="chico texto-2">${esc(textoPago(v))}</div><div class="chico texto-3">N° ${String(v.numero).padStart(6, "0")} · ${fechaCorta(v.fecha)} · ${esc(v.usuarioNombre)}</div></td>
                                    <td class="acciones nowrap">
                                        ${est === "pendiente" ? `<button class="btn btn-chico btn-exito" data-accion="entregar" data-id="${v.id}">${icono("check")} Entregado</button>` : ""}
                                        <button class="btn btn-chico btn-icono" data-accion="ver" data-id="${v.id}" title="Ver venta" aria-label="Ver venta">${icono("ojo")}</button>
                                        <button class="btn btn-chico btn-icono" data-accion="imprimir" data-id="${v.id}" title="Imprimir" aria-label="Imprimir">${icono("impresora")}</button>
                                        ${est === "pendiente" ? `<button class="btn btn-chico btn-peligro" data-accion="anular" data-id="${v.id}">Anular</button>` : ""}
                                    </td>
                                </tr>`;
                        }).join("")}
                    </tbody>
                </table>
            </div>
            <div class="pie-tabla"><span>${plural(lista.length, "reserva", "reservas")}</span></div>
        `;
    },


    // El cliente retiró: la reserva queda entregada (el stock ya se había descontado al vender)
    async entregar(venta, alTerminar) {

        const r = venta.reserva;

        const ok = await confirmar({
            titulo: "Entregar reserva",
            mensaje: `¿<strong>${esc(r.cliente)}</strong> retiró ${esc(venta.items.map(i => (i.cantidad > 1 ? i.cantidad + " x " : "") + i.nombre).join(", "))}?<br><span class="chico texto-2">Venta N° ${String(venta.numero).padStart(6, "0")} · pagada ${dinero(venta.total)}</span>`,
            textoSi: "Sí, entregado"
        });

        if (!ok) return;

        const ventas = Datos.ventas();
        const registro = ventas.find(v => v.id === venta.id);

        if (!esReservaPendiente(registro)) { avisar("Esta reserva ya no está pendiente.", "aviso"); if (alTerminar) alTerminar(); return; }

        registro.reserva.estado = "entregada";
        registro.reserva.entregadaEn = new Date().toISOString();
        registro.reserva.entregadaPor = Sesion.nombre();

        if (!Datos.guardarVentas(ventas)) return;

        avisar("Reserva entregada a " + r.cliente + ".");

        App.actualizarBarra && App.actualizarBarra();
        if (alTerminar) alTerminar();
    },


    // El cliente no vino o se arrepintió: se anula la venta, el producto vuelve al stock y se devuelve el dinero
    async anular(venta, alTerminar) {

        if (!esReservaPendiente(venta)) return;

        if (Datos.posventa().some(c => c.ventaId === venta.id && c.estado !== "anulado")) {
            avisar("Esta venta tiene cambios o devoluciones. Anule primero el caso en Posventa.", "error");
            return;
        }

        const caja = Datos.cajaActual();
        const mismaCaja = caja && caja.id === venta.cajaId;

        // si la venta fue en una caja ya cerrada, el efectivo se devuelve desde la caja abierta
        if (!mismaCaja && !caja) {
            avisar("Abra la caja para devolver el dinero de la reserva.", "aviso");
            abrirCajaModal(() => this.anular(venta, alTerminar));
            return;
        }

        const efectivo = pagosDe(venta).filter(p => p.metodo === "efectivo").reduce((s, p) => s + p.monto, 0);
        const otros = pagosDe(venta).filter(p => p.metodo !== "efectivo");

        const devolver = [
            efectivo ? `<strong>${dinero(efectivo)}</strong> en efectivo${mismaCaja ? "" : " (se registra como retiro de la caja)"}` : "",
            ...otros.map(p => `<strong>${dinero(p.monto)}</strong> por ${esc((METODOS_PAGO[p.metodo] || {}).texto || p.metodo)} (devuélvalo por el mismo medio)`)
        ].filter(Boolean).join("<br>");

        const motivo = await pedirTexto({
            titulo: "Anular reserva N° " + String(venta.numero).padStart(6, "0"),
            mensaje: `Los productos vuelven al stock y se devuelve al cliente:<br>${devolver}`,
            etiqueta: "Motivo",
            opciones: ["Cliente no vino a retirar", "Cliente se arrepintió", "Error al registrar", "Otro"],
            textoSi: "Anular reserva",
            peligro: true
        });

        if (!motivo) return;

        const ventas = Datos.ventas();
        const registro = ventas.find(v => v.id === venta.id);

        if (!esReservaPendiente(registro)) return;

        const productos = Datos.productos();

        registro.items.forEach(i => devolverStock(productos, i.productoId, i.cantidad));

        const ahora = new Date().toISOString();

        registro.estado = "anulada";
        registro.anulacion = { motivo: "Reserva anulada: " + motivo, fecha: ahora, usuario: Sesion.nombre() };
        registro.reserva.estado = "anulada";

        if (!Datos.guardarVentas(ventas)) return;

        Datos.guardarProductos(productos);

        if (!mismaCaja && efectivo > 0) {
            const abierta = Datos.cajaActual();
            abierta.movimientos = abierta.movimientos || [];
            abierta.movimientos.push({
                id: nuevoId(),
                tipo: "retiro",
                monto: efectivo,
                motivo: "Devolución reserva N° " + String(registro.numero).padStart(6, "0") + " (" + registro.reserva.cliente + ")",
                fecha: ahora,
                usuario: Sesion.nombre()
            });
            Datos.guardarCaja(abierta);
        }

        avisar("Reserva anulada. Los productos volvieron al stock.");

        App.actualizarBarra && App.actualizarBarra();
        if (alTerminar) alTerminar();
    }
};


Modulos.reservas = {
    titulo: "Reservas",
    icono: "calendario",
    roles: ["admin", "vendedor"],
    render: vista => Reservas.render(vista)
};
