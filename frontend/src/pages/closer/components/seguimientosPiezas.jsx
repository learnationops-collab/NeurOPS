// Las piezas de la pestaña Seguir (SeguimientosPane): los tipos, la tarjeta de un seguimiento, su hueso y
// los botones del pool sin fecha.
import { Hueso, Renglon, escalonDe } from '../../../components/huesos/Huesos';

// Orden pedido por el usuario (feedback en video, 27/ago/2026): "que aparezca primero cobros,
// luego hot (llamadas tomadas) y luego fríos" — porque sabe que no le va a dar tiempo a todos,
// y prefiere ver primero lo que más plata mueve. El orden de este objeto define tanto las 3
// columnas de "Asignados para hoy" como los 3 botones de "Pool sin fecha" (Object.keys conserva
// el orden de declaración).
export const TIPOS = {
    cerrada: { label: 'Cobros (llamadas cerradas)', corto: 'Cobro', desc: 'Clientes: cobranza, renovación y upsell', icon: '💰', cls: 'emerald' },
    tomada: { label: 'Llamadas tomadas', corto: 'Tomada', desc: 'Asistieron y quedó una decisión o una 2ª llamada', icon: '🎤', cls: 'amber' },
    no_tomada: { label: 'Llamadas no tomadas', corto: 'No tomada', desc: 'No shows, cancelaciones y reprogramaciones', icon: '📵', cls: 'rose' }
};


/** Orden de las tarjetas (Mario, 08/12/2026): llamadas no tomadas, tomadas y cobros. */
export const ORDEN_TIPOS = ['no_tomada', 'tomada', 'cerrada'];

/** Filtro por el mes de la llamada que originó el seguimiento. */
export const MESES_LLAMADA = [
    { value: '', label: 'Llamadas: todas' },
    { value: 'este', label: 'Llamadas de este mes' },
    { value: 'pasado', label: 'Llamadas del mes pasado' },
    { value: 'antes', label: 'Llamadas más viejas' },
];

export const enMes = (fecha, mes) => {
    if (!mes) return true;
    if (!fecha) return mes === 'antes';
    const hoy = new Date();
    const clave = (a, m) => a * 12 + m;
    const ahora = clave(hoy.getFullYear(), hoy.getMonth());
    const [a, m] = String(fecha).slice(0, 7).split('-').map(Number);
    const suya = clave(a, m - 1);
    if (mes === 'este') return suya === ahora;
    if (mes === 'pasado') return suya === ahora - 1;
    return suya < ahora - 1;
};

export const money = (n) => '$' + Math.round(n || 0).toLocaleString('en-US');

/** Texto sobre el que busca el pool. Mismo criterio que la lista de Revisar del tablero. */
export const textoDeItem = (item) => [item.lead_name, item.instagram, item.phone, item.programa_nombre,
    item.examen, item.origin].filter(Boolean).join(' ').toLowerCase();

