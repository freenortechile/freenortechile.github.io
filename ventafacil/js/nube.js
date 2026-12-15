// ==========================================
// VENTAFÁCIL — NUBE (varios celulares con los mismos datos)
// Android, iPhone y computador. Cuenta de la tienda = correo + clave (Supabase).
//  - Funciona sin internet: los cambios quedan guardados y se suben al volver la conexión.
//  - Cada registro (producto, venta, movimiento, usuario, cierre) se sincroniza por separado.
//  - Stock: si dos celulares venden el mismo producto antes de sincronizar, se suman las
//    dos rebajas (no se pierde ninguna).
//  - Caja: los dos celulares comparten la caja abierta; los ingresos y retiros se juntan.
//  - Fotos de productos (v1.3): se suben aparte, en grupos chicos, y cada equipo baja solo
//    las fotos que cambiaron. Si fallan, el resto de los datos se sigue sincronizando.
// No sincroniza: la sesión de cada celular, el carrito ni la impresora.
// ==========================================

"use strict";

const Nube = (function () {

    const COLECCIONES = ["productos", "clientes", "ventas", "movimientos", "usuarios", "cierres", "compras"];
    const DOCUMENTOS = ["config", "caja", "contadores"];
    const LOCALES_CONFIG = ["anchoPapel", "imprimirAuto"];
    const CLAVE_ESTADO = "nube_estado";
    const ORDEN_FECHA = ["ventas", "movimientos", "cierres"];

    let cliente = null;
    let usuario = null;
    let canal = null;
    let aplicando = false;
    let ocupado = false;
    let pendienteOtraVez = false;
    let temporizador = null;
    let refresco = null;
    let ultimoError = "";
    let enLinea = navigator.onLine !== false;
    const escuchas = [];

    const ESTADO_VACIO = { ultima: "1970-01-01T00:00:00Z", hashes: {}, base: {}, cuenta: "" };

    // fotos: hashes = lo último subido/bajado por producto; marca = fecha de la nube ya bajada
    const CLAVE_FOTOS = "nube_fotos";
    const FOTOS_VACIO = { ultima: "1970-01-01T00:00:00Z", hashes: {}, marca: {} };
    const COL_FOTOS = "fotos";
    const SUBIR_FOTOS = 10;
    const BAJAR_FOTOS = 8;
    const memoFotos = new Map();
    let aplicandoFotos = false;
    let errorFotos = "";


    // ---------- utilidades ----------

    function configurada() {
        const c = window.NUBE_CONFIG || {};
        return Boolean(c.url && c.clave && window.supabase);
    }

    function canon(v) {
        if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
        if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
        return "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
    }

    function hash(texto) {
        let h = 5381;
        for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
        return (h >>> 0).toString(36) + texto.length.toString(36);
    }

    const hashDe = v => hash(canon(v));

    function leerEstado() {
        try {
            const t = localStorage.getItem(PREFIJO + CLAVE_ESTADO);
            const e = t ? Object.assign(clonar(ESTADO_VACIO), JSON.parse(t)) : clonar(ESTADO_VACIO);
            e.hashes = e.hashes || {};
            e.base = e.base || {};
            return e;
        } catch (x) { return clonar(ESTADO_VACIO); }
    }

    function guardarEstado(e) {
        try { localStorage.setItem(PREFIJO + CLAVE_ESTADO, JSON.stringify(e)); } catch (x) { /* sin espacio */ }
    }

    function leerFotos() {
        try {
            const t = localStorage.getItem(PREFIJO + CLAVE_FOTOS);
            const e = t ? Object.assign(clonar(FOTOS_VACIO), JSON.parse(t)) : clonar(FOTOS_VACIO);
            e.hashes = e.hashes || {};
            e.marca = e.marca || {};
            return e;
        } catch (x) { return clonar(FOTOS_VACIO); }
    }

    function guardarFotos(e) {
        try { localStorage.setItem(PREFIJO + CLAVE_FOTOS, JSON.stringify(e)); } catch (x) { /* sin espacio */ }
    }

    function idDe(coleccion, r) {
        if (!r || typeof r !== "object") return null;
        if (r.id !== undefined && r.id !== null && r.id !== "") return String(r.id);
        if (coleccion === "cierres" && r.numero !== undefined) return "n" + r.numero;
        return null;
    }

    function avisarCambio() {
        escuchas.forEach(f => { try { f(); } catch (e) { /* nada */ } });
    }

    // La tabla no acepta datos vacíos (null): un documento que no existe (caja cerrada) se sube con esta marca
    const VACIO = { _vacio: true };
    const esVacio = d => d === null || d === undefined || (typeof d === "object" && !Array.isArray(d) && d._vacio === true);
    const paraSubir = d => (d === null || d === undefined) ? VACIO : d;

    function valorDocumento(nombre) {
        let v = DB.leer(nombre, null);
        if (nombre === "config" && v) {
            v = Object.assign({}, v);
            LOCALES_CONFIG.forEach(k => delete v[k]);
        }
        return v;
    }

    const numeroStock = v => (typeof v === "number" && isFinite(v)) ? v : (v !== null && v !== "" && isFinite(Number(v)) ? Number(v) : null);
    const redondear = n => Math.round(n * 1000) / 1000;

    function correoValido(c) {
        return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(c || "").trim());
    }


    // ---------- conexión ----------

    function crearCliente() {
        if (cliente || !configurada()) return cliente;
        const c = window.NUBE_CONFIG;
        cliente = window.supabase.createClient(c.url, c.clave, {
            auth: { persistSession: true, autoRefreshToken: true, storageKey: "vftienda-nube-auth" },
            realtime: { params: { eventsPerSecond: 10 } }
        });
        return cliente;
    }

    async function iniciar() {

        if (!configurada()) { avisarCambio(); return; }

        crearCliente();

        try {
            const { data } = await cliente.auth.getSession();
            usuario = data && data.session ? data.session.user : null;
        } catch (e) { usuario = null; }

        cliente.auth.onAuthStateChange((evento, sesion) => {
            usuario = sesion ? sesion.user : null;
            avisarCambio();
        });

        window.addEventListener("online", () => { enLinea = true; avisarCambio(); sincronizar(); });
        window.addEventListener("offline", () => { enLinea = false; avisarCambio(); });
        document.addEventListener("visibilitychange", () => { if (!document.hidden) sincronizar(); });
        setInterval(() => { if (!document.hidden) sincronizar(); }, 30000);

        if (usuario) {
            suscribir();
            sincronizar();
        }

        avisarCambio();
    }

    function suscribir() {

        if (!cliente || !usuario || canal) return;

        try {
            canal = cliente
                .channel("docs-" + usuario.id)
                .on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: "user_id=eq." + usuario.id }, () => {
                    // llegó un cambio de otro celular: se baja enseguida
                    clearTimeout(temporizador);
                    temporizador = setTimeout(sincronizar, 300);
                })
                .subscribe();
        } catch (e) { canal = null; }
    }

    function desuscribir() {
        if (canal && cliente) { try { cliente.removeChannel(canal); } catch (e) { /* nada */ } }
        canal = null;
    }

    function traducirError(m) {
        m = String(m || "");
        if (/invalid login/i.test(m)) return "Correo o clave incorrectos.";
        if (/already registered|already been registered|already exists/i.test(m)) return "Ese correo ya tiene la tienda creada. Desmarque «crear la cuenta» y toque Conectar.";
        if (/password/i.test(m) && /6|short|weak|least/i.test(m)) return "La clave debe tener al menos 6 caracteres.";
        if (/invalid format|validate email/i.test(m)) return "El correo no es válido.";
        if (/email.*confirm|not confirmed/i.test(m)) return "Falta confirmar el correo: revise la bandeja de entrada (y spam) y toque el enlace.";
        if (/fetch|network|failed to fetch/i.test(m)) return "Sin conexión a internet. Intente de nuevo.";
        if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Espere un minuto e intente de nuevo.";
        return m;
    }

    async function entrar(correo, clave, crear) {

        if (!configurada()) throw new Error("La nube no está configurada en esta copia del sistema.");

        crearCliente();

        const r = crear
            ? await cliente.auth.signUp({ email: correo, password: clave })
            : await cliente.auth.signInWithPassword({ email: correo, password: clave });

        if (r.error) throw new Error(traducirError(r.error.message || r.error));

        if (!r.data || !r.data.session) throw new Error("La cuenta se creó, pero hay que confirmar el correo: abra el mensaje que llegó a " + correo + " (revise spam), toque el enlace y después toque Conectar sin marcar «crear».");

        usuario = r.data.session.user;

        const e = leerEstado();
        if (e.cuenta && e.cuenta !== usuario.id) {
            guardarEstado(Object.assign(clonar(ESTADO_VACIO), { cuenta: usuario.id }));
            guardarFotos(clonar(FOTOS_VACIO));
        } else {
            e.cuenta = usuario.id;
            guardarEstado(e);
        }

        suscribir();
        avisarCambio();
        return usuario;
    }

    async function salir() {
        desuscribir();
        try { if (cliente) await cliente.auth.signOut(); } catch (e) { /* nada */ }
        usuario = null;
        guardarEstado(clonar(ESTADO_VACIO));
        guardarFotos(clonar(FOTOS_VACIO));
        errorFotos = "";
        avisarCambio();
    }


    // ---------- subir cambios ----------

    function cambiosPendientes() {

        const estado = leerEstado();
        const lista = [];

        COLECCIONES.forEach(col => {
            const hs = estado.hashes[col] || {};
            const registros = DB.leer(col, []);
            (Array.isArray(registros) ? registros : []).forEach(r => {
                const id = idDe(col, r);
                if (id === null) return;
                const h = hashDe(r);
                if (hs[id] !== h) lista.push({ coleccion: col, id, datos: r, h });
            });
        });

        DOCUMENTOS.forEach(nombre => {
            const v = valorDocumento(nombre);
            const h = hashDe(v);
            const hs = estado.hashes[nombre] || {};
            if (hs._ !== h) lista.push({ coleccion: nombre, id: "_", datos: v, h });
        });

        return lista;
    }

    function marcarSubidos(trozo) {
        const estado = leerEstado();
        trozo.forEach(c => {
            estado.hashes[c.coleccion] = estado.hashes[c.coleccion] || {};
            estado.hashes[c.coleccion][c.id] = c.h;
            if (c.coleccion === "productos") {
                const s = numeroStock(c.datos && c.datos.stock);
                estado.base.productos = estado.base.productos || {};
                if (s !== null) estado.base.productos[c.id] = s; else delete estado.base.productos[c.id];
            }
        });
        guardarEstado(estado);
    }

    const filaDe = c => ({ coleccion: c.coleccion, id: c.id, datos: paraSubir(c.datos) });

    // Justo antes de subir un producto se mira cómo está en la nube: si otro celular lo cambió
    // recién (por ejemplo, vendió), se suman las dos diferencias de stock en vez de pisarlas.
    async function revisarProductos(lista) {

        const prods = lista.filter(c => c.coleccion === "productos");
        if (!prods.length) return;

        const estado = leerEstado();
        const base = estado.base.productos || {};
        const conocidos = estado.hashes.productos || {};
        const cambiados = new Map();

        for (let i = 0; i < prods.length; i += 100) {

            const grupo = prods.slice(i, i + 100);
            const { data, error } = await cliente.from("docs").select("id,datos").eq("coleccion", "productos").in("id", grupo.map(c => c.id));
            if (error) throw error;

            (data || []).forEach(f => {
                const c = grupo.find(x => x.id === String(f.id));
                if (!c || esVacio(f.datos) || typeof f.datos !== "object") return;
                if (hashDe(f.datos) === conocidos[c.id]) return;            // nadie más lo cambió
                const sr = numeroStock(f.datos.stock), sl = numeroStock(c.datos && c.datos.stock), b = base[c.id];
                if (sr === null || sl === null || typeof b !== "number") return;
                const nuevoStock = redondear(sr + (sl - b));
                if (nuevoStock === sl) return;
                c.datos = Object.assign({}, c.datos, { stock: nuevoStock });
                c.h = hashDe(c.datos);
                cambiados.set(c.id, c.datos);
            });
        }

        if (cambiados.size) {
            const productos = DB.leer("productos", []) || [];
            productos.forEach((p, i) => { const k = idDe("productos", p); if (cambiados.has(k)) productos[i] = cambiados.get(k); });
            escribirLocal("productos", productos);
            refrescarPantalla();
        }
    }

    async function empujar() {

        const lista = cambiosPendientes();

        if (!lista.length) return 0;

        await revisarProductos(lista);

        const fallidos = [];

        for (let i = 0; i < lista.length; i += 150) {

            const trozo = lista.slice(i, i + 150);
            const { error } = await cliente.from("docs").upsert(trozo.map(filaDe), { onConflict: "user_id,coleccion,id" });

            if (!error) { marcarSubidos(trozo); continue; }

            if (!navigator.onLine || error.status === 401 || /jwt|fetch|network/i.test(String(error.message))) throw error;

            for (const c of trozo) {
                const r = await cliente.from("docs").upsert([filaDe(c)], { onConflict: "user_id,coleccion,id" });
                if (r.error) fallidos.push(c.coleccion + " " + c.id + ": " + (r.error.message || r.error));
                else marcarSubidos([c]);
            }
        }

        if (fallidos.length) {
            console.warn("[Nube] no se pudieron subir:", fallidos);
            throw new Error(fallidos.length + " cambio(s) no se pudieron subir. Primero: " + fallidos[0]);
        }

        return lista.length;
    }


    // ---------- bajar cambios ----------

    function escribirLocal(clave, valor) {
        aplicando = true;
        try {
            if (valor === null || valor === undefined) DB.borrar(clave);
            else DB.guardar(clave, valor);
        } finally { aplicando = false; }
    }

    function cajaCerrada(id, extraCierres) {
        if (!id) return false;
        const cierres = DB.leer("cierres", []) || [];
        return cierres.some(c => c && c.id === id) || (extraCierres || []).some(c => c && c.id === id);
    }

    // une los ingresos/retiros de la misma caja hechos en dos celulares
    function unirCaja(local, remota) {
        const porId = new Map();
        (remota.movimientos || []).concat(local.movimientos || []).forEach(m => { if (m && m.id) porId.set(m.id, m); });
        const movimientos = Array.from(porId.values()).sort((a, b) => String(a.fecha || "").localeCompare(String(b.fecha || "")));
        return Object.assign({}, remota, { movimientos });
    }

    // documento (config, caja, contadores). forzar = la nube manda
    function aplicarDocumento(fila, estado, forzar, cierresDelLote) {

        const col = fila.coleccion;
        const remoto = esVacio(fila.datos) ? null : fila.datos;
        const hRemoto = hashDe(remoto);

        estado.hashes[col] = estado.hashes[col] || {};

        const actual = valorDocumento(col);
        const sinSubir = hashDe(actual) !== estado.hashes[col]._;

        if (col === "contadores") {
            const local = DB.leer("contadores", {}) || {};
            const unido = Object.assign({}, remoto || {});
            Object.keys(local).forEach(k => { unido[k] = Math.max(Number(unido[k]) || 0, Number(local[k]) || 0); });
            estado.hashes.contadores._ = hRemoto;
            if (canon(unido) !== canon(local)) { escribirLocal("contadores", unido); return true; }
            return false;
        }

        if (col === "caja" && sinSubir && !forzar) {
            const L = actual;
            let resultado = L;
            if (!remoto) {
                if (L && cajaCerrada(L.id, cierresDelLote)) resultado = null;      // el otro celular la cerró
            } else if (!L) {
                if (!cajaCerrada(remoto.id, cierresDelLote)) resultado = remoto;    // el otro celular abrió una caja nueva
            } else if (L.id === remoto.id) {
                resultado = unirCaja(L, remoto);                                   // misma caja: se juntan ingresos y retiros
            } else if (cajaCerrada(L.id, cierresDelLote) && !cajaCerrada(remoto.id, cierresDelLote)) {
                resultado = remoto;
            }
            estado.hashes.caja._ = hRemoto;
            if (canon(resultado) !== canon(L)) { escribirLocal("caja", resultado); return true; }
            return false;
        }

        if (sinSubir && !forzar) return false;

        if (col === "config") {
            const local = DB.leer("config", {}) || {};
            const nuevo = Object.assign({}, remoto || {});
            LOCALES_CONFIG.forEach(k => { if (local[k] !== undefined) nuevo[k] = local[k]; });
            estado.hashes.config._ = hRemoto;
            if (canon(nuevo) === canon(local)) return false;
            escribirLocal("config", nuevo);
            return true;
        }

        estado.hashes[col]._ = hRemoto;
        if (canon(remoto) === canon(actual)) return false;
        escribirLocal(col, remoto);
        return true;
    }

    // Aplica un bloque de filas bajadas de la nube (cada colección se lee y se guarda una vez)
    function aplicarLote(filas, forzar) {

        const estado = leerEstado();
        const listas = {};
        const documentos = [];
        const cierresDelLote = [];
        let cambios = 0;

        estado.base.productos = estado.base.productos || {};

        for (const fila of filas) {

            const col = fila.coleccion;

            if (DOCUMENTOS.includes(col)) { documentos.push(fila); continue; }
            if (!COLECCIONES.includes(col)) continue;

            const datos = esVacio(fila.datos) ? null : fila.datos;
            if (!datos || typeof datos !== "object" || Array.isArray(datos)) continue;
            if (col === "cierres") cierresDelLote.push(datos);

            estado.hashes[col] = estado.hashes[col] || {};

            let L = listas[col];
            if (!L) {
                const leida = DB.leer(col, []);
                const lista = Array.isArray(leida) ? leida : [];
                const pos = new Map();
                lista.forEach((r, i) => { const k = idDe(col, r); if (k !== null && !pos.has(k)) pos.set(k, i); });
                L = listas[col] = { lista, pos, nuevos: new Map(), sucio: false };
            }

            const id = String(fila.id);
            const h = hashDe(datos);
            const stockRemoto = col === "productos" ? numeroStock(datos.stock) : null;

            if (L.nuevos.has(id)) {
                L.nuevos.set(id, datos); estado.hashes[col][id] = h;
                if (col === "productos" && stockRemoto !== null) estado.base.productos[id] = stockRemoto;
                continue;
            }

            const i = L.pos.get(id);

            if (i !== undefined) {

                const local = L.lista[i];
                const hl = hashDe(local);

                if (hl !== estado.hashes[col][id] && !forzar) {
                    // cambio local sin subir
                    if (col === "productos") {
                        const base = estado.base.productos[id];
                        const stockLocal = numeroStock(local.stock);
                        if (typeof base === "number" && stockLocal !== null && stockRemoto !== null) {
                            // stock: se suman las diferencias de los dos celulares
                            const nuevoStock = redondear(stockRemoto + (stockLocal - base));
                            if (nuevoStock !== stockLocal) {
                                L.lista[i] = Object.assign({}, local, { stock: nuevoStock });
                                L.sucio = true;
                                cambios++;
                            }
                        }
                        // lo demás del producto: gana lo de este celular (se sube después)
                        estado.hashes[col][id] = h;
                        if (stockRemoto !== null) estado.base.productos[id] = stockRemoto;
                    }
                    continue;
                }

                estado.hashes[col][id] = h;
                if (col === "productos") { if (stockRemoto !== null) estado.base.productos[id] = stockRemoto; else delete estado.base.productos[id]; }
                if (hl === h) continue;
                L.lista[i] = datos;
            } else {
                L.nuevos.set(id, datos);
                estado.hashes[col][id] = h;
                if (col === "productos" && stockRemoto !== null) estado.base.productos[id] = stockRemoto;
            }

            L.sucio = true;
            cambios++;
        }

        const fechaDe = r => String(r.fecha || r.cerradaEn || r.creado || "");
        Object.keys(listas).forEach(col => {
            const L = listas[col];
            if (!L.sucio) return;
            const lista = Array.from(L.nuevos.values()).reverse().concat(L.lista);
            if (ORDEN_FECHA.includes(col)) lista.sort((a, b) => fechaDe(b).localeCompare(fechaDe(a)));
            escribirLocal(col, lista);
        });

        // los documentos van al final: así la caja ya sabe qué cierres llegaron
        documentos.forEach(fila => { if (aplicarDocumento(fila, estado, forzar, cierresDelLote)) cambios++; });

        guardarEstado(estado);
        return cambios;
    }

    async function traer(todo, forzar, alAvanzar) {

        const estado = leerEstado();
        let desde = todo ? "1970-01-01T00:00:00Z" : estado.ultima;
        let cambios = 0;
        let leidas = 0;

        for (;;) {

            const { data, error } = await cliente
                .from("docs")
                .select("coleccion,id,datos,actualizado")
                .neq("coleccion", COL_FOTOS)
                .gte("actualizado", desde)
                .order("actualizado", { ascending: true })
                .order("id", { ascending: true })
                .limit(1000);

            if (error) throw error;
            if (!data || !data.length) break;

            cambios += aplicarLote(data, forzar);
            leidas += data.length;
            if (alAvanzar) { try { alAvanzar(leidas); } catch (x) { /* nada */ } }
            await new Promise(r => setTimeout(r, 0));

            const ultima = data[data.length - 1].actualizado;
            const e2 = leerEstado();
            e2.ultima = ultima;
            guardarEstado(e2);

            if (data.length < 1000 || ultima === desde) break;
            desde = ultima;
        }

        return cambios;
    }

    // ---------- fotos de productos ----------

    const fotosDisponibles = () => typeof Fotos !== "undefined" && Fotos.listo === true;

    async function asegurarFotos() {
        if (typeof Fotos === "undefined") return false;
        if (!Fotos.listo) { try { await Fotos.cargarCache(); } catch (x) { /* nada */ } }
        return fotosDisponibles();
    }

    // hash de una foto (se recuerda para no recorrer el texto grande cada vez)
    function hashFoto(id, dato) {
        if (!dato) return "-";
        const m = memoFotos.get(id);
        if (m && m.dato === dato) return m.h;
        const h = hash(String(dato));
        memoFotos.set(id, { dato, h });
        return h;
    }

    // fotos de este equipo que la nube todavía no tiene (nuevas, cambiadas o quitadas)
    function fotosPendientes() {

        if (!fotosDisponibles()) return [];

        const e = leerFotos();
        const productos = DB.leer("productos", []);
        const ids = new Set((Array.isArray(productos) ? productos : []).map(p => idDe("productos", p)).filter(Boolean));
        // documentos adjuntos de ventas y compras (PDF o foto) viajan igual que las fotos
        if (typeof Documentos !== "undefined") Documentos.clavesConDocumento().forEach(k => ids.add(k));
        const lista = [];

        Fotos.cache.forEach((dato, clave) => {
            if (!clave.startsWith("p:") || !dato) return;
            const id = clave.slice(2);
            if (!ids.has(id)) return;                              // foto de un producto que ya no existe aquí
            const h = hashFoto(id, dato);
            if (e.hashes[id] !== h) lista.push({ id, dato, h });
        });

        Object.keys(e.hashes).forEach(id => {
            if (e.hashes[id] === "-" || Fotos.cache.get("p:" + id)) return;
            if (ids.has(id)) lista.push({ id, dato: null, h: "-" });   // la foto se quitó en este equipo
        });

        return lista;
    }

    async function empujarFotos() {

        const lista = fotosPendientes();
        if (!lista.length) return 0;

        for (let i = 0; i < lista.length; i += SUBIR_FOTOS) {

            const trozo = lista.slice(i, i + SUBIR_FOTOS);
            const filas = trozo.map(c => ({ coleccion: COL_FOTOS, id: c.id, datos: c.dato ? { d: c.dato } : VACIO }));
            const { data, error } = await cliente.from("docs").upsert(filas, { onConflict: "user_id,coleccion,id" }).select("id,actualizado");

            if (error) throw error;

            const e = leerFotos();
            trozo.forEach(c => { e.hashes[c.id] = c.h; });
            (data || []).forEach(f => { if (f && f.actualizado) e.marca[String(f.id)] = f.actualizado; });
            guardarFotos(e);
        }

        return lista.length;
    }

    // forzar = la nube manda (aunque este equipo tenga otra foto sin subir)
    async function aplicarFoto(fila, forzar) {

        const id = String(fila.id);
        const remoto = (!esVacio(fila.datos) && fila.datos && typeof fila.datos.d === "string") ? fila.datos.d : null;
        const hRemoto = hashFoto(id + "#n", remoto);
        const local = Fotos.cache.get("p:" + id) || null;
        const hLocal = hashFoto(id, local);
        const e = leerFotos();
        const conocido = e.hashes[id] === undefined ? "-" : e.hashes[id];
        let cambio = false;

        if (hLocal === hRemoto) {
            e.hashes[id] = hRemoto;
        } else if (hLocal !== conocido && !forzar) {
            // este equipo cambió la foto y aún no la sube: gana la de aquí (se sube después)
        } else {
            aplicandoFotos = true;
            try {
                if (remoto) await Fotos.guardar("p:" + id, remoto);
                else await Fotos.borrar("p:" + id);
            } finally { aplicandoFotos = false; }
            if (remoto) memoFotos.set(id, { dato: remoto, h: hRemoto });
            e.hashes[id] = hRemoto;
            cambio = true;
        }

        memoFotos.delete(id + "#n");
        if (fila.actualizado) e.marca[id] = fila.actualizado;
        guardarFotos(e);
        return cambio;
    }

    // primero se pide la lista (id + fecha, liviana) y después solo las fotos que cambiaron
    async function traerFotos(todo, forzar, alAvanzar) {

        let desde = todo ? "1970-01-01T00:00:00Z" : leerFotos().ultima;
        let cambios = 0;
        let bajadas = 0;

        for (;;) {

            const { data, error } = await cliente
                .from("docs")
                .select("id,actualizado")
                .eq("coleccion", COL_FOTOS)
                .gte("actualizado", desde)
                .order("actualizado", { ascending: true })
                .order("id", { ascending: true })
                .limit(1000);

            if (error) throw error;
            if (!data || !data.length) break;

            const marca = leerFotos().marca;
            const faltan = data.filter(f => todo || marca[String(f.id)] !== f.actualizado).map(f => String(f.id));

            for (let i = 0; i < faltan.length; i += BAJAR_FOTOS) {

                const grupo = faltan.slice(i, i + BAJAR_FOTOS);
                const r = await cliente.from("docs").select("id,datos,actualizado").eq("coleccion", COL_FOTOS).in("id", grupo);
                if (r.error) throw r.error;

                for (const fila of (r.data || [])) { if (await aplicarFoto(fila, forzar)) cambios++; }

                bajadas += grupo.length;
                if (alAvanzar) { try { alAvanzar(bajadas); } catch (x) { /* nada */ } }
            }

            const ultima = data[data.length - 1].actualizado;
            const e = leerFotos();
            e.ultima = ultima;
            guardarFotos(e);

            if (data.length < 1000 || ultima === desde) break;
            desde = ultima;
        }

        return cambios;
    }

    async function sincronizarFotos() {
        if (!fotosDisponibles()) return;
        try {
            const bajadas = await traerFotos(false, false);
            await empujarFotos();
            errorFotos = "";
            if (bajadas) refrescarPantalla();
        } catch (e) {
            errorFotos = "Fotos: " + traducirError((e && e.message) || e);
            console.warn("[Nube] fotos:", e);
        }
    }

    async function cuentaEnNube() {
        const { count, error } = await cliente.from("docs").select("id", { count: "exact", head: true });
        if (error) throw error;
        return count || 0;
    }


    // ---------- ciclo ----------

    async function sincronizar() {

        if (!cliente || !usuario || !enLinea) return;

        if (ocupado) { pendienteOtraVez = true; return; }

        ocupado = true;
        avisarCambio();

        try {
            const bajados = await traer(false, false);
            await empujar();
            ultimoError = "";
            if (bajados) refrescarPantalla();
            await sincronizarFotos();
        } catch (e) {
            ultimoError = traducirError((e && e.message) || e);
        } finally {
            ocupado = false;
            avisarCambio();
            if (pendienteOtraVez) { pendienteOtraVez = false; setTimeout(sincronizar, 400); }
        }
    }

    function cambio(clave) {

        if (aplicando || !usuario) return;
        if (!COLECCIONES.includes(clave) && !DOCUMENTOS.includes(clave) && clave !== COL_FOTOS) return;

        clearTimeout(temporizador);
        temporizador = setTimeout(sincronizar, 600);
        avisarCambio();
    }

    function refrescarPantalla() {

        clearTimeout(refresco);
        refresco = setTimeout(() => {
            const activo = document.activeElement;
            const escribiendo = activo && /^(INPUT|TEXTAREA|SELECT)$/.test(activo.tagName);
            if (typeof pilaModales !== "undefined" && pilaModales.length) return refrescarPantalla();
            if (escribiendo) return refrescarPantalla();
            if ((location.hash || "").replace("#", "") === "vender") {
                if (typeof Vender !== "undefined" && Vender.refrescar) {
                    try { Vender.refrescar(); } catch (e) { /* nada */ }
                }
                return;
            }
            if (typeof App !== "undefined" && App.refrescar && document.getElementById("vista")) {
                try { App.refrescar(); } catch (e) { /* nada */ }
            }
        }, 700);
    }

    // primera conexión: "nube" = bajar todo y reemplazar este celular; "unir" = juntar lo de aquí con lo de la nube
    async function primeraSincronizacion(modo, alAvanzar) {

        guardarEstado(Object.assign(clonar(ESTADO_VACIO), { cuenta: usuario.id }));
        guardarFotos(clonar(FOTOS_VACIO));

        if (modo === "nube") {
            aplicando = true;
            try { COLECCIONES.concat(DOCUMENTOS).forEach(k => DB.borrar(k)); } finally { aplicando = false; }
            await traer(true, true, alAvanzar);
        } else {
            await traer(true, false, alAvanzar);
            await empujar();
        }

        // fotos: si fallan no se corta la conexión (se reintentan en la próxima sincronización)
        try {
            if (await asegurarFotos()) {
                const avance = alAvanzar ? n => alAvanzar("fotos " + numero(n)) : null;
                await traerFotos(true, modo === "nube", avance);
                await empujarFotos();
                errorFotos = "";
            }
        } catch (e) {
            errorFotos = "Fotos: " + traducirError((e && e.message) || e);
            console.warn("[Nube] fotos:", e);
        }

        ultimoError = "";
        avisarCambio();
        refrescarPantalla();
    }

    function estado() {
        return {
            configurada: configurada(),
            conectado: Boolean(usuario),
            correo: usuario ? usuario.email : "",
            enLinea,
            sincronizando: ocupado,
            pendientes: usuario ? cambiosPendientes().length + fotosPendientes().length : 0,
            fotosPendientes: usuario ? fotosPendientes().length : 0,
            ultima: leerEstado().ultima,
            error: ultimoError || errorFotos
        };
    }

    function alCambiar(f) { escuchas.push(f); }


    // ---------- enganche con DB: cada guardado avisa a la nube ----------

    (function enganchar() {
        const guardar = DB.guardar.bind(DB);
        const borrar = DB.borrar.bind(DB);
        DB.guardar = function (clave, valor) { const ok = guardar(clave, valor); if (ok) cambio(clave); return ok; };
        DB.borrar = function (clave) { borrar(clave); cambio(clave); };
    })();

    // ---------- enganche con Fotos: al guardar o quitar una foto se avisa a la nube ----------

    (function engancharFotos() {
        if (typeof Fotos === "undefined") return;
        ["guardar", "borrar"].forEach(nombre => {
            const original = Fotos[nombre].bind(Fotos);
            Fotos[nombre] = async function (clave, ...resto) {
                const r = await original(clave, ...resto);
                if (!aplicandoFotos && String(clave).startsWith("p:")) cambio(COL_FOTOS);
                return r;
            };
        });
        // respaldo restaurado o datos borrados: se vuelve a comparar todo (no se borra nada en la nube)
        const reemplazar = Fotos.reemplazarTodas.bind(Fotos);
        Fotos.reemplazarTodas = async function (fotos) {
            const r = await reemplazar(fotos);
            const e = leerFotos();
            e.hashes = {};
            guardarFotos(e);
            cambio(COL_FOTOS);
            return r;
        };
    })();


    return { iniciar, entrar, salir, sincronizar, primeraSincronizacion, cuentaEnNube, estado, alCambiar, configurada, correoValido };

})();


