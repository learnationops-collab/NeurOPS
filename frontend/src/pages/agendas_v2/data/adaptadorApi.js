// Adaptador de guardado contra el backend (/api/agendas-v2, docs/agendas_v2_api.md). Mismo contrato que
// adaptadorLocal.js. Usa la instancia `api` de la app, así que la sesión (JWT) y el token CSRF van solos.
//
// Detalles propios de la API:
//   - guardar() manda PATCH con los campos que cambiaron si el documento ya existe en el servidor;
//     si no (o si el servidor no lo encuentra), PUT con el documento entero.
//   - alCambiar() consulta /version cada 15 s con la pestaña visible (5 s con Stats a la vista, y cada 30 s
//     escondida si los avisos del navegador están prendidos: ritmo()) y al volver a ella. Las versiones
//     que devuelven nuestras propias escrituras cuentan como conocidas: guardar no provoca una recarga.
//   - Las reservas las crea solo la página pública (/api/agendas-v2/publico/reservas), que las escribe
//     en la operación (Appointment + FinancialAgenda). Thalamus solo las lee; no las cancela.
//   - cargar() trae `lectura` (el `solo_lectura` del servidor): con él, el almacén no escribe nada.

import api from '../../../services/api';
import { COLECCIONES } from '../core/normalizar';

const CADA = 15000, RAPIDO = 5000, OCULTO = 30000;
// El ritmo es uno por pestaña (lo fija Stats y los avisos): lo comparten todos los almacenes.
const ritmo = { rapido: false, oculto: false };
let despertar = null;

// Error de axios → error con el código que entiende msgError() del almacén.
export function errorDeApi(e) {
    const st = e && e.response ? e.response.status : null;
    const datos = e && e.response && e.response.data && typeof e.response.data === 'object' ? e.response.data : {};
    const err = new Error(datos.message || datos.error || (e && e.message) || 'Falló el pedido');
    err.status = st;
    if (st === 403) err.code = 'invalid_argument';
    else if (st === 401) err.code = 'revoked';
    else if (!st) err.code = (e && (e.code === 'ERR_CANCELED' || e.name === 'CanceledError')) ? 'cancelado' : 'unavailable';
    else err.code = datos.code || 'error';
    return err;
}

const estado = (e) => (e && e.response ? e.response.status : null);

// El estado trae cada colección como lista de documentos con id (como adaptadorLocal); por las dudas
// también acepta un objeto {id: doc}.
function lista(x) {
    if (Array.isArray(x)) return x;
    if (x && typeof x === 'object') return Object.entries(x).map(([id, doc]) => ({ ...doc, id }));
    return [];
}