const cuotaDateLabel = (fechaStr) => {
    if (!fechaStr) return '';
    const d = new Date(`${fechaStr}T00:00:00`);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

// Días de retraso del seguimiento (backend `dias_retraso`: días transcurridos desde la fecha en
// que estaba agendado). Distinto de "Call hace Nd", que mide desde la fecha de la llamada.
// Reusa los mismos colores del "cuándo" que las tarjetas de Confirmar/Reportar (late-v6/now-v6/
// soon-v6, ya definidos en index.css) en vez de badges propios, para que las 3 pestañas del mazo
// lean como un solo sistema.
const retrasoWhen = (dias) => {
    if (typeof dias !== 'number') return null;
    if (dias > 0) return { cls: 'late-v6', text: `${dias}d de retraso` };
    if (dias === 0) return { cls: 'now-v6', text: 'Para hoy' };
    return { cls: 'soon-v6', text: `En ${Math.abs(dias)}d` };
};

// Color del cuadro de urgencia (`.time-v6`) según `retrasoWhen(...).cls` — mismo criterio de
// colores que ya usan when-v6/late-v6/now-v6/soon-v6 en el resto del mazo, pero acá se pinta como
// caja llena (como la hora de una fila de Llamadas) en vez de pastilla con punto.
const TIME_BOX_STYLE = {
    'late-v6': { background: 'color-mix(in srgb, var(--ln-danger, #e85c4a) 14%, transparent)', borderColor: 'color-mix(in srgb, var(--ln-danger, #e85c4a) 36%, transparent)', color: 'var(--ln-danger-text, #F5A99C)' },
    'now-v6': { background: 'color-mix(in srgb, var(--ln-warning, #d9a441) 14%, transparent)', borderColor: 'color-mix(in srgb, var(--ln-warning, #d9a441) 36%, transparent)', color: 'var(--ln-warning-text, #F3D08A)' },
    'soon-v6': { background: 'color-mix(in srgb, var(--ln-brand-2-accent, #4e8bd8) 14%, transparent)', borderColor: 'color-mix(in srgb, var(--ln-brand-2-accent, #4e8bd8) 36%, transparent)', color: 'var(--ln-brand-2-text, #BFD3FF)' },
};

// Resultado real de la llamada (`closer_result`) → chip de color, mismo idioma de colores que el
// resto del mazo (ok=verde, w=ámbar, d=rojo, i=azul). Cubre las grafías reales que usa el sistema
// (ver CloserWorkflowPage: 'Show up', 'No show', 'Cancelado'/'Cancelada', 'Reagendado'/
// 'Reagendada', '2da call').
const RESULT_CHIP = {
    'show up': { cls: 'ok', label: 'Show up' },
    'no show': { cls: 'd', label: 'No show' },
    'cancelado': { cls: 'd', label: 'Cancelado' },
    'cancelada': { cls: 'd', label: 'Cancelado' },
    'reagendado': { cls: 'w', label: 'Reagendado' },
    'reagendada': { cls: 'w', label: 'Reagendado' },
    '2da call': { cls: 'i', label: '2ª llamada' },
};
const resultChip = (closerResult) => RESULT_CHIP[(closerResult || '').trim().toLowerCase()] || null;

// Ganancia potencial de un seguimiento: en base a estadísticas REALES de este closer
// (`GET /closer/followups/earnings-stats`) — pedido del usuario (29/ago/2026): "que puedan ver
// cuánto pueden ganar por hacer esos seguimientos". Primera versión ponderaba por una tasa de
// cierre histórica y el usuario la encontró desproporcionada ("por qué la mayoría dice 4101") —
// el número salía inflado por un bug de escala en el backend. En vez de eso, mismo pedido del
// usuario, un modelo más simple y concreto por tipo:
// - "Cobros" (cerrada): NO es un promedio — es lo que el cliente YA debe (próxima cuota, o el
//   total adeudado si nunca se armó un plan). Si no debe nada, el promedio de lo que suelen dejar
//   renovación/upsell en un cliente ya cerrado.
// - "Tomada" (asistió, sin decisión aún): el ticket promedio de una venta real.
// - "No tomada" (no show/cancelado/reagendado): el promedio de lo que se cobra en señas — un
//   valor más chico y realista para un lead frío que ni siquiera tomó la llamada.
export const estimateEarning = (item, tipo, earnings) => {
    if (!earnings) return 0;
    const rate = earnings.commission_rate || 0;
    if (tipo === 'cerrada') {
        const debe = item.proxima_cuota ? item.proxima_cuota.monto : (item.deuda || 0);
        const base = debe > 0 ? debe : (earnings.avg_renewal_upsell || 0);
        return rate * base;
    }
    if (tipo === 'no_tomada') return rate * (earnings.avg_seña || 0);
    return rate * (earnings.ticket_promedio || 0);
};

// El estado de un seguimiento, el chip protagonista de su tarjeta. En Cobros reúne deuda, plan y cuota
// (el backend ya lo arma en `etapa_cobro`, el mismo texto que el encabezado del modal).
const estadoDe = (item, tipo) => {
    const pc = item.proxima_cuota;
    if (tipo !== 'cerrada') {
        return { texto: item.fecha_seguimiento ? `Seguimiento ${item.seguimiento_intento} de 3` : 'Asignar fecha', tono: null };
    }
    if (item.etapa_cobro) return { texto: item.etapa_cobro.titulo, tono: item.etapa_cobro.tono };
    if (pc) {
        return {
            texto: pc.sin_plan
                ? `Debe ${money(pc.monto)} · sin plan de cuotas`
                : `${pc.vencida ? 'Cuota vencida' : 'Cobrar cuota'} ${cuotaDateLabel(pc.fecha_vencimiento)} · ${money(pc.monto)}`,
            tono: pc.sin_plan ? 'warning' : pc.vencida ? 'error' : 'primary',
        };
    }
    return { texto: 'Al día', tono: 'success' };
};

// Tarjeta de un seguimiento (Mario, 07/12/2026: «en tarjetas, no en listas»). Arriba el tipo (su color y
// su ícono) y cuánto lleva de retraso; al medio el nombre y su estado; abajo la fuente y lo que puede
// dejar. Toda la tarjeta abre el seguimiento. `orden` y `escalonar`: la entrada escalonada de su tanda
// (ver `useVentanaDeEntrada`).
export const SeguimientoCard = ({ item, tipo, earnings, onClick, orden = 0, escalonar = false }) => {
    const when = retrasoWhen(item.dias_retraso);
    const result = resultChip(item.closer_result);
    const potential = estimateEarning(item, tipo, earnings);
    const estado = estadoDe(item, tipo);
    return (
        <button type="button" className={`sg-card sg-card--${TIPOS[tipo].cls}`} onClick={onClick}
            style={{ animationDelay: `${escalonar ? escalonDe(orden) : 0}ms` }}>
            <span className="sg-card__top">
                <span className="sg-card__tipo" title={TIPOS[tipo].label} aria-hidden="true">{TIPOS[tipo].icon}</span>
                <span className="sg-card__tipo-txt">{TIPOS[tipo].corto}</span>
                {when && <span className="sg-card__cuando" style={TIME_BOX_STYLE[when.cls]}>{when.text}</span>}
            </span>
            <b className="sg-card__nombre">{item.lead_name}</b>
            <span className="chips-v6">
                <small className={`estado-v6 ${estado.tono || ''}`}><i aria-hidden="true" /><span>{estado.texto}</span></small>
                {tipo !== 'cerrada' && result && <small className={`meta-v6 ${result.cls}`}>{result.label}</small>}
                {tipo !== 'cerrada' && item.seguimiento_sub && <small className="meta-v6">{item.seguimiento_sub}</small>}
                {item.owner_closer_name && <small className="meta-v6 w">De {item.owner_closer_name} (baja)</small>}
            </span>
            <span className="sg-card__pie">
                <span className="sg-card__fuente">
                    {[item.origin || 'Sin origen', tipo === 'cerrada' ? item.programa_nombre : null,
                        tipo !== 'cerrada' && item.days_since_call != null ? `Call hace ${item.days_since_call}d` : null]
                        .filter(Boolean).join(' · ')}
                </span>
                {earnings && (
                    <span className="sg-card__gana" title={tipo === 'cerrada' ? 'Tu comisión sobre lo que se le debe cobrar' : 'Tu comisión estimada si cierra'}>
                        <small>{tipo === 'cerrada' ? 'Podés cobrar' : 'Podrías ganar'}</small>
                        <b>{money(potential)}</b>
                    </span>
                )}
            </span>
        </button>
    );
};

// La misma tarjeta, en hueso: misma caja (`.sg-card`), con el renglón de arriba, el nombre, los chips y el pie.
export const HuesoCard = ({ paso }) => (
    <div className="sg-card sg-card--hueso" aria-hidden="true" style={{ animationDelay: `${escalonDe(paso)}ms` }}>
        <span className="sg-card__top"><Hueso alto={28} ancho={28} radio={9} paso={paso} /><Hueso alto={22} ancho={90} radio={8} paso={paso} style={{ marginLeft: 'auto' }} /></span>
        <Renglon alto={26}><Hueso alto={17} ancho="64%" paso={paso} /></Renglon>
        <span className="chips-v6"><Hueso alto={24} ancho={120} radio={6} paso={paso} /><Hueso alto={24} ancho={64} radio={6} paso={paso} /></span>
        <span className="sg-card__pie"><Hueso alto={12} ancho="40%" paso={paso} /><Hueso alto={28} ancho={60} paso={paso} /></span>
    </div>
);

// Los botones del pool sin fecha: van en el riel de la derecha (Mario, 07/12/2026) o, con el riel
// cerrado, arriba de los seguimientos. `enRiel` cambia solo la forma.
export const PoolBotones = ({ counts, abierto, onToggle, enRiel = false }) => {
    const total = Object.keys(TIPOS).reduce((s, t) => s + (counts[t] || 0), 0);
    return (
        <div className={enRiel ? 'sg-pool sg-pool--riel' : 'sg-pool'}>
            <div className="sg-pool__cab">
                <b>Pool sin fecha</b>
                <span>{total} disponible{total === 1 ? '' : 's'}</span>
            </div>
            <div className="sg-pool__botones">
                {Object.keys(TIPOS).map(tipo => (
                    <button key={tipo} type="button" onClick={() => onToggle(tipo)} aria-pressed={abierto === tipo}
                        className={`sg-pool__btn sg-pool__btn--${TIPOS[tipo].cls}`}>
                        <span className="sg-pool__ico" aria-hidden="true">{TIPOS[tipo].icon}</span>
                        <span className="sg-pool__txt"><b>{TIPOS[tipo].label}</b><small>{TIPOS[tipo].desc}</small></span>
                        <span className="sg-pool__n">{counts[tipo] || 0}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};

