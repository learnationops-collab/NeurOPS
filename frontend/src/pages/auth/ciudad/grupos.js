// Los grupos del Portal (Mario, 31/12/2026, ADR-W717): cada área va en uno solo, en este orden. El lugar del grupo en la lista es
// el de su edificio en la ciudad (Escena.jsx). El color y el dibujo de cada área son los del diseño «Home Learnation».
//
// `sinUbicar`: Mario todavía no dijo dónde van. Se muestran en el grupo más parecido para que nadie pierda su entrada.

const CLOSING = 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92zM14.05 2a9 9 0 0 1 8 7.94M14.05 6A5 5 0 0 1 18 10';
const CORTEX = 'M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2ZM14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z';

export const GRUPOS = [
    { id: 'ventas', nombre: 'Ventas', color: '#ad86ff', areas: {
        setting: { color: '#ff6fa8', sinUbicar: true },
        triage: { color: '#4d9dff', sinUbicar: true },
        ventas: { color: '#0fb5a0', trazo: 'M3 3v18h18M8 17v-3M13 17V9M18 17V5' },
        cierres: { color: '#08a9d6', trazo: CLOSING },
        cash: { color: '#22b573', trazo: 'M12 2a10 10 0 1 0 .001 0M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6' },
    } },
    { id: 'marketing', nombre: 'Marketing', color: '#ff6ab8', areas: {
        workshop: { color: '#f0963a', trazo: 'M2 3h20M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3M7 21l5-5 5 5' },
        marketing: { color: '#f4743b', trazo: 'm3 11 18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6' },
        produccion: { color: '#a078ff', sinUbicar: true },
    } },
    { id: 'sistemas', nombre: 'Sistemas', color: '#4fe0a4', areas: {
        operaciones: { color: '#8fa0cc', trazo: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z' },
        inbox: { color: '#3f8ff0', trazo: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z' },
        agendamiento: { color: '#ff4fb0', trazo: 'M14.89 3.1A9.36 9.36 0 1 1 9.11 3.1M4.8 12h4.6M14.6 12h4.6M12 10.4a1.6 1.6 0 1 0 .001 0' },
        simular: { color: '#b57bee', trazo: 'M2 12a5 5 0 0 0 5 5 8 8 0 0 1 5 2 8 8 0 0 1 5-2 5 5 0 0 0 5-5V7h-5a8 8 0 0 0-5 2 8 8 0 0 0-5-2H2ZM6 11c1.5 0 3 .5 3 2-2 0-3 0-3-2ZM18 11c-1.5 0-3 .5-3 2 2 0 3 0 3-2Z' },
    } },
    { id: 'direccion', nombre: 'Dirección', color: '#3fd0ea', areas: {
        finanzas: { color: '#cfae45', trazo: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4' },
        talent: { color: '#ff3fa4', trazo: 'M6 3h12l4 6-10 13L2 9zM11 3 8 9l4 13 4-13-3-6M2 9h20' },
    } },
    { id: 'learning', nombre: 'Learning', color: '#6f97ff', areas: {
        academy: { color: '#6f86f7', trazo: 'M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5' },
        cortex: { color: '#8b6cf0', trazo: CORTEX },
        leadership: { color: '#ee4f5c', trazo: 'M12 2a10 10 0 1 0 .001 0M16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z' },
    } },
];
// La pantalla de un rol sin áreas (utils/portal.js, `inicio`) o un área nueva que nadie ubicó.
const RESTO = 'sistemas';

// El área de una tarjeta es lo último de su clave: `closer:cierres`, `cuenta-2:cierres`, `cortex`.
const areaDe = (t) => String(t.clave).split(':').pop();

/** Las tarjetas repartidas en sus grupos, en el orden de GRUPOS y sin los grupos vacíos. `edificio`: su lugar en la ciudad. */
export function enGrupos(tarjetas) {
    const conGrupo = tarjetas.map((t) => {
        const area = areaDe(t);
        const grupo = GRUPOS.find((g) => area in g.areas);
        const dibujo = grupo?.areas[area];
        return { ...t, grupo: grupo?.id || RESTO, orden: grupo ? Object.keys(grupo.areas).indexOf(area) : 99,
            color: dibujo?.color || t.acento || '#8fa0cc', trazo: dibujo?.trazo || null };
    });
    return GRUPOS.map((g, edificio) => ({
        id: g.id, nombre: g.nombre, color: g.color, edificio,
        tarjetas: conGrupo.filter((t) => t.grupo === g.id).sort((a, b) => a.orden - b.orden),
    })).filter((g) => g.tarjetas.length);
}
