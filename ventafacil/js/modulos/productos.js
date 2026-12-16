// ==========================================
// VENTAFÁCIL — PRODUCTOS
// Catálogo simple con categorías, precio,
// costo, stock, foto e importación desde Excel
// ==========================================

"use strict";

const Productos = {

    texto: "",
    categoria: "",
    estado: "activos",


    render(vista) {

        const esAdmin = Sesion.esAdmin();

        vista.innerHTML = `
            <div class="tarjeta">
                <div class="barra-herramientas">
                    <div class="con-boton" style="flex:1;min-width:220px">
                        <div class="buscar" style="flex:1;position:relative">${icono("buscar")}<input id="prBuscar" placeholder="Buscar por nombre, marca o código" value="${esc(this.texto)}"></div>
                        <button type="button" class="btn btn-icono" id="prEscanear" title="Escanear" aria-label="Escanear código">${icono("codigo")}</button>
                    </div>
                    <select id="prEstado" aria-label="Estado" style="width:auto">
                        <option value="activos" ${this.estado === "activos" ? "selected" : ""}>Activos</option>
                        <option value="bajo" ${this.estado === "bajo" ? "selected" : ""}>Stock bajo</option>
                        <option value="sin" ${this.estado === "sin" ? "selected" : ""}>Sin stock</option>
                        <option value="inactivos" ${this.estado === "inactivos" ? "selected" : ""}>Desactivados</option>
                    </select>
                    <select id="prUbicacion" aria-label="Ubicación" style="width:auto"></select>
                    ${esAdmin ? `
                        <button class="btn" id="prImportar">${icono("subir")} Importar</button>
                        <button class="btn" id="prExportar">${icono("descargar")} Exportar</button>
                        <button class="btn" id="prEtiquetas">${icono("codigo")} Etiquetas</button>
                        <button class="btn btn-peligro oculto" id="prBorrarSel">${icono("basura")} <span>Borrar</span></button>
                        <button class="btn btn-primario" id="prNuevo">${icono("mas")} Nuevo producto</button>` : ""}
                </div>
                <div class="barra-herramientas" style="padding-top:0"><div class="chips" id="prCategorias"></div></div>
                <div id="prTabla"></div>
            </div>
        `;

        $("#prBuscar").addEventListener("input", e => { this.texto = e.target.value; this.pintar(); });
        $("#prEstado").addEventListener("change", e => { this.estado = e.target.value; this.pintar(); });
        $("#prUbicacion").addEventListener("change", e => { this.ubicacion = e.target.value; this.pintar(); });

        $("#prEscanear").addEventListener("click", async () => {
            const codigo = await escanearCodigo();
            if (!codigo) return;
            this.texto = codigo;
            $("#prBuscar").value = codigo;
            this.pintar();
        });

        $("#prCategorias").addEventListener("click", e => {
            const c = e.target.closest("[data-cat]");
            if (c) { this.categoria = c.dataset.cat; this.pintar(); }
        });

        if (esAdmin) {
            $("#prNuevo").addEventListener("click", () => formularioProducto(null, () => this.pintar()));
            $("#prImportar").addEventListener("click", () => this.importar());
            $("#prExportar").addEventListener("click", () => this.exportar());
            $("#prEtiquetas").addEventListener("click", () => Codigos.pedirEtiquetas(this.filtrados(), "Etiquetas de la lista actual"));
            $("#prBorrarSel").addEventListener("click", () => this.borrarSeleccion());
        }

        // Selección para borrar varios productos a la vez
        this.seleccion = this.seleccion || new Set();
        $("#prTabla").addEventListener("change", e => {
            const t = e.target;
            if (t.matches("[data-sel]")) { if (t.checked) this.seleccion.add(t.dataset.sel); else this.seleccion.delete(t.dataset.sel); this.pintarSeleccion(); }
            if (t.id === "prSelTodos") {
                $$("[data-sel]", $("#prTabla")).forEach(c => { c.checked = t.checked; if (t.checked) this.seleccion.add(c.dataset.sel); else this.seleccion.delete(c.dataset.sel); });
                this.pintarSeleccion();
            }
        });

        $("#prTabla").addEventListener("click", e => {
            const b = e.target.closest("[data-accion]");
            if (!b) return;
            if (b.dataset.accion === "editar") formularioProducto(b.dataset.id, () => this.pintar());
            if (b.dataset.accion === "ajustar") ajustarStock(b.dataset.id, () => this.pintar());
            if (b.dataset.accion === "ubicar") this.ubicar(b.dataset.id);
        });

        this.pintar();
    },


    filtrados() {

        const palabras = normalizar(this.texto).split(/\s+/).filter(Boolean);

        return Datos.productos()
            .filter(p => {
                const activo = p.activo !== false;
                if (this.estado === "activos" && !activo) return false;
                if (this.estado === "inactivos" && activo) return false;
                if (this.estado === "bajo" && !(activo && stockBajo(p))) return false;
                if (this.estado === "sin" && !(activo && controlaStock(p) && Number(p.stock) <= 0)) return false;
                if (this.categoria && p.categoria !== this.categoria) return false;
                if (this.ubicacion === "__sin" && p.ubicacion) return false;
                if (this.ubicacion && this.ubicacion !== "__sin" && String(p.ubicacion || "").toUpperCase() !== this.ubicacion) return false;
                if (palabras.length && !palabras.every(x => normalizar([p.nombre, p.marca, Codigos.de(p).join(" "), p.categoria, p.ubicacion || ""].join(" ")).includes(x))) return false;
                return true;
            })
            .sort((a, b) => a.nombre.localeCompare(b.nombre));
    },


    pintar() {

        const productos = Datos.productos();
        const usadas = Array.from(new Set(productos.filter(p => p.activo !== false).map(p => p.categoria).filter(Boolean))).sort();

        $("#prCategorias").innerHTML = [["", "Todas"], ...usadas.map(c => [c, c])]
            .map(([k, t]) => `<button class="chip ${this.categoria === k ? "activo" : ""}" data-cat="${esc(k)}">${esc(t)} <span class="n">${productos.filter(p => p.activo !== false && (!k || p.categoria === k)).length}</span></button>`).join("");

        // filtro de ubicación (solo aparecen las que se usan)
        const vivos = productos.filter(p => p.activo !== false);
        const ubis = new Map();
        vivos.forEach(p => { const u = String(p.ubicacion || "").trim().toUpperCase(); if (u) ubis.set(u, (ubis.get(u) || 0) + 1); });
        if (this.ubicacion && this.ubicacion !== "__sin" && !ubis.has(this.ubicacion)) this.ubicacion = "";
        const selU = $("#prUbicacion");
        if (selU) selU.innerHTML = `<option value="">Todas las ubicaciones</option>`
            + [...ubis.keys()].sort((a, b) => a.localeCompare(b, "es", { numeric: true })).map(u => `<option value="${esc(u)}" ${this.ubicacion === u ? "selected" : ""}>Ubicación ${esc(u)} (${ubis.get(u)})</option>`).join("")
            + `<option value="__sin" ${this.ubicacion === "__sin" ? "selected" : ""}>Sin ubicación (${vivos.length - [...ubis.values()].reduce((a, b) => a + b, 0)})</option>`;

        const lista = this.filtrados();

        const esAdmin = Sesion.esAdmin();

        if (!productos.length) {
            $("#prTabla").innerHTML = vacioHTML("inventario", "Aún no hay productos", "Agréguelos uno por uno o impórtelos desde Excel.",
                esAdmin ? '<button class="btn btn-primario" onclick="formularioProducto(null, () => Productos.pintar())">Nuevo producto</button>' : "");
            return;
        }

        if (!lista.length) {
            $("#prTabla").innerHTML = vacioHTML("buscar", "Sin resultados");
            return;
        }

        const mostrar = lista.slice(0, 300);

        $("#prTabla").innerHTML = `
            <div class="tabla-contenedor">
                <table class="tabla">
                    <thead><tr>${esAdmin ? `<th style="width:28px"><input type="checkbox" id="prSelTodos" title="Seleccionar todos los de la lista" aria-label="Seleccionar todos" ${mostrar.length && mostrar.every(p => this.seleccion && this.seleccion.has(p.id)) ? "checked" : ""}></th>` : ""}<th>Producto</th><th class="col-ubic">Ubicación</th><th>Categoría</th><th class="num">Precio</th>${esAdmin ? '<th class="num">Margen</th>' : ""}<th>Stock</th><th></th></tr></thead>
                    <tbody>${mostrar.map(p => {
                        const foto = Fotos.producto(p.id);
                        const sin = controlaStock(p) && Number(p.stock) <= 0;
                        const margen = p.costo && p.precio ? Math.round((p.precio - p.costo) / p.precio * 100) : null;
                        return `
                            <tr class="${p.activo === false ? "anulada" : ""}">
                                ${esAdmin ? `<td><input type="checkbox" data-sel="${p.id}" aria-label="Seleccionar ${esc(p.nombre)}" ${this.seleccion && this.seleccion.has(p.id) ? "checked" : ""}></td>` : ""}
                                <td>
                                    <div class="celda-producto">
                                        <span class="miniatura">${foto ? `<img src="${foto}" alt="" loading="lazy">` : icono("inventario")}</span>
                                        <div style="min-width:0"><div class="celda-titulo">${esc(p.nombre)}</div>${p.ubicacion ? `<div class="ubic-movil"><span class="badge b-ubic" ${esAdmin ? `data-accion="ubicar" data-id="${p.id}"` : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(p.ubicacion)}</span></div>` : (esAdmin ? `<div class="ubic-movil"><button type="button" class="btn btn-chico" data-accion="ubicar" data-id="${p.id}">+ Ubicar</button></div>` : "")}<div class="celda-sub">${esc([p.marca, Codigos.de(p)[0]].filter(Boolean).join(" · "))}${Codigos.de(p).length > 1 ? ` <span class="badge" title="${esc(Codigos.de(p).join(", "))}">+${Codigos.de(p).length - 1} código${Codigos.de(p).length > 2 ? "s" : ""}</span>` : ""}</div></div>
                                    </div>
                                </td>
                                <td class="nowrap col-ubic">${p.ubicacion ? (esAdmin ? `<button type="button" class="badge b-ubic" data-accion="ubicar" data-id="${p.id}" title="Cambiar ubicación"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(p.ubicacion)}</button>` : `<span class="badge b-ubic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(p.ubicacion)}</span>`) : (esAdmin ? `<button class="btn btn-chico" data-accion="ubicar" data-id="${p.id}" title="Anotar ubicación">+ Ubicar</button>` : '<span class="texto-3">—</span>')}</td>
                                <td>${insigniaCategoria(p) || '<span class="texto-3">—</span>'}</td>
                                <td class="num negrita">${dinero(p.precio)}${aEntero(p.precioMayor) > 0 ? `<div class="celda-sub" style="font-weight:500">Mayor ${dinero(p.precioMayor)}</div>` : ""}</td>
                                ${esAdmin ? `<td class="num ${margen !== null && margen < 15 ? "rojo" : ""}">${margen !== null ? margen + "%" : "—"}</td>` : ""}
                                <td class="nowrap"><span class="negrita ${sin ? "rojo" : stockBajo(p) ? "amarillo" : !controlaStock(p) ? "texto-3" : ""}">${esc(textoStock(p))}</span></td>
                                <td class="acciones">${esAdmin ? `
                                    ${controlaStock(p) ? `<button class="btn btn-chico" data-accion="ajustar" data-id="${p.id}">Stock</button>` : ""}
                                    <button class="btn btn-chico btn-icono" data-accion="editar" data-id="${p.id}" title="Editar" aria-label="Editar">${icono("editar")}</button>` : ""}</td>
                            </tr>`;
                    }).join("")}</tbody>
                </table>
            </div>
            <div class="pie-tabla"><span>${lista.length > mostrar.length ? `Mostrando ${mostrar.length} de ${lista.length}` : plural(lista.length, "producto", "productos")}</span></div>
        `;
        this.pintarSeleccion();
    },


    // Anotar o cambiar la ubicación sin abrir toda la ficha
    ubicar(id) {
        const lista = Datos.productos();
        const p = lista.find(x => x.id === id);
        if (!p) return;
        const usadas = [...new Set(lista.filter(x => x.activo !== false && x.ubicacion).map(x => String(x.ubicacion).toUpperCase()))].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
        abrirModal({
            titulo: "Ubicación del producto",
            clase: "angosto",
            html: `<p style="margin-top:0"><strong>${esc(p.nombre)}</strong></p>
                <div class="campo"><label for="ubValor">Ubicación</label><input id="ubValor" list="ubLista" value="${esc(p.ubicacion || "")}" placeholder="Ej: L-1, E02-N3, BODEGA" autocomplete="off" style="text-transform:uppercase">
                <datalist id="ubLista">${usadas.map(u => `<option value="${esc(u)}">`).join("")}</datalist>
                <span class="ayuda">Estante, repisa o pasillo donde está. Déjelo vacío para quitarla.</span></div>`,
            alAbrir: raiz => { const i = $("#ubValor", raiz); i.focus(); i.select(); },
            botones: [
                { texto: "Cancelar" },
                { texto: "Guardar", clase: "btn-primario", icono: "check", accion: (cerrar, raiz) => {
                    const v = $("#ubValor", raiz).value.trim().toUpperCase();
                    const todos = Datos.productos();
                    const x = todos.find(y => y.id === id);
                    if (!x) return;
                    if (v) x.ubicacion = v; else delete x.ubicacion;
                    if (!Datos.guardarProductos(todos)) return;
                    cerrar();
                    avisar(v ? "Ubicación guardada: " + v : "Ubicación quitada.");
                    this.pintar();
                } }
            ]
        });
    },


    pintarSeleccion() {
        const b = $("#prBorrarSel");
        if (!b) return;
        const vivos = new Set(Datos.productos().map(p => p.id));
        this.seleccion = new Set([...(this.seleccion || [])].filter(id => vivos.has(id)));
        const n = this.seleccion.size;
        b.classList.toggle("oculto", n === 0);
        $("span", b).textContent = "Borrar " + plural(n, "producto", "productos");
    },


    async borrarSeleccion() {
        const ids = [...(this.seleccion || [])];
        if (!ids.length) return;
        if (await confirmarBorrado(ids)) { this.seleccion.clear(); this.pintar(); }
    },


    COLUMNAS: [
        ["nombre", "Nombre"],
        ["categoria", "Categoría"],
        ["marca", "Marca"],
        ["codigoBarras", "Código de barras"],
        ["codigosAlternativos", "Códigos alternativos"],
        ["precio", "Precio"],
        ["costo", "Costo"],
        ["precioMayor", "Precio mayor"],
        ["mayorDesde", "Mayor desde"],
        ["stock", "Stock"],
        ["stockMinimo", "Stock mínimo"],
        ["unidad", "Unidad"],
        ["ubicacion", "Ubicación"]
    ],


    exportar() {

        const conFoto = Datos.productos().filter(p => Fotos.producto(p.id)).length;

        abrirModal({
            titulo: "Exportar productos",
            clase: "angosto",
            html: `
                <p class="texto-2" style="margin:0 0 10px">La planilla de Excel lleva la foto de cada producto (${numero(conFoto)} con foto). Se puede abrir y editar en Excel, y al importarla en otro celular, iPhone o computador se cargan también las fotos.</p>
                <p class="chico texto-3" style="margin:0">El CSV es la planilla simple de siempre, sin fotos.</p>`,
            botones: [
                { texto: "CSV sin fotos", accion: cerrar => { cerrar(); this.exportarCSV(); } },
                {
                    texto: "Excel con fotos",
                    clase: "btn-primario",
                    icono: "descargar",
                    accion: async cerrar => {
                        try {
                            avisar("Preparando la planilla…");
                            await this.exportarExcel();
                            cerrar();
                        } catch (error) {
                            avisar(error.message || String(error), "error");
                        }
                    }
                }
            ]
        });
    },


    exportarCSV() {

        const filas = [this.COLUMNAS.map(c => c[1])].concat(Datos.productos().map(p => this.COLUMNAS.map(([k]) => k === "codigosAlternativos" ? Codigos.de(p).slice(1).join("|") : p[k] ?? "")));

        descargarArchivo("productos.csv", aCSV(filas), "text/csv");
    },


    // Planilla .xlsx con la foto de cada producto en la última columna
    async exportarExcel() {

        const ExcelJS = await cargarExcel();
        const libro = new ExcelJS.Workbook();
        libro.creator = SISTEMA.nombre;

        const hoja = libro.addWorksheet("Productos", { views: [{ state: "frozen", ySplit: 1 }] });
        const anchos = { nombre: 42, categoria: 16, marca: 16, codigoBarras: 18, codigosAlternativos: 22, foto: 9 };
        const columnas = this.COLUMNAS.concat([["foto", "Foto"]]);

        hoja.columns = columnas.map(([k, t]) => ({ header: t, key: k, width: anchos[k] || 12 }));
        hoja.getRow(1).font = { bold: true };
        hoja.getColumn("codigoBarras").numFmt = "@";
        hoja.getColumn("codigosAlternativos").numFmt = "@";

        let conFoto = 0;

        Datos.productos().forEach(p => {

            const valores = {};
            this.COLUMNAS.forEach(([k]) => {
                valores[k] = k === "codigosAlternativos" ? Codigos.de(p).slice(1).join("|")
                    : k === "codigoBarras" ? String(p[k] ?? "")
                    : p[k] ?? "";
            });

            const fila = hoja.addRow(valores);
            fila.alignment = { vertical: "middle" };

            const foto = Fotos.producto(p.id);
            const tipo = foto && /^data:image\/(jpeg|jpg|png);base64,/.exec(foto);

            if (tipo) {
                const imagen = libro.addImage({ base64: foto, extension: tipo[1] === "png" ? "png" : "jpeg" });
                fila.height = 48;
                const c = columnas.length - 1, r = fila.number - 1;
                hoja.addImage(imagen, { tl: { col: c + 0.08, row: r + 0.06 }, br: { col: c + 0.92, row: r + 0.94 }, editAs: "oneCell" });
                conFoto++;
            }
        });

        const datos = await libro.xlsx.writeBuffer();
        const nombre = "productos-con-fotos-" + hoyISO() + ".xlsx";

        await entregarArchivo(nombre, new Blob([datos], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));

        avisar(`Planilla lista: ${plural(Datos.productos().length, "producto", "productos")}, ${numero(conFoto)} con foto.`);
    },


    // Lee la primera hoja de un .xlsx: filas de texto y las fotos que hay en cada fila
    async leerExcel(archivo) {

        const ExcelJS = await cargarExcel();
        const libro = new ExcelJS.Workbook();

        await libro.xlsx.load(await archivo.arrayBuffer());

        const hoja = libro.worksheets[0];
        if (!hoja) throw new Error("La planilla no tiene hojas.");

        const texto = v => {
            if (v === null || v === undefined) return "";
            if (v instanceof Date) return v.toISOString().slice(0, 10);
            if (typeof v === "object") {
                if (v.richText) return v.richText.map(t => t.text).join("");
                if (v.text !== undefined) return texto(v.text);
                if (v.result !== undefined) return texto(v.result);
                return "";
            }
            if (typeof v === "number") return Number.isInteger(v) ? v.toFixed(0) : String(v);
            return String(v);
        };

        const filas = [];
        const ultimaColumna = hoja.columnCount;

        hoja.eachRow({ includeEmpty: true }, (fila, n) => {
            const valores = [];
            for (let c = 1; c <= ultimaColumna; c++) valores.push(texto(fila.getCell(c).value));
            filas[n - 1] = valores;
        });

        for (let i = 0; i < filas.length; i++) if (!filas[i]) filas[i] = [];

        // la foto se asigna a la fila donde queda su centro
        const fotosFila = new Map();

        hoja.getImages().forEach(img => {
            const r = img.range || {};
            const filaDe = a => a ? Number(a.nativeRow ?? Math.floor(a.row)) : NaN;
            const arriba = filaDe(r.tl);
            if (isNaN(arriba)) return;
            const abajo = filaDe(r.br);
            const fila = isNaN(abajo) ? arriba : Math.floor((arriba + abajo) / 2);
            const datos = libro.getImage(Number(img.imageId));
            if (datos && datos.buffer && !fotosFila.has(fila)) fotosFila.set(fila, { buffer: datos.buffer, ext: datos.extension || "jpeg" });
        });

        return { filas, fotosFila };
    },


    // Foto que viene en la planilla → dataURL liviana (si ya es una JPG chica se usa tal cual)
    async fotoDePlanilla(imagen) {

        const bytes = imagen.buffer instanceof Uint8Array ? imagen.buffer : new Uint8Array(imagen.buffer);
        const ext = String(imagen.ext || "jpeg").toLowerCase().replace("jpg", "jpeg");

        if (ext === "jpeg" && bytes.length <= 150000) {
            let binario = "";
            for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            return "data:image/jpeg;base64," + btoa(binario);
        }

        return reducirImagen(new Blob([bytes], { type: "image/" + ext }), 500, "image/jpeg", 0.75);
    },


    // Respaldo (.json) de otro equipo: toma solo las fotos y las pone en los productos que coinciden
    async fotosDesdeRespaldo(archivo) {

        let respaldo;

        try { respaldo = JSON.parse(await leerArchivoTexto(archivo)); } catch (e) { throw new Error("El archivo no es un respaldo válido."); }

        const fotos = respaldo && respaldo.fotos;
        if (!fotos || typeof fotos !== "object" || !Object.keys(fotos).length) throw new Error("Ese respaldo no trae fotos.");

        const productos = Datos.productos();
        const locales = new Map(productos.map(p => [String(p.id), p]));
        const otros = respaldo.datos && Array.isArray(respaldo.datos.productos) ? respaldo.datos.productos : [];
        const delRespaldo = new Map(otros.map(p => [String(p.id), p]));
        const r = { puestas: 0, iguales: 0, sinProducto: 0 };

        for (const [clave, dato] of Object.entries(fotos)) {

            if (!clave.startsWith("p:") || typeof dato !== "string" || !dato.startsWith("data:image")) continue;

            const id = clave.slice(2);
            const origen = delRespaldo.get(id);
            let destino = locales.get(id) || null;

            if (!destino && origen) {
                destino = Codigos.de(origen).map(c => Codigos.buscar(c, null, productos)).find(Boolean)
                    || productos.find(p => normalizar(p.nombre) === normalizar(origen.nombre || "")) || null;
            }

            if (!destino) { r.sinProducto++; continue; }
            if (Fotos.producto(destino.id) === dato) { r.iguales++; continue; }

            await Fotos.guardar("p:" + destino.id, dato);
            r.puestas++;
        }

        return r;
    },


    importar() {

        abrirModal({
            titulo: "Importar productos desde Excel",
            clase: "ancho",
            html: `
                <ol style="margin:0 0 16px;padding-left:20px;line-height:1.9">
                    <li>Descargue la plantilla (o use <strong>Exportar → Excel con fotos</strong> de otro equipo) y ábrala en Excel.</li>
                    <li>Complete una fila por producto (Nombre y Precio son obligatorios). Para agregar una foto en Excel: <em>Insertar → Imágenes → Colocar sobre las celdas</em>, en la columna Foto de esa fila.</li>
                    <li>Guárdela tal cual (<strong>.xlsx</strong>) o como CSV, y súbala aquí.</li>
                </ol>
                <button class="btn" type="button" id="ipPlantilla">${icono("descargar")} Descargar plantilla</button>
                <div class="campo" style="margin-top:16px"><label for="ipArchivo">Planilla Excel (.xlsx), CSV o respaldo (.json)</label><input type="file" id="ipArchivo" accept=".xlsx,.csv,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></div>
                <div class="mensaje-info" style="margin-top:14px">Si el producto ya existe (mismo código o mismo nombre) se actualiza el precio y solo los datos que vengan escritos: lo que deje en blanco no se borra. Un código nuevo se suma como alternativo y no reemplaza al actual. Varios códigos alternativos van separados con <strong>|</strong>. El stock de los existentes no cambia. Las fotos de la planilla reemplazan la foto del producto.</div>
                <div class="mensaje-aviso" style="margin-top:10px">¿Las fotos están en un equipo con versión antigua? Allí descargue <strong>Configuración → Respaldo</strong> y suba ese archivo .json aquí: se copian <strong>solo las fotos</strong>, sin tocar productos, ventas ni caja.</div>
                <div id="ipResultado" style="margin-top:14px"></div>
            `,
            alAbrir: raiz => {
                $("#ipPlantilla", raiz).addEventListener("click", () => descargarArchivo("plantilla-productos.csv", aCSV([
                    this.COLUMNAS.map(c => c[1]),
                    ["Cuaderno universitario 100 hojas", "Librería", "Torre", "7801234567890", "7809876543210|7805550001112", "2490", "1300", "40", "10", "unidad"]
                ]), "text/csv"));
            },
            botones: [
                { texto: "Cancelar" },
                {
                    texto: "Importar",
                    clase: "btn-primario",
                    icono: "subir",
                    accion: async (cerrar, raiz) => {

                        const archivo = $("#ipArchivo", raiz).files[0];
                        const resultado = $("#ipResultado", raiz);

                        if (!archivo) { resultado.innerHTML = '<div class="mensaje-error">Elija el archivo.</div>'; return; }

                        try {

                            const nombreArchivo = String(archivo.name || "").toLowerCase();

                            if (nombreArchivo.endsWith(".json")) {
                                resultado.innerHTML = '<div class="chico texto-2">Copiando fotos del respaldo…</div>';
                                const r = await this.fotosDesdeRespaldo(archivo);
                                this.pintar();
                                resultado.innerHTML = `<div class="mensaje-info"><strong>${numero(r.puestas)}</strong> fotos copiadas · ${numero(r.iguales)} ya estaban${r.sinProducto ? ` · <span class="rojo">${numero(r.sinProducto)} sin producto que coincida</span>` : ""}</div>`;
                                if (!r.sinProducto) { cerrar(); avisar(`Listo: ${numero(r.puestas)} fotos copiadas.`); }
                                return;
                            }

                            let filas;
                            let fotosFila = new Map();

                            if (nombreArchivo.endsWith(".xlsx")) {
                                resultado.innerHTML = '<div class="chico texto-2">Leyendo la planilla…</div>';
                                ({ filas, fotosFila } = await this.leerExcel(archivo));
                            } else if (nombreArchivo.endsWith(".xls")) {
                                throw new Error("Ese es el formato antiguo de Excel (.xls). En Excel use Guardar como → Libro de Excel (.xlsx).");
                            } else {
                                filas = leerCSV(await leerArchivoTexto(archivo));
                            }

                            if (filas.length < 2) throw new Error("El archivo no tiene filas con datos.");

                            const enc = filas[0].map(normalizar);
                            const col = {};

                            this.COLUMNAS.forEach(([k, t]) => { const i = enc.findIndex(e => e === normalizar(t) || e === normalizar(k)); if (i >= 0) col[k] = i; });

                            if (col.nombre === undefined || col.precio === undefined) throw new Error('Faltan las columnas "Nombre" y "Precio". Use la plantilla.');

                            const productos = Datos.productos();
                            let nuevos = 0, actualizados = 0, codigosNuevos = 0, fotosNuevas = 0;
                            const errores = [];
                            const conFoto = [];

                            filas.slice(1).forEach((f, n) => {

                                if (!f.some(c => String(c ?? "").trim() !== "")) return;   // fila vacía

                                const v = k => col[k] === undefined ? "" : String(f[col[k]] ?? "").trim();
                                const nombre = v("nombre");
                                const precio = aPrecio(v("precio"));

                                if (!nombre || precio <= 0) { errores.push(`Fila ${n + 2}: falta el nombre o el precio.`); return; }

                                const codigos = [v("codigoBarras")].concat(v("codigosAlternativos").split(/[|,;]/))
                                    .map(c => Codigos.limpiar(c)).filter(Boolean);

                                const porCodigo = codigos.map(c => Codigos.buscar(c, null, productos)).find(Boolean) || null;
                                const porNombre = productos.find(p => normalizar(p.nombre) === normalizar(nombre)) || null;

                                if (porCodigo && porNombre && porCodigo !== porNombre) {
                                    errores.push(`Fila ${n + 2}: el código pertenece a «${porCodigo.nombre}», no a «${nombre}».`);
                                    return;
                                }

                                const existente = porCodigo || porNombre;

                                // Solo lo que viene escrito en el archivo
                                const datos = { nombre, precio };
                                if (v("categoria")) datos.categoria = v("categoria");
                                if (v("marca")) datos.marca = v("marca");
                                if (v("costo") !== "") datos.costo = aPrecio(v("costo"));
                                if (v("precioMayor") !== "") datos.precioMayor = aPrecio(v("precioMayor"));
                                if (v("mayorDesde") !== "") datos.mayorDesde = Math.max(0, Number(v("mayorDesde").replace(",", ".")) || 0);
                                if (v("stockMinimo") !== "") datos.stockMinimo = aEntero(v("stockMinimo"));
                                if (v("unidad")) datos.unidad = v("unidad");
                                if (v("ubicacion")) datos.ubicacion = v("ubicacion").toUpperCase();

                                const producto = existente || Object.assign({
                                    id: nuevoId(), activo: true, creado: new Date().toISOString(), categoria: "", marca: "", costo: 0, stockMinimo: 0, unidad: "unidad", codigoBarras: "", codigosAlternativos: [],
                                    stock: Math.max(0, Number(v("stock").replace(",", ".")) || 0)
                                });

                                Object.assign(producto, datos);

                                // Los códigos que traiga el archivo se suman; los que ya tiene no se pierden
                                codigos.forEach(c => {
                                    const dueno = Codigos.buscar(c, null, productos);
                                    if (dueno && dueno !== producto) { errores.push(`Fila ${n + 2}: el código ${c} ya es de «${dueno.nombre}».`); return; }
                                    if (Codigos.tiene(producto, c)) return;
                                    if (!producto.codigoBarras) producto.codigoBarras = c;
                                    else producto.codigosAlternativos = (producto.codigosAlternativos || []).concat(c);
                                    codigosNuevos++;
                                });

                                if (existente) actualizados++;
                                else { productos.push(producto); nuevos++; }

                                if (fotosFila.has(n + 1)) conFoto.push({ producto, imagen: fotosFila.get(n + 1) });
                            });

                            Datos.guardarProductos(productos);

                            for (let i = 0; i < conFoto.length; i++) {
                                const { producto, imagen } = conFoto[i];
                                resultado.innerHTML = `<div class="chico texto-2">Guardando fotos… ${i + 1} de ${conFoto.length}</div>`;
                                try {
                                    const url = await this.fotoDePlanilla(imagen);
                                    if (Fotos.producto(producto.id) !== url) { await Fotos.guardar("p:" + producto.id, url); fotosNuevas++; }
                                } catch (e) {
                                    errores.push(`La foto de «${producto.nombre}» no se pudo leer.`);
                                }
                            }

                            this.pintar();

                            resultado.innerHTML = `<div class="mensaje-info"><strong>${nuevos}</strong> nuevos · <strong>${actualizados}</strong> actualizados${codigosNuevos ? ` · ${plural(codigosNuevos, "código agregado", "códigos agregados")}` : ""}${fotosNuevas ? ` · ${plural(fotosNuevas, "foto", "fotos")}` : ""}${errores.length ? ` · <span class="rojo">${errores.length} con aviso</span><br><span class="chico">${errores.slice(0, 5).map(esc).join("<br>")}</span>` : ""}</div>`;

                            if (!errores.length) {
                                cerrar();
                                avisar(`Importación lista: ${nuevos} nuevos, ${actualizados} actualizados${fotosNuevas ? `, ${fotosNuevas} fotos` : ""}.`);
                            }

                        } catch (error) {
                            resultado.innerHTML = `<div class="mensaje-error">${esc(error.message)}</div>`;
                        }
                    }
                }
            ]
        });
    }
};


