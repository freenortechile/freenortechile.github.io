// ==========================================
// VENTAFÁCIL — CÓDIGOS DE BARRAS
// Varios códigos por producto (principal + alternativos),
// código interno, aviso de código desconocido y etiquetas
// ==========================================

"use strict";

const Codigos = {

    limpiar(codigo) {
        return String(codigo ?? "").replace(/\s/g, "");
    },


    // Principal primero, sin repetidos
    de(p) {

        const lista = [p && p.codigoBarras].concat((p && p.codigosAlternativos) || [])
            .map(c => this.limpiar(c))
            .filter(Boolean);

        return Array.from(new Set(lista));
    },


    tiene(p, codigo) {

        const c = this.limpiar(codigo);

        return Boolean(c) && this.de(p).includes(c);
    },


    // Producto dueño de un código (cualquiera de sus códigos)
    buscar(codigo, exceptoId = null, productos = null) {

        const c = this.limpiar(codigo);

        if (!c) return null;

        return (productos || Datos.productos()).find(p => p.id !== exceptoId && this.tiene(p, c)) || null;
    },


    digitoEAN(base12) {

        const suma = String(base12).split("").reduce((s, d, i) => s + Number(d) * (i % 2 ? 3 : 1), 0);

        return String((10 - (suma % 10)) % 10);
    },


    esEAN13(codigo) {

        return /^\d{13}$/.test(codigo) && this.digitoEAN(codigo.slice(0, 12)) === codigo[12];
    },


    // Código interno propio (EAN-13 que empieza con 200), para lo que no trae código
    generar() {

        const productos = Datos.productos();

        for (let i = 0; i < 1000; i++) {

            const base = "200" + String(Datos.siguienteNumero("codigo")).padStart(9, "0").slice(-9);
            const codigo = base + this.digitoEAN(base);

            if (!this.buscar(codigo, null, productos)) return codigo;
        }

        return "";
    },


    // ==========================================
    // DIBUJO (SVG)
    // ==========================================

    PATRONES_128: [
        "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
        "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
        "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
        "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
        "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
        "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
        "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
        "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
        "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
        "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
        "114131", "311141", "411131", "211412", "211214", "211232", "2331112"
    ],


    // Texto → lista de valores Code 128 (con inicio, control y fin)
    valores128(texto) {

        const valores = [];

        if (/^\d{4,}$/.test(texto) && texto.length % 2 === 0) {

            valores.push(105);

            for (let i = 0; i < texto.length; i += 2) valores.push(Number(texto.slice(i, i + 2)));

        } else {

            valores.push(104);

            for (const letra of texto) {
                const n = letra.charCodeAt(0) - 32;
                valores.push(n >= 0 && n <= 94 ? n : 0);
            }
        }

        const control = valores.reduce((s, v, i) => s + (i === 0 ? v : v * i), 0) % 103;

        valores.push(control, 106);

        return valores;
    },


    // Lista de anchos (barra, espacio, barra…) en módulos
    anchos128(texto) {

        return this.valores128(texto).map(v => this.PATRONES_128[v]).join("").split("").map(Number);
    },


    L: ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"],
    G: ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"],
    PARIDAD: ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"],


    // Código EAN-13 → cadena de módulos "1010…" (1 = barra)
    modulosEAN13(codigo) {

        const d = codigo.split("").map(Number);
        const paridad = this.PARIDAD[d[0]];

        let m = "101";

        for (let i = 1; i <= 6; i++) m += (paridad[i - 1] === "L" ? this.L : this.G)[d[i]];

        m += "01010";

        for (let i = 7; i <= 12; i++) m += this.L[d[i]].split("").map(b => (b === "1" ? "0" : "1")).join("");

        return m + "101";
    },


    // SVG del código de barras (tamaño en CSS, ej. "100%" y "12mm")
    svg(codigo, ancho = "100%", alto = "12mm") {

        const c = this.limpiar(codigo);

        if (!c) return "";

        let barras = [];
        let total = 0;

        if (this.esEAN13(c)) {

            const m = this.modulosEAN13(c);

            for (let i = 0; i < m.length;) {
                let j = i;
                while (j < m.length && m[j] === m[i]) j++;
                if (m[i] === "1") barras.push([i, j - i]);
                i = j;
            }

            total = m.length;

        } else {

            let x = 0;

            this.anchos128(c).forEach((w, i) => {
                if (i % 2 === 0) barras.push([x, w]);
                x += w;
            });

            total = x;
        }

        const margen = 10;

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total + margen * 2} 40" preserveAspectRatio="none" style="width:${ancho};height:${alto};display:block" shape-rendering="crispEdges" role="img" aria-label="Código ${esc(c)}">` +
            `<rect width="100%" height="100%" fill="#fff"/>` +
            barras.map(([x, w]) => `<rect x="${x + margen}" y="0" width="${w}" height="40" fill="#000"/>`).join("") +
            `</svg>`;
    },


    // ==========================================
    // ETIQUETAS
    // lista: [{ producto, copias }]
    // ==========================================

    etiquetas(lista) {

        const celdas = [];

        lista.forEach(({ producto, copias }) => {

            const codigo = Codigos.de(producto)[0];

            if (!codigo) return;

            for (let i = 0; i < Math.max(1, copias || 1); i++) {

                celdas.push(`
                    <div class="et">
                        <div class="n">${esc(producto.nombre)}</div>
                        ${Codigos.svg(codigo, "100%", "11mm")}
                        <div class="c"><span>${esc(codigo)}</span><strong>${dinero(producto.precio)}</strong></div>
                    </div>`);
            }
        });

        if (!celdas.length) {
            avisar("Ninguno de los productos tiene código de barras.", "aviso");
            return;
        }

        imprimirHTML(`<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Etiquetas</title>
<style>
    @page { size: letter; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, sans-serif; color: #000; }
    .hoja { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2mm; }
    .et { border: 0.2mm dashed #bbb; padding: 2mm 3mm; height: 30mm; overflow: hidden; break-inside: avoid; }
    .n { font-size: 8.5pt; font-weight: 700; line-height: 1.15; max-height: 2.4em; overflow: hidden; margin-bottom: 1mm; }
    .c { display: flex; justify-content: space-between; align-items: baseline; font-size: 8pt; margin-top: 0.5mm; }
    .c strong { font-size: 11pt; }
</style></head><body><div class="hoja">${celdas.join("")}</div></body></html>`);
    },


    pedirEtiquetas(productos, titulo = "Imprimir etiquetas") {

        const conCodigo = productos.filter(p => this.de(p).length);

        if (!conCodigo.length) {
            avisar("Ninguno de los productos tiene código de barras. Use «Generar» para crear uno.", "aviso");
            return;
        }

        abrirModal({
            titulo,
            clase: "angosto",
            html: `
                <p style="margin-bottom:12px">Se imprimirá <strong>${plural(conCodigo.length, "producto", "productos")}</strong> con su código principal${conCodigo.length < productos.length ? ` (${productos.length - conCodigo.length} sin código se omiten)` : ""}.</p>
                <div class="campo">
                    <label for="etCopias">Etiquetas por producto</label>
                    <input id="etCopias" type="number" min="1" max="60" value="1">
                </div>
            `,
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Imprimir",
                    icono: "impresora",
                    clase: "btn-primario",
                    accion: (cerrar, raiz) => {
                        const copias = Math.min(60, Math.max(1, aEntero($("#etCopias", raiz).value) || 1));
                        cerrar();
                        this.etiquetas(conCodigo.slice(0, 300).map(producto => ({ producto, copias })));
                    }
                }
            ]
        });
    },


    // Pide un código (escribirlo, pistola lectora o cámara). alTerminar(codigo)
    pedirCodigo(titulo, mensaje, alTerminar) {

        abrirModal({
            titulo,
            clase: "angosto",
            html: `
                <p style="margin-bottom:12px">${mensaje}</p>
                <div class="con-boton">
                    <input id="pcCodigo" placeholder="Escanee o escriba el código" autocomplete="off">
                    <button type="button" class="btn btn-icono" id="pcEscanear" title="Escanear con la cámara" aria-label="Escanear con la cámara">${icono("codigo")}</button>
                </div>
                <div class="mensaje-error oculto" id="pcError" style="margin-top:10px"></div>
            `,
            alAbrir: (raiz, cerrar) => {

                const seguir = codigo => {

                    const c = Codigos.limpiar(codigo);

                    if (!c) {
                        $("#pcError", raiz).textContent = "Escriba o escanee el código.";
                        $("#pcError", raiz).classList.remove("oculto");
                        return;
                    }

                    cerrar();
                    alTerminar(c);
                };

                $("#pcCodigo", raiz).addEventListener("keydown", evento => {
                    if (evento.key === "Enter") { evento.preventDefault(); seguir(evento.target.value); }
                });

                $("#pcEscanear", raiz).addEventListener("click", async () => {
                    const codigo = await escanearCodigo();
                    if (codigo) seguir(codigo);
                });

                raiz._seguir = seguir;
            },
            botones: [
                { texto: "Cancelar" },
                { texto: "Continuar", clase: "btn-primario", accion: (cerrar, raiz) => raiz._seguir($("#pcCodigo", raiz).value) }
            ]
        });
    },


    // El producto ya elegido llegó con otro código: se suma a sus códigos
    agregarAProducto(productoId, alTerminar) {

        const p = Datos.producto(productoId);

        if (!p) return;

        this.pedirCodigo(
            "Llegó con otro código",
            `Escanee el código nuevo de <strong>${esc(p.nombre)}</strong>. Seguirá siendo el mismo producto, con el mismo stock.`,
            codigo => {

                const productos = Datos.productos();
                const dueno = this.buscar(codigo, null, productos);

                if (dueno && dueno.id === productoId) {
                    avisar("Ese código ya estaba en este producto.", "aviso");
                    return;
                }

                if (dueno) {
                    avisar(`Ese código ya pertenece a «${dueno.nombre}».`, "error");
                    return;
                }

                const r = productos.find(x => x.id === productoId);

                if (r.codigoBarras) r.codigosAlternativos = this.de(r).slice(1).concat(codigo);
                else r.codigoBarras = codigo;

                if (!Datos.guardarProductos(productos)) return;

                avisar("Código agregado a " + r.nombre + ".");

                if (alTerminar) alTerminar();
            }
        );
    },


    // Llegó mercadería con un código que no se sabe de cuál producto es
    nuevoCodigo(alElegir) {

        this.pedirCodigo(
            "Producto con otro código",
            "Escanee el código que trae el producto. Si ya existe en el sistema, lo agregamos a ese producto.",
            codigo => {

                const dueno = this.buscar(codigo);

                if (dueno) {
                    avisar("Ese código ya es de " + dueno.nombre + ".");
                    if (alElegir) alElegir(dueno.id);
                    return;
                }

                this.desconocido(codigo, alElegir);
            }
        );
    },


    // ==========================================
    // INGRESO RÁPIDO desde la venta: nombre, precio y cuántos hay.
    // Crea el producto con el código escaneado y lo agrega a la venta.
    // ==========================================

    ingresoRapido(codigo, alElegir) {

        const categorias = Datos.categorias ? Datos.categorias() : [];

        abrirModal({
            titulo: "Ingreso rápido",
            clase: "angosto",
            html: `
                <p class="texto-2" style="margin:0 0 12px">Código <strong>${esc(codigo)}</strong>. Los demás datos (marca, foto, stock mínimo) se completan después en Productos.</p>
                <div class="campo"><label for="irNombre">Nombre del producto</label><input id="irNombre" autocomplete="off" placeholder="Ej: Galletas de chocolate 120 g"></div>
                <div class="rejilla" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
                    <div class="campo"><label for="irPrecio">Precio de venta</label><input id="irPrecio" type="text" inputmode="numeric" placeholder="0" style="font-size:18px;font-weight:700;text-align:right"></div>
                    <div class="campo"><label for="irCosto">Costo (opcional)</label><input id="irCosto" type="text" inputmode="numeric" placeholder="0" style="text-align:right"></div>
                </div>
                <div class="rejilla" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px">
                    <div class="campo"><label for="irStock">Cuántos tiene</label><input id="irStock" type="text" inputmode="numeric" value="1" style="text-align:right"></div>
                    <div class="campo"><label for="irCat">Categoría</label><input id="irCat" list="irCats" value="Varios" autocomplete="off"><datalist id="irCats">${categorias.map(x => `<option value="${esc(x)}">`).join("")}</datalist></div>
                </div>
                <div id="irError" class="mensaje-error oculto" style="margin-top:8px"></div>
            `,
            alAbrir: raiz => {
                ["#irPrecio", "#irCosto"].forEach(s => $(s, raiz).addEventListener("input", e => { e.target.value = e.target.value.trim() ? numero(aEntero(e.target.value)) : ""; }));
                raiz.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#irGuardar").click(); } });
                setTimeout(() => $("#irNombre", raiz).focus(), 50);
            },
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Crear y agregar a la venta",
                    clase: "btn-primario",
                    id: "irGuardar",
                    accion: (cerrar, raiz) => {

                        const error = $("#irError", raiz);
                        const fallo = x => { error.textContent = x; error.classList.remove("oculto"); };

                        const nombre = $("#irNombre", raiz).value.trim();
                        const precio = aEntero($("#irPrecio", raiz).value);
                        const costo = aEntero($("#irCosto", raiz).value);
                        const stock = Math.max(1, Number(String($("#irStock", raiz).value).replace(",", ".")) || 1);

                        if (!nombre) { fallo("Escriba el nombre del producto."); return; }
                        if (precio <= 0) { fallo("Escriba el precio de venta."); return; }

                        const productos = Datos.productos();

                        if (this.buscar(codigo, null, productos)) { fallo("Ese código ya pertenece a otro producto."); return; }

                        const nuevo = {
                            id: nuevoId(), activo: true, creado: new Date().toISOString(),
                            nombre, categoria: $("#irCat", raiz).value.trim() || "Varios", marca: "",
                            precio, costo, unidad: "unidad", controlaStock: true, stockMinimo: 0,
                            stock, codigoBarras: codigo, codigosAlternativos: [], ingresoRapido: true
                        };

                        productos.push(nuevo);

                        if (!Datos.guardarProductos(productos)) return;

                        Datos.registrarMovimiento({ tipo: "ingreso", productoId: nuevo.id, producto: nuevo.nombre, unidades: stock, detalle: "Ingreso rápido desde la venta" });

                        cerrar();
                        avisar("Producto creado: " + nombre + ".");

                        if (alElegir) alElegir(nuevo.id);
                    }
                }
            ]
        });
    },


    // ==========================================
    // CÓDIGO DESCONOCIDO (al escanear en el mostrador)
    // alElegir(productoId): se llama al asignarle el código a un producto
    // ==========================================

    desconocido(codigo, alElegir, { desdeVenta = false } = {}) {

        const c = this.limpiar(codigo);

        if (!Sesion.esAdmin()) {
            const usuario = Sesion.usuario();
            if (!desdeVenta || !usuario || usuario.rol !== "vendedor") {
                avisar("No hay un producto con el código " + c + ". Avise al administrador.", "aviso");
                return;
            }
            abrirModal({
                titulo: "Código no registrado",
                html: `<p>El código <strong>${esc(c)}</strong> no está en el sistema. Ingréselo rápido con nombre y precio para terminar la venta.</p>`,
                botones: [
                    { texto: "Cancelar" },
                    {
                        texto: "Ingreso rápido",
                        clase: "btn-exito",
                        accion: cerrar => { cerrar(); this.ingresoRapido(c, alElegir); }
                    },
                    {
                        texto: "Crear producto nuevo",
                        clase: "btn-primario",
                        accion: cerrar => {
                            cerrar();
                            formularioProducto(null, idNuevo => { if (alElegir) alElegir(idNuevo || null); }, { codigo: c });
                        }
                    }
                ]
            });
            return;
        }

        abrirModal({
            titulo: "Código no registrado",
            html: `
                <p style="margin-bottom:6px">El código <strong>${esc(c)}</strong> no está en el sistema.</p>
                <p class="texto-2" style="margin-bottom:14px">Si el proveedor cambió el código de un producto que ya tiene, agréguelo a ese producto: seguirán el mismo stock y el mismo historial.</p>
                <div class="campo">
                    <label for="cdBuscar">Buscar el producto que ya existe</label>
                    <input id="cdBuscar" placeholder="Nombre, marca o código" autocomplete="off">
                </div>
                <div id="cdLista" class="lista-busqueda"></div>
            `,
            alAbrir: (raiz, cerrar) => {

                const pintar = () => {

                    const palabras = normalizar($("#cdBuscar", raiz).value).split(/\s+/).filter(Boolean);

                    const lista = palabras.length
                        ? Datos.productos()
                            .filter(p => palabras.every(x => normalizar([p.nombre, p.marca, p.categoria, Codigos.de(p).join(" ")].join(" ")).includes(x)))
                            .slice(0, 8)
                        : [];

                    $("#cdLista", raiz).innerHTML = lista.map(p => `
                        <button type="button" data-asignar="${p.id}">
                            <div class="negrita">${esc(p.nombre)}${p.activo === false ? " (desactivado)" : ""}</div>
                            <div class="chico texto-2">${esc(Codigos.de(p).join(" · ") || "Sin código")}</div>
                        </button>`).join("");
                };

                $("#cdBuscar", raiz).addEventListener("input", pintar);

                $("#cdLista", raiz).addEventListener("click", async evento => {

                    const boton = evento.target.closest("[data-asignar]");

                    if (!boton) return;

                    const productos = Datos.productos();
                    const p = productos.find(x => x.id === boton.dataset.asignar);

                    if (!p) return;

                    const ok = await confirmar({
                        titulo: "Agregar código",
                        mensaje: `¿Agregar el código <strong>${esc(c)}</strong> a <strong>${esc(p.nombre)}</strong>?`,
                        textoSi: "Agregar"
                    });

                    if (!ok) return;

                    if (this.buscar(c, null, productos)) {
                        avisar("Ese código ya pertenece a otro producto.", "error");
                        return;
                    }

                    if (p.codigoBarras) p.codigosAlternativos = Codigos.de(p).slice(1).concat(c);
                    else p.codigoBarras = c;

                    if (!Datos.guardarProductos(productos)) return;

                    cerrar();
                    avisar("Código agregado a " + p.nombre + ".");

                    if (alElegir) alElegir(p.id);
                });
            },
            botones: [
                { texto: "Cancelar" },
                ...(desdeVenta ? [{
                    texto: "Ingreso rápido",
                    clase: "btn-exito",
                    accion: cerrar => { cerrar(); this.ingresoRapido(c, alElegir); }
                }] : []),
                {
                    texto: "Crear producto nuevo",
                    clase: "btn-primario",
                    accion: cerrar => {
                        cerrar();
                        formularioProducto(null, idNuevo => { if (alElegir) alElegir(idNuevo || null); }, { codigo: c });
                    }
                }
            ]
        });
    }
};


