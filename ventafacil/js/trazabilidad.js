// ==========================================
// VENTAFÁCIL (APK) — TRAZABILIDAD DEL PRODUCTO
// Une en una sola línea de tiempo todo lo que le pasó a un producto:
// ingresos, ventas, anulaciones, ajustes y bajas, y los cambios de
// código, precio, costo o nombre (estos se registran desde ahora).
// ==========================================

"use strict";

const Trazabilidad = {

    filtro: "todo",

    GRUPOS: {
        todo: { texto: "Todo", tipos: null },
        entradas: { texto: "Entradas", tipos: ["Stock inicial", "Ingreso"] },
        ventas: { texto: "Ventas", tipos: ["Venta", "Anulación"] },
        ajustes: { texto: "Ajustes", tipos: ["Ajuste", "Baja"] },
        cambios: { texto: "Cambios", tipos: ["Cambio", "Creado"] }
    },


    eventos(p) {

        const lista = [];

        Datos.movimientos().filter(m => m.productoId === p.id).forEach(m => {

            let tipo = "Cambio";
            let clase = "";
            let delta = 0;

            if (m.tipo === "ingreso") {
                tipo = /stock inicial/i.test(m.detalle || "") ? "Stock inicial" : "Ingreso";
                clase = "b-ok";
                delta = Number(m.unidades) || 0;
            } else if (m.tipo === "baja") {
                tipo = "Baja";
                clase = "b-peligro";
                delta = Number(m.unidades) || 0;
            } else if (m.tipo === "ajuste") {
                tipo = "Ajuste";
                clase = "b-azul";
                delta = Number(m.unidades) || 0;
            }

            lista.push({ fecha: m.fecha, tipo, clase, delta, detalle: m.detalle || "", usuario: m.usuario || "" });
        });

        Datos.ventas().forEach(v => {

            const numero = String(v.numero).padStart(6, "0");

            v.items.filter(i => i.productoId === p.id).forEach(i => {

                lista.push({
                    fecha: v.fecha,
                    tipo: "Venta",
                    clase: "b-azul",
                    delta: -Number(i.cantidad),
                    detalle: `N° ${numero} · ${dinero(i.subtotal)} · ${(METODOS_PAGO[v.metodo] || {}).texto || v.metodo}`,
                    usuario: v.usuarioNombre || ""
                });

                if (v.estado === "anulada" && v.anulacion) {
                    lista.push({
                        fecha: v.anulacion.fecha,
                        tipo: "Anulación",
                        clase: "b-aviso",
                        delta: Number(i.cantidad),
                        detalle: `Venta N° ${numero} · ${v.anulacion.motivo || ""}`,
                        usuario: v.anulacion.usuario || ""
                    });
                }
            });
        });

        if (p.creado) {
            lista.push({ fecha: p.creado, tipo: "Creado", clase: "b-ok", delta: 0, detalle: "Producto registrado en el sistema", usuario: "" });
        }

        // Más antiguo primero (en empate se mantiene el orden en que se juntaron)
        lista.forEach((e, i) => { e.orden = i; e.tiempo = new Date(e.fecha).getTime() || 0; });
        lista.sort((a, b) => a.tiempo - b.tiempo || a.orden - b.orden);

        // Stock después de cada hecho, calculado hacia atrás desde el stock actual
        if (controlaStock(p)) {

            let saldo = Number(p.stock) || 0;

            for (let i = lista.length - 1; i >= 0; i--) {
                lista[i].despues = Math.round(saldo * 1000) / 1000;
                saldo -= lista[i].delta;
            }
        }

        return lista.reverse();
    },


    resumen(p, eventos) {

        const suma = tipos => eventos.filter(e => tipos.includes(e.tipo)).reduce((s, e) => s + e.delta, 0);

        return {
            ingresado: suma(["Stock inicial", "Ingreso"]),
            vendido: -suma(["Venta", "Anulación"]),
            ajustes: suma(["Ajuste", "Baja"])
        };
    },


    abrir(id) {

        const p = Datos.producto(id);

        if (!p) return;

        this.filtro = "todo";

        const eventos = this.eventos(p);
        const r = this.resumen(p, eventos);
        const controla = controlaStock(p);
        const num = n => formatoNumero.format(Math.round(n * 100) / 100);
        const codigos = Codigos.de(p);

        const ventana = abrirModal({
            titulo: "Trazabilidad · " + p.nombre,
            clase: "ancho",
            html: `
                <div class="traza-resumen">
                    <div><div class="etiqueta">Stock actual</div><div class="dato">${controla ? num(Number(p.stock) || 0) : "—"}</div></div>
                    <div><div class="etiqueta">Ingresado</div><div class="dato verde">${controla ? "+" + num(r.ingresado) : "—"}</div></div>
                    <div><div class="etiqueta">Vendido</div><div class="dato">${num(r.vendido)}</div></div>
                    <div><div class="etiqueta">Ajustes y bajas</div><div class="dato ${r.ajustes < 0 ? "rojo" : ""}">${(r.ajustes > 0 ? "+" : "") + num(r.ajustes)}</div></div>
                </div>
                <div class="traza-codigos">${codigos.length ? "Códigos: " + codigos.map((c, i) => i === 0 ? `<strong>${esc(c)}</strong> (principal)` : esc(c)).join(" · ") : "Sin código de barras."}</div>
                <div class="chips" id="trFiltros">
                    ${Object.entries(this.GRUPOS).map(([k, g]) => `<button type="button" class="chip ${k === "todo" ? "activo" : ""}" data-filtro-traza="${k}">${g.texto}</button>`).join("")}
                </div>
                <div id="trLista"></div>
            `,
            botones: [
                { texto: "Exportar", icono: "descargar", accion: () => this.exportar(p, eventos) },
                { texto: "Cerrar", clase: "btn-primario" }
            ]
        });

        const pintar = () => {

            const tipos = this.GRUPOS[this.filtro].tipos;
            const lista = tipos ? eventos.filter(e => tipos.includes(e.tipo)) : eventos;

            $("#trLista", ventana.raiz).innerHTML = lista.length
                ? `<div class="traza-lista">${lista.slice(0, 400).map(e => `
                        <div class="traza-fila">
                            <div>
                                <span class="badge ${e.clase}">${esc(e.tipo)}</span>
                                <span class="tz-cuando">${fechaHora(e.fecha)}${e.usuario ? " · " + esc(e.usuario) : ""}</span>
                            </div>
                            <div class="tz-cant ${e.delta < 0 ? "rojo" : e.delta > 0 ? "verde" : "texto-3"}">${e.delta ? (e.delta > 0 ? "+" : "−") + num(Math.abs(e.delta)) : "—"}</div>
                            <div class="tz-detalle">${esc(e.detalle)}</div>
                            <div class="tz-saldo">${e.despues !== undefined ? "Quedó: " + num(e.despues) : ""}</div>
                        </div>`).join("")}</div>
                   ${lista.length > 400 ? `<p class="traza-nota">Se muestran los 400 más recientes. Use «Exportar» para ver todo.</p>` : ""}`
                : vacioHTML("libro", "Sin registros", "Aún no hay hechos de este tipo para el producto.");
        };

        $("#trFiltros", ventana.raiz).addEventListener("click", evento => {

            const chip = evento.target.closest("[data-filtro-traza]");

            if (!chip) return;

            this.filtro = chip.dataset.filtroTraza;

            $$("#trFiltros .chip", ventana.raiz).forEach(c => c.classList.toggle("activo", c === chip));

            pintar();
        });

        pintar();

        // Los cambios anteriores a esta versión no quedaron registrados
        const aviso = crearElemento('<p class="traza-nota">Los cambios de código, precio o nombre se registran desde que se instaló esta versión.</p>');
        ventana.raiz.querySelector(".modal-cuerpo").appendChild(aviso);
    },


    exportar(p, eventos) {

        const filas = [["Fecha", "Evento", "Cantidad", "Stock después", "Detalle", "Usuario"]]
            .concat(eventos.map(e => [fechaHora(e.fecha), e.tipo, String(e.delta).replace(".", ","), e.despues === undefined ? "" : String(e.despues).replace(".", ","), e.detalle, e.usuario]));

        const nombre = normalizar(p.nombre).replace(/[^a-z0-9]+/g, "-").slice(0, 40);

        descargarArchivo(`trazabilidad-${nombre}-${hoyISO()}.csv`, aCSV(filas), "text/csv");
    },


    // Compara los productos antes y después de guardar y deja constancia
    registrarCambios(antes, despues) {

        const previos = new Map(antes.map(p => [p.id, p]));

        despues.forEach(n => {

            const a = previos.get(n.id);

            if (!a) return;

            const detalles = [];

            const codigosAntes = Codigos.de(a);
            const codigosAhora = Codigos.de(n);

            codigosAhora.filter(c => !codigosAntes.includes(c)).forEach(c => detalles.push("Código agregado: " + c));
            codigosAntes.filter(c => !codigosAhora.includes(c)).forEach(c => detalles.push("Código quitado: " + c));

            if (codigosAntes[0] && codigosAhora[0] && codigosAntes[0] !== codigosAhora[0] && codigosAhora.includes(codigosAntes[0])) {
                detalles.push("Código principal: " + codigosAntes[0] + " → " + codigosAhora[0]);
            }

            if ((Number(a.precio) || 0) !== (Number(n.precio) || 0)) detalles.push("Precio " + dinero(a.precio) + " → " + dinero(n.precio));
            if ((Number(a.costo) || 0) !== (Number(n.costo) || 0)) detalles.push("Costo " + dinero(a.costo) + " → " + dinero(n.costo));
            if (a.nombre !== n.nombre) detalles.push("Nombre: " + a.nombre + " → " + n.nombre);
            if ((a.activo !== false) !== (n.activo !== false)) detalles.push(n.activo === false ? "Producto desactivado" : "Producto reactivado");

            if (detalles.length) {
                Datos.registrarMovimiento({ tipo: "cambio", productoId: n.id, producto: n.nombre, unidades: 0, detalle: detalles.join(" · ") });
            }
        });
    }
};