// ==========================================
// FORMULARIO
// ==========================================

// Acepta "2490", "2.490", "2490.00" y "2.490,50"; no multiplica por 100 los decimales
function aPrecio(texto) {

    const m = String(texto ?? "").trim().match(/^(.*)[.,](\d{1,2})$/);

    return m ? Math.round(Number(m[1].replace(/\D/g, "") + "." + m[2])) : aEntero(texto);
}


// opciones.codigo: código ya escaneado (viene del aviso de «código no registrado»)
// Borrar productos (uno o varios). Se borran en este equipo y, con la nube, en todos los equipos.
// Las ventas pasadas conservan el nombre y el precio del producto.
async function confirmarBorrado(ids) {
    if (!Sesion.esAdmin()) return false;
    const productos = Datos.productos().filter(p => ids.includes(p.id));
    if (!productos.length) return false;
    const conStock = productos.filter(p => controlaStock(p) && Number(p.stock) > 0).length;
    const nombres = productos.slice(0, 5).map(p => "• " + esc(p.nombre)).join("<br>") + (productos.length > 5 ? `<br>… y ${numero(productos.length - 5)} más` : "");
    const ok = await confirmar({
        titulo: productos.length === 1 ? "Borrar producto" : "Borrar " + plural(productos.length, "producto", "productos"),
        mensaje: `${nombres}<br><br>Se borrará${productos.length === 1 ? "" : "n"} de la lista de productos y del buscador${typeof Nube !== "undefined" && Nube.estado().conectado ? " en <strong>todos los equipos</strong> conectados a la nube" : ""}. `
            + `Las ventas ya hechas no cambian.${conStock ? `<br><br><strong>Ojo:</strong> ${plural(conStock, "producto tiene", "productos tienen")} stock; ese stock se descuenta del inventario.` : ""}<br><br>Esta acción no se puede deshacer. Si solo quiere ocultarlo, use <strong>Desactivar</strong>.`,
        textoSi: "Borrar",
        peligro: true
    });
    if (!ok) return false;
    if (!Datos.borrarProductos(productos.map(p => p.id))) return false;
    avisar(productos.length === 1 ? "Producto borrado." : plural(productos.length, "producto borrado", "productos borrados") + ".");
    return true;
}