// ==========================================
// CAMPO DE CÓDIGOS PARA EL FORMULARIO DEL PRODUCTO
// Devuelve { principal, alternativos } siempre actualizado
// ==========================================

function campoCodigos(contenedor, { principal = "", alternativos = [], id = null } = {}) {

    const estado = {
        principal: Codigos.limpiar(principal),
        alternativos: alternativos.map(c => Codigos.limpiar(c)).filter(Boolean)
    };

    const todos = () => [estado.principal].concat(estado.alternativos).filter(Boolean);

    const pintar = () => {

        contenedor.innerHTML = `
            ${todos().length ? `<div class="codigos-lista">${todos().map((c, i) => `
                <div class="codigo-fila">
                    <span class="codigo-texto">${esc(c)}</span>
                    ${i === 0 ? '<span class="badge b-ok">Principal</span>' : `<button type="button" class="btn btn-chico" data-codigo-principal="${esc(c)}">Hacer principal</button>`}
                    <button type="button" class="btn btn-chico btn-icono" data-codigo-quitar="${esc(c)}" aria-label="Quitar código ${esc(c)}">${icono("cerrar")}</button>
                </div>`).join("")}</div>` : '<p class="chico texto-2" style="margin-bottom:8px">Sin código de barras.</p>'}
            <div class="con-boton">
                <input id="fpCodigoNuevo" placeholder="${todos().length ? "Agregar otro código (escanee o escriba)" : "Escanee o escriba el código"}" autocomplete="off">
                <button type="button" class="btn btn-icono" id="fpEscanear" title="Escanear con la cámara" aria-label="Escanear con la cámara">${icono("codigo")}</button>
                <button type="button" class="btn" id="fpAgregarCodigo">${icono("mas")} Agregar</button>
            </div>
            <div class="fila" style="margin-top:8px">
                <button type="button" class="btn btn-chico" id="fpGenerar">Generar código interno</button>
                <span class="ayuda" style="margin:0">Para productos que no traen código.</span>
            </div>
            <div class="mensaje-error oculto" id="fpCodigoError" style="margin-top:8px"></div>
        `;
    };

    const error = texto => {
        const caja = $("#fpCodigoError", contenedor);
        caja.textContent = texto;
        caja.classList.toggle("oculto", !texto);
    };

    const agregar = codigo => {

        const c = Codigos.limpiar(codigo);

        if (!c) return false;

        if (todos().includes(c)) {
            error("Ese código ya está en este producto.");
            return false;
        }

        const otro = Codigos.buscar(c, id);

        if (otro) {
            error(`Ese código ya pertenece a «${otro.nombre}».`);
            return false;
        }

        if (!estado.principal) estado.principal = c;
        else estado.alternativos.push(c);

        pintar();

        return true;
    };

    contenedor.addEventListener("click", async evento => {

        const boton = evento.target.closest("button");

        if (!boton) return;

        if (boton.id === "fpAgregarCodigo") {
            if (agregar($("#fpCodigoNuevo", contenedor).value)) $("#fpCodigoNuevo", contenedor).focus();
            return;
        }

        if (boton.id === "fpGenerar") {
            const nuevo = Codigos.generar();
            if (nuevo) agregar(nuevo);
            return;
        }

        if (boton.id === "fpEscanear") {
            const codigo = await escanearCodigo();
            if (codigo) agregar(codigo);
            return;
        }

        if (boton.dataset.codigoPrincipal) {
            const c = boton.dataset.codigoPrincipal;
            estado.alternativos = estado.alternativos.filter(x => x !== c).concat(estado.principal).filter(Boolean);
            estado.principal = c;
            pintar();
            return;
        }

        if (boton.dataset.codigoQuitar) {
            const c = boton.dataset.codigoQuitar;
            if (c === estado.principal) {
                estado.principal = estado.alternativos.shift() || "";
            } else {
                estado.alternativos = estado.alternativos.filter(x => x !== c);
            }
            pintar();
        }
    });

    // La pistola lectora termina con Enter: agrega el código y no envía el formulario
    contenedor.addEventListener("keydown", evento => {

        if (evento.key === "Enter" && evento.target.id === "fpCodigoNuevo") {
            evento.preventDefault();
            if (agregar(evento.target.value)) $("#fpCodigoNuevo", contenedor).focus();
        }
    });

    pintar();

    // Lo que quedó escrito sin pulsar «Agregar» también cuenta al guardar
    estado.pendiente = () => Codigos.limpiar(($("#fpCodigoNuevo", contenedor) || {}).value);
    estado.agregar = agregar;
    estado.todos = todos;

    return estado;
}
