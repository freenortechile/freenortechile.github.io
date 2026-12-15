// ==========================================
// VENTAFÁCIL — COMPRAS
// Registro de compras, costos y reposición de stock
// ==========================================

"use strict";

const Compras = {

    texto: "",
    desde: "",
    hasta: "",


    render(vista) {

        if (!this.desde) {
            this.desde = hoyISO().slice(0, 8) + "01";
            this.hasta = hoyISO();
        }

        vista.innerHTML = `
            <div class="kpis" id="coKpis"></div>
            <div class="tarjeta">
                <div class="barra-herramientas">
                    <div class="buscar">${icono("buscar")}<input id="coBuscar" placeholder="Buscar proveedor, documento o producto" value="${esc(this.texto)}"></div>
                    <input type="date" id="coDesde" value="${this.desde}" aria-label="Desde">
                    <input type="date" id="coHasta" value="${this.hasta}" aria-label="Hasta">
                    <select id="coPago" aria-label="Estado de pago">
                        <option value="">Pagadas y por pagar</option>
                        <option value="porpagar" ${this.pago === "porpagar" ? "selected" : ""}>Solo por pagar</option>
                        <option value="pagada" ${this.pago === "pagada" ? "selected" : ""}>Solo pagadas</option>
                    </select>
                    ${Sesion.esAdmin() ? `<button class="btn" id="coExportar">${icono("descargar")} Exportar</button>` : ""}
                    <button class="btn btn-primario" id="coNueva">${icono("mas")} Nueva compra</button>
                </div>
                <div id="coTabla"></div>
            </div>
            <p class="chico texto-3" style="margin-top:10px">Cada compra suma stock una sola vez y queda vinculada a sus movimientos de inventario.</p>
        `;

        const filtrar = () => {
            this.texto = $("#coBuscar").value;
            this.desde = $("#coDesde").value || this.desde;
            this.hasta = $("#coHasta").value || this.desde;
            this.pago = $("#coPago").value;
            this.pintar();
        };

        $("#coBuscar").addEventListener("input", filtrar);
        $("#coDesde").addEventListener("change", filtrar);
        $("#coHasta").addEventListener("change", filtrar);
        $("#coPago").addEventListener("change", filtrar);
        $("#coNueva").addEventListener("click", () => this.formulario());

        if (Sesion.esAdmin()) $("#coExportar").addEventListener("click", () => this.exportar());

        $("#coTabla").addEventListener("click", evento => {
            const boton = evento.target.closest("[data-accion]");
            if (!boton) return;
            const compra = Datos.compras().find(c => c.id === boton.dataset.id);
            if (compra && boton.dataset.accion === "ver") this.verDetalle(compra);
            if (compra && boton.dataset.accion === "pagar") this.marcarPagada(compra);
        });

        this.pintar();
    },


    filtradas() {

        const palabras = normalizar(this.texto).split(/\s+/).filter(Boolean);
        const desde = this.desde <= this.hasta ? this.desde : this.hasta;
        const hasta = this.desde <= this.hasta ? this.hasta : this.desde;

        return Datos.compras().filter(c => {
            const dia = c.fechaDocumento || fechaISO(new Date(c.fecha));
            const porPagar = this.estadoPago(c).clave !== "pagada";
            // Las facturas por pagar se muestran siempre (aunque sean de otro mes) cuando se filtra "Solo por pagar"
            if (this.pago === "porpagar") { if (!porPagar) return false; }
            else if (dia < desde || dia > hasta) return false;
            if (this.pago === "pagada" && porPagar) return false;
            if (palabras.length) {
                const pajar = normalizar([c.numero, c.proveedor, c.tipoDocumento, c.numeroDocumento, c.items.map(i => i.nombre).join(" ")].join(" "));
                if (!palabras.every(p => pajar.includes(p))) return false;
            }
            return true;
        });
    },


    pintar() {

        const lista = this.filtradas();
        const total = lista.reduce((s, c) => s + c.total, 0);
        const productos = lista.reduce((s, c) => s + c.items.reduce((n, i) => n + i.cantidad, 0), 0);

        const pendientes = Datos.compras().filter(c => c.estado !== "anulada" && this.estadoPago(c).clave !== "pagada");
        const porPagar = pendientes.reduce((s, c) => s + c.total, 0);
        const vencidas = pendientes.filter(c => this.estadoPago(c).clave === "vencida");
        const proximas = pendientes.filter(c => this.estadoPago(c).clave === "pronto");

        $("#coKpis").innerHTML = `
            <div class="kpi"><div class="kpi-icono ${vencidas.length ? "rojo" : "morado"}">${icono("dinero")}</div><div><div class="etiqueta">Por pagar a proveedores</div><div class="valor">${dinero(porPagar)}</div><div class="detalle">${plural(pendientes.length, "factura", "facturas")}${vencidas.length ? ` · <span class="rojo">${vencidas.length} vencida${vencidas.length > 1 ? "s" : ""}</span>` : ""}${proximas.length ? ` · ${proximas.length} vence${proximas.length > 1 ? "n" : ""} en 7 días` : ""}</div></div></div>
            <div class="kpi"><div class="kpi-icono">${icono("camion")}</div><div><div class="etiqueta">Total comprado</div><div class="valor">${dinero(total)}</div><div class="detalle">En el período seleccionado</div></div></div>
            <div class="kpi"><div class="kpi-icono verde">${icono("boleta")}</div><div><div class="etiqueta">Compras registradas</div><div class="valor">${numero(lista.length)}</div></div></div>
            <div class="kpi"><div class="kpi-icono">${icono("inventario")}</div><div><div class="etiqueta">Unidades recibidas</div><div class="valor">${numero(productos)}</div></div></div>
        `;

        if (!lista.length) {
            $("#coTabla").innerHTML = vacioHTML("camion", "No hay compras en este período", "Registre una compra o cambie las fechas y la búsqueda.");
            return;
        }

        const mostrar = lista.slice(0, 300);

        $("#coTabla").innerHTML = `
            <div class="tabla-contenedor">
                <table class="tabla">
                    <thead><tr><th>N°</th><th>Fecha</th><th>Proveedor</th><th>Documento</th><th>Productos</th><th class="num">Total</th><th>Pago</th><th>Registró</th><th></th></tr></thead>
                    <tbody>
                        ${mostrar.map(c => `
                            <tr>
                                <td class="negrita">${String(c.numero || 0).padStart(6, "0")}</td>
                                <td class="nowrap">${fechaCorta(c.fechaDocumento || c.fecha)}</td>
                                <td class="celda-titulo">${esc(c.proveedor)}</td>
                                <td>${esc(this.textoTipo(c.tipoDocumento))}${c.numeroDocumento ? " " + esc(c.numeroDocumento) : ""}<div style="margin-top:3px">${Documentos.boton("compra", c)}</div></td>
                                <td><span class="chico">${plural(c.items.length, "producto", "productos")}</span></td>
                                <td class="num negrita">${dinero(c.total)}</td>
                                <td class="nowrap">${this.insigniaPago(c)}</td>
                                <td class="chico">${esc(c.usuarioNombre || "")}</td>
                                <td class="acciones"><button class="btn btn-chico" data-accion="ver" data-id="${c.id}">${icono("ojo")} Ver</button>${this.estadoPago(c).clave !== "pagada" && Sesion.esAdmin() ? `<button class="btn btn-chico" data-accion="pagar" data-id="${c.id}">Marcar pagada</button>` : ""}</td>
                            </tr>`).join("")}
                    </tbody>
                </table>
            </div>
            <div class="pie-tabla"><span>${lista.length > mostrar.length ? `Mostrando ${mostrar.length} de ${lista.length}.` : plural(lista.length, "compra", "compras")}</span><span>Total: <strong>${dinero(total)}</strong></span></div>
        `;
    },


    // ---------- Cuentas por pagar ----------
    // Compras antiguas (sin datos de pago) se consideran pagadas.
    estadoPago(c) {
        if (!c.estadoPago || c.estadoPago === "pagada") return { clave: "pagada", texto: c.fechaPago ? "Pagada " + fechaCorta(c.fechaPago) : "Pagada" };
        if (!c.vencimiento) return { clave: "porpagar", texto: "Por pagar" };
        const dias = diasHasta(c.vencimiento) - diasHasta(hoyISO());
        if (dias < 0) return { clave: "vencida", texto: `Vencida hace ${-dias} día${dias === -1 ? "" : "s"}` };
        if (dias <= 7) return { clave: "pronto", texto: dias === 0 ? "Vence hoy" : `Vence en ${dias} día${dias === 1 ? "" : "s"}` };
        return { clave: "porpagar", texto: "Vence " + fechaCorta(c.vencimiento) };
    },

    insigniaPago(c) {
        const e = this.estadoPago(c);
        const clase = { pagada: "b-ok", vencida: "b-peligro", pronto: "b-aviso", porpagar: "" }[e.clave];
        return `<span class="badge ${clase}">${esc(e.texto)}</span>`;
    },

    marcarPagada(compra) {
        abrirModal({
            titulo: "Pago a " + compra.proveedor,
            clase: "angosto",
            html: `
                <p class="chico texto-2" style="margin-top:0">${esc(this.textoTipo(compra.tipoDocumento))} ${esc(compra.numeroDocumento || "")} por <strong>${dinero(compra.total)}</strong>.</p>
                <div class="rejilla rejilla-2">
                    <div class="campo"><label for="cpFecha">Fecha de pago</label><input id="cpFecha" type="date" value="${hoyISO()}"></div>
                    <div class="campo"><label for="cpMedio">Medio de pago</label><select id="cpMedio"><option>Transferencia</option><option>Efectivo</option><option>Cheque</option><option>Tarjeta</option></select></div>
                    <div class="campo col-todo"><label for="cpRef">N° de comprobante</label><input id="cpRef" placeholder="Opcional"></div>
                </div>
            `,
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Marcar pagada", clase: "btn-primario", icono: "check",
                    accion: (cerrar, raiz) => {
                        const lista = Datos.compras();
                        const c = lista.find(x => x.id === compra.id);
                        if (!c) return;
                        c.estadoPago = "pagada";
                        c.fechaPago = $("#cpFecha", raiz).value || hoyISO();
                        c.medioPago = $("#cpMedio", raiz).value;
                        c.comprobantePago = $("#cpRef", raiz).value.trim();
                        c.actualizado = new Date().toISOString();
                        if (!Datos.guardarCompras(lista)) return;
                        cerrar();
                        avisar("Factura marcada como pagada.");
                        this.pintar();
                    }
                }
            ]
        });
    },


    textoTipo(tipo) {
        return ({ factura: "Factura", boleta: "Boleta", guia: "Guía", otro: "Otro" })[tipo] || tipo || "Documento";
    },


    guardar(datos) {

        const lista = Datos.compras();
        const id = datos.id || nuevoId();

        if (lista.some(c => c.id === id)) {
            return { ok: false, error: "Esta compra ya fue registrada.", compra: null };
        }

        const proveedor = String(datos.proveedor || "").trim();
        const fechaDocumento = String(datos.fechaDocumento || "").trim();
        const tipoDocumento = ["factura", "boleta", "guia", "otro"].includes(datos.tipoDocumento) ? datos.tipoDocumento : "factura";
        const numeroDocumento = String(datos.numeroDocumento || "").trim();
        const proveedorClave = normalizar(proveedor);
        const documentoClave = normalizar(numeroDocumento);

        if (!proveedor) return { ok: false, error: "Escriba el proveedor.", compra: null };
        if (!fechaDocumento) return { ok: false, error: "Seleccione la fecha del documento.", compra: null };
        if (!Array.isArray(datos.items) || !datos.items.length) return { ok: false, error: "Agregue al menos un producto.", compra: null };
        if (documentoClave && lista.some(c => c.id !== id && normalizar(c.proveedor) === proveedorClave && (c.tipoDocumento || "factura") === tipoDocumento && normalizar(c.numeroDocumento) === documentoClave)) {
            return { ok: false, error: "Ese documento del proveedor ya fue registrado.", compra: null };
        }

        const productos = Datos.productos();
        const usados = new Set();
        const items = [];

        for (const bruto of datos.items) {
            const producto = productos.find(p => p.id === bruto.productoId);
            const cantidad = Math.round((Number(String(bruto.cantidad || "").replace(",", ".")) || 0) * 1000) / 1000;
            const costoUnitario = Math.max(0, aEntero(bruto.costoUnitario));

            if (!producto) return { ok: false, error: "Uno de los productos ya no existe.", compra: null };
            if (usados.has(producto.id)) return { ok: false, error: `El producto «${producto.nombre}» está repetido.`, compra: null };
            if (cantidad <= 0) return { ok: false, error: `Escriba una cantidad válida para «${producto.nombre}».`, compra: null };

            usados.add(producto.id);
            items.push({
                productoId: producto.id,
                nombre: producto.nombre,
                unidad: producto.unidad || "unidad",
                cantidad,
                costoUnitario,
                subtotal: Math.round(cantidad * costoUnitario)
            });
        }

        const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
        const descuento = Math.min(subtotal, Math.max(0, aEntero(datos.descuento)));
        const neto = subtotal - descuento;
        const iva = datos.aplicaIva ? Math.round(neto * 0.19) : 0;
        const total = neto + iva;
        let descuentoAsignado = 0;

        items.forEach((item, indice) => {
            const descuentoLinea = subtotal === 0
                ? 0
                : indice === items.length - 1
                    ? descuento - descuentoAsignado
                    : Math.round(item.subtotal * descuento / subtotal);
            descuentoAsignado += descuentoLinea;
            item.costoUnitarioNeto = Math.max(0, Math.round((item.subtotal - descuentoLinea) / item.cantidad));
        });

        const ahora = new Date().toISOString();
        const usuario = Sesion.usuario();

        const compra = {
            id,
            numero: Datos.siguienteNumero("compra"),
            proveedor,
            tipoDocumento,
            numeroDocumento,
            fechaDocumento,
            fecha: ahora,
            items,
            subtotal,
            descuento,
            neto,
            iva,
            total,
            aplicaIva: Boolean(datos.aplicaIva),
            notas: String(datos.notas || "").trim(),
            estadoPago: datos.pagada ? "pagada" : "porpagar",
            vencimiento: datos.pagada ? "" : String(datos.vencimiento || "").trim(),
            ...(datos.pagada ? { fechaPago: fechaDocumento } : {}),
            estado: "valida",
            usuarioId: usuario ? usuario.id : null,
            usuarioNombre: usuario ? usuario.nombre : "",
            creado: ahora,
            actualizado: ahora
        };

        const originales = items.map(i => {
            const p = productos.find(x => x.id === i.productoId);
            return { p, stock: p.stock, costo: p.costo };
        });

        originales.forEach(({ p }, indice) => {
            const item = items[indice];
            if (controlaStock(p)) p.stock = Math.round((Number(p.stock) + item.cantidad) * 1000) / 1000;
            if (item.costoUnitarioNeto > 0) p.costo = item.costoUnitarioNeto;
        });

        if (!Datos.guardarProductos(productos)) {
            return { ok: false, error: "No se pudo actualizar el stock.", compra: null };
        }

        lista.unshift(compra);

        if (!Datos.guardarCompras(lista)) {
            originales.forEach(({ p, stock, costo }) => { p.stock = stock; p.costo = costo; });
            Datos.guardarProductos(productos);
            return { ok: false, error: "No se pudo guardar la compra.", compra: null };
        }

        const movimientosAnteriores = Datos.movimientos();

        for (const i of items) {
            const p = productos.find(x => x.id === i.productoId);
            if (!controlaStock(p)) continue;
            const guardado = Datos.registrarMovimiento({
                tipo: "ingreso",
                productoId: p.id,
                producto: p.nombre,
                unidades: i.cantidad,
                proveedor,
                documento: compra.numeroDocumento,
                compraId: compra.id,
                costoUnitario: i.costoUnitarioNeto,
                detalle: `Compra N° ${String(compra.numero).padStart(6, "0")}${compra.numeroDocumento ? " · Doc. " + compra.numeroDocumento : ""}`
            });

            if (!guardado) {
                originales.forEach(({ p, stock, costo }) => { p.stock = stock; p.costo = costo; });
                Datos.guardarProductos(productos);
                lista.shift();
                Datos.guardarCompras(lista);
                Datos.guardarMovimientos(movimientosAnteriores);
                return { ok: false, error: "No se pudo registrar el movimiento de inventario. La compra fue revertida.", compra: null };
            }
        }

        return { ok: true, error: "", compra };
    },


    formulario() {

        const proveedores = Array.from(new Set(Datos.compras().map(c => c.proveedor).filter(Boolean))).sort();
        const lineas = [];
        const idCompra = nuevoId();

        abrirModal({
            titulo: "Nueva compra",
            clase: "ancho",
            html: `
                <div class="rejilla rejilla-3">
                    <div class="campo col-todo"><label class="requerido" for="cofProveedor">Proveedor</label><input id="cofProveedor" list="cofProveedores" placeholder="Nombre del proveedor" autocomplete="off"><datalist id="cofProveedores">${proveedores.map(p => `<option value="${esc(p)}">`).join("")}</datalist></div>
                    <div class="campo"><label for="cofTipo">Tipo de documento</label><select id="cofTipo"><option value="factura">Factura</option><option value="boleta">Boleta</option><option value="guia">Guía de despacho</option><option value="otro">Otro</option></select></div>
                    <div class="campo"><label for="cofDocumento">N° de documento</label><input id="cofDocumento" placeholder="Opcional"></div>
                    <div class="campo"><label class="requerido" for="cofFecha">Fecha del documento</label><input id="cofFecha" type="date" value="${hoyISO()}"></div>
                    <div class="campo"><label for="cofVence">Vencimiento del pago</label><input id="cofVence" type="date" value="${sumarDias(hoyISO(), 30)}"><span class="ayuda">Fecha en que hay que pagarle al proveedor</span></div>
                    <label class="check" style="align-self:end"><input type="checkbox" id="cofPagada"> Ya está pagada (contado)</label>
                </div>
                <div class="tarjeta" style="margin-top:16px">
                    <div class="tarjeta-cabeza"><h3>Productos recibidos</h3><span class="chico texto-2">Costo unitario neto</span></div>
                    <div class="tarjeta-cuerpo">
                        <div class="con-boton">
                            <div class="buscar" style="flex:1">${icono("buscar")}<input id="cofBuscar" placeholder="Buscar producto, marca o código" autocomplete="off"></div>
                            <button class="btn btn-icono" type="button" id="cofEscanear" title="Escanear" aria-label="Escanear producto">${icono("codigo")}</button>
                        </div>
                        <div id="cofResultados"></div>
                        <div id="cofLineas"></div>
                    </div>
                </div>
                <div class="rejilla rejilla-3" style="margin-top:16px">
                    <div class="campo"><label for="cofDescuento">Descuento neto</label><input id="cofDescuento" type="text" inputmode="numeric" value="0"></div>
                    <label class="check" style="align-self:end"><input type="checkbox" id="cofIva" checked> Aplicar IVA (19%)</label>
                    <div class="campo col-todo"><label for="cofNotas">Notas</label><input id="cofNotas" placeholder="Opcional"></div>
                </div>
                <div id="cofTotales" style="max-width:320px;margin:14px 0 0 auto"></div>
                <div id="cofError" class="mensaje-error oculto" style="margin-top:12px"></div>
            `,
            alAbrir: raiz => {

                const mostrarError = texto => {
                    const error = $("#cofError", raiz);
                    error.textContent = texto;
                    error.classList.remove("oculto");
                };

                const calcular = () => {
                    const subtotal = lineas.reduce((s, i) => s + Math.round(i.cantidad * i.costoUnitario), 0);
                    const descuento = Math.min(subtotal, Math.max(0, aEntero($("#cofDescuento", raiz).value)));
                    const neto = subtotal - descuento;
                    const iva = $("#cofIva", raiz).checked ? Math.round(neto * 0.19) : 0;
                    $("#cofTotales", raiz).innerHTML = `
                        <div class="linea-total"><span>Subtotal</span><span>${dinero(subtotal)}</span></div>
                        <div class="linea-total"><span>Descuento</span><span>-${dinero(descuento)}</span></div>
                        <div class="linea-total"><span>Neto</span><span>${dinero(neto)}</span></div>
                        <div class="linea-total"><span>IVA (19%)</span><span>${dinero(iva)}</span></div>
                        <div class="linea-total" style="font-size:18px;font-weight:700;color:var(--texto)"><span>Total</span><span>${dinero(neto + iva)}</span></div>
                    `;
                };

                const pintarLineas = () => {
                    $("#cofLineas", raiz).innerHTML = lineas.length ? `
                        <div class="tabla-contenedor" style="margin-top:12px">
                            <table class="tabla">
                                <thead><tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo unitario</th><th class="num">Subtotal</th><th></th></tr></thead>
                                <tbody>${lineas.map((i, indice) => `
                                    <tr>
                                        <td class="celda-titulo">${esc(i.nombre)}<div class="celda-sub">${esc(i.unidad)}</div></td>
                                        <td class="num"><input type="text" inputmode="decimal" data-linea="${indice}" data-campo="cantidad" value="${i.cantidad}" style="width:80px"></td>
                                        <td class="num"><input type="text" inputmode="numeric" data-linea="${indice}" data-campo="costoUnitario" value="${numero(i.costoUnitario)}" style="width:100px"></td>
                                        <td class="num negrita" data-subtotal="${indice}">${dinero(Math.round(i.cantidad * i.costoUnitario))}</td>
                                        <td class="acciones"><button type="button" class="btn btn-chico btn-icono btn-peligro" data-quitar="${indice}" title="Quitar" aria-label="Quitar producto">${icono("basura")}</button></td>
                                    </tr>`).join("")}
                                </tbody>
                            </table>
                        </div>
                    ` : vacioHTML("inventario", "Aún no agrega productos", "Busque un producto para incorporarlo a la compra.");
                    calcular();
                };

                const pintarBusqueda = texto => {
                    const productos = Compras.buscarProductos(texto);
                    $("#cofResultados", raiz).innerHTML = texto.trim() ? productos.length
                        ? `<div class="lista-busqueda">${productos.map(p => `<button type="button" data-agregar="${p.id}"><div class="negrita">${esc(p.nombre)}</div><div class="chico texto-2">${esc([p.categoria, p.marca, Codigos.de(p)[0]].filter(Boolean).join(" · "))}</div></button>`).join("")}</div>`
                        : '<p class="chico texto-2" style="margin-top:6px">No se encontraron productos.</p>'
                        : "";
                };

                const agregar = id => {
                    const producto = Datos.producto(id);
                    if (!producto) return;
                    if (lineas.some(i => i.productoId === id)) {
                        mostrarError("Ese producto ya está en la compra.");
                        return;
                    }
                    lineas.push({ productoId: id, nombre: producto.nombre, unidad: producto.unidad || "unidad", cantidad: 1, costoUnitario: Number(producto.costo) || 0 });
                    $("#cofBuscar", raiz).value = "";
                    $("#cofResultados", raiz).innerHTML = "";
                    $("#cofError", raiz).classList.add("oculto");
                    pintarLineas();
                };

                $("#cofBuscar", raiz).addEventListener("input", evento => pintarBusqueda(evento.target.value));
                $("#cofBuscar", raiz).addEventListener("keydown", evento => {
                    if (evento.key !== "Enter") return;
                    evento.preventDefault();
                    const lista = Compras.buscarProductos(evento.target.value);
                    if (lista.length === 1) agregar(lista[0].id);
                });

                $("#cofResultados", raiz).addEventListener("click", evento => {
                    const boton = evento.target.closest("[data-agregar]");
                    if (boton) agregar(boton.dataset.agregar);
                });

                $("#cofLineas", raiz).addEventListener("input", evento => {
                    const input = evento.target.closest("[data-linea]");
                    if (!input) return;
                    const indice = Number(input.dataset.linea);
                    const campo = input.dataset.campo;
                    lineas[indice][campo] = campo === "costoUnitario" ? aEntero(input.value) : Number(input.value.replace(",", ".")) || 0;
                    $(`[data-subtotal="${indice}"]`, raiz).textContent = dinero(Math.round(lineas[indice].cantidad * lineas[indice].costoUnitario));
                    calcular();
                });

                $("#cofLineas", raiz).addEventListener("click", evento => {
                    const boton = evento.target.closest("[data-quitar]");
                    if (!boton) return;
                    lineas.splice(Number(boton.dataset.quitar), 1);
                    pintarLineas();
                });

                $("#cofDescuento", raiz).addEventListener("input", evento => {
                    evento.target.value = evento.target.value.trim() ? numero(aEntero(evento.target.value)) : "";
                    calcular();
                });
                $("#cofIva", raiz).addEventListener("change", calcular);

                $("#cofEscanear", raiz).addEventListener("click", async () => {
                    const codigo = await escanearCodigo();
                    if (!codigo) return;
                    const producto = Codigos.buscar(codigo);
                    if (producto) agregar(producto.id);
                    else {
                        $("#cofBuscar", raiz).value = codigo;
                        pintarBusqueda(codigo);
                    }
                });

                pintarLineas();
            },
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Guardar compra",
                    clase: "btn-primario",
                    icono: "check",
                    accion: (cerrar, raiz) => {
                        const resultado = Compras.guardar({
                            id: idCompra,
                            proveedor: $("#cofProveedor", raiz).value,
                            tipoDocumento: $("#cofTipo", raiz).value,
                            numeroDocumento: $("#cofDocumento", raiz).value,
                            fechaDocumento: $("#cofFecha", raiz).value,
                            descuento: $("#cofDescuento", raiz).value,
                            aplicaIva: $("#cofIva", raiz).checked,
                            notas: $("#cofNotas", raiz).value,
                            vencimiento: $("#cofVence", raiz).value,
                            pagada: $("#cofPagada", raiz).checked,
                            items: lineas.map(i => ({ productoId: i.productoId, cantidad: i.cantidad, costoUnitario: i.costoUnitario }))
                        });

                        if (!resultado.ok) {
                            const error = $("#cofError", raiz);
                            error.textContent = resultado.error;
                            error.classList.remove("oculto");
                            return;
                        }

                        cerrar();
                        avisar("Compra registrada. El stock y los costos fueron actualizados.");
                        Compras.pintar();
                        App.pintarMenu("compras");
                    }
                }
            ]
        });
    },


    buscarProductos(texto) {

        const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
        if (!palabras.length) return [];

        return Datos.productos()
            .filter(p => p.activo !== false)
            .filter(p => palabras.every(x => normalizar([p.nombre, p.marca, p.categoria, Codigos.de(p).join(" ")].join(" ")).includes(x)))
            .slice(0, 12);
    },


    verDetalle(compra) {

        abrirModal({
            titulo: "Compra N° " + String(compra.numero || 0).padStart(6, "0"),
            clase: "ancho",
            html: `
                <div class="ficha-datos">
                    <div><div class="etiqueta">Proveedor</div><div class="dato negrita">${esc(compra.proveedor)}</div></div>
                    <div><div class="etiqueta">Fecha</div><div class="dato">${fechaCorta(compra.fechaDocumento || compra.fecha)}</div></div>
                    <div><div class="etiqueta">Documento</div><div class="dato">${esc(this.textoTipo(compra.tipoDocumento))} ${esc(compra.numeroDocumento || "")}</div></div>
                    <div><div class="etiqueta">Registró</div><div class="dato">${esc(compra.usuarioNombre || "")}</div></div>
                    <div><div class="etiqueta">Pago</div><div class="dato">${this.insigniaPago(compra)}${compra.medioPago ? " · " + esc(compra.medioPago) : ""}${compra.comprobantePago ? " N° " + esc(compra.comprobantePago) : ""}</div></div>
                    ${compra.vencimiento && compra.estadoPago !== "pagada" ? `<div><div class="etiqueta">Vence</div><div class="dato">${fechaCorta(compra.vencimiento)}</div></div>` : ""}
                </div>
                <div class="tarjeta" style="margin-top:14px">
                    <table class="tabla">
                        <thead><tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo unitario</th><th class="num">Subtotal</th></tr></thead>
                        <tbody>${compra.items.map(i => `<tr><td class="celda-titulo">${esc(i.nombre)}</td><td class="num">${i.cantidad}</td><td class="num">${dinero(i.costoUnitario)}</td><td class="num negrita">${dinero(i.subtotal)}</td></tr>`).join("")}</tbody>
                    </table>
                </div>
                <div style="max-width:300px;margin:14px 0 0 auto">
                    <div class="linea-total"><span>Subtotal</span><span>${dinero(compra.subtotal)}</span></div>
                    ${compra.descuento ? `<div class="linea-total"><span>Descuento</span><span class="rojo">-${dinero(compra.descuento)}</span></div>` : ""}
                    <div class="linea-total"><span>Neto</span><span>${dinero(compra.neto)}</span></div>
                    <div class="linea-total"><span>IVA (19%)</span><span>${dinero(compra.iva)}</span></div>
                    <div class="linea-total" style="font-size:18px;font-weight:700;color:var(--texto)"><span>Total</span><span>${dinero(compra.total)}</span></div>
                </div>
                ${compra.notas ? `<p class="chico texto-2" style="margin-top:14px"><strong>Notas:</strong> ${esc(compra.notas)}</p>` : ""}
            `,
            botones: [
                compra.documento
                    ? { texto: "Ver documento", icono: "ojo", accion: cerrar => { cerrar(); Documentos.ver("compra", compra.id, () => this.pintar()); } }
                    : { texto: "Adjuntar factura", icono: "subir", accion: cerrar => { cerrar(); Documentos.adjuntar("compra", compra.id, () => this.pintar()); } },
                { texto: "Cerrar", clase: "btn-primario" }]
        });
    },


    exportar() {

        const filas = [["N°", "Fecha", "Proveedor", "Tipo", "Documento", "Producto", "Cantidad", "Costo unitario", "Subtotal", "Descuento", "IVA", "Total", "Estado de pago", "Vencimiento", "Fecha de pago", "Registró"]];

        this.filtradas().forEach(c => c.items.forEach(i => filas.push([
            c.numero, c.fechaDocumento, c.proveedor, this.textoTipo(c.tipoDocumento), c.numeroDocumento || "",
            i.nombre, String(i.cantidad).replace(".", ","), i.costoUnitario, i.subtotal,
            c.descuento, c.iva, c.total, this.estadoPago(c).texto, c.vencimiento || "", c.fechaPago || "", c.usuarioNombre || ""
        ])));

        descargarArchivo(`compras-${this.desde}-a-${this.hasta}.csv`, aCSV(filas), "text/csv");
    }
};


Modulos.compras = {
    titulo: "Compras",
    icono: "camion",
    roles: ["admin", "bodega"],
    render: vista => Compras.render(vista)
};
