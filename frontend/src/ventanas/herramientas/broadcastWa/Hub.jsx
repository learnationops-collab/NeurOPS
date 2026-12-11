// La entrada de «Broadcast de WhatsApp» (ADR-W522): «Broadcast nuevo» y los últimos, con cómo les fue. El del taller
// sigue en su herramienta; las plantillas y los envíos a mano de antes, en sus vistas.
import { CalendarDays, FileText, History, Megaphone, Plus, Users } from 'lucide-react';
import { Aura, Button, Chip, EmptyState, Skeleton, SkeletonBlock } from '../../../components/standard';
import { abrirVentana } from '../../ventanasStore';
import { embudo } from './useBroadcast';

const FECHA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit' });
export const ESTADO = {
    borrador: { label: 'Borrador', color: 'var(--ln-text-faint, #8a8ea0)' },
    programado: { label: 'Programado', color: 'var(--ln-info, #3b7dd8)' },
    saliendo: { label: 'Saliendo', color: 'var(--ln-brand, #FF3FA4)' },
    terminado: { label: 'Terminado', color: 'var(--ln-success, #1f9d6b)' },
};
export const QUIEN = { setting: 'Setting', triage: 'Triage' };
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

function Tarjeta({ b, i, onAbrir }) {
    const e = embudo(b.conteo);
    const estado = ESTADO[b.estado] || ESTADO.borrador;
    const vivo = b.estado === 'saliendo';
    return (
        <button type="button" className="bwz-slot" data-vivo={vivo || undefined} style={{ '--i': i }} onClick={() => onAbrir(b.id)}>
            {vivo && <Aura colors={['#FF3FA4', '#5b7cff']} soft />}
            <span className="bwz-slot-cab">
                <Chip subtle color={estado.color}>{estado.label}</Chip>
                <small>{FECHA.format(new Date(b.mandado_en || b.creado_en))}{b.por ? ` · ${b.por}` : ''}</small>
            </span>
            <b className="bwz-slot-t">{b.nombre}</b>
            {b.estado === 'borrador' ? (
                <span className="bwz-slot-txt">{b.cargas.length ? `${b.cargas.length} cargas · falta mandarlo` : 'Todavía sin gente'}</span>
            ) : (
                <span className="bwz-slot-stats">
                    <span><b>{e.enviados}</b><small>les llegó</small></span>
                    <span><b>{pct(e.respondieron, e.enviados)}</b><small>contestaron</small></span>
                    <span><b>{QUIEN[b.contesta]}</b><small>contesta</small></span>
                </span>
            )}
            {b.total > 0 && (
                <span className="bwz-pbar" aria-label={`${b.total - e.pendientes} de ${b.total} enviados`}>
                    <i style={{ width: `${((b.total - e.pendientes) / b.total) * 100}%` }} />
                </span>
            )}
            {e.pendientes > 0 && <small className="bwz-slot-txt">{e.pendientes} en cola · salen de 9 a 21 h</small>}
        </button>
    );
}

export default function Hub({ lista, onNuevo, onAbrir, onPlantillas, onHistorial }) {
    const { datos, error } = lista;
    return (
        <div className="bwz-hub">
            <h1 className="bwz-h1">¿Qué querés mandar hoy?</h1>
            <p className="bwz-sub">Un mensaje a una lista, sobre lo que sea: un CSV, una lista vieja o los estudiantes de la Academia.</p>
            <div className="bwz-slots">
                <button type="button" className="bwz-slot bwz-slot--nuevo" onClick={onNuevo}>
                    <Aura colors={['#FF3FA4', '#ff6ad5', '#5b7cff']} soft />
                    <span className="bwz-nuevo-ic"><Plus aria-hidden="true" /></span>
                    <b className="bwz-slot-t">Broadcast nuevo</b>
                    <span className="bwz-slot-txt">Elegís a quién, el mensaje, quién contesta y qué flujo arranca.</span>
                </button>
                {datos == null && !error && [0, 1].map((k) => (
                    <Skeleton key={k} label="Cargando los broadcasts…" className="bwz-slot bwz-slot--hueso">
                        <SkeletonBlock width="40%" height={20} step={k} />
                        <SkeletonBlock width="80%" height={26} step={k + 1} />
                        <SkeletonBlock width="100%" height={44} step={k + 2} />
                    </Skeleton>
                ))}
                {(datos?.broadcasts || []).map((b, i) => <Tarjeta key={b.id} b={b} i={i} onAbrir={onAbrir} />)}
            </div>
            {error && <EmptyState icon={<Megaphone />} title={error} />}
            {datos && !datos.broadcasts.length && <p className="bwz-sub">Todavía no hay broadcasts. El primero arranca acá arriba.</p>}
            <div className="bwz-hub-pie">
                <Button variant="ghost" icon={<FileText />} onClick={onPlantillas}>Plantillas</Button>
                <Button variant="ghost" icon={<History />} onClick={onHistorial}>Envíos a mano de antes</Button>
                <Button variant="ghost" icon={<CalendarDays />} onClick={() => abrirVentana('broadcast-taller')}>Broadcast de un taller</Button>
                {datos?.hoy && (
                    <span className="bwz-hoy" data-tip={`Tope del número: ${datos.hoy.tope} personas en 24 h|Lo que no entra hoy sale mañana`}>
                        <Users aria-hidden="true" /> Hoy quedan <b>{Math.max(0, datos.hoy.tope - datos.hoy.usados)}</b> de {datos.hoy.tope}
                    </span>
                )}
            </div>
        </div>
    );
}