export function crearAdaptadorApi() {
    let version = null;      // última versión conocida (la de cargar o la de nuestras escrituras)
    let ajeno = false;       // una escritura nuestra saltó más de una versión: alguien más guardó en el medio
    let enVuelo = 0;         // escrituras nuestras sin respuesta todavía
    const enServidor = new Set();  // 'col/id' que el servidor ya tiene (para elegir PATCH o PUT)

    // Anota la versión que devolvió una escritura nuestra.
    function notar(v) {
        if (typeof v !== 'number') return;
        if (version != null && v > version + enVuelo) ajeno = true;
        if (version == null || v > version) version = v;
    }

    // Corre una escritura que sube la versión.
    async function escribir(fn) {
        enVuelo++;
        try {
            const r = await fn();
            notar(r && r.data ? r.data.version : undefined);
            return r ? r.data : null;
        } catch (e) {
            throw errorDeApi(e);
        } finally {
            enVuelo--;
        }
    }

    return {
        tipo: 'api',

        async cargar() {
            let data;
            try { ({ data } = await api.get('/agendas-v2/estado')); } catch (e) { throw errorDeApi(e); }
            data = data || {};
            const cols = {};
            enServidor.clear();
            COLECCIONES.forEach(c => {
                cols[c] = lista(data.cols && data.cols[c]);
                cols[c].forEach(x => { if (x && x.id) enServidor.add(c + '/' + x.id); });
            });
            if (typeof data.version === 'number') version = data.version;
            ajeno = false;
            // solo_lectura: lo decide el servidor por el rol (el setter mira; la dirección configura).
            return {
                cols, perfil: data.perfil || null, integ: data.integ || null, reservas: Array.isArray(data.reservas) ? data.reservas : [],
                zona: data.zona || null, lectura: data.solo_lectura === true,
                elegibles: Array.isArray(data.elegibles) ? data.elegibles : null,
            };
        },

        guardar(col, id, data, campos) {
            const k = col + '/' + id;
            return escribir(async () => {
                let r;
                if (campos && enServidor.has(k)) {
                    try {
                        r = await api.patch(`/agendas-v2/${col}/${id}`, campos);
                    } catch (e) {
                        if (estado(e) !== 404) throw e;
                        // El servidor no lo tiene (lo borró otro, o nunca llegó): va entero.
                        enServidor.delete(k);
                        r = await api.put(`/agendas-v2/${col}/${id}`, data);
                    }
                } else {
                    r = await api.put(`/agendas-v2/${col}/${id}`, data);
                }
                enServidor.add(k);
                return r;
            });
        },

        borrar(col, id) {
            const k = col + '/' + id;
            enServidor.delete(k);
            return escribir(async () => {
                try { return await api.delete(`/agendas-v2/${col}/${id}`); } catch (e) {
                    if (estado(e) === 404) return null; // ya no estaba
                    throw e;
                }
            });
        },

        // El perfil es del usuario de la sesión: no sube la versión compartida.
        async guardarPerfil(perfil) {
            try { const { data } = await api.put('/agendas-v2/perfil', perfil); return data; } catch (e) { throw errorDeApi(e); }
        },

        guardarInteg(integ) {
            return escribir(() => api.put('/agendas-v2/integraciones', integ));
        },

        // Configuración con IA (Configuración › Con IA): el prompt y la importación del JSON.
        // Con `evento`, el prompt para editar ese evento (lleva su configuración actual).
        // destino: el id de un evento (editarlo), {funnel} (completar ese funnel) o nada (uno nuevo).
        async promptPaquete(destino) {
            const params = typeof destino === 'string' ? { evento: destino } : destino;
            try {
                const { data } = params
                    ? await api.get('/agendas-v2/paquete/prompt', { params })
                    : await api.get('/agendas-v2/paquete/prompt');
                return data.prompt;
            } catch (e) { throw errorDeApi(e); }
        },
        // simular: solo valida y devuelve {resumen}. Si no, crea todo y devuelve {resumen, creados}; con
        // `evento`, lo escribe encima de ese evento y devuelve {resumen, editados}.
        // Con errores de validación rechaza con e.errores (lista de textos).
        async importarPaquete(paquete, simular, destino) {
            const extra = typeof destino === 'string' ? { evento: destino } : (destino || {});
            try {
                const r = await api.post('/agendas-v2/paquete', { paquete, simular: !!simular, ...extra });
                if (!simular) notar(r.data && r.data.version);
                return r.data;
            } catch (e) {
                const err = errorDeApi(e);
                const datos = e && e.response && e.response.data;
                if (datos && Array.isArray(datos.errores)) err.errores = datos.errores;
                throw err;
            }
        },

        // Closers reales de la app (Team suma personas solo desde acá). rol 'setter': los setters, que
        // tienen su link en los funnels de setting.
        async usuarios(rol) {
            try { const { data } = await api.get('/agendas-v2/usuarios', { params: rol ? { rol } : undefined }); return Array.isArray(data && data.usuarios) ? data.usuarios : []; } catch (e) { throw errorDeApi(e); }
        },

        // Lo ocupado en el Google Calendar de cada persona entre desde y hasta (ms), para Available:
        // {persona_id: {estado: 'ok' | 'error' | 'sin_google' | 'sin_usuario', franjas: [[inicio, fin]]}}.
        async ocupacion(desde, hasta) {
            try { const { data } = await api.get('/agendas-v2/ocupacion', { params: { desde, hasta }, skipBugReport: true }); return (data && data.ocupacion) || {}; } catch (e) { throw errorDeApi(e); }
        },

        // La ficha de Closing de cada agenda que empieza entre desde y hasta (ms), para el Filtro completo de
        // Available: {appointment_id: {fuente, setter, pre_call, post_call, asistio, ...}}, sin el contacto del lead.
        async fichas(desde, hasta) {
            try { const { data } = await api.get('/agendas-v2/fichas', { params: { desde, hasta }, skipBugReport: true }); return (data && data.fichas) || {}; } catch (e) { throw errorDeApi(e); }
        },

        async crearReserva() {
            const e = new Error('Con la API, las reservas se crean solo desde la página pública del lead (POST /api/agendas-v2/publico/reservas).');
            e.code = 'no_soportado';
            throw e;
        },

        // Las agendas viven en la operación (Appointment): las cancela o reprograma el closer en NeurOPS.
        async cancelarReserva() {
            const e = new Error('Las agendas se cancelan o reprograman desde NeurOPS.');
            e.code = 'no_soportado';
            throw e;
        },

        // Qué tan seguido se pregunta: `rapido` (Stats a la vista, 5 s) y `oculto` (avisos del navegador
        // prendidos: sigue preguntando con la pestaña escondida, cada 30 s).
        ritmo(r) { Object.assign(ritmo, r); if (despertar) despertar(); },

        alCambiar(cb) {
            let vivo = true, pidiendo = false, t = null;
            const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
            async function consultar() {
                // Con una escritura nuestra en vuelo, la versión nueva todavía no es "conocida": se espera a la próxima.
                if (!vivo || pidiendo || (!visible() && !ritmo.oculto) || enVuelo > 0) return;
                pidiendo = true;
                try {
                    const { data } = await api.get('/agendas-v2/version', { skipBugReport: true });
                    const v = data ? data.version : undefined;
                    if (!vivo || typeof v !== 'number' || enVuelo > 0) return;
                    if (v !== version || ajeno) {
                        version = v;
                        ajeno = false;
                        cb();
                    }
                } catch { /* sin red: se reintenta en la próxima vuelta */ } finally {
                    pidiendo = false;
                }
            }
            const espera = () => (!visible() ? OCULTO : ritmo.rapido ? RAPIDO : CADA);
            const programar = () => { clearTimeout(t); t = setTimeout(async () => { await consultar(); if (vivo) programar(); }, espera()); };
            despertar = programar;
            programar();
            const alVolver = () => { if (visible()) consultar(); programar(); };
            document.addEventListener('visibilitychange', alVolver);
            return () => {
                vivo = false;
                clearTimeout(t);
                if (despertar === programar) despertar = null;
                document.removeEventListener('visibilitychange', alVolver);
            };
        },
    };
}