function formularioProducto(id, alGuardar, opciones = {}) {

    const producto = id ? Datos.producto(id) : null;
    const p = producto || { unidad: "unidad", stock: 0, stockMinimo: 0 };
    let foto = null;
    let codigos = null;

    abrirModal({
        titulo: producto ? "Editar producto" : "Nuevo producto",
        clase: "ancho",
        html: `
            <div class="rejilla rejilla-3">
                <div class="campo col-todo"><label>Foto</label><div id="fpFoto"></div></div>
                <div class="campo" style="grid-column:span 2"><label class="requerido" for="fpNombre">Nombre</label><input id="fpNombre" value="${esc(p.nombre || "")}" placeholder="Cuaderno universitario 100 hojas"></div>
                <div class="campo"><label for="fpCategoria">Categoría</label><input id="fpCategoria" list="fpCategorias" value="${esc(p.categoria || "")}"><datalist id="fpCategorias">${Datos.categorias().map(c => `<option value="${esc(c)}">`).join("")}</datalist></div>
                <div class="campo"><label for="fpMarca">Marca</label><input id="fpMarca" value="${esc(p.marca || "")}"></div>
                <div class="campo col-todo">
                    <label>Códigos de barras</label>
                    <div id="fpCodigos"></div>
                    <span class="ayuda">Si el proveedor cambia el código, agregue el nuevo: el producto, su stock y su historial siguen siendo los mismos.</span>
                </div>
                <div class="campo"><label class="requerido" for="fpPrecio">Precio de venta</label><input id="fpPrecio" type="text" inputmode="numeric" value="${p.precio ? numero(p.precio) : ""}"></div>
                <div class="campo"><label for="fpCosto">Costo</label><input id="fpCosto" type="text" inputmode="numeric" value="${p.costo ? numero(p.costo) : ""}"><span class="ayuda" id="fpMargen"></span></div>
                <div class="campo"><label for="fpMayor">Precio por mayor</label><input id="fpMayor" type="text" inputmode="numeric" value="${aEntero(p.precioMayor) ? numero(p.precioMayor) : ""}" placeholder="Opcional"><span class="ayuda" id="fpMayorAyuda">Déjelo vacío si no vende por mayor</span></div>
                <div class="campo"><label for="fpMayorDesde">Por mayor desde</label><input id="fpMayorDesde" type="text" inputmode="decimal" value="${Number(p.mayorDesde) > 0 ? p.mayorDesde : ""}" placeholder="Ej: 6"><span class="ayuda">Cantidad desde la que se aplica sola. Vacío: solo al marcar "Venta por mayor"</span></div>
                <div class="campo"><label for="fpUnidad">Se vende por</label><select id="fpUnidad">${UNIDADES.map(u => `<option ${u === p.unidad ? "selected" : ""}>${u}</option>`).join("")}</select></div>
                <label class="check col-todo"><input type="checkbox" id="fpControla" ${controlaStock(p) ? "checked" : ""}> Controlar stock (desmarque para servicios o recargas)</label>
                ${!producto ? `<div class="campo"><label for="fpStock">Stock inicial</label><input id="fpStock" type="text" inputmode="decimal" value="0"></div>` : ""}
                <div class="campo"><label for="fpUbicacion">Ubicación</label><input id="fpUbicacion" value="${esc(p.ubicacion || "")}" placeholder="Ej: E02-N3" autocomplete="off" style="text-transform:uppercase"><span class="ayuda">Estante y nivel donde se guarda (ej. E02-N3, BODEGA-A1)</span></div>
                <div class="campo"><label for="fpMinimo">Stock mínimo</label><input id="fpMinimo" type="number" min="0" value="${aEntero(p.stockMinimo)}"><span class="ayuda">Avisa cuando quede menos</span></div>
                <div id="fpError" class="mensaje-error col-todo oculto"></div>
            </div>
        `,
        alAbrir(raiz) {

            codigos = campoCodigos($("#fpCodigos", raiz), {
                principal: p.codigoBarras || "",
                alternativos: p.codigosAlternativos || [],
                id: producto ? producto.id : null
            });

            if (opciones.codigo) codigos.agregar(opciones.codigo);

            foto = campoFoto($("#fpFoto", raiz), { inicial: producto ? Fotos.producto(producto.id) : null, maximo: 500 });

            const margen = () => {
                const precio = aEntero($("#fpPrecio", raiz).value);
                const costo = aEntero($("#fpCosto", raiz).value);
                $("#fpMargen", raiz).textContent = precio && costo ? `Ganancia ${dinero(precio - costo)} (${Math.round((precio - costo) / precio * 100)}%)` : "";
                const mayor = aEntero($("#fpMayor", raiz).value);
                $("#fpMayorAyuda", raiz).textContent = !mayor ? "Déjelo vacío si no vende por mayor"
                    : precio && mayor >= precio ? "Ojo: es igual o mayor que el precio normal"
                    : costo ? `Ganancia por mayor ${dinero(mayor - costo)} (${Math.round((mayor - costo) / mayor * 100)}%)` : `${Math.round((1 - mayor / (precio || mayor)) * 100)}% menos que el precio normal`;
            };

            ["#fpPrecio", "#fpCosto", "#fpMayor"].forEach(s => $(s, raiz).addEventListener("input", e => {
                e.target.value = e.target.value.trim() ? numero(aEntero(e.target.value)) : "";
                margen();
            }));

            margen();
        },
        botones: [
            ...(producto ? [{
                texto: producto.activo === false ? "Reactivar" : "Desactivar",
                clase: producto.activo === false ? "" : "btn-peligro",
                accion: async cerrar => {
                    const productos = Datos.productos();
                    const r = productos.find(x => x.id === id);
                    if (r.activo !== false && !(await confirmar({ titulo: "Desactivar producto", mensaje: "Dejará de aparecer para vender. Puede reactivarlo después.", textoSi: "Desactivar", peligro: true }))) return;
                    r.activo = r.activo === false;
                    Datos.guardarProductos(productos);
                    cerrar();
                    if (alGuardar) alGuardar();
                }
            }] : []),
            ...(producto ? [{ texto: "Borrar", icono: "basura", clase: "btn-peligro", accion: async cerrar => { if (await confirmarBorrado([id])) { cerrar(); if (alGuardar) alGuardar(); } } }] : []),
            ...(producto ? [{ texto: "Etiqueta", icono: "codigo", accion: () => Codigos.pedirEtiquetas([Datos.producto(id)], "Etiqueta de " + producto.nombre) }] : []),
            { texto: "Cancelar" },
            {
                texto: producto ? "Guardar" : "Crear producto",
                clase: "btn-primario",
                accion: async (cerrar, raiz) => {

                    const error = $("#fpError", raiz);
                    const mostrarError = t => { error.textContent = t; error.classList.remove("oculto"); };

                    const datos = {
                        nombre: $("#fpNombre", raiz).value.trim(),
                        categoria: $("#fpCategoria", raiz).value.trim(),
                        marca: $("#fpMarca", raiz).value.trim(),
                        precio: aEntero($("#fpPrecio", raiz).value),
                        costo: aEntero($("#fpCosto", raiz).value),
                        precioMayor: aEntero($("#fpMayor", raiz).value),
                        mayorDesde: Math.max(0, Number(String($("#fpMayorDesde", raiz).value).replace(",", ".")) || 0),
                        unidad: $("#fpUnidad", raiz).value,
                        ubicacion: $("#fpUbicacion", raiz).value.trim().toUpperCase(),
                        controlaStock: $("#fpControla", raiz).checked,
                        stockMinimo: Math.max(0, aEntero($("#fpMinimo", raiz).value))
                    };

                    // Código escrito y no agregado todavía
                    if (codigos.pendiente() && !codigos.agregar(codigos.pendiente())) { mostrarError("Revise el código de barras que escribió."); return; }

                    const lista = codigos.todos();
                    datos.codigoBarras = lista[0] || "";
                    datos.codigosAlternativos = lista.slice(1);

                    if (!datos.nombre) { mostrarError("Escriba el nombre del producto."); return; }
                    if (datos.precio <= 0) { mostrarError("Escriba el precio de venta."); return; }

                    const productos = Datos.productos();

                    const repetido = lista.map(c => Codigos.buscar(c, id, productos)).find(Boolean);

                    if (repetido) {
                        mostrarError(`Uno de los códigos ya pertenece a «${repetido.nombre}».`);
                        return;
                    }

                    let idFinal = id;

                    if (producto) {
                        Object.assign(productos.find(x => x.id === id), datos);
                    } else {
                        const stock = datos.controlaStock ? Math.max(0, Number(String($("#fpStock", raiz).value).replace(",", ".")) || 0) : 0;
                        const nuevo = Object.assign({ id: nuevoId(), activo: true, creado: new Date().toISOString(), stock }, datos);
                        productos.push(nuevo);
                        idFinal = nuevo.id;
                        if (stock > 0) Datos.registrarMovimiento({ tipo: "ingreso", productoId: nuevo.id, producto: nuevo.nombre, unidades: stock, detalle: "Stock inicial" });
                    }

                    if (!Datos.guardarProductos(productos)) return;

                    if (foto && foto.cambiado) {
                        try {
                            if (foto.valor) await Fotos.guardar("p:" + idFinal, foto.valor);
                            else await Fotos.borrar("p:" + idFinal);
                        } catch (e) {
                            avisar("No se pudo guardar la foto.", "error");
                        }
                    }

                    cerrar();
                    avisar(producto ? "Producto guardado." : "Producto creado.");
                    if (alGuardar) alGuardar(idFinal);
                }
            }
        ]
    });
}


