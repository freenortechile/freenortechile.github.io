// ==========================================
// SPORTPOS — DATOS DE LA TIENDA
// Productos, ventas, caja y movimientos
// ==========================================

"use strict";

const CATEGORIAS_BASE = [
    "Zapatillas running", "Zapatillas urbanas", "Zapatillas de fútbol", "Zapatillas de básquetbol", "Zapatillas niños",
    "Poleras", "Polerones", "Pantalones y calzas", "Shorts", "Camisetas de fútbol", "Chaquetas",
    "Ropa niños", "Poleras niños", "Polerones niños", "Pantalones niños", "Buzos y conjuntos niños",
    "Ropa bebé", "Zapatillas bebé",
    "Calcetines", "Mochilas y bolsos", "Accesorios", "Varios"
];

const UNIDADES = ["par", "unidad"];

const GENEROS = ["Hombre", "Mujer", "Unisex", "Niño", "Niña"];

// Grupos de tallas para agregar con un toque (siempre se puede escribir otra talla a mano)
const GRUPOS_TALLAS = [
    { id: "calzado",   texto: "Calzado adulto", unidad: "par",    tallas: ["35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"] },
    { id: "calzadoN",  texto: "Calzado niños",  unidad: "par",    tallas: ["22", "23", "24", "25", "26", "27", "28", "29", "30", "31", "32", "33", "34", "35"] },
    { id: "calzadoB",  texto: "Calzado bebé",   unidad: "par",    tallas: ["16", "17", "18", "19", "20", "21"] },
    { id: "ropa",      texto: "Ropa adulto",    unidad: "unidad", tallas: ["XS", "S", "M", "L", "XL", "XXL", "3XL"] },
    { id: "ropaN",     texto: "Ropa niños",     unidad: "unidad", tallas: ["2", "4", "6", "8", "10", "12", "14", "16"] },
    { id: "ropaB",     texto: "Ropa bebé",      unidad: "unidad", tallas: ["0-3 m", "3-6 m", "6-9 m", "9-12 m", "12-18 m", "18-24 m"] }
];

const DIAS_CAMBIO = Infinity;   // cambios y devoluciones sin plazo (pedido de la tienda)
const MESES_GARANTIA = 6;

const METODOS_PAGO = {
    efectivo:      { texto: "Efectivo",      icono: "dinero" },
    debito:        { texto: "Débito",        icono: "tarjeta" },
    credito:       { texto: "Crédito",       icono: "tarjeta" },
    transferencia: { texto: "Transferencia", icono: "transferencia" },
    mixto:         { texto: "2 formas de pago", icono: "dinero" }
};

// Partes del pago de una venta. Las ventas con 2 formas de pago guardan "pagos";
// las demás se leen como un solo pago por el total.
function pagosDe(v) {
    if (v && Array.isArray(v.abonos)) {
        // reserva pagada en partes: lo abonado hasta ahora, sumado por forma de pago
        const suma = {};
        v.abonos.forEach(a => partesAbono(a).forEach(p => { suma[p.metodo] = (suma[p.metodo] || 0) + p.monto; }));
        return Object.entries(suma).map(([metodo, monto]) => ({ metodo, monto }));
    }
    return v && Array.isArray(v.pagos) && v.pagos.length ? v.pagos : [{ metodo: v.metodo, monto: v.total }];
}

// ==========================================
// ABONOS (reserva pagada en partes)
// venta.abonos = [{ id, fecha, monto, metodo, pagos, recibido, vuelto, cajaId, usuarioId, usuarioNombre }]
// Sin "abonos", la venta se pagó completa al vender.
// ==========================================

function partesAbono(a) {
    return Array.isArray(a.pagos) && a.pagos.length ? a.pagos : [{ metodo: a.metodo, monto: a.monto }];
}

function pagadoDe(v) {
    return Array.isArray(v.abonos) ? v.abonos.reduce((s, a) => s + (Number(a.monto) || 0), 0) : v.total;
}

function saldoDe(v) {
    return Math.max(0, Math.round(v.total - pagadoDe(v)));
}

// "Efectivo $10.000 + Débito $15.000" (o "Abono $10.000 · Efectivo")
function textoPartes(partes) {
    return partes.map(p => ((METODOS_PAGO[p.metodo] || {}).texto || p.metodo) + (partes.length > 1 ? " " + dinero(p.monto) : "")).join(" + ");
}

// "Efectivo $10.000 + Débito $15.000" (o solo "Débito")
function textoPago(v) {
    if (v && Array.isArray(v.abonos)) {
        return pagosDe(v).map(p => ((METODOS_PAGO[p.metodo] || {}).texto || p.metodo) + " " + dinero(p.monto)).join(" + ") + (saldoDe(v) ? " · falta " + dinero(saldoDe(v)) : "");
    }
    const partes = pagosDe(v);
    return partes.map(p => ((METODOS_PAGO[p.metodo] || {}).texto || p.metodo) + (partes.length > 1 ? " " + dinero(p.monto) : "")).join(" + ");
}

