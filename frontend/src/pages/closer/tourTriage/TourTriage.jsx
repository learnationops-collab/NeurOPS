// El recorrido de lo nuevo para el triage del 25 y 26/11 (ADR-W258): las reprogramadas sin fecha y el dock (W242, W256,
// W257). Los pasos de «Seguir» salieron con la sección, que ahora es Sales Maximization › Seguimientos (28/12/2026). Sale solo al triage, después de las Novedades del Workspace. Link: /triage/deck?tour=triage.
import { CalendarClock, CircleSlash, Inbox, Pin, Repeat, Wrench } from 'lucide-react';
import Novedades, { abrirNovedades, novedadesVistas } from '../novedades/Novedades';
import EscenaGenerica from '../../../components/recorrido/EscenaGenerica';

const VERSION = '2026-11-26-triage';
const EVENTO = 'ln:tour-triage';

const boton = (re) => () => [...document.querySelectorAll('button')].find((b) => re.test((b.textContent || '').trim()));

const PASOS = [
    {
        id: 'sinfecha',
        mock: { Icono: CalendarClock, chips: ['Reprogramó sin fecha', 'Te aviso', 'Fin de mes', 'La semana que viene'], on: 0,
            nota: 'Va a Seguimientos, sin fecha: no vence ni traba el reporte.' },
        titulo: 'Reprogramó, pero sin fecha',
        texto: 'Desde la tarjeta de una llamada que ya pasó o desde el resultado del triage. Si dijo un momento, ese día vuelve a tus pendientes.',
    },
    {
        id: 'fijadas', target: '.dock-isla--izq',
        mock: { Icono: Pin, filas: [{ n: 'Inbox', sub: 'Conversaciones que esperan', tag: '3', tono: 'var(--nv-mag)' },
            { n: 'Abandonos', sub: 'Por contactar', tag: '2', tono: '#f5b94a' }] },
        titulo: 'Lo pendiente se fija solo',
        texto: 'Inbox, Compartidos, Abandonos, Avisos o Guías con algo pendiente aparecen acá, primero y con su número, hasta que lo resolvés.',
    },
    {
        id: 'herramientas', target: boton(/^Toolbox/),
        mock: { Icono: Wrench, chips: ['Compartidos', 'Abandonos', 'Métricas', 'Dashboard', 'Mi cartera'],
            nota: 'Salieron del dock: ahora están en Toolbox.' },
        titulo: 'Un dock más corto',
        texto: 'En el dock quedan Confirmar, Conversaciones, Reportes y Diario. Sales Maximization se abre desde el Portal y lo demás está en Toolbox, solo con lo que es tuyo.',
    },
    {
        id: 'inbox',
        mock: { Icono: Inbox, filas: [{ n: 'Referido de Marlon', sub: 'WhatsApp · Estrategia Marlon', tag: 'Te escribió', tono: 'var(--nv-verde)' }] },
        titulo: 'Los referidos te escriben a vos',
        texto: 'Las respuestas de los referidos llegan a tu Inbox. Lo abrís desde la isla de fijadas o desde Toolbox › Inbox.',
    },
];

const TANDA = {
    // La huella de cuando salió: sacarle pasos no se la vuelve a abrir a quien ya la vio.
    vista: `${VERSION}-19cgsty`,
    clave: (user) => `ln_tour_triage_${user?.id ?? 'anon'}`, evento: EVENTO, param: 'tour', valor: 'triage',
    espera: (user) => !novedadesVistas(user),
    fecha: '26 nov', titulo: ['Tu espacio,', 'más corto.'], cuenta: 'cambios para tu triage',
    etiqueta: 'Novedades del triage', Escena: EscenaGenerica, pasos: PASOS,
    portada: [
        { id: 'sinfecha', label: 'Sin fecha' }, { id: 'fijadas', label: 'Fijadas' }, { id: 'herramientas', label: 'Toolbox' },
    ],
    iconos: { sinfecha: CircleSlash, fijadas: Pin, herramientas: Wrench, repetir: Repeat },
};

export const abrirTourTriage = () => abrirNovedades(EVENTO);

export default function TourTriage({ user, ctx }) {
    return <Novedades user={user} ctx={ctx} tanda={TANDA} />;
}
