// Las piezas de la pestaña Seguir (SeguimientosPane): los tipos y lo que se lee de un seguimiento (cuándo,
// estado, resultado y lo que puede dejar). Las muestran la tabla (`SeguirTabla`) y el riel (`RailSeguir`).
import { Mic, PhoneOff, Wallet } from 'lucide-react';

// Orden pedido por el usuario (feedback en video, 27/ago/2026): "que aparezca primero cobros,
// luego hot (llamadas tomadas) y luego fríos" — porque sabe que no le va a dar tiempo a todos,
// y prefiere ver primero lo que más plata mueve. El orden de este objeto define tanto las 3
// columnas de "Asignados para hoy" como los 3 botones de "Pool sin fecha" (Object.keys conserva
// el orden de declaración).
export const TIPOS = {
    cerrada: { label: 'Cobros (llamadas cerradas)', corto: 'Cobro', pestana: 'Cobros', desc: 'Clientes: cobranza, renovación y upsell', icon: '💰', Icono: Wallet, cls: 'emerald' },
    tomada: { label: 'Llamadas tomadas', corto: 'Tomada', pestana: 'Tomadas', desc: 'Asistieron y quedó una decisión o una 2ª llamada', icon: '🎤', Icono: Mic, cls: 'amber' },
    no_tomada: { label: 'Llamadas no tomadas', corto: 'No tomada', pestana: 'Sin tomar', desc: 'No shows, cancelaciones y reprogramaciones', icon: '📵', Icono: PhoneOff, cls: 'rose' }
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
export const retrasoWhen = (dias) => {
    if (typeof dias !== 'number') return null;
    if (dias > 0) return { cls: 'late-v6', text: `${dias}d de retraso` };
    if (dias === 0) return { cls: 'now-v6', text: 'Para hoy' };
    return { cls: 'soon-v6', text: `En ${Math.abs(dias)}d` };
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
export const resultChip = (closerResult) => RESULT_CHIP[(closerResult || '').trim().toLowerCase()] || null;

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
export const estadoDe = (item, tipo) => {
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