// ==========================================
// PANTALLAS: botón de la nube en la barra, cuadro de la nube y conexión
// ==========================================

const NubeUI = {

    textoEstado(e) {
        if (!e.conectado) return "Sin conectar";
        if (!e.enLinea) return "Sin internet (" + e.pendientes + " cambios esperando)";
        if (e.error) return "Con problemas";
        if (e.sincronizando) return "Sincronizando…";
        if (e.pendientes) return "Subiendo cambios…";
        return "Al día";
    },

    // cuadro principal (se abre desde la nube de la barra)
    panel() {

        const e = Nube.estado();
        const admin = typeof Sesion !== "undefined" && Sesion.esAdmin();
        const ultima = e.ultima && e.ultima > "1971" ? fechaHora(e.ultima) : "—";

        const html = !e.configurada
            ? `<div class="mensaje-aviso">La nube no está disponible en esta copia del sistema.</div>`
            : e.conectado ? `
                <div class="ficha-datos" style="margin-bottom:14px">
                    <div style="grid-column:1/-1"><div class="etiqueta">Cuenta de la tienda</div><div class="dato" style="word-break:break-all">${esc(e.correo)}</div></div>
                    <div><div class="etiqueta">Estado</div><div class="dato" id="nbEstado">${esc(this.textoEstado(e))}</div></div>
                    <div><div class="etiqueta">Cambios por subir</div><div class="dato">${numero(e.pendientes)}</div></div>
                    <div><div class="etiqueta">Última descarga</div><div class="dato">${esc(ultima)}</div></div>
                </div>
                ${e.error ? `<div class="mensaje-error" style="margin-bottom:12px">${esc(e.error)}</div>` : ""}
                ${e.fotosPendientes ? `<p class="chico texto-2" style="margin:0 0 10px">Fotos por subir: ${numero(e.fotosPendientes)}</p>` : ""}
                <p class="chico texto-2" style="margin:0">Todos los equipos conectados a esta cuenta (Android, iPhone o computador) ven los mismos productos con sus fotos, ventas, caja, movimientos y usuarios. Sin internet el sistema sigue funcionando y sube los cambios al volver.</p>
                <p class="chico texto-3" style="margin:10px 0 0">No se comparten el carrito ni la impresora de cada equipo.</p>`
            : `
                <p class="texto-2" style="margin:0 0 10px">Conecte este celular a la cuenta de la tienda (un correo y una clave) para ver los mismos datos en todos los celulares.</p>
                ${admin ? "" : `<div class="mensaje-aviso">Solo un administrador puede conectar este celular.</div>`}`;

        const botones = [{ texto: "Cerrar" }];

        if (e.configurada && e.conectado) {
            if (admin) botones.unshift({
                texto: "Desconectar este celular", clase: "btn-peligro",
                accion: async cerrar => {
                    const ok = await confirmar({ titulo: "Desconectar este celular", mensaje: "Este celular dejará de compartir datos. Lo que tiene se queda aquí y en la nube no se borra nada.", textoSi: "Desconectar", peligro: true });
                    if (!ok) return;
                    await Nube.salir();
                    cerrar();
                    avisar("Celular desconectado de la nube.");
                }
            });
            botones.push({
                texto: "Sincronizar ahora", clase: "btn-primario",
                accion: async cerrar => {
                    await Nube.sincronizar();
                    cerrar();
                    const e2 = Nube.estado();
                    if (e2.error) avisar(e2.error, "error"); else avisar("Listo: " + NubeUI.textoEstado(e2).toLowerCase() + ".");
                }
            });
        } else if (e.configurada && admin) {
            botones.push({ texto: "Conectar con la nube", clase: "btn-primario", accion: cerrar => { cerrar(); NubeUI.conectar(); } });
        }

        abrirModal({ titulo: "Nube de la tienda", clase: "angosto", html, botones });
    },

    // cuadro para entrar o crear la cuenta de la tienda
    conectar(opciones = {}) {

        const primerUso = Boolean(opciones.primerUso);

        abrirModal({
            titulo: primerUso ? "Unir este celular a la tienda" : "Conectar con la nube",
            clase: "angosto",
            html: `
                <p class="texto-2" style="margin:0 0 12px">${primerUso
                    ? "Escriba el correo y la clave de la nube de la tienda (los mismos del celular principal). Se descargarán los productos con sus fotos, ventas, caja y usuarios."
                    : "Una sola cuenta para todos los celulares de la tienda. Es distinta del usuario con que se ingresa a vender."}</p>
                <div class="campo"><label for="nbCorreo">Correo de la tienda</label><input id="nbCorreo" type="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="tienda@gmail.com" value=""></div>
                <div class="campo" style="margin-top:10px"><label for="nbClave">Clave de la nube</label><input id="nbClave" type="password" autocomplete="current-password" placeholder="Mínimo 6 caracteres"></div>
                ${primerUso ? "" : '<label class="check" style="margin-top:10px"><input type="checkbox" id="nbCrear"> Es la primera vez: crear la cuenta de la tienda</label>'}
                <div id="nbProgreso" class="chico texto-2 oculto" style="margin-top:10px"></div>
                <div id="nbError" class="mensaje-error oculto" style="margin-top:12px"></div>
            `,
            botones: [
                { texto: "Cancelar" },
                {
                    texto: primerUso ? "Descargar los datos" : "Conectar",
                    clase: "btn-primario",
                    accion: async (cerrar, raiz) => {

                        const error = $("#nbError", raiz);
                        const progreso = $("#nbProgreso", raiz);
                        const fallar = t => { progreso.classList.add("oculto"); error.textContent = t; error.classList.remove("oculto"); };
                        const avanzar = t => { progreso.textContent = t; progreso.classList.remove("oculto"); };
                        const correo = $("#nbCorreo", raiz).value.trim().toLowerCase();
                        const clave = $("#nbClave", raiz).value;
                        const crear = !primerUso && $("#nbCrear", raiz).checked;

                        if (!correo || !clave) { fallar("Escriba el correo y la clave."); return; }
                        if (!Nube.correoValido(correo)) { fallar("El correo no es válido."); return; }
                        if (clave.length < 6) { fallar("La clave debe tener al menos 6 caracteres."); return; }

                        error.classList.add("oculto");
                        avanzar("Conectando…");

                        try {
                            await Nube.entrar(correo, clave, crear);
                            const enNube = await Nube.cuentaEnNube();
                            const hayLocal = Datos.productos().length > 0 || Datos.ventas().length > 0;

                            if (primerUso) {
                                if (!enNube) { await Nube.salir(); fallar("Esa cuenta todavía no tiene datos. Primero conecte el celular principal de la tienda."); return; }
                                await Nube.primeraSincronizacion("nube", n => avanzar(typeof n === "string" ? "Descargando " + n + "…" : "Descargando datos… " + numero(n)));
                                cerrar();
                                location.reload();
                                return;
                            }

                            if (enNube && hayLocal) {
                                cerrar();
                                NubeUI.elegirModo();
                                return;
                            }

                            avanzar(enNube ? "Descargando datos…" : "Subiendo los datos de este celular…");
                            await Nube.primeraSincronizacion(enNube ? "nube" : "unir", n => avanzar(typeof n === "string" ? "Descargando " + n + "…" : "Descargando datos… " + numero(n)));
                            cerrar();
                            avisar(enNube ? "Datos descargados de la nube." : "Listo: los datos de la tienda ya están en la nube.");
                            if (enNube) location.reload();
                        } catch (e) {
                            fallar(String((e && e.message) || e));
                        }
                    }
                }
            ]
        });
    },

    // la nube ya tiene datos y este celular también
    elegirModo() {
        abrirModal({
            titulo: "La nube ya tiene datos",
            clase: "angosto",
            cerrable: false,
            html: `
                <p class="texto-2" style="margin:0 0 12px">Esta cuenta ya tiene información y este celular también tiene la suya. ¿Qué hacemos?</p>
                <p style="margin:0 0 8px"><strong>Usar los de la nube:</strong> este celular queda igual que la nube (se reemplaza lo de aquí). Úselo en el segundo celular.</p>
                <p style="margin:0"><strong>Unir ambos:</strong> se juntan los productos y ventas de los dos. Si algo está en los dos, gana lo de este celular.</p>`,
            botones: [
                { texto: "Desconectar", accion: async cerrar => { await Nube.salir(); cerrar(); } },
                { texto: "Usar los de la nube", accion: async cerrar => { await Nube.primeraSincronizacion("nube"); cerrar(); avisar("Datos descargados de la nube."); location.reload(); } },
                { texto: "Unir ambos", clase: "btn-primario", accion: async cerrar => { await Nube.primeraSincronizacion("unir"); cerrar(); avisar("Datos unidos."); if (typeof App !== "undefined") App.refrescar(); } }
            ]
        });
    },

    // nubecita en la barra superior
    indicador() {

        const barra = document.querySelector(".barra");
        if (!barra || !Nube.configurada()) return;

        let boton = document.getElementById("btnNube");

        if (!boton) {
            boton = document.createElement("button");
            boton.type = "button";
            boton.id = "btnNube";
            boton.className = "btn btn-fantasma btn-icono";
            boton.addEventListener("click", () => NubeUI.panel());
            const reloj = document.getElementById("reloj");
            if (reloj) barra.insertBefore(boton, reloj); else barra.appendChild(boton);
        }

        const e = Nube.estado();
        const color = !e.conectado ? "var(--texto-3)" : (!e.enLinea || e.error || e.pendientes || e.sincronizando) ? "var(--amarillo)" : "var(--verde)";
        const texto = "Nube: " + NubeUI.textoEstado(e);

        boton.style.color = color;
        boton.title = texto;
        boton.setAttribute("aria-label", texto);
        boton.innerHTML = '<svg class="icono" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/>' +
            (e.conectado && e.enLinea && !e.error && !e.pendientes && !e.sincronizando ? '<path d="M9.5 13.5l2 2 3.5-3.5"/>' : "") + '</svg>';
    },

    // botón en la pantalla de bienvenida del segundo celular
    botonPrimerUso() {

        const form = document.getElementById("formPrimerUso");
        if (!form || document.getElementById("puNube") || !Nube.configurada()) return;

        const caja = document.createElement("div");
        caja.style.cssText = "margin-top:18px;padding-top:16px;border-top:1px solid var(--borde, #e3e8ef);text-align:center";
        caja.innerHTML = `<p class="chico texto-2" style="margin:0 0 10px">¿La tienda ya funciona en otro celular conectado a la nube?</p>
            <button type="button" class="btn btn-grande" id="puNube" style="width:100%">Unir este celular a la tienda</button>`;
        form.appendChild(caja);
        caja.querySelector("#puNube").addEventListener("click", () => NubeUI.conectar({ primerUso: true }));
    }
};


Nube.alCambiar(() => NubeUI.indicador());

document.addEventListener("DOMContentLoaded", () => {
    Nube.iniciar();
    new MutationObserver(() => { NubeUI.indicador(); NubeUI.botonPrimerUso(); }).observe(document.body, { childList: true });
    NubeUI.indicador();
    NubeUI.botonPrimerUso();
});