// ==========================================
// RESERVAS: venta ya pagada que el cliente retira otro día.
// El stock se descuenta al vender; la reserva guarda cuándo retira.
// venta.reserva = { cliente, telefono, fecha "AAAA-MM-DD", hora "HH:MM", estado "pendiente"|"entregada"|"anulada" }
// ==========================================

function esReservaPendiente(v) {
    return Boolean(v && v.reserva && v.estado !== "anulada" && v.reserva.estado === "pendiente");
}

function reservasPendientes() {
    return Datos.ventas().filter(esReservaPendiente)
        .sort((a, b) => (a.reserva.fecha + " " + a.reserva.hora).localeCompare(b.reserva.fecha + " " + b.reserva.hora));
}

// unidades apartadas por producto { productoId: cantidad }
function unidadesReservadas() {
    const mapa = {};
    reservasPendientes().forEach(v => v.items.forEach(i => { mapa[i.productoId] = (mapa[i.productoId] || 0) + (Number(i.cantidad) || 0); }));
    return mapa;
}

const DIAS_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

// "sáb 20-12-2026 a las 17:00"
function textoRetiro(r) {
    if (!r || !r.fecha) return "";
    return DIAS_SEMANA[fechaDesdeISO(r.fecha).getDay()] + " " + fechaCorta(r.fecha) + (r.hora ? " a las " + r.hora : "");
}

// "hoy" | "atrasada" | "proxima"
function plazoReserva(r) {
    const hoy = hoyISO();
    if (r.fecha < hoy) return "atrasada";
    if (r.fecha === hoy) return "hoy";
    return "proxima";
}

