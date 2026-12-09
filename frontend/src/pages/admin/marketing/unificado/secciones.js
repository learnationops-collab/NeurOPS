import { BarChart3, SlidersHorizontal, Sparkles, TrendingUp, Users } from 'lucide-react';

// Marketing unificado (ADR-W449, mockup docs/mockups/marketing-unificado): las secciones son trabajos, no fuentes.
// `filtros`: si la sección usa el período y la fuente de la cabecera; `segmento`: si además se parte por segmento.
export const SECCIONES = [
    { id: 'resultados', label: 'Resultados', Icono: TrendingUp, pregunta: 'Cuánto gastamos y cuánto vuelve', filtros: true, segmento: true },
    { id: 'rendimiento', label: 'Rendimiento', Icono: BarChart3, pregunta: 'Qué rinde y qué cortar', filtros: true },
    { id: 'leads', label: 'Leads', Icono: Users, pregunta: 'Quiénes entraron y de qué calidad', filtros: true },
    { id: 'lm', label: 'Learnation Marketing', Icono: Sparkles, pregunta: 'Producir creativos' },
    { id: 'ajustes', label: 'Ajustes', Icono: SlidersHorizontal, pregunta: 'Referencias, Meta y UTMs' },
];

export const FUENTES = [
    { value: 'todas', label: 'Todas' },
    { value: 'setting', label: 'Setting', color: 'var(--brand-secondary)' },
    { value: 'workshop', label: 'Workshop', color: 'var(--info)' },
    { value: 'otras', label: 'Otras', color: '#7D63E6' },
];

export const seccionDe = (id) => SECCIONES.find((s) => s.id === id) || SECCIONES[0];
export const fuenteDe = (valor) => (FUENTES.some((f) => f.value === valor) ? valor : 'todas');