function verFichaProducto(id) {
    if (Sesion.esAdmin()) formularioProducto(id, () => App.refrescar());
}


function ajustarStock(id, alTerminar) {

    const p = Datos.producto(id);

    abrirModal({
        titulo: "Stock · " + p.nombre,
        clase: "angosto",
        html: `
            <p class="texto-2" style="margin-bottom:12px">Stock actual: <strong>${esc(textoStock(p))}</strong></p>
            <div class="rejilla">
                <div class="campo"><label for="asCantidad">Cantidad real (conteo)</label><input id="asCantidad" type="text" inputmode="decimal" value="${Number(p.stock) || 0}"></div>
                <div class="campo"><label for="asMotivo">Motivo</label><select id="asMotivo"><option>Conteo</option><option>Producto dañado</option><option>Pérdida</option><option>Error de ingreso</option></select></div>
            </div>
        `,
        botones: [
            { texto: "Cancelar" },
            {
                texto: "Guardar",
                clase: "btn-primario",
                accion: (cerrar, raiz) => {

                    const productos = Datos.productos();
                    const r = productos.find(x => x.id === id);
                    const nuevo = Math.max(0, Number(String($("#asCantidad", raiz).value).replace(",", ".")) || 0);
                    const diferencia = Math.round((nuevo - Number(r.stock)) * 1000) / 1000;

                    if (diferencia !== 0) {
                        r.stock = nuevo;
                        Datos.guardarProductos(productos);
                        Datos.registrarMovimiento({ tipo: diferencia < 0 && $("#asMotivo", raiz).value !== "Conteo" ? "baja" : "ajuste", productoId: id, producto: r.nombre, unidades: diferencia, detalle: $("#asMotivo", raiz).value });
                        avisar("Stock actualizado.");
                    }

                    cerrar();
                    if (alTerminar) alTerminar();
                }
            }
        ]
    });
}


