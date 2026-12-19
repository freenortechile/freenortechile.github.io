// ==========================================
// SPORTPOS — VENDER
// Búsqueda, carrito, monto libre y cobro
// ==========================================

"use strict";

const Vender = {

    filtro: "",
    texto: "",


    carrito() {
        return DB.leer("carrito", { items: [], descuento: { valor: 0, tipo: "monto" } });
    },

    guardarCarrito(carrito) {
        DB.guardar("carrito", carrito);
    },


    enCarrito(carrito, productoId, excepto = -1) {
        return carrito.items.reduce((s, item, i) => item.productoId === productoId && i !== excepto ? s + item.cantidad : s, 0);
    },


    lineas(carrito) {

        const productos = new Map(Datos.productos().map(p => [p.id, p]));

        return carrito.items
            .map((item, indice) => {

                // Monto libre: no es un producto del catálogo
                if (item.libre) {
                    const producto = { id: "libre", nombre: item.nombre, precio: item.precio, controlaStock: false, costo: 0, unidad: "unidad" };
                    return { indice, item, producto, precio: item.precio, subtotal: Math.round(item.precio * item.cantidad) };
                }

                const producto = productos.get(item.productoId);
                if (!producto) return null;
                const precio = aEntero(producto.precio);
                return { indice, item, producto, precio, subtotal: Math.round(precio * item.cantidad) };
            })
            .filter(Boolean);
    },


    totales(carrito) {

        const lineas = this.lineas(carrito);
        const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
        const valor = Math.max(0, Number(carrito.descuento.valor) || 0);

        let descuento = carrito.descuento.tipo === "porcentaje"
            ? Math.round(subtotal * Math.min(valor, 100) / 100)
            : Math.round(valor);

        descuento = Math.min(descuento, subtotal);

        const neto = subtotal - descuento;
        const iva = false ? Math.round(neto * 0.19) : 0;

        return {
            lineas,
            subtotal,
            descuento,
            iva,
            total: neto + iva,
            unidades: lineas.reduce((s, l) => s + l.item.cantidad, 0)
        };
    },


    agregar(productoId, cantidad = 1) {

        const producto = Datos.producto(productoId);

        if (!producto) return false;

        const carrito = this.carrito();
        const total = this.enCarrito(carrito, productoId) + cantidad;

        if (controlaStock(producto) && total > Number(producto.stock)) {
            avisar(Number(producto.stock) <= 0 ? `${producto.nombre}: sin stock.` : `${producto.nombre}: stock insuficiente (quedan ${Number(producto.stock)}).`, "error");
            return false;
        }

        const existente = carrito.items.find(i => i.productoId === productoId);

        if (existente) existente.cantidad += cantidad;
        else carrito.items.push({ productoId, cantidad });

        this.guardarCarrito(carrito);

        return true;
    },


    cambiarCantidad(indice, cantidad) {

        const carrito = this.carrito();
        const item = carrito.items[indice];

        if (!item) return;

        cantidad = Math.max(0, Math.round(cantidad * 1000) / 1000);

        if (cantidad === 0) {
            carrito.items.splice(indice, 1);
            this.guardarCarrito(carrito);
            return;
        }

        const producto = item.libre ? null : Datos.producto(item.productoId);

        if (producto && controlaStock(producto) && cantidad > Number(producto.stock)) {
            avisar(`Stock insuficiente: quedan ${Number(producto.stock)} de ${producto.nombre}.`, "error");
            cantidad = Math.max(1, Number(producto.stock));
        }

        item.cantidad = cantidad;

        this.guardarCarrito(carrito);
    },


    buscar() {

        const palabras = normalizar(this.texto).split(/\s+/).filter(Boolean);

        let lista = Datos.productos().filter(p => p.activo !== false);

        if (this.filtro) {
            lista = lista.filter(p => p.categoria === this.filtro);
        }

        if (!palabras.length) {

            const vendidos = new Map();

            Datos.ventas().slice(0, 400).forEach(v => {
                if (v.estado === "anulada") return;
                v.items.forEach(i => vendidos.set(i.productoId, (vendidos.get(i.productoId) || 0) + i.cantidad));
            });

            return {
                titulo: vendidos.size ? "Más vendidos" : "Productos",
                lista: lista
                    .sort((a, b) => (vendidos.get(b.id) || 0) - (vendidos.get(a.id) || 0) || a.nombre.localeCompare(b.nombre))
                    .slice(0, 30)
            };
        }

        const encontrados = lista.filter(p => {
            const pajar = normalizar([p.nombre, p.marca, p.ubicacion, p.codigoBarras, p.categoria].join(" "));
            return palabras.every(x => pajar.includes(x));
        }).sort((a, b) => a.nombre.localeCompare(b.nombre));

        return {
            titulo: plural(encontrados.length, "resultado", "resultados"),
            lista: encontrados.slice(0, 60),
            total: encontrados.length
        };
    },


    // ==========================================
    // PANTALLA
    // ==========================================

    render(vista) {

        vista.innerHTML = `
            <div id="vAvisoCaja"></div>
            <div class="vender">
                <section class="vender-lista">
                    <div class="buscador-grande">
                        ${icono("buscar")}
                        <input id="vBuscar" placeholder="Buscar producto o escanear código de barras" autocomplete="off">
                        <span class="atajo">F2</span>
                        <button class="btn-escanear" type="button" id="vEscanear" title="Escanear con la cámara" aria-label="Escanear código con la cámara">${icono("codigo")}</button>
                    </div>
                    <div class="fila-entre">
                        <div class="chips" id="vFiltros"></div>
                        <div class="fila" style="gap:8px">
                            <span class="texto-2 chico" id="vConteo"></span>
                            <button class="btn btn-chico" type="button" id="vLibre">${icono("dinero")} Monto libre</button>
                        </div>
                    </div>
                    <div class="resultados" id="vResultados"></div>
                </section>
                <aside class="carrito" id="vCarrito"></aside>
            </div>
            <div class="fondo-carrito" id="vFondoCarrito"></div>
            <button class="btn btn-primario boton-flotante-carrito oculto" id="vIrCarrito" type="button"></button>
        `;

        const buscador = $("#vBuscar");
        buscador.value = this.texto;

        this.pintarAvisoCaja();
        this.pintarFiltros();
        this.pintarResultados();
        this.pintarCarrito();

        $("#vLibre").addEventListener("click", () => this.agregarLibre());

        buscador.addEventListener("input", () => {
            this.texto = buscador.value;
            this.pintarResultados();
        });

        buscador.addEventListener("keydown", evento => {

            if (evento.key === "Escape") {
                buscador.value = "";
                this.texto = "";
                this.pintarResultados();
                return;
            }

            if (evento.key !== "Enter") return;

            evento.preventDefault();

            const texto = buscador.value.trim();

            if (!texto) return;

            const porCodigo = Datos.productos().find(p => p.activo !== false && p.codigoBarras && p.codigoBarras === texto);
            const resultado = porCodigo ? [porCodigo] : this.buscar().lista;

            if (resultado.length === 1) {
                if (this.agregar(resultado[0].id)) {
                    buscador.value = "";
                    this.texto = "";
                    this.pintarResultados();
                    this.pintarCarrito();
                }
            } else if (!resultado.length) {
                avisar("No se encontró: " + texto, "aviso");
            }
        });

        $("#vFiltros").addEventListener("click", evento => {
            const chip = evento.target.closest("[data-filtro]");
            if (!chip) return;
            this.filtro = chip.dataset.filtro;
            this.pintarFiltros();
            this.pintarResultados();
        });

        $("#vResultados").addEventListener("click", evento => {

            const boton = evento.target.closest("[data-agregar]");

            if (boton) {
                if (this.agregar(boton.dataset.agregar)) {
                    this.pintarCarrito();
                    this.pintarResultados();
                }
                return;
            }

            const ficha = evento.target.closest("[data-ficha]");

            if (ficha) verFichaProducto(ficha.dataset.ficha);
        });

        this.eventosCarrito();

        $("#vIrCarrito").addEventListener("click", () => this.mostrarCarritoMovil(true));
        $("#vFondoCarrito").addEventListener("click", () => this.mostrarCarritoMovil(false));

        $("#vEscanear").addEventListener("click", async () => {

            const codigo = await escanearCodigo();

            if (!codigo) return;

            const producto = Datos.productos().find(p => p.activo !== false && p.codigoBarras === codigo);

            if (!producto) {
                buscador.value = codigo;
                this.texto = codigo;
                this.pintarResultados();
                avisar("No hay un producto con el código " + codigo + ".", "aviso");
                return;
            }

            if (this.agregar(producto.id)) {
                avisar("Agregado: " + producto.nombre);
                this.pintarCarrito();
                this.pintarResultados();
            }
        });

        const teclas = evento => {

            if (pilaModales.length) return;

            if (evento.key === "F2") {
                evento.preventDefault();
                buscador.focus();
                buscador.select();
            }

            if (evento.key === "F9") {
                evento.preventDefault();
                this.cobrar();
            }
        };

        document.addEventListener("keydown", teclas);

        if (!esCelular()) setTimeout(() => buscador.focus(), 50);

        return () => {
            document.removeEventListener("keydown", teclas);
            document.body.classList.remove("carrito-abierto");
        };
    },


    // Venta de algo sin código: se escribe el monto
    agregarLibre() {

        abrirModal({
            titulo: "Monto libre",
            clase: "angosto",
            html: `
                <div class="rejilla">
                    <div class="campo"><label for="mlMonto">Monto</label><input id="mlMonto" type="text" inputmode="numeric" style="height:46px;font-size:20px;font-weight:700;text-align:right" placeholder="0"></div>
                    <div class="campo"><label for="mlNombre">Descripción</label><input id="mlNombre" placeholder="Artículo varios"></div>
                </div>
            `,
            alAbrir(raiz) {
                const m = $("#mlMonto", raiz);
                m.addEventListener("input", () => { m.value = m.value.trim() ? numero(aEntero(m.value)) : ""; });
                raiz.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $(".modal-pie .btn-primario", raiz).click(); } });
            },
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Agregar",
                    clase: "btn-primario",
                    accion: (cerrar, raiz) => {
                        const monto = aEntero($("#mlMonto", raiz).value);
                        if (monto <= 0) { avisar("Escriba el monto.", "aviso"); return; }
                        const carrito = this.carrito();
                        carrito.items.push({ libre: true, productoId: null, nombre: $("#mlNombre", raiz).value.trim() || "Artículo varios", precio: monto, cantidad: 1 });
                        this.guardarCarrito(carrito);
                        cerrar();
                        this.pintarCarrito();
                    }
                }
            ]
        });
    },


    mostrarCarritoMovil(visible) {
        document.body.classList.toggle("carrito-abierto", visible);
    },


    pintarAvisoCaja() {

        const contenedor = $("#vAvisoCaja");

        if (!contenedor) return;

        if (Datos.cajaActual()) {
            contenedor.innerHTML = "";
            return;
        }

        contenedor.innerHTML = `
            <div class="aviso-caja">
                ${icono("caja")}
                <span>La caja está cerrada. Ábrala para comenzar a vender.</span>
                <span class="espacio"></span>
                <button class="btn btn-chico btn-primario" type="button" id="vAbrirCaja">Abrir caja</button>
            </div>
        `;

        $("#vAbrirCaja").addEventListener("click", () => abrirCajaModal(() => {
            this.pintarAvisoCaja();
            App.actualizarBarra();
        }));
    },


    pintarFiltros() {

        const usadas = Array.from(new Set(Datos.productos().filter(p => p.activo !== false).map(p => p.categoria).filter(Boolean))).sort();
        const tipos = [["", "Todos"], ...usadas.map(c => [c, c])];

        $("#vFiltros").innerHTML = tipos.map(([k, t]) => `<button class="chip ${this.filtro === k ? "activo" : ""}" data-filtro="${esc(k)}">${esc(t)}</button>`).join("");
    },


    pintarResultados() {

        const contenedor = $("#vResultados");

        if (!contenedor) return;

        const { titulo, lista, total } = this.buscar();
        const carrito = this.carrito();

        $("#vConteo").textContent = total > lista.length ? `Mostrando ${lista.length} de ${total}` : titulo;

        if (!Datos.productos().length) {
            contenedor.innerHTML = vacioHTML("inventario", "Aún no hay productos", "Agregue su catálogo en Productos.", Sesion.esAdmin() ? '<a class="btn btn-primario" href="#productos">Ir a Productos</a>' : "");
            return;
        }

        if (!lista.length) {
            contenedor.innerHTML = vacioHTML("buscar", "Sin resultados", "Pruebe con la marca, el modelo o el color.");
            return;
        }

        contenedor.innerHTML = lista.map(p => {

            const controla = controlaStock(p);
            const libre = controla ? Number(p.stock) - this.enCarrito(carrito, p.id) : Infinity;
            const foto = Fotos.producto(p.id);
            const color = !controla ? "texto-3" : libre <= 0 ? "rojo" : stockBajo(p) ? "amarillo" : "verde";

            return `
                <div class="resultado ${controla && Number(p.stock) <= 0 ? "sin-stock" : ""}">
                    <button type="button" class="resultado-foto" data-ficha="${p.id}" aria-label="Ver ficha">
                        ${foto ? `<img src="${foto}" alt="" loading="lazy">` : icono("inventario")}
                    </button>
                    <div style="min-width:0">
                        <div class="nombre">${esc(p.nombre)}</div>
                        <div class="detalle">${esc([p.marca, p.codigoBarras].filter(Boolean).join(" · "))}</div>
                        <div class="insignias">
                            ${insigniaUbicacion(p)}
                            ${insigniaCategoria(p)}
                            <button class="badge" type="button" data-ficha="${p.id}" style="cursor:pointer">Ficha</button>
                        </div>
                    </div>
                    <div class="resultado-lado">
                        <div class="precio">${dinero(p.precio)}</div>
                        <div class="stock ${color}">${!controla ? "Sin control de stock" : libre <= 0 ? "Sin stock" : "Stock: " + formatoNumero.format(Math.round(libre * 100) / 100)}</div>
                        <div class="botones-agregar">
                            <button class="btn btn-primario" type="button" data-agregar="${p.id}" ${controla && libre <= 0 ? "disabled" : ""}>+ Agregar</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    },


    pintarCarrito() {

        const contenedor = $("#vCarrito");

        if (!contenedor) return;

        const carrito = this.carrito();
        const t = this.totales(carrito);

        if (t.lineas.length !== carrito.items.length) {
            carrito.items = t.lineas.map(l => l.item);
            this.guardarCarrito(carrito);
        }

        const flotante = $("#vIrCarrito");
        flotante.classList.toggle("oculto", !t.lineas.length);
        flotante.textContent = `Ver venta · ${plural(t.unidades, "producto", "productos")} · ${dinero(t.total)}`;

        if (!t.lineas.length) this.mostrarCarritoMovil(false);

        const items = t.lineas.length
            ? t.lineas.map(l => `
                <div class="item-carrito">
                    <div class="fila-1">
                        <div style="min-width:0">
                            <div class="nombre">${esc(l.producto.nombre)}</div>
                            <div class="chico texto-2">${dinero(l.precio)} ${l.producto.unidad && l.producto.unidad !== "unidad" ? "el " + esc(l.producto.unidad) : "c/u"}</div>
                        </div>
                        <button class="quitar" type="button" data-quitar="${l.indice}" aria-label="Quitar">${icono("cerrar")}</button>
                    </div>
                    <div class="fila-2">
                        <div class="cantidad">
                            <button type="button" data-menos="${l.indice}" aria-label="Menos">−</button>
                            <input type="text" inputmode="decimal" data-cant="${l.indice}" value="${l.item.cantidad}" aria-label="Cantidad">
                            <button type="button" data-mas="${l.indice}" aria-label="Más">+</button>
                        </div>
                        <span class="subtotal">${dinero(l.subtotal)}</span>
                    </div>
                </div>`).join("")
            : `<div class="vacio" style="padding:34px 16px">${icono("carro")}<h3>Venta vacía</h3><p class="chico">Busque un producto o escanee su código.</p></div>`;

        contenedor.innerHTML = `
            <div class="carrito-cabeza">
                <h3>Venta actual</h3>
                <div class="fila" style="gap:4px">
                    ${t.lineas.length ? '<button class="btn btn-fantasma btn-chico" type="button" id="vVaciar">Vaciar</button>' : ""}
                    <button class="btn btn-fantasma btn-icono solo-movil" type="button" id="vCerrarCarrito" aria-label="Cerrar venta">${icono("cerrar")}</button>
                </div>
            </div>
            <div class="carrito-items">${items}</div>
            <div class="carrito-totales">
                <div class="linea-total"><span>Subtotal</span><span>${dinero(t.subtotal)}</span></div>
                <div class="descuento-fila">
                    <span class="texto-2" style="font-size:13.5px;flex:1">Descuento</span>
                    <input type="text" inputmode="numeric" id="vDescuento" value="${carrito.descuento.valor || ""}" placeholder="0" style="width:90px;text-align:right">
                    <select id="vDescuentoTipo" aria-label="Tipo de descuento">
                        <option value="monto" ${carrito.descuento.tipo !== "porcentaje" ? "selected" : ""}>$</option>
                        <option value="porcentaje" ${carrito.descuento.tipo === "porcentaje" ? "selected" : ""}>%</option>
                    </select>
                </div>
                ${t.descuento ? `<div class="linea-total"><span>Descuento aplicado</span><span class="rojo">-${dinero(t.descuento)}</span></div>` : ""}
                ${t.iva ? `<div class="linea-total"><span>IVA (19%)</span><span>${dinero(t.iva)}</span></div>` : ""}
                <div class="linea-total grande"><span>Total</span><span>${dinero(t.total)}</span></div>
                <button class="btn btn-exito btn-grande btn-bloque" type="button" id="vCobrar" ${t.lineas.length ? "" : "disabled"}>
                    Cobrar ${dinero(t.total)} <span style="opacity:.75;font-size:12px;font-weight:600">F9</span>
                </button>
                <p class="chico texto-3 centro" style="margin-top:8px">${false ? "Precios netos: se suma el IVA (19%)" : "Precios con IVA incluido"}</p>
            </div>
        `;
    },


    eventosCarrito() {

        const contenedor = $("#vCarrito");

        const redibujar = () => {
            this.pintarCarrito();
            this.pintarResultados();
        };

        contenedor.addEventListener("click", async evento => {

            const objetivo = evento.target.closest("button");

            if (!objetivo) return;

            if (objetivo.id === "vCobrar") { this.cobrar(); return; }
            if (objetivo.id === "vCerrarCarrito") { this.mostrarCarritoMovil(false); return; }

            if (objetivo.id === "vVaciar") {
                if (await confirmar({ titulo: "Vaciar venta", mensaje: "¿Quitar todos los productos de la venta actual?", textoSi: "Vaciar", peligro: true })) {
                    this.guardarCarrito({ items: [], descuento: { valor: 0, tipo: "monto" } });
                    redibujar();
                }
                return;
            }

            const carrito = this.carrito();

            if (objetivo.dataset.quitar !== undefined) {
                carrito.items.splice(Number(objetivo.dataset.quitar), 1);
                this.guardarCarrito(carrito);
                redibujar();
                return;
            }

            if (objetivo.dataset.menos !== undefined) {
                const i = Number(objetivo.dataset.menos);
                this.cambiarCantidad(i, carrito.items[i].cantidad - 1);
                redibujar();
                return;
            }

            if (objetivo.dataset.mas !== undefined) {
                const i = Number(objetivo.dataset.mas);
                this.cambiarCantidad(i, carrito.items[i].cantidad + 1);
                redibujar();
            }
        });

        contenedor.addEventListener("change", evento => {

            const t = evento.target;

            if (t.dataset.cant !== undefined) {
                this.cambiarCantidad(Number(t.dataset.cant), Number(String(t.value).replace(",", ".")) || 0);
                redibujar();
                return;
            }

            if (t.id === "vDescuento" || t.id === "vDescuentoTipo") {
                const carrito = this.carrito();
                carrito.descuento = { valor: Math.max(0, aEntero($("#vDescuento").value)), tipo: $("#vDescuentoTipo").value };
                this.guardarCarrito(carrito);
                this.pintarCarrito();
            }
        });

        contenedor.addEventListener("keydown", evento => {
            if (evento.key === "Enter" && evento.target.tagName === "INPUT") {
                evento.preventDefault();
                evento.target.blur();
            }
        });
    },


    // ==========================================
    // COBRAR
    // ==========================================

    async cobrar() {

        const carrito = this.carrito();
        const t = this.totales(carrito);

        if (!t.lineas.length) {
            avisar("Agregue productos a la venta.", "aviso");
            return;
        }

        if (!Datos.cajaActual()) {
            abrirCajaModal(() => {
                this.pintarAvisoCaja();
                App.actualizarBarra();
                this.cobrar();
            });
            return;
        }

        for (const l of t.lineas) {
            if (controlaStock(l.producto) && this.enCarrito(carrito, l.producto.id) > Number(l.producto.stock)) {
                avisar("Stock insuficiente de " + l.producto.nombre + ".", "error");
                return;
            }
        }

        const pago = await pedirPago(t.total, { extras: true });

        if (!pago) return;

        const venta = this.registrarVenta(t, pago);

        if (!venta) return;

        this.mostrarCarritoMovil(false);
        this.pintarCarrito();
        this.pintarResultados();

        this.mostrarExito(venta);
    },


    registrarVenta(t, pago) {

        const caja = Datos.cajaActual();
        const usuario = Sesion.usuario();
        const productos = Datos.productos();

        for (const l of t.lineas) {
            if (!descontarStock(productos, l.producto.id, l.item.cantidad)) {
                avisar("Stock insuficiente de " + l.producto.nombre + ".", "error");
                return null;
            }
        }

        const venta = {
            id: nuevoId(),
            numero: Datos.siguienteNumero("venta"),
            fecha: new Date().toISOString(),
            items: t.lineas.map(l => ({
                productoId: l.producto.id,
                nombre: l.producto.nombre,
                categoria: l.producto.categoria || "",
                cantidad: l.item.cantidad,
                precio: l.precio,
                subtotal: l.subtotal,
                costo: Math.round((Number(l.producto.costo) || 0) * l.item.cantidad)
            })),
            subtotal: t.subtotal,
            descuento: t.descuento,
            iva: t.iva || 0,
            total: t.total,
            metodo: pago.metodo,
            pagos: pago.pagos || null,
            recibido: pago.recibido,
            vuelto: pago.vuelto,
            usuarioId: usuario.id,
            usuarioNombre: usuario.nombre,
            cajaId: caja.id,
            estado: "valida"
        };

        if (pago.observacion) venta.observacion = pago.observacion;

        if (pago.reserva) {
            venta.reserva = pago.reserva;
            venta.clienteNombre = pago.reserva.cliente;
            if (pago.reserva.telefono) venta.clienteTelefono = pago.reserva.telefono;

            // reserva con abono: se guarda como primer abono; el resto se paga después
            if (pago.abono) {
                venta.abonos = [nuevoAbono(pago, caja, usuario)];
                venta.metodo = "abonos";
                venta.pagos = null;
            }
        }

        const ventas = Datos.ventas();
        ventas.unshift(venta);

        if (!Datos.guardarVentas(ventas)) return null;

        Datos.guardarProductos(productos);

        this.guardarCarrito({ items: [], descuento: { valor: 0, tipo: "monto" } });

        return venta;
    },


    mostrarExito(venta) {

        if (Datos.config().imprimirAuto) Impresion.boleta(venta);

        abrirModal({
            titulo: "Venta registrada",
            clase: "angosto",
            html: `
                <div class="venta-lista-exito">
                    <div class="circulo">${icono("check")}</div>
                    <div class="texto-2">Venta N° ${String(venta.numero).padStart(6, "0")}</div>
                    <div style="font-size:28px;font-weight:800;margin:4px 0">${dinero(venta.total)}</div>
                    <div class="texto-2">${Array.isArray(venta.abonos) ? "Abono " + esc(dinero(venta.abonos[0].monto)) + " · " + esc(textoPartes(partesAbono(venta.abonos[0]))) : esc(textoPago(venta))}</div>
                    ${notasVentaHTML(venta)}
                    ${venta.metodo === "efectivo" || venta.vuelto > 0 ? `<div class="vuelto" style="margin-top:16px;font-size:22px"><span>Vuelto</span><span>${dinero(venta.vuelto)}</span></div>` : ""}
                </div>
            `,
            alCerrar: () => {
                const buscador = $("#vBuscar");
                if (buscador && !esCelular()) buscador.focus();
            },
            botones: [
                { texto: "Compartir", icono: "compartir", accion: () => compartirVenta(venta) },
                { texto: "Imprimir", icono: "impresora", accion: () => Impresion.boleta(venta) },
                { texto: "Nueva venta", clase: "btn-primario" }
            ]
        });
    }
};


// Un abono a partir de lo que devolvió pedirPago
function nuevoAbono(pago, caja, usuario) {
    return {
        id: nuevoId(),
        fecha: new Date().toISOString(),
        monto: pago.monto,
        metodo: pago.metodo,
        pagos: pago.pagos || null,
        recibido: pago.recibido,
        vuelto: pago.vuelto,
        cajaId: caja.id,
        usuarioId: usuario.id,
        usuarioNombre: usuario.nombre
    };
}


// ==========================================
// COBRO (se usa también en otras pantallas)
// ==========================================

// opciones.extras: observaciones y reserva, con abono opcional (al vender)
// opciones.abonar: cobrar un abono de una reserva; "total" es el saldo pendiente
//                  y se puede pagar todo o una parte
function pedirPago(total, opciones = {}) {

    return new Promise(resolver => {

        let respuesta = null;
        let metodo = "efectivo";
        let monto = total;          // lo que se cobra ahora (menos que el total si es abono)

        const opcionesMetodo = sel => Object.entries(METODOS_PAGO).filter(([k]) => k !== "mixto").map(([k, m]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${m.texto}</option>`).join("");

        const bloqueAbono = (visible, texto) => `
            <div id="pgAbonoBloque" class="${visible ? "" : "oculto"}" style="margin-top:10px">
                <div class="campo">
                    <label for="pgAbono">${texto}</label>
                    <input id="pgAbono" type="text" inputmode="numeric" placeholder="0" value="${opciones.abonar ? numero(total) : ""}" style="height:46px;font-size:20px;font-weight:700;text-align:right">
                </div>
                <div class="montos-rapidos" style="margin-top:6px" id="pgAbonoRapidos"></div>
                <div class="chico texto-2" id="pgAbonoInfo" style="margin-top:6px"></div>
            </div>`;

        abrirModal({
            titulo: opciones.abonar ? "Abonar a la reserva" : "Cobrar",
            html: `
                <div class="total-cobro">
                    <div class="texto-2" id="pgEtiquetaTotal">${opciones.abonar ? "Saldo pendiente" : "Total a pagar"}</div>
                    <div class="monto">${dinero(total)}</div>
                    <div class="chico texto-2 oculto" id="pgCobraAhora" style="margin-top:4px"></div>
                </div>
                ${opciones.abonar ? bloqueAbono(true, "Monto que abona ahora") : ""}
                ${opciones.extras ? `
                    <label class="check" style="margin-top:6px"><input type="checkbox" id="pgEsReserva"> <span><strong>Es una reserva:</strong> el cliente retira otro día</span></label>
                    <div id="pgReserva" class="oculto" style="margin-top:10px;padding:12px;border-radius:var(--radio);background:var(--azul-claro)">
                        <div class="rejilla" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
                            <div class="campo"><label for="pgCliente">Nombre del cliente</label><input id="pgCliente" maxlength="80" autocomplete="off" placeholder="Quién retira"></div>
                            <div class="campo"><label for="pgTelefono">Teléfono <span class="texto-3">(opcional)</span></label><input id="pgTelefono" type="tel" inputmode="tel" maxlength="20" placeholder="+56 9 ..."></div>
                            <div class="campo"><label for="pgFechaRet">Día de retiro</label><input id="pgFechaRet" type="date" min="${hoyISO()}" value="${sumarDias(hoyISO(), 1)}"></div>
                            <div class="campo"><label for="pgHoraRet">Hora de retiro</label><input id="pgHoraRet" type="time" value="12:00"></div>
                        </div>
                        <div class="campo" style="margin-top:10px">
                            <label>¿Cuánto paga ahora?</label>
                            <div class="metodos-pago" id="pgTipoPago" style="grid-template-columns:1fr 1fr">
                                <button type="button" class="metodo activo" data-tipo="completo">${icono("check")} Todo</button>
                                <button type="button" class="metodo" data-tipo="abono">${icono("dinero")} Abono (una parte)</button>
                            </div>
                        </div>
                        ${bloqueAbono(false, "Monto del abono")}
                        <p class="chico texto-2" style="margin:8px 0 0">El producto se descuenta del stock ahora y queda en <strong>Reservas</strong> hasta que se entregue.</p>
                    </div>` : ""}
                <div class="metodos-pago" id="pgMetodos" style="margin-top:14px">
                    ${Object.entries(METODOS_PAGO).map(([k, m]) => `<button type="button" class="metodo ${k === metodo ? "activo" : ""}" data-metodo="${k}">${icono(m.icono)} ${m.texto}</button>`).join("")}
                </div>
                <div id="pgEfectivo" style="margin-top:16px">
                    <div class="campo">
                        <label for="pgRecibido">Monto recibido</label>
                        <input id="pgRecibido" type="text" inputmode="numeric" placeholder="${numero(total)}" style="height:46px;font-size:20px;font-weight:700;text-align:right">
                    </div>
                    <div class="montos-rapidos" style="margin-top:8px" id="pgRapidos"></div>
                    <div class="vuelto" id="pgVuelto" style="margin-top:12px"><span>Vuelto</span><span id="pgVueltoMonto">$0</span></div>
                </div>
                <div id="pgDividido" class="oculto" style="margin-top:16px">
                    <div class="rejilla" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:end">
                        <div class="campo"><label for="pgM1">Primera forma</label><select id="pgM1">${opcionesMetodo("efectivo")}</select></div>
                        <div class="campo"><label for="pgMonto1">Monto</label><input id="pgMonto1" type="text" inputmode="numeric" placeholder="0" style="height:46px;font-size:20px;font-weight:700;text-align:right"></div>
                        <div class="campo"><label for="pgM2">Segunda forma</label><select id="pgM2">${opcionesMetodo("debito")}</select></div>
                        <div class="campo"><label>Resto</label><div id="pgMonto2" style="height:46px;font-size:20px;font-weight:700;text-align:right;padding:9px 12px;border-radius:var(--radio);background:var(--azul-claro);color:var(--azul-oscuro)">${dinero(total)}</div></div>
                    </div>
                    <div class="montos-rapidos" style="margin-top:8px"><button class="btn btn-chico" type="button" id="pgMitad">Mitad y mitad</button></div>
                    <div id="pgEfDividido" class="campo" style="margin-top:10px">
                        <label for="pgRecibidoD">Efectivo recibido (para calcular el vuelto)</label>
                        <input id="pgRecibidoD" type="text" inputmode="numeric" placeholder="Igual a la parte en efectivo" style="height:46px;font-size:18px;text-align:right">
                    </div>
                    <div class="vuelto" id="pgVueltoD" style="margin-top:10px"><span>Vuelto</span><span id="pgVueltoDMonto">$0</span></div>
                </div>
                ${opciones.extras ? `
                <div class="campo" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--borde)">
                    <label for="pgObs">Observaciones <span class="texto-3">(opcional)</span></label>
                    <textarea id="pgObs" rows="2" maxlength="300" placeholder="Ej: cambiar cordones, envolver para regalo"></textarea>
                </div>` : ""}
                <div id="pgError" class="mensaje-error oculto" style="margin-top:12px"></div>
            `,
            alAbrir(raiz) {

                const recibido = $("#pgRecibido", raiz);
                let tipo = "completo";      // al vender una reserva: "completo" o "abono"

                const enAbono = () => opciones.abonar || (opciones.extras && $("#pgEsReserva", raiz).checked && tipo === "abono");

                const actualizar = () => {
                    const caja = $("#pgVuelto", raiz);
                    if (!recibido.value.trim()) {
                        caja.classList.remove("falta");
                        caja.firstElementChild.textContent = "Vuelto";
                        $("#pgVueltoMonto", raiz).textContent = "$0";
                        return;
                    }
                    const vuelto = aEntero(recibido.value) - monto;
                    caja.classList.toggle("falta", vuelto < 0);
                    caja.firstElementChild.textContent = vuelto < 0 ? "Falta" : "Vuelto";
                    $("#pgVueltoMonto", raiz).textContent = dinero(Math.abs(vuelto));
                };

                // 2 formas de pago: el segundo monto es lo que falta
                const dividido = () => {
                    const m1 = Math.min(monto, aEntero($("#pgMonto1", raiz).value));
                    $("#pgMonto2", raiz).textContent = dinero(monto - m1);
                    const efectivo = ($("#pgM1", raiz).value === "efectivo" ? m1 : 0) + ($("#pgM2", raiz).value === "efectivo" ? monto - m1 : 0);
                    $("#pgEfDividido", raiz).classList.toggle("oculto", efectivo <= 0);
                    const r = $("#pgRecibidoD", raiz).value.trim() ? aEntero($("#pgRecibidoD", raiz).value) : efectivo;
                    const v = r - efectivo, caja = $("#pgVueltoD", raiz);
                    caja.classList.toggle("oculto", efectivo <= 0);
                    caja.classList.toggle("falta", v < 0);
                    caja.firstElementChild.textContent = v < 0 ? "Falta" : "Vuelto";
                    $("#pgVueltoDMonto", raiz).textContent = dinero(Math.abs(v));
                };

                // lo que se cobra ahora: el total, o el abono escrito
                const fijarMonto = () => {
                    if (enAbono()) {
                        const a = aEntero($("#pgAbono", raiz).value);
                        monto = a > 0 ? Math.min(a, total) : 0;
                        const queda = total - monto;
                        $("#pgAbonoInfo", raiz).innerHTML = monto
                            ? (queda > 0 ? `Queda <strong>pago incompleto</strong>: falta ${dinero(queda)}.` : "<strong>Con este abono queda pago completo.</strong>")
                            : "Escriba cuánto abona el cliente.";
                    } else {
                        monto = total;
                    }
                    $("#pgError", raiz).classList.add("oculto");
                    const aviso = $("#pgCobraAhora", raiz);
                    aviso.classList.toggle("oculto", monto === total);
                    aviso.innerHTML = `Se cobra ahora: <strong>${dinero(monto)}</strong>`;
                    const sugeridos = [1000, 2000, 5000, 10000, 20000]
                        .map(paso => Math.ceil(monto / paso) * paso)
                        .filter((v, i, l) => v > monto && l.indexOf(v) === i)
                        .slice(0, 3);
                    $("#pgRapidos", raiz).innerHTML = `<button class="btn btn-chico" type="button" data-monto="${monto}">Exacto</button>` +
                        sugeridos.map(v => `<button class="btn btn-chico" type="button" data-monto="${v}">${dinero(v)}</button>`).join("");
                    recibido.placeholder = numero(monto);
                    actualizar();
                    dividido();
                };

                recibido.addEventListener("input", () => {
                    recibido.value = recibido.value.trim() ? numero(aEntero(recibido.value)) : "";
                    actualizar();
                });

                $("#pgRapidos", raiz).addEventListener("click", evento => {
                    const b = evento.target.closest("[data-monto]");
                    if (!b) return;
                    recibido.value = numero(Number(b.dataset.monto));
                    actualizar();
                });

                $("#pgMetodos", raiz).addEventListener("click", evento => {
                    const boton = evento.target.closest("[data-metodo]");
                    if (!boton) return;
                    metodo = boton.dataset.metodo;
                    $$("#pgMetodos .metodo", raiz).forEach(b => b.classList.toggle("activo", b === boton));
                    $("#pgEfectivo", raiz).classList.toggle("oculto", metodo !== "efectivo");
                    $("#pgDividido", raiz).classList.toggle("oculto", metodo !== "mixto");
                    $("#pgError", raiz).classList.add("oculto");
                    if (metodo === "mixto") setTimeout(() => $("#pgMonto1", raiz).focus(), 30);
                });

                ["#pgMonto1", "#pgRecibidoD"].forEach(s => $(s, raiz).addEventListener("input", e => { e.target.value = e.target.value.trim() ? numero(aEntero(e.target.value)) : ""; dividido(); }));
                ["#pgM1", "#pgM2"].forEach(s => $(s, raiz).addEventListener("change", dividido));
                $("#pgMitad", raiz).addEventListener("click", () => { $("#pgMonto1", raiz).value = numero(Math.ceil(monto / 2)); dividido(); });

                const abono = $("#pgAbono", raiz);
                if (abono) {
                    abono.addEventListener("input", () => { abono.value = abono.value.trim() ? numero(aEntero(abono.value)) : ""; fijarMonto(); });
                    // atajos: montos redondos menores que el total
                    const atajos = [5000, 10000, 20000, 30000, 50000].filter(v => v < total).slice(0, 4);
                    $("#pgAbonoRapidos", raiz).innerHTML =
                        atajos.map(v => `<button class="btn btn-chico" type="button" data-abono="${v}">${dinero(v)}</button>`).join("") +
                        (opciones.abonar ? `<button class="btn btn-chico" type="button" data-abono="${total}">Todo el saldo</button>` : `<button class="btn btn-chico" type="button" data-abono="${Math.ceil(total / 2)}">La mitad</button>`);
                    $("#pgAbonoRapidos", raiz).addEventListener("click", e => {
                        const b = e.target.closest("[data-abono]");
                        if (!b) return;
                        abono.value = numero(Number(b.dataset.abono));
                        fijarMonto();
                    });
                }

                if (opciones.extras) {
                    $("#pgEsReserva", raiz).addEventListener("change", e => {
                        $("#pgReserva", raiz).classList.toggle("oculto", !e.target.checked);
                        $("#pgError", raiz).classList.add("oculto");
                        fijarMonto();
                        if (e.target.checked) setTimeout(() => $("#pgCliente", raiz).focus(), 30);
                    });
                    $("#pgTipoPago", raiz).addEventListener("click", e => {
                        const b = e.target.closest("[data-tipo]");
                        if (!b) return;
                        tipo = b.dataset.tipo;
                        $$("#pgTipoPago .metodo", raiz).forEach(x => x.classList.toggle("activo", x === b));
                        $("#pgAbonoBloque", raiz).classList.toggle("oculto", tipo !== "abono");
                        fijarMonto();
                        if (tipo === "abono") setTimeout(() => abono.focus(), 30);
                    });
                }

                fijarMonto();

                raiz.addEventListener("keydown", evento => {
                    if (evento.key === "Enter" && evento.target.tagName !== "TEXTAREA") {
                        evento.preventDefault();
                        $("#pgConfirmar", raiz).click();
                    }
                });

                raiz.enAbono = enAbono;
            },
            botones: [
                { texto: "Cancelar" },
                {
                    texto: opciones.abonar ? "Registrar abono" : "Confirmar venta",
                    id: "pgConfirmar",
                    clase: "btn-exito",
                    icono: "check",
                    accion: (cerrar, raiz) => {

                        const error = $("#pgError", raiz);
                        const fallo = texto => { error.textContent = texto; error.classList.remove("oculto"); };
                        const esAbono = raiz.enAbono();

                        if (esAbono) {
                            if (monto <= 0) { fallo(opciones.abonar ? "Escriba cuánto abona el cliente." : "Escriba el monto del abono."); $("#pgAbono", raiz).focus(); return; }
                            if (!opciones.abonar && monto >= total) { fallo("El abono es igual al total: elija \"Todo\" en vez de abono."); return; }
                        }

                        // observaciones y reserva
                        const extras = {};
                        if (opciones.extras) {
                            const observacion = $("#pgObs", raiz).value.trim();
                            if (observacion) extras.observacion = observacion;
                            if ($("#pgEsReserva", raiz).checked) {
                                const cliente = $("#pgCliente", raiz).value.trim();
                                const fecha = $("#pgFechaRet", raiz).value;
                                const horaRet = $("#pgHoraRet", raiz).value;
                                if (!cliente) { fallo("Escriba el nombre del cliente que retira."); $("#pgCliente", raiz).focus(); return; }
                                if (!fecha) { fallo("Elija el día de retiro."); return; }
                                if (fecha < hoyISO()) { fallo("El día de retiro no puede ser anterior a hoy."); return; }
                                if (!horaRet) { fallo("Elija la hora de retiro."); return; }
                                extras.reserva = { cliente, telefono: $("#pgTelefono", raiz).value.trim(), fecha, hora: horaRet, estado: "pendiente" };
                            }
                        }
                        if (esAbono) extras.abono = monto;

                        if (metodo === "mixto") {
                            const m1 = aEntero($("#pgMonto1", raiz).value), m2 = monto - m1;
                            const f1 = $("#pgM1", raiz).value, f2 = $("#pgM2", raiz).value;
                            if (m1 <= 0 || m2 <= 0) { fallo("Escriba cuánto se paga con la primera forma (menos que el monto a cobrar)."); return; }
                            if (f1 === f2) { fallo("Elija dos formas de pago distintas."); return; }
                            const pagos = [{ metodo: f1, monto: m1 }, { metodo: f2, monto: m2 }];
                            const efectivo = pagos.filter(p => p.metodo === "efectivo").reduce((s, p) => s + p.monto, 0);
                            const texto = $("#pgRecibidoD", raiz).value.trim();
                            const recibidoEf = efectivo > 0 && texto ? aEntero(texto) : efectivo;
                            if (recibidoEf < efectivo) { fallo("El efectivo recibido es menor que la parte en efectivo."); return; }
                            respuesta = { metodo: "mixto", pagos, recibido: recibidoEf, vuelto: recibidoEf - efectivo, monto, ...extras };
                            cerrar();
                            return;
                        }

                        let recibido = monto;

                        if (metodo === "efectivo") {
                            const texto = $("#pgRecibido", raiz).value.trim();
                            recibido = texto ? aEntero(texto) : monto;
                            if (recibido < monto) { fallo("El monto recibido es menor que lo que se cobra."); return; }
                        }

                        respuesta = { metodo, recibido, vuelto: metodo === "efectivo" ? recibido - monto : 0, monto, ...extras };
                        cerrar();
                    }
                }
            ],
            alCerrar: () => resolver(respuesta)
        });
    });
}



Modulos.vender = {
    titulo: "Vender",
    icono: "carro",
    roles: ["admin", "vendedor"],
    render: vista => Vender.render(vista)
};
