// Cómo se ordena Herramientas (como `config/staff_tools.php` de la Academia): cada opción va a un grupo
// por tipo, con una línea que dice para qué sirve, su color y, si lleva a otra pantalla, la flecha.
// Las opciones salen de cada pantalla (MenuSesion), del catálogo en ventana (herramientas.js) y de las
// secciones ocultas; acá solo se les da lugar. Una opción que no está acá cae en «Esta pantalla».

export const GRUPOS = ['Crear', 'Buscar', 'Agendas', 'Asistente', 'Pendientes', 'Mi cuenta', 'Esta pantalla', 'Secciones ocultas', 'Ir a', 'Sesión'];

const CATALOGO = {
    nuevo: { grupo: 'Crear', desc: 'Una agenda, un pago, una venta o un pedido al equipo técnico.', color: 'rosa' },
    'reportar-bug': { grupo: 'Crear', desc: 'Algo que falló o que necesitás, al equipo técnico.', color: 'rosa' },
    'tool:pedido-devs': { grupo: 'Crear', desc: 'Un cambio, un error o una duda de la plataforma, al Inbox de los devs.', color: 'violeta' },
    'tool:meta-conexion': { grupo: 'Esta pantalla', desc: 'Si Meta está al día, actualizarlo y traer días anteriores.', color: 'azul' },
    'tool:etiquetar-anuncios': { grupo: 'Esta pantalla', desc: 'La palabra clave, el embudo y el programa de cada anuncio.', color: 'ambar' },
    'tool:utm': { grupo: 'Esta pantalla', desc: 'El link con sus UTMs para un anuncio o una publicación.', color: 'verde' },
    'tool:integraciones': { grupo: 'Esta pantalla', desc: 'Los Drives de las notas de Meet y sus categorías.', color: 'azul' },
    'tool:broadcast-wa': { grupo: 'Crear', desc: 'Una plantilla de WhatsApp a una lista de números, con el historial de lo mandado.', color: 'verde' },
    'tool:buscar': { grupo: 'Buscar', desc: 'Cualquier lead y su ficha · Ctrl+K', color: 'rosa' },
    guias: { grupo: 'Asistente', desc: 'Cómo se usa cada pantalla, narrado sobre la pantalla real.', color: 'verde' },
    simular: { grupo: 'Ir a', desc: 'Ver Work como lo ve otra persona.', color: 'violeta' },
    'tool:turnos': { grupo: 'Agendas', desc: 'Los turnos que quedan de triage y de closers, con sus horarios.', color: 'azul' },
    links: { grupo: 'Agendas', desc: 'Tus links de agendamiento: tocá uno para copiarlo.', color: 'azul' },
    'tour-triage': { grupo: 'Asistente', desc: 'El recorrido de lo nuevo en Seguir y en el dock.', color: 'violeta' },
    learnito: { grupo: 'Asistente', desc: 'Preguntale lo que necesites · Ctrl+L', color: 'violeta' },
    inbox: { grupo: 'Pendientes', desc: 'Tus conversaciones de Instagram y WhatsApp.', color: 'rosa', va: true },
    avisos: { grupo: 'Pendientes', desc: 'Lo que el sistema te avisó.', color: 'ambar' },
    conflictos: { grupo: 'Pendientes', desc: 'Datos sueltos para revisar.', color: 'rojo' },
    'mis-reportes': { grupo: 'Pendientes', desc: 'Lo que pediste o reportaste vos y el equipo, por estado, y sus respuestas.', color: 'verde' },
    // Secciones del Workspace del triage que van ocultas de fábrica (ADR-W256): se abren desde acá.
    'sec:compartidos': { grupo: 'Pendientes', desc: 'Leads en los que alguien te nombró con @ en el chat.', color: 'azul', va: true },
    'sec:abandonos': { grupo: 'Pendientes', desc: 'Dejaron sus datos y no agendaron (últimas 48 h).', color: 'ambar', va: true },
    'sec:metricas': { grupo: 'Secciones ocultas', desc: 'El embudo de tus llamadas de triage.', color: 'violeta', va: true },
    'sec:dashboard': { grupo: 'Secciones ocultas', desc: 'Tus números de las agendas que llevaste.', color: 'violeta', va: true },
    'sec:cartera': { grupo: 'Secciones ocultas', desc: 'Tus leads y clientes, en una tabla.', color: 'violeta', va: true },
    'sec:simulador': { grupo: 'Secciones ocultas', desc: 'Cómo cierra el mes y qué pasa en los que vienen.', color: 'violeta', va: true },
    'sec:reportar': { grupo: 'Secciones ocultas', desc: 'El reporte del día de la dirección y su historial.', color: 'verde', va: true },
    stories: { grupo: 'Ir a', desc: 'Las respuestas de cada keyword de las stories.', color: 'rosa', va: true },
    'tool:reuniones': { grupo: 'Pendientes', desc: 'Lo que salió de cada reunión y cada Loom: tareas, preguntas y cómo van.', color: 'violeta' },
    'tool:mi-sueldo': { grupo: 'Mi cuenta', desc: 'Tu sueldo del mes: base, comisiones, bonos y los pagos que las suman.', color: 'verde' },
    procrastinar: { grupo: 'Esta pantalla', desc: 'Un seguimiento al azar para arrancar.', color: 'ambar' },
    portal: { grupo: 'Ir a', desc: 'Otra área o rol, Cortex (Guías) y Simular.', color: 'azul' },
    'mi-espacio': { grupo: 'Ir a', desc: 'Tu pantalla de trabajo.', color: 'gris', va: true },
    operaciones: { grupo: 'Ir a', desc: 'El panel de Operaciones.', color: 'gris', va: true },
    volver: { grupo: 'Sesión', desc: 'Terminar la simulación.', color: 'gris' },
    salir: { grupo: 'Sesión', desc: 'Salir de Work en este navegador.', color: 'gris' },
};

