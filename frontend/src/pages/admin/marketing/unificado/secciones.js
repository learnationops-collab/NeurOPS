import { CircleDot, LayoutDashboard, MessageCircle, Presentation, SlidersHorizontal, Sparkles } from 'lucide-react';

// Marketing unificado por embudo (ADR-W454, reemplaza el orden por trabajo de W449): el dock trae los embudos y,
// dentro de cada uno, las vistas (Resultados, Rendimiento, Leads). `fuente`: la fuente que el embudo le pasa a las
// vistas de hoy; `vistas`: las que tiene (Otras no viene de anuncios: no tiene Rendimiento).
export const VISTAS = [
    { value: 'resultados', label: 'Resultados', pregunta: 'Cuánto gastamos y cuánto vuelve' },
    { value: 'rendimiento', label: 'Rendimiento', pregunta: 'Qué rinde y qué cortar' },
    { value: 'leads', label: 'Leads', pregunta: 'Quiénes entraron y de qué calidad' },
];

export const SECCIONES = [
    { id: 'resumen', label: 'Resumen', Icono: LayoutDashboard, pregunta: 'Setting contra Workshop y el gasto por embudo', fuente: 'todas', vistas: ['resultados'] },
    { id: 'setting', label: 'Setting', Icono: MessageCircle, fuente: 'setting', vistas: ['resultados', 'rendimiento', 'leads'] },
    { id: 'workshop', label: 'Workshop', Icono: Presentation, fuente: 'workshop', vistas: ['resultados', 'rendimiento', 'leads'] },
    { id: 'otras', label: 'Otras', Icono: CircleDot, fuente: 'otras', vistas: ['resultados', 'leads'] },
    { id: 'lm', label: 'Learnation Marketing', Icono: Sparkles, pregunta: 'Producir creativos' },
    { id: 'ajustes', label: 'Ajustes', Icono: SlidersHorizontal, pregunta: 'Referencias, Meta y UTMs' },
];

// Los links de antes (W449): `s` era la vista y `fuente` el embudo.
const VIEJAS = ['resultados', 'rendimiento', 'leads'];

/** La sección y la vista de la URL: `s` (sección) y `v` (vista), con los links de antes traducidos. */
export const ubicacionDe = (params) => {
    let s = params.get('s');
    let v = params.get('v');
    if (VIEJAS.includes(s)) {
        v = s;
        const f = params.get('fuente');
        s = f && f !== 'todas' ? f : 'resumen';
    }
    const seccion = SECCIONES.find((x) => x.id === s) || SECCIONES[0];
    const vista = seccion.vistas ? (seccion.vistas.includes(v) ? v : seccion.vistas[0]) : null;
    return { seccion, vista };
};

export const vistaDe = (valor) => VISTAS.find((x) => x.value === valor);
