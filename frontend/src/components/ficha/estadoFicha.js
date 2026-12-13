/**
 * Adaptador delgado entre el JSON de `GET /api/ficha/lead` y el cascarón del modal.
 *
 * NO es la máquina de estados: qué pestaña se abre por defecto lo decide el backend
 * en `app/services/estado_lead.py` y llega en `estado.pestana_por_defecto`. Acá solo
 * se hacen tres cosas que el servidor no puede hacer por nosotros:
 *
 *   1. Traducir claves de pestaña a rótulos y ordenarlas siempre igual.
 *   2. Sacar las pestañas que el rol no puede ver, según el bloque `permisos`.
 *   3. Si la pestaña por defecto que manda el servidor no está entre las visibles,
 *      caer a la primera que sí: un modal que abre en una pestaña que no existe se
 *      ve vacío y parece roto.
 *
 * Todo tolera `null` y claves ausentes: el contrato dice que los campos que faltan
 * vienen en `null`, pero un payload a medio camino (un 500 parcial, un fixture
 * viejo) no puede tumbar el modal.
 */

// El orden del catálogo es el orden del tablist. No se reordena por estado.
export const PESTANAS = [
    // Tiene también las notas del equipo, en dos hilos: la vieja pestaña Comunicación (ADR-W346).
    { id: 'conf', label: 'Confirmación', permiso: null },
    // La triage reporta su llamada con su propio recorrido (`triar`), en la misma pestaña.
    { id: 'resultado', label: 'Resultado', permiso: ['reportar', 'triar'] },
    { id: 'acciones', label: 'Acciones', permiso: 'cobrar' },
    // Fulfillment mira lo mismo que Acciones desde el otro lado: una cobra, la otra entrega. El
    // permiso es el de cobro porque la audiencia es la misma (dirección y closer).
    { id: 'ful', label: 'Fulfillment', permiso: 'academia' },
    { id: 'hist', label: 'Adquisición', permiso: null },
    // Todo lo del lead por tramos, de la primera palabra clave a sus meses en la Academia (23/10/2026).
    { id: 'bita', label: 'Bitácora', permiso: null },
    // Las notas de Gemini de las sesiones de Meet con el lead (04/11/2026).
    { id: 'meet', label: 'Reuniones', permiso: null },
    { id: 'form', label: 'Formulario', permiso: null },
];

// Sin nada que confirmar (`estado.confirmable` en false: la llamada ya pasó, venta, descarte) la
// pestaña Confirmación tiene solo los hilos: se llama «Notas» y va al final, donde estaba Comunicación.
const NOTAS = { id: 'conf', label: 'Notas', permiso: null, icono: 'notas' };

const ORDEN = PESTANAS.map(p => p.id);

/** Lista segura: lo que no es array es lista vacía, no un crash aguas abajo. */
const lista = (v) => (Array.isArray(v) ? v : []);

/**
 * Un permiso ausente o `null` NO esconde nada: significa "el servidor no opinó".
 * Solo un `false` explícito saca la pestaña. Al revés escondería media ficha cada
 * vez que el backend olvide una clave.
 */
const vetado = (permisos, clave) => (Array.isArray(clave)
    // Con varias claves alcanza una: se veta solo si el servidor negó todas y dio alguna.
    ? clave.every(k => permisos?.[k] !== true) && clave.some(k => vetado(permisos, k))
    : !!permisos && permisos[clave] === false);

export const pestanasVisibles = (ficha) => {
    const estado = ficha?.estado || {};
    const permisos = ficha?.permisos || null;
    const declaradas = lista(estado.pestanas);
    // Sin lista del servidor se muestran todas las que el rol puede ver: es mejor
    // una ficha completa que una ficha vacía.
    const claves = declaradas.length ? declaradas : ORDEN;
    const visibles = PESTANAS
        .filter(p => claves.includes(p.id))
        .filter(p => !(p.permiso && vetado(permisos, p.permiso)));
    if (estado.confirmable !== false || !visibles.some(p => p.id === 'conf')) return visibles;
    return [...visibles.filter(p => p.id !== 'conf'), NOTAS];
};

export const pestanaPorDefecto = (ficha) => {
    const visibles = pestanasVisibles(ficha);
    if (!visibles.length) return null;
    const pedida = ficha?.estado?.pestana_por_defecto;
    return visibles.some(p => p.id === pedida) ? pedida : visibles[0].id;
};

const PERMISOS = ['confirmar', 'reportar', 'cobrar', 'reasignar', 'comentar', 'eliminar', 'eliminar_lead', 'editar_datos', 'triar', 'pasar_triage', 'academia'];

/** Si el rol no puede tocar nada, el panel se muestra en solo lectura. */
// Eliminar el lead no edita la ficha: quien solo puede eso (el director de marketing) la ve en solo lectura.
const NO_EDITAN = ['eliminar_lead', 'eliminar_lead_con_plata'];

export const puedeEditarFicha = (ficha) => {
    const permisos = ficha?.permisos;
    if (!permisos) return true;
    return PERMISOS.some(k => !NO_EDITAN.includes(k) && permisos[k] === true);
};

/**
 * La ficha para MIRAR: todos los permisos en `false` salvo `comentar` y el borrado de leads de prueba
 * (`eliminar_lead*`), que quedan como los dio el servidor. La pide quien abre la ficha desde una lista de solo lectura —el Revisar del setter
 * (10/10/2026: «ninguna acción de edición ni de borrado»)— aunque el rol pueda hacer algo en otra
 * pantalla (el setter confirma sus propias agendas). Una nota al equipo no edita el lead.
 *
 * Los permisos se ponen TODOS explícitos: uno ausente no veta nada (ver `vetado`), y sin ninguno
 * la ficha se abriría editable.
 */
export const enSoloLectura = (ficha) => (ficha
    ? {
        ...ficha,
        permisos: Object.fromEntries([...PERMISOS, 'eliminar_lead_con_plata']
            .map(k => [k, (k === 'comentar' || NO_EDITAN.includes(k)) && ficha.permisos?.[k] === true])),
    }
    : ficha);

/** Lo que el cascarón necesita de `estado`, en un solo objeto y sin `undefined`. */
export const leerEstado = (ficha) => ({
    clave: ficha?.estado?.clave ?? null,
    etiqueta: ficha?.estado?.etiqueta ?? null,
    tono: ficha?.estado?.tono ?? 'idle',
    pestanas: pestanasVisibles(ficha),
    porDefecto: pestanaPorDefecto(ficha),
    puedeEditar: puedeEditarFicha(ficha),
});

/** Grupos de un vocabulario agrupado (`como_viene`, `dolores`, motivos…). */
export const grupos = (ficha, clave) => lista(ficha?.vocabulario?.[clave])
    .map(g => ({ titulo: g?.titulo ?? 'Otros', tono: g?.tono ?? 'idle', opciones: lista(g?.opciones) }));

/** Opciones planas de un vocabulario simple (`medios_pago`, `closers`…). */
export const opciones = (ficha, clave) => lista(ficha?.vocabulario?.[clave]);
