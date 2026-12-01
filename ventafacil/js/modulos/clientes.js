"use strict";

const Clientes = {

    texto: "",
    estado: "activos",


    render(vista) {

        const admin = Sesion.esAdmin();

        vista.innerHTML = `
            <div class="tarjeta">
                <div class="barra-herramientas">
                    <div class="buscar" style="flex:1;min-width:220px">
                        ${icono("buscar")}
                        <input id="clBuscar" placeholder="Buscar por RUT, razón social o giro" value="${esc(this.texto)}" autocomplete="off">
                    </div>
                    <select id="clEstado" aria-label="Estado" style="width:auto">
                        <option value="activos" ${this.estado === "activos" ? "selected" : ""}>Activos</option>
                        <option value="inactivos" ${this.estado === "inactivos" ? "selected" : ""}>Desactivados</option>
                        <option value="todos" ${this.estado === "todos" ? "selected" : ""}>Todos</option>
                    </select>
                    <button class="btn btn-primario" id="clNuevo">${icono("mas")} Nuevo cliente</button>
                </div>
                <div id="clTabla"></div>
            </div>
        `;

        $("#clBuscar").addEventListener("input", evento => {
            this.texto = evento.target.value;
            this.pintar();
        });

        $("#clEstado").addEventListener("change", evento => {
            this.estado = evento.target.value;
            this.pintar();
        });

        $("#clNuevo").addEventListener("click", () => this.formulario(null, () => this.pintar()));

        $("#clTabla").addEventListener("click", evento => {
            const boton = evento.target.closest("[data-accion]");
            if (!boton) return;
            if (boton.dataset.accion === "editar") this.formulario(boton.dataset.id, () => this.pintar());
            if (boton.dataset.accion === "estado" && admin) {
                const resultado = this.cambiarActivo(boton.dataset.id, boton.dataset.activo !== "true");
                if (resultado.ok) {
                    avisar(resultado.cliente.activo ? "Cliente activado." : "Cliente desactivado.");
                    this.pintar();
                } else {
                    avisar(resultado.error, "error");
                }
            }
        });

        this.pintar();
    },


    filtrados() {

        return this.buscar(this.texto).filter(c => {
            if (this.estado === "activos") return c.activo !== false;
            if (this.estado === "inactivos") return c.activo === false;
            return true;
        });
    },


    pintar() {

        const contenedor = $("#clTabla");
        if (!contenedor) return;

        const lista = this.filtrados();
        const admin = Sesion.esAdmin();

        if (!Datos.clientes().length) {
            contenedor.innerHTML = vacioHTML("usuarios", "Aún no hay clientes", "Agregue los datos que usará al facturar.");
            return;
        }

        if (!lista.length) {
            contenedor.innerHTML = vacioHTML("buscar", "Sin resultados");
            return;
        }

        contenedor.innerHTML = `
            <div class="tabla-contenedor">
                <table class="tabla">
                    <thead><tr><th>RUT</th><th>Razón social</th><th>Giro</th><th>Contacto</th><th>Estado</th><th></th></tr></thead>
                    <tbody>${lista.map(c => `
                        <tr class="${c.activo === false ? "anulada" : ""}">
                            <td class="nowrap negrita">${esc(c.rut)}</td>
                            <td><div class="celda-titulo">${esc(c.razonSocial)}</div><div class="celda-sub">${esc([c.direccion, c.comuna].filter(Boolean).join(", "))}</div></td>
                            <td>${esc(c.giro || "—")}</td>
                            <td><div>${esc(c.telefono || "—")}</div><div class="celda-sub">${esc(c.email || "")}</div></td>
                            <td>${c.activo === false ? '<span class="badge">Desactivado</span>' : '<span class="badge b-ok">Activo</span>'}</td>
                            <td class="acciones">
                                <button class="btn btn-chico" data-accion="editar" data-id="${c.id}">${icono("editar")} Editar</button>
                                ${admin ? `<button class="btn btn-chico" data-accion="estado" data-id="${c.id}" data-activo="${c.activo !== false}">${c.activo === false ? "Activar" : "Desactivar"}</button>` : ""}
                            </td>
                        </tr>`).join("")}</tbody>
                </table>
            </div>
            <div class="pie-tabla"><span>${plural(lista.length, "cliente", "clientes")}</span></div>
        `;
    },


    formulario(id, alGuardar) {

        const actual = id ? Datos.cliente(id) : null;
        if (id && !actual) return;

        abrirModal({
            titulo: actual ? "Editar cliente" : "Nuevo cliente",
            clase: "ancho",
            html: `
                <div class="rejilla rejilla-2">
                    <div class="campo"><label class="requerido" for="clRut">RUT</label><input id="clRut" value="${esc(actual ? actual.rut : "")}" placeholder="12.345.678-9" autocomplete="off"></div>
                    <div class="campo"><label class="requerido" for="clRazon">Razón social</label><input id="clRazon" value="${esc(actual ? actual.razonSocial : "")}" autocomplete="organization"></div>
                    <div class="campo col-todo"><label for="clGiro">Giro</label><input id="clGiro" value="${esc(actual ? actual.giro : "")}" placeholder="Actividad comercial"></div>
                    <div class="campo col-todo"><label for="clDireccion">Dirección</label><input id="clDireccion" value="${esc(actual ? actual.direccion : "")}" autocomplete="street-address"></div>
                    <div class="campo"><label for="clComuna">Comuna</label><input id="clComuna" value="${esc(actual ? actual.comuna : "")}" autocomplete="address-level2"></div>
                    <div class="campo"><label for="clRegion">Región</label><input id="clRegion" value="${esc(actual ? actual.region : "")}" autocomplete="address-level1"></div>
                    <div class="campo"><label for="clTelefono">Teléfono</label><input id="clTelefono" type="tel" value="${esc(actual ? actual.telefono : "")}" autocomplete="tel"></div>
                    <div class="campo"><label for="clCorreo">Correo</label><input id="clCorreo" type="email" value="${esc(actual ? actual.email : "")}" autocomplete="email"></div>
                    <div id="clError" class="mensaje-error col-todo oculto"></div>
                    <div class="col-todo"><button class="btn btn-primario btn-grande" id="clGuardar" type="button">${icono("check")} Guardar cliente</button></div>
                </div>
            `,
            alAbrir(raiz, cerrar) {

                $("#clRut", raiz).addEventListener("blur", evento => {
                    if (evento.target.value.trim()) evento.target.value = formatearRut(evento.target.value);
                });

                $("#clGuardar", raiz).addEventListener("click", () => {
                    const resultado = Clientes.guardar({
                        id: actual ? actual.id : null,
                        rut: $("#clRut", raiz).value,
                        razonSocial: $("#clRazon", raiz).value,
                        giro: $("#clGiro", raiz).value,
                        direccion: $("#clDireccion", raiz).value,
                        comuna: $("#clComuna", raiz).value,
                        region: $("#clRegion", raiz).value,
                        telefono: $("#clTelefono", raiz).value,
                        email: $("#clCorreo", raiz).value
                    });

                    if (!resultado.ok) {
                        const error = $("#clError", raiz);
                        error.textContent = resultado.error;
                        error.classList.remove("oculto");
                        return;
                    }

                    cerrar();
                    avisar(actual ? "Cliente actualizado." : "Cliente guardado.");
                    if (typeof alGuardar === "function") alGuardar(resultado.cliente);
                });
            }
        });
    },


    guardar(datos) {

        const rut = formatearRut(String(datos.rut || "").trim());
        const razonSocial = String(datos.razonSocial || "").trim();

        if (!validarRut(rut)) return { ok: false, error: "El RUT no es válido.", cliente: null };
        if (!razonSocial) return { ok: false, error: "Escriba la razón social.", cliente: null };

        const lista = Datos.clientes();
        const rutLimpio = limpiarRut(rut);
        const duplicado = lista.find(c => c.id !== datos.id && limpiarRut(c.rut) === rutLimpio);

        if (duplicado) return { ok: false, error: "Ese RUT ya está registrado.", cliente: null };

        const actual = datos.id ? lista.find(c => c.id === datos.id) : null;
        const ahora = new Date().toISOString();
        const cliente = {
            id: actual ? actual.id : nuevoId(),
            rut,
            razonSocial,
            giro: String(datos.giro || "").trim(),
            direccion: String(datos.direccion || "").trim(),
            comuna: String(datos.comuna || "").trim(),
            region: String(datos.region || "").trim(),
            telefono: String(datos.telefono || "").trim(),
            email: String(datos.email || "").trim(),
            activo: actual ? actual.activo !== false : true,
            creado: actual ? actual.creado || ahora : ahora,
            actualizado: ahora
        };

        if (actual) {
            const indice = lista.indexOf(actual);
            lista[indice] = cliente;
        } else {
            lista.unshift(cliente);
        }

        if (!Datos.guardarClientes(lista)) return { ok: false, error: "No se pudo guardar el cliente.", cliente: null };

        return { ok: true, error: "", cliente };
    },


    cambiarActivo(id, activo) {

        const lista = Datos.clientes();
        const cliente = lista.find(c => c.id === id);
        if (!cliente) return { ok: false, error: "El cliente no existe.", cliente: null };

        cliente.activo = Boolean(activo);
        cliente.actualizado = new Date().toISOString();

        if (!Datos.guardarClientes(lista)) return { ok: false, error: "No se pudo guardar el cliente.", cliente: null };

        return { ok: true, error: "", cliente };
    },


    buscar(texto, soloActivos = false) {

        const palabras = normalizar(String(texto || "")).split(/\s+/).filter(Boolean);

        return Datos.clientes()
            .filter(c => !soloActivos || c.activo !== false)
            .filter(c => {
                if (!palabras.length) return true;
                const pajar = normalizar([c.rut, c.razonSocial, c.giro, c.email, limpiarRut(c.rut)].join(" "));
                return palabras.every(palabra => pajar.includes(palabra));
            })
            .sort((a, b) => a.razonSocial.localeCompare(b.razonSocial));
    },


    seleccionar(alElegir) {

        abrirModal({
            titulo: "Seleccionar cliente",
            clase: "ancho",
            html: `
                <div class="buscar" style="margin-bottom:12px">${icono("buscar")}<input id="clSelBuscar" placeholder="Buscar por RUT o razón social" autocomplete="off"></div>
                <div id="clSelLista"></div>
                <button class="btn btn-primario" id="clSelNuevo" type="button" style="margin-top:12px">${icono("mas")} Nuevo cliente</button>
            `,
            alAbrir(raiz, cerrar) {

                const pintar = () => {
                    const lista = Clientes.buscar($("#clSelBuscar", raiz).value, true);
                    $("#clSelLista", raiz).innerHTML = lista.length
                        ? `<div class="lista-busqueda">${lista.slice(0, 30).map(c => `
                            <button type="button" data-elegir="${c.id}">
                                <div class="negrita">${esc(c.razonSocial)}</div>
                                <div class="chico texto-2">${esc(c.rut)}${c.giro ? " · " + esc(c.giro) : ""}</div>
                            </button>`).join("")}</div>`
                        : vacioHTML("usuarios", "No se encontraron clientes");
                };

                $("#clSelBuscar", raiz).addEventListener("input", pintar);
                $("#clSelLista", raiz).addEventListener("click", evento => {
                    const boton = evento.target.closest("[data-elegir]");
                    if (!boton) return;
                    const cliente = Datos.cliente(boton.dataset.elegir);
                    if (!cliente || cliente.activo === false) return;
                    cerrar();
                    alElegir(cliente);
                });
                $("#clSelNuevo", raiz).addEventListener("click", () => {
                    Clientes.formulario(null, cliente => {
                        cerrar();
                        alElegir(cliente);
                    });
                });

                pintar();
            }
        });
    }
};


Modulos.clientes = {
    titulo: "Clientes",
    icono: "usuarios",
    roles: ["admin", "vendedor"],
    render: vista => Clientes.render(vista)
};