Modulos.productos = {
    titulo: "Productos",
    icono: "inventario",
    roles: ["admin", "vendedor", "bodega"],
    render: vista => Productos.render(vista)
};


// ==========================================
// EXCEL (se carga solo al exportar o importar: pesa cerca de 1 MB)
// ==========================================

function cargarExcel() {

    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);

    return new Promise((resolver, rechazar) => {
        const s = document.createElement("script");
        s.src = "js/vendor/exceljs.min.js";
        s.onload = () => window.ExcelJS ? resolver(window.ExcelJS) : rechazar(new Error("No se pudo abrir el lector de Excel."));
        s.onerror = () => { s.remove(); rechazar(new Error("No se pudo cargar el lector de Excel. Revise la conexión e intente de nuevo.")); };
        document.head.appendChild(s);
    });
}


// Entrega un archivo binario: en iPhone abre «Compartir» (Guardar en Archivos, WhatsApp…), en lo demás lo descarga
async function entregarArchivo(nombre, blob) {

    // App de Android (.apk): se guarda en el celular y se abre el menú de compartir
    const cap = window.Capacitor;
    if (cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Filesystem && cap.Plugins.Share) {
        try {
            const base64 = await new Promise((resolver, rechazar) => {
                const lector = new FileReader();
                lector.onload = () => resolver(String(lector.result).split(",")[1] || "");
                lector.onerror = () => rechazar(new Error("No se pudo preparar el archivo."));
                lector.readAsDataURL(blob);
            });
            const guardado = await cap.Plugins.Filesystem.writeFile({ path: "archivos/" + nombre, data: base64, directory: "CACHE", recursive: true });
            await cap.Plugins.Share.share({ title: nombre, text: nombre, files: [guardado.uri], dialogTitle: "Guardar o enviar el archivo" });
        } catch (error) {
            if (!/cancel|abort|dismiss/i.test(String((error && error.message) || error))) throw error;
        }
        return;
    }

    try {
        const archivo = new File([blob], nombre, { type: blob.type });
        if (esIOS() && navigator.canShare && navigator.canShare({ files: [archivo] })) {
            await navigator.share({ files: [archivo], title: nombre });
            return;
        }
    } catch (error) {
        if (error && error.name === "AbortError") return;
    }

    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    setTimeout(() => { URL.revokeObjectURL(enlace.href); enlace.remove(); }, 1500);
}
