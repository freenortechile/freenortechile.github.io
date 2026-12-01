// ==========================================
// VENTAFÁCIL (APK) — PALETAS DE COLOR
// Rosa (por defecto), lila y menta. La elección se guarda en el equipo.
// Se carga en <head> para pintar sin parpadeo.
// ==========================================

(function () {

    "use strict";

    var CLAVE = "fn-paleta";

    var PALETAS = {
        rosa:  { nombre: "Rosa",  detalle: "Cálida y femenina",     colores: ["#db2777", "#fbcfe8", "#fdf2f8"], barra: "#db2777" },
        lila:  { nombre: "Lila",  detalle: "Suave y elegante",      colores: ["#7c3aed", "#ddd6fe", "#f5f3ff"], barra: "#7c3aed" },
        menta: { nombre: "Menta", detalle: "Fresca y tranquila",    colores: ["#0d8a7a", "#b5eadf", "#ecfdf9"], barra: "#0d8a7a" }
    };

    var PALETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.8-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/></svg>';

    var raiz = document.documentElement;

    function leer() {
        try {
            var valor = localStorage.getItem(CLAVE);
            return PALETAS[valor] ? valor : "rosa";
        } catch (error) {
            return "rosa";
        }
    }

    function guardar(nombre) {
        try {
            localStorage.setItem(CLAVE, nombre);
        } catch (error) { /* vale solo mientras esté abierta */ }
    }

    function barra(nombre) {
        var meta = document.querySelector('meta[name="theme-color"]');
        if (!meta) return;
        meta.setAttribute("data-claro", PALETAS[nombre].barra);
        if (raiz.getAttribute("data-tema") !== "oscuro") meta.setAttribute("content", PALETAS[nombre].barra);
    }

    function aplicar(nombre) {
        if (nombre === "rosa") raiz.removeAttribute("data-paleta");
        else raiz.setAttribute("data-paleta", nombre);
        barra(nombre);
    }

    function abrirSelector() {

        var actual = leer();

        var cuerpo = Object.keys(PALETAS).map(function (clave) {
            var p = PALETAS[clave];
            return '<button type="button" class="paleta-opcion ' + (clave === actual ? "activa" : "") + '" data-paleta="' + clave + '">' +
                '<span class="paleta-muestra">' + p.colores.map(function (c) { return '<span style="background:' + c + '"></span>'; }).join("") + '</span>' +
                '<span><div class="paleta-nombre">' + p.nombre + '</div><div class="paleta-detalle">' + p.detalle + '</div></span>' +
                '</button>';
        }).join("");

        var ventana = abrirModal({
            titulo: "Colores del sistema",
            clase: "angosto",
            html: '<div class="paletas">' + cuerpo + '</div>' +
                  '<p class="chico texto-2" style="margin-top:12px">El modo claro u oscuro se cambia con el botón de la luna.</p>',
            botones: [{ texto: "Listo", clase: "btn-primario" }]
        });

        ventana.raiz.addEventListener("click", function (evento) {
            var boton = evento.target.closest("[data-paleta]");
            if (!boton) return;
            guardar(boton.dataset.paleta);
            aplicar(boton.dataset.paleta);
            Array.prototype.forEach.call(ventana.raiz.querySelectorAll("[data-paleta]"), function (b) {
                b.classList.toggle("activa", b === boton);
            });
        });
    }

    function crearBoton() {

        var barraSuperior = document.querySelector(".barra");

        if (!barraSuperior || document.getElementById("btnPaleta")) return;

        var boton = document.createElement("button");
        boton.type = "button";
        boton.id = "btnPaleta";
        boton.className = "btn btn-fantasma btn-icono";
        boton.title = "Cambiar colores";
        boton.setAttribute("aria-label", "Cambiar colores");
        boton.innerHTML = PALETA;
        boton.addEventListener("click", abrirSelector);

        var tema = document.getElementById("btnTema");
        var espacio = barraSuperior.querySelector(".espacio");

        if (tema) barraSuperior.insertBefore(boton, tema);
        else if (espacio && espacio.nextSibling) barraSuperior.insertBefore(boton, espacio.nextSibling);
        else barraSuperior.appendChild(boton);
    }

    window.Paleta = { leer: leer, aplicar: aplicar, abrir: abrirSelector };

    aplicar(leer());

    document.addEventListener("DOMContentLoaded", function () {
        barra(leer());
        crearBoton();
        // el sistema vuelve a dibujar la barra al entrar o salir: se pone el botón de nuevo
        new MutationObserver(crearBoton).observe(document.body, { childList: true });
    });

})();