/** La opción con su ficha: { ...op, grupo, desc, color, va }. Lo que dice la opción (`titulo`) gana. */
export function conFicha(op) {
    const base = CATALOGO[op.id] || (op.id.startsWith('sec:')
        ? { grupo: 'Secciones ocultas', desc: 'Sacada del dock: tocala para ir.', color: 'rosa', va: true }
        : { grupo: 'Esta pantalla', desc: '', color: 'gris' });
    return { ...base, ...op, desc: op.titulo || base.desc };
}

// Las secciones que tienen herramientas propias (ADR-W462): `seccion` de herramientas.js → su nombre.
export const AREAS = { marketing: 'Marketing', operaciones: 'Operaciones' };

/**
 * [{ titulo, opciones, soloBuscando? }] en el orden de GRUPOS, sin los vacíos. `area`: la sección en la que se está.
 * Las herramientas de esa sección van primero, en «De <sección>»; las de otras, al final y solo al buscar
 * (`soloBuscando`), diciendo de qué sección son.
 */
export function agrupar(opciones, area = null) {
    const fichas = opciones.map(conFicha);
    // Solo una sección de AREAS es «de otra sección»: el `seccion` que pone MenuSesion ('cuenta', 'acciones') no lo es,
    // y sin esto Portal, Cerrar sesión y los avisos quedaban escondidos hasta buscar (ADR-W477).
    const areaDe = (o) => (AREAS[o.seccion] ? o.seccion : null);
    const comunes = fichas.filter(o => !areaDe(o));
    const propias = fichas.filter(o => areaDe(o) && areaDe(o) === area);
    const ajenas = fichas.filter(o => areaDe(o) && areaDe(o) !== area)
        .map(o => ({ ...o, desc: `De ${AREAS[o.seccion] || o.seccion} · ${o.desc}` }));
    return [
        { titulo: `De ${AREAS[area] || area}`, opciones: propias, propia: true },
        ...GRUPOS.map(titulo => ({ titulo, opciones: comunes.filter(o => o.grupo === titulo) })),
        { titulo: 'De otras secciones', opciones: ajenas, soloBuscando: true },
    ].filter(g => g.opciones.length);
}