// Recuadro con la reserva y las observaciones de una venta (pantallas)
function notasVentaHTML(v) {
    if (!v || (!v.reserva && !v.observacion)) return "";
    const r = v.reserva;
    const estado = r ? (v.estado === "anulada" || r.estado === "anulada" ? '<span class="badge b-peligro">Reserva anulada</span>'
        : r.estado === "entregada" ? '<span class="badge b-ok">Entregada</span>'
        : plazoReserva(r) === "atrasada" ? '<span class="badge b-peligro">Atrasada</span>'
        : plazoReserva(r) === "hoy" ? '<span class="badge b-aviso">Retira hoy</span>' : '<span class="badge b-azul">Por retirar</span>') : "";
    return `
        <div class="notas-venta" style="text-align:left;margin:12px 0 0;padding:10px 12px;border-radius:var(--radio);background:var(--amarillo-fondo);border:1px solid #f5dca6;font-size:14px;line-height:1.45">
            ${r ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><strong>Reserva</strong>${estado}</div>
                <div>Retira: <strong>${esc(textoRetiro(r))}</strong></div>
                <div>Cliente: ${esc(r.cliente)}${r.telefono ? " · " + esc(r.telefono) : ""}</div>
                ${Array.isArray(v.abonos) ? `<div style="margin-top:4px">${saldoDe(v) ? `<span class="badge b-peligro">Pago incompleto</span> Pagado ${dinero(pagadoDe(v))} de ${dinero(v.total)} · <strong>falta ${dinero(saldoDe(v))}</strong>` : '<span class="badge b-ok">Pago completo</span>'}</div>
                    <div class="chico texto-2" style="margin-top:2px">${v.abonos.map((a, i) => `Abono ${i + 1}: ${dinero(a.monto)} · ${esc(textoPartes(partesAbono(a)))} · ${fechaHora(a.fecha)}`).join("<br>")}</div>` : ""}
                ${r.estado === "entregada" && r.entregadaEn ? `<div class="chico texto-2">Entregada el ${fechaHora(r.entregadaEn)} por ${esc(r.entregadaPor || "")}</div>` : ""}` : ""}
            ${v.observacion ? `<div style="${r ? "margin-top:6px" : ""}"><strong>Observaciones:</strong> ${esc(v.observacion)}</div>` : ""}
        </div>`;
}

// Texto plano (boleta, compartir)
function notasVentaTexto(v) {
    const lineas = [];
    if (v.reserva && v.reserva.estado !== "anulada") {
        lineas.push("RESERVA - Retira: " + textoRetiro(v.reserva));
        lineas.push("Cliente: " + v.reserva.cliente + (v.reserva.telefono ? " · " + v.reserva.telefono : ""));
        if (Array.isArray(v.abonos)) {
            v.abonos.forEach((a, i) => lineas.push("Abono " + (i + 1) + ": " + dinero(a.monto) + " (" + textoPartes(partesAbono(a)) + ") " + fechaCorta(a.fecha)));
            lineas.push(saldoDe(v) ? "PAGO INCOMPLETO - Falta: " + dinero(saldoDe(v)) : "PAGO COMPLETO");
        }
        if (v.reserva.estado === "entregada") lineas.push("Entregada el " + fechaHora(v.reserva.entregadaEn));
    }
    if (v.observacion) lineas.push("Obs.: " + v.observacion);
    return lineas;
}

const ROLES = {
    admin:    "Administrador",
    vendedor: "Vendedor"
};

// Cada archivo de js/modulos agrega aquí su pantalla
const Modulos = {};


// ==========================================
// LECTURA Y GUARDADO
// ==========================================

const Datos = {

    config: () => DB.leer("config", {}),
    guardarConfig: valor => DB.guardar("config", valor),

    usuarios: () => DB.leer("usuarios", []),
    // sin los usuarios borrados (el registro se guarda marcado para que el borrado llegue a todos los equipos)
    usuariosVigentes: () => DB.leer("usuarios", []).filter(u => u && !u.borrado),
    guardarUsuarios: valor => DB.guardar("usuarios", valor),

    // Los productos borrados se guardan marcados (borrado: true) para que el borrado llegue por la
    // nube a todos los equipos y las ventas antiguas sigan mostrando el producto. No se muestran.
    productos: () => DB.leer("productos", []).filter(p => p && !p.borrado),
    todosLosProductos: () => DB.leer("productos", []),
    guardarProductos: valor => {
        const ids = new Set((valor || []).map(p => p && p.id));
        const borrados = DB.leer("productos", []).filter(p => p && p.borrado && !ids.has(p.id));
        return DB.guardar("productos", (valor || []).concat(borrados));
    },

    ventas: () => DB.leer("ventas", []),
    guardarVentas: valor => DB.guardar("ventas", valor),

    movimientos: () => DB.leer("movimientos", []),
    guardarMovimientos: valor => DB.guardar("movimientos", valor),

    cajaActual: () => DB.leer("caja", null),
    guardarCaja: valor => valor ? DB.guardar("caja", valor) : DB.borrar("caja"),

    posventa: () => DB.leer("posventa", []),
    guardarPosventa: valor => DB.guardar("posventa", valor),

    cierres: () => DB.leer("cierres", []),
    guardarCierres: valor => DB.guardar("cierres", valor),


    producto(id) {
        return this.productos().find(p => p.id === id) || null;
    },


    categorias() {
        return Array.from(new Set(CATEGORIAS_BASE.concat(this.productos().map(p => p.categoria).filter(Boolean)))).sort();
    },


    siguienteNumero(tipo) {

        const contadores = DB.leer("contadores", {});

        contadores[tipo] = (contadores[tipo] || 0) + 1;

        DB.guardar("contadores", contadores);

        return contadores[tipo];
    },


    registrarMovimiento(movimiento) {

        const lista = this.movimientos();

        lista.unshift(Object.assign({ id: nuevoId(), fecha: new Date().toISOString(), usuario: Sesion.nombre() }, movimiento));

        this.guardarMovimientos(lista.slice(0, 5000));
    }
};


// ==========================================
// PRODUCTOS Y STOCK
// ==========================================

function nombreCompleto(producto) {
    return producto ? producto.nombre : "";
}


// Ubicación en bodega: "a 1", "a-1 " → "A-1"
function normalizarUbicacion(texto) {
    return String(texto || "").trim().toUpperCase().replace(/\s*-\s*/g, "-").replace(/\s+/g, "-");
}

// Ubicaciones ya usadas (para sugerirlas al escribir)
function ubicacionesUsadas() {
    return Array.from(new Set(Datos.productos().map(p => p.ubicacion).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
}

// Insignia con la ubicación (o nada)
function insigniaUbicacion(p) {
    return p && p.ubicacion ? `<span class="badge" title="Ubicación en bodega" style="font-weight:700">📍 ${esc(p.ubicacion)}</span>` : "";
}


// Nombre que se ve en la venta: "Nike Pegasus 40 · Negro · Talla 42"
function nombreVariante(p) {
    const modelo = [p.marca, p.modelo].filter(Boolean).join(" ").trim();
    return [modelo || p.base || "", p.color, p.talla ? "Talla " + p.talla : ""].filter(Boolean).join(" · ");
}


// Los servicios o productos "sin control" no descuentan stock
function controlaStock(producto) {
    return producto.controlaStock !== false;
}


function stockBajo(producto) {
    return controlaStock(producto) && aEntero(producto.stockMinimo) > 0 && Number(producto.stock) < aEntero(producto.stockMinimo);
}


function textoStock(producto) {

    if (!controlaStock(producto)) {
        return "Sin control de stock";
    }

    const n = Math.round(Number(producto.stock) * 100) / 100;
    const unidad = producto.unidad === "par" ? (n === 1 ? " par" : " pares") : producto.unidad && producto.unidad !== "unidad" ? " " + producto.unidad + (n === 1 ? "" : "s") : "";

    return n <= 0 ? "Sin stock" : formatoNumero.format(n) + (unidad || (n === 1 ? " unidad" : " unidades"));
}


function descontarStock(productos, productoId, cantidad) {

    const p = productos.find(x => x.id === productoId);

    if (!p || !controlaStock(p)) return true;

    if (Number(p.stock) < cantidad) return false;

    p.stock = Math.round((Number(p.stock) - cantidad) * 1000) / 1000;

    return true;
}


function devolverStock(productos, productoId, cantidad) {

    const p = productos.find(x => x.id === productoId);

    if (p && controlaStock(p)) {
        p.stock = Math.round((Number(p.stock) + cantidad) * 1000) / 1000;
    }
}


function detalleProducto(p) {
    return [p.categoria, p.marca].filter(Boolean).join(" · ");
}


function insigniaCategoria(p) {
    return p.categoria ? `<span class="badge b-azul">${esc(p.categoria)}</span>` : "";
}


// ==========================================
// SESIÓN
// ==========================================

const Sesion = {

    usuario() {

        const sesion = DB.leer("sesion", null);

        if (!sesion) return null;

        const usuario = Datos.usuarios().find(u => u.id === sesion.usuarioId);

        return usuario && usuario.activo && !usuario.borrado ? usuario : null;
    },

    iniciar(usuario) {
        DB.guardar("sesion", { usuarioId: usuario.id, desde: new Date().toISOString() });
    },

    cerrar() {
        DB.borrar("sesion");
    },

    esAdmin() {
        const u = this.usuario();
        return Boolean(u && u.rol === "admin");
    },

    nombre() {
        const u = this.usuario();
        return u ? u.nombre : "";
    }
};


// ==========================================
// CAJA
// ==========================================

function resumenCaja(caja) {

    const porMetodo = { efectivo: 0, debito: 0, credito: 0, transferencia: 0 };

    const todas = Datos.ventas();
    const ventas = todas.filter(v => v.cajaId === caja.id);
    const validas = ventas.filter(v => v.estado !== "anulada");

    // ventas pagadas completas al vender
    validas.filter(v => !Array.isArray(v.abonos)).forEach(v => pagosDe(v).forEach(p => { porMetodo[p.metodo] = (porMetodo[p.metodo] || 0) + p.monto; }));

    let totalVentas = validas.filter(v => !Array.isArray(v.abonos)).reduce((s, v) => s + v.total, 0);

    // abonos de reservas: cada abono cuenta en la caja donde se recibió
    let totalAbonosReserva = 0, cantidadAbonosReserva = 0;
    todas.filter(v => Array.isArray(v.abonos) && v.estado !== "anulada").forEach(v => v.abonos.filter(a => a.cajaId === caja.id).forEach(a => {
        partesAbono(a).forEach(p => { porMetodo[p.metodo] = (porMetodo[p.metodo] || 0) + p.monto; });
        totalAbonosReserva += Number(a.monto) || 0;
        cantidadAbonosReserva++;
    }));
    totalVentas += totalAbonosReserva;

    // Posventa: el dinero que se cobra o se devuelve en cambios, devoluciones y garantías
    let cobrosPosventa = 0;
    let devolucionesPosventa = 0;
    let cantidadPosventa = 0;

    Datos.posventa().filter(c => c.cajaId === caja.id && c.estado !== "anulado" && c.diferencia).forEach(c => {
        porMetodo[c.metodo || "efectivo"] = (porMetodo[c.metodo || "efectivo"] || 0) + c.diferencia;
        if (c.diferencia > 0) cobrosPosventa += c.diferencia; else devolucionesPosventa += -c.diferencia;
        cantidadPosventa++;
    });

    const movimientos = caja.movimientos || [];
    const ingresos = movimientos.filter(m => m.tipo === "ingreso").reduce((s, m) => s + m.monto, 0);
    const retiros = movimientos.filter(m => m.tipo === "retiro").reduce((s, m) => s + m.monto, 0);

    return {
        cantidadVentas: validas.length,
        cantidadAnuladas: ventas.length - validas.length,
        totalVentas,
        totalAbonosReserva,
        cantidadAbonosReserva,
        cantidadAbonos: cantidadPosventa,
        totalAbonos: cobrosPosventa,
        totalDevoluciones: devolucionesPosventa,
        totalCobrado: totalVentas + cobrosPosventa - devolucionesPosventa,
        porMetodo,
        ingresos,
        retiros,
        efectivoEsperado: (caja.fondoInicial || 0) + porMetodo.efectivo + ingresos - retiros
    };
}
