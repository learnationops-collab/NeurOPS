import { CircleDashed, CircleDot, LayoutDashboard, MessageCircle, Presentation, Sparkles } from 'lucide-react';

// Marketing unificado por embudo (ADR-W454, reemplaza el orden por trabajo de W449): el dock trae los embudos y,
// dentro de cada uno, las vistas. `fuente`: la fuente que el embudo le pasa a las vistas de hoy; `vistas`: las que
// tiene. Resultados es solo el Resumen: en un embudo, sus cifras van arriba de Rendimiento (ADR-W455). Ajustes se fue:
// ahora son herramientas de la sección (ADR-W462); un link viejo a `s=ajustes` cae en el Resumen.
export const VISTAS = [
    { value: 'resultados', label: 'Resultados', pregunta: 'Cuánto gastamos y cuánto vuelve' },
    // Los rótulos en inglés (Mario, 10/12/2026, ADR-W498): Dashboard · Analysis · Leads. Los `value` siguen (los links viejos andan).
    { value: 'rendimiento', label: 'Dashboard', pregunta: 'Cuánto volvió, qué rinde y qué cortar' },
    // Solo en Setting (ADR-W486, W498): la tabla de palabras clave; lo demás que era de Analizar vive en Dashboard.
    { value: 'analizar', label: 'Analysis', pregunta: 'Qué palabra rinde y cuál cortar' },
    // Solo en Setting (ADR-W502): cómo se movió cada cifra día por día, con el sistema de Variabilidad de Dirección comercial.
    { value: 'cambio', label: 'Change', pregunta: 'Cómo se movió cada cifra, día por día' },
    { value: 'leads', label: 'Leads', pregunta: 'Quiénes entraron y de qué calidad' },
    // Solo en Workshop (ADR-W471): no mira un período, programa los talleres que leen las landings.
    { value: 'nuevo', label: 'New Workshop', pregunta: 'Fecha, hora y links que leen las landings' },
    // Solo en Workshop (ADR-W526): leer lo que se mandó a cada taller, sin el asistente paso a paso.
    { value: 'broadcasts', label: 'Broadcasts', pregunta: 'Qué se mandó a cada taller y cómo le fue' },
    // Solo en Stories (ADR-W608): el calendario, un día y el período entero.
    { value: 'calendario', label: 'Calendar', pregunta: 'Qué día rindió y qué keyword repetir' },
    { value: 'dia', label: 'Day', pregunta: 'Dónde se cae la secuencia y cuánto respondió cada keyword' },
    { value: 'sdash', label: 'Dashboard', pregunta: 'Qué tipo de día funciona y cuánto entra por orgánico' },
];

export const SECCIONES = [
    { id: 'resumen', label: 'Resumen', Icono: LayoutDashboard, pregunta: 'Setting contra Workshop y el gasto por embudo', fuente: 'todas', vistas: ['resultados'] },
    { id: 'setting', label: 'Setting', Icono: MessageCircle, fuente: 'setting', vistas: ['rendimiento', 'analizar', 'cambio', 'leads'] },
    { id: 'workshop', label: 'Workshop', Icono: Presentation, fuente: 'workshop', vistas: ['rendimiento', 'leads', 'nuevo', 'broadcasts'] },
    // Lo orgánico (ADR-W608): las stories de Instagram con sus métricas, sus keywords y la pieza de LM.
    { id: 'stories', label: 'Stories', Icono: CircleDashed, fuente: 'stories', vistas: ['calendario', 'dia', 'sdash'] },
    { id: 'otras', label: 'Otras', Icono: CircleDot, fuente: 'otras', vistas: ['rendimiento', 'leads'] },
    { id: 'lm', label: 'Learnation Marketing', Icono: Sparkles, pregunta: 'Producir creativos' },
];

// El rol `workshop` (ADR-W473) solo tiene Workshop › New Workshop y Broadcasts (ADR-W526): sin tablero ni Filtro.
const SOLO_NEW_WORKSHOP = [{ ...SECCIONES.find((x) => x.id === 'workshop'), vistas: ['nuevo', 'broadcasts'] }];
export const esSoloWorkshop = (user) => user?.role === 'workshop';
// La dirección comercial solo ve Stories: las keywords que le arma campaña en el Inbox y sus respuestas.
const SOLO_STORIES = [SECCIONES.find((x) => x.id === 'stories')];
export const esSoloStories = (user) => user?.role === 'director_comercial';
// Learnation Marketing (ADR-W612) es de las cuentas de `app/marketing_app/acceso.py`, con cualquier rol: quien no ve
// el resto de Marketing (la dirección comercial, Marlon) la tiene al lado de lo suyo.
const LM = SECCIONES.find((x) => x.id === 'lm');
const ROLES_DE_MARKETING = ['admin', 'operator', 'director_marketing'];
export const seccionesDe = (user) => {
    if (esSoloWorkshop(user)) return SOLO_NEW_WORKSHOP;
    const lm = user?.marketing_app ? [LM] : [];
    if (esSoloStories(user)) return [...SOLO_STORIES, ...lm];
    if (!ROLES_DE_MARKETING.includes(user?.role)) return lm;
    return SECCIONES.filter((x) => x !== LM || lm.length);
};

// Los links de antes (W449): `s` era la vista y `fuente` el embudo.
const VIEJAS = ['resultados', 'rendimiento', 'leads'];

/** La sección y la vista de la URL: `s` (sección) y `v` (vista), con los links de antes traducidos. `secciones`: las
 *  que ve ese rol; lo que la URL pida fuera de ellas cae en la primera. */
export const ubicacionDe = (params, secciones = SECCIONES) => {
    let s = params.get('s');
    let v = params.get('v');
    if (VIEJAS.includes(s)) {
        v = s;
        const f = params.get('fuente');
        s = f && f !== 'todas' ? f : 'resumen';
    }
    const seccion = secciones.find((x) => x.id === s) || secciones[0];
    const vista = seccion.vistas ? (seccion.vistas.includes(v) ? v : seccion.vistas[0]) : null;
    return { seccion, vista };
};

export const vistaDe = (valor) => VISTAS.find((x) => x.value === valor);