// Cada vez que se guardan productos se anotan los cambios de código, precio, costo y nombre
(function () {

    const original = Datos.guardarProductos.bind(Datos);

    Datos.guardarProductos = function (productos) {

        let antes = [];

        try { antes = Datos.productos(); } catch (error) { /* sin datos previos */ }

        const guardado = original(productos);

        if (guardado) {
            try { Trazabilidad.registrarCambios(antes, productos); } catch (error) { console.warn("Trazabilidad:", error); }
        }

        return guardado;
    };
})();


// Botón «Trazabilidad» en la ficha del producto
(function () {

    const original = window.formularioProducto;

    window.formularioProducto = function (id) {

        original.apply(this, arguments);

        if (!id) return;

        const pies = document.querySelectorAll(".fondo-modal .modal-pie");
        const pie = pies[pies.length - 1];

        if (!pie) return;

        const boton = crearElemento(`<button type="button" class="btn">${icono("libro")}Trazabilidad</button>`);

        boton.addEventListener("click", () => Trazabilidad.abrir(id));

        pie.insertBefore(boton, pie.firstChild);
    };
})();


// Botón en cada fila de la lista de productos
(function () {

    const original = Productos.pintar;

    Productos.pintar = function () {

        original.apply(this, arguments);

        $$("#prTabla [data-accion=editar]").forEach(editar => {

            if (editar.parentElement.querySelector("[data-traza]")) return;

            const boton = crearElemento(`<button class="btn btn-chico btn-icono" type="button" data-traza="${editar.dataset.id}" title="Trazabilidad" aria-label="Trazabilidad">${icono("libro")}</button>`);

            editar.parentElement.appendChild(boton);
        });
    };

    document.addEventListener("click", evento => {

        const boton = evento.target.closest("[data-traza]");

        if (boton) Trazabilidad.abrir(boton.dataset.traza);
    });
})();
