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
            if (boton.dataset.accion === "abonar") this.abonar(venta, () => this.pintar());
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
        const incompletas = pendientes.filter(v => saldoDe(v) > 0);
        const porCobrar = incompletas.reduce((s, v) => s + saldoDe(v), 0);

        $("#rsKpis").innerHTML = `
            <div class="kpi"><div class="kpi-icono">${icono("calendario")}</div>
                <div><div class="etiqueta">Por retirar</div><div class="valor">${pendientes.length}</div><div class="detalle">${plural(unidades, "unidad reservada", "unidades reservadas")}</div></div></div>
            <div class="kpi"><div class="kpi-icono ${hoy ? "amarillo" : "verde"}">${icono("reloj")}</div>
                <div><div class="etiqueta">Retiran hoy</div><div class="valor">${hoy}</div></div></div>
            <div class="kpi"><div class="kpi-icono ${atrasadas ? "rojo" : "verde"}">${icono("alerta")}</div>
                <div><div class="etiqueta">Atrasadas</div><div class="valor">${atrasadas}</div><div class="detalle">El día de retiro ya pasó</div></div></div>
            <div class="kpi"><div class="kpi-icono ${incompletas.length ? "rojo" : "verde"}">${icono("dinero")}</div>
                <div><div class="etiqueta">Por cobrar (abonos)</div><div class="valor">${dinero(porCobrar)}</div><div class="detalle">${plural(incompletas.length, "reserva con pago incompleto", "reservas con pago incompleto")}</div></div></div>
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
                                    <td class="num nowrap"><div class="negrita">${dinero(v.total)}</div>${Array.isArray(v.abonos) ? (saldoDe(v) && est !== "anulada" ? `<div style="margin:3px 0"><span class="badge b-peligro">Pago incompleto</span></div><div class="chico">Pagado ${dinero(pagadoDe(v))} · <strong class="rojo">falta ${dinero(saldoDe(v))}</strong></div>` : `<div style="margin:3px 0"><span class="badge b-ok">Pago completo</span></div><div class="chico texto-2">${plural(v.abonos.length, "abono", "abonos")}</div>`) : `<div style="margin:3px 0"><span class="badge b-ok">Pago completo</span></div><div class="chico texto-2">${esc(textoPago(v))}</div>`}<div class="chico texto-3">N° ${String(v.numero).padStart(6, "0")} · ${fechaCorta(v.fecha)} · ${esc(v.usuarioNombre)}</div></td>
                                    <td class="acciones" style="white-space:normal;min-width:150px"><div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">
                                        ${est === "pendiente" && saldoDe(v) > 0 ? `<button class="btn btn-chico btn-primario" data-accion="abonar" data-id="${v.id}">${icono("dinero")} Abonar</button>` : ""}
                                        ${est === "pendiente" && !saldoDe(v) ? `<button class="btn btn-chico btn-exito" data-accion="entregar" data-id="${v.id}">${icono("check")} Entregado</button>` : ""}
                                        <button class="btn btn-chico btn-icono" data-accion="ver" data-id="${v.id}" title="Ver venta" aria-label="Ver venta">${icono("ojo")}</button>
                                        <button class="btn btn-chico btn-icono" data-accion="imprimir" data-id="${v.id}" title="Imprimir" aria-label="Imprimir">${icono("impresora")}</button>
                                        ${est === "pendiente" ? `<button class="btn btn-chico btn-peligro" data-accion="anular" data-id="${v.id}">Anular</button>` : ""}
                                    </div></td>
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

        if (saldoDe(venta) > 0) {
            avisar("Falta pagar " + dinero(saldoDe(venta)) + ". Registre el abono antes de entregar.", "aviso");
            this.abonar(venta, alTerminar);
            return;
        }

        const ok = await confirmar({
            titulo: "Entregar reserva",
            mensaje: `¿<strong>${esc(r.cliente)}</strong> retiró ${esc(venta.items.map(i => (i.cantidad > 1 ? i.cantidad + " x " : "") + i.nombre).join(", "))}?<br><span class="chico texto-2">Venta N° ${String(venta.numero).padStart(6, "0")} · pago completo ${dinero(venta.total)}</span>`,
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


    // Agregar un pago (2°, 3°...) a una reserva con pago incompleto
    async abonar(venta, alTerminar) {

        if (!esReservaPendiente(venta) || !saldoDe(venta)) return;

        if (!Datos.cajaActual()) {
            avisar("Abra la caja para recibir el abono.", "aviso");
            abrirCajaModal(() => this.abonar(venta, alTerminar));
            return;
        }

        const pago = await pedirPago(saldoDe(venta), { abonar: true });

        if (!pago) return;

        const ventas = Datos.ventas();
        const registro = ventas.find(v => v.id === venta.id);

        if (!esReservaPendiente(registro)) return;

        // una reserva pagada completa al vender pasa a llevar abonos con ese primer pago
        if (!Array.isArray(registro.abonos)) return;

        const saldoAntes = saldoDe(registro);
        if (pago.monto > saldoAntes) { avisar("El abono es mayor que el saldo.", "error"); return; }

        const abono = nuevoAbono(pago, Datos.cajaActual(), Sesion.usuario());
        registro.abonos.push(abono);

        if (!Datos.guardarVentas(ventas)) return;

        const queda = saldoDe(registro);

        App.actualizarBarra && App.actualizarBarra();
        if (alTerminar) alTerminar();

        abrirModal({
            titulo: queda ? "Abono registrado" : "Pago completo",
            clase: "angosto",
            html: `
                <div class="venta-lista-exito">
                    <div class="circulo">${icono("check")}</div>
                    <div class="texto-2">Reserva N° ${String(registro.numero).padStart(6, "0")} · ${esc(registro.reserva.cliente)}</div>
                    <div style="font-size:28px;font-weight:800;margin:4px 0">${dinero(abono.monto)}</div>
                    <div class="texto-2">Abono ${registro.abonos.length} · ${esc(textoPartes(partesAbono(abono)))}</div>
                    ${abono.vuelto > 0 ? `<div class="vuelto" style="margin-top:12px;font-size:20px"><span>Vuelto</span><span>${dinero(abono.vuelto)}</span></div>` : ""}
                    <div style="margin-top:14px">${queda ? `<span class="badge b-peligro">Pago incompleto</span> Falta <strong>${dinero(queda)}</strong>` : '<span class="badge b-ok">Pago completo</span> Ya se puede entregar.'}</div>
                </div>
            `,
            botones: [
                { texto: "Imprimir", icono: "impresora", accion: () => Impresion.boleta(registro) },
                ...(queda ? [] : [{ texto: "Entregar ahora", clase: "btn-exito", icono: "check", accion: cerrar => { cerrar(); this.entregar(registro, alTerminar); } }]),
                { texto: "Listo", clase: "btn-primario" }
            ]
        });
    },


    // El cliente no vino o se arrepintió: se anula la venta, el producto vuelve al stock y se devuelve el dinero
    async anular(venta, alTerminar) {

        if (!esReservaPendiente(venta)) return;

        if (Datos.posventa().some(c => c.ventaId === venta.id && c.estado !== "anulado")) {
            avisar("Esta venta tiene cambios o devoluciones. Anule primero el caso en Posventa.", "error");
            return;
        }

        const caja = Datos.cajaActual();

        // cada pago recibido: en qué caja entró y de qué forma
        const cobros = Array.isArray(venta.abonos)
            ? venta.abonos.map(a => ({ cajaId: a.cajaId, partes: partesAbono(a) }))
            : [{ cajaId: venta.cajaId, partes: pagosDe(venta) }];

        // el efectivo que entró en una caja ya cerrada se devuelve desde la caja abierta (como retiro);
        // el de la caja abierta se descuenta solo al anular
        const efectivoOtraCaja = cobros.filter(c => !caja || c.cajaId !== caja.id)
            .reduce((s, c) => s + c.partes.filter(p => p.metodo === "efectivo").reduce((x, p) => x + p.monto, 0), 0);
        const efectivoTotal = cobros.reduce((s, c) => s + c.partes.filter(p => p.metodo === "efectivo").reduce((x, p) => x + p.monto, 0), 0);
        const otros = {};
        cobros.forEach(c => c.partes.filter(p => p.metodo !== "efectivo").forEach(p => { otros[p.metodo] = (otros[p.metodo] || 0) + p.monto; }));

        if (efectivoOtraCaja > 0 && !caja) {
            avisar("Abra la caja para devolver el dinero de la reserva.", "aviso");
            abrirCajaModal(() => this.anular(venta, alTerminar));
            return;
        }

        const devolver = [
            efectivoTotal ? `<strong>${dinero(efectivoTotal)}</strong> en efectivo${efectivoOtraCaja ? " (se registra como retiro de la caja)" : ""}` : "",
            ...Object.entries(otros).map(([m, monto]) => `<strong>${dinero(monto)}</strong> por ${esc((METODOS_PAGO[m] || {}).texto || m)} (devuélvalo por el mismo medio)`)
        ].filter(Boolean).join("<br>") || "Nada (no hay pagos registrados).";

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

        if (efectivoOtraCaja > 0) {
            const abierta = Datos.cajaActual();
            abierta.movimientos = abierta.movimientos || [];
            abierta.movimientos.push({
                id: nuevoId(),
                tipo: "retiro",
                monto: efectivoOtraCaja,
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
