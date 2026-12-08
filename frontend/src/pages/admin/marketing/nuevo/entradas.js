// Marketing nuevo (mockup docs/mockups/dock-marketing, ADR-W443): las 5 entradas según para qué se entra.
// Cada pestaña (o cada vista de una pestaña) abre una pantalla de hoy en una de sus pestañas:
// `pagina` es cuál (ver PAGINAS en MarketingNuevoPage) y `url` lo que esa pantalla lee de la URL para elegirla.

export const ENTRADAS = [
    { key: 'resumen', label: 'Resumen', pregunta: '¿Cómo vamos? Setting contra Workshop', pestanas: [
        { key: 'resumen', label: 'Resumen', vistas: [
            { key: 'direccion', label: 'Cinco cifras', pagina: 'todos', url: { vista: 'direccion' } },
            { key: 'comparar', label: 'Setting contra Workshop', pagina: 'todos', url: { vista: 'resumen' } },
            { key: 'detalle', label: 'Métrica por métrica', pagina: 'todos', url: { vista: 'detalle' } },
            { key: 'gasto', label: 'Gasto por embudo', pagina: 'todos', url: { vista: 'meta' } },
        ] },
    ] },
    { key: 'setting', label: 'Setting', pregunta: '¿Cómo va Setting y qué palabra rinde?', pestanas: [
        { key: 'analizar', label: 'Analizar', pagina: 'setting', url: { tab: 'analizar' } },
        { key: 'claves', label: 'Palabras clave', vistas: [
            { key: 'tabla', label: 'Por palabra clave', pagina: 'setting', url: { tab: 'anuncios' } },
            { key: 'meta', label: 'Árbol de Meta', pagina: 'setting', url: { tab: 'meta' } },
        ] },
    ] },
    { key: 'workshop', label: 'Workshop', pregunta: 'Operar y analizar el taller', pestanas: [
        { key: 'taller', label: 'Taller', pagina: 'workshop', url: { tab: 'talleres' } },
        { key: 'planificar', label: 'En vivo y mensajes', pagina: 'workshop', url: { tab: 'planificar' } },
        { key: 'analizar', label: 'Analizar', vistas: [
            { key: 'embudo', label: 'Embudo', pagina: 'workshop', url: { tab: 'agendas' } },
            { key: 'resumen', label: 'Resumen', pagina: 'workshop', url: { tab: 'resumen' } },
            { key: 'anuncios', label: 'Anuncios', pagina: 'workshop', url: { tab: 'rendimiento' } },
            { key: 'trafico', label: 'Tráfico de landings', pagina: 'workshop', url: { tab: 'trafico' } },
            { key: 'correlaciones', label: 'Correlaciones', pagina: 'workshop', url: { tab: 'correlaciones' } },
        ] },
    ] },
    { key: 'leads', label: 'Leads', pregunta: '¿Quiénes entraron?', pestanas: [
        { key: 'entrantes', label: 'Entrantes de Setting', pagina: 'setting', url: { tab: 'entrantes' } },
        { key: 'otras', label: 'Otras', pagina: 'otras', url: {} },
        { key: 'segmentos', label: 'Segmentos', pagina: 'todos', url: { vista: 'segmentos' } },
        { key: 'programas', label: 'Programas', pagina: 'todos', url: { vista: 'programas' } },
    ] },
    { key: 'lm', label: 'Learnation Marketing', pregunta: 'Producir creativos', pestanas: [
        { key: 'lm', label: 'Learnation Marketing', pagina: 'lm', url: {} },
    ] },
];

// Lo que comparten todas: el período. Al cambiar de lugar se conserva; lo demás de la URL es de cada pantalla.
export const CLAVES_COMPARTIDAS = ['periodo', 'desde', 'hasta'];

/** La entrada, la pestaña y la vista que pide la URL (`e`, `p`, `v`); lo que no existe cae en la primera. */
export const lugarDe = (params) => {
    const entrada = ENTRADAS.find((e) => e.key === params.get('e')) || ENTRADAS[0];
    const pestana = entrada.pestanas.find((p) => p.key === params.get('p')) || entrada.pestanas[0];
    const vista = pestana.vistas ? (pestana.vistas.find((v) => v.key === params.get('v')) || pestana.vistas[0]) : null;
    return { entrada, pestana, vista, destino: vista || pestana };
};

/** La URL de un lugar: el período de ahora, el lugar y lo que la pantalla de destino necesita leer. */
export const urlDe = (params, e, p = null, v = null) => {
    const siguiente = new URLSearchParams();
    CLAVES_COMPARTIDAS.forEach((k) => { if (params.get(k)) siguiente.set(k, params.get(k)); });
    siguiente.set('e', e);
    if (p) siguiente.set('p', p);
    if (v) siguiente.set('v', v);
    const { destino } = lugarDe(siguiente);
    Object.entries(destino.url).forEach(([k, val]) => siguiente.set(k, val));
    return siguiente;
};
