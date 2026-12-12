// La entrada de «Broadcast de WhatsApp» (ADR-W539): dos caminos (la campaña del taller, que sale sola, y un mensaje a
// estudiantes), los próximos talleres con lo que les falta y los últimos envíos. Lo que explica va en la ayuda.
import { CalendarDays, FileText, GraduationCap, History, Megaphone, Plus, RefreshCw } from 'lucide-react';
import { Button, Chip, EmptyState } from '../../../components/standard';
import { abrirVentana } from '../../ventanasStore';
import { BotonAyuda } from './Ayuda';
import { ESTADO, QUIEN } from './Hub';
import Talleres from './Talleres';
import { embudo } from './useBroadcast';
import { diaCorto, diaLargo } from './useCampana';

const FECHA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function Barra({ partes }) {
    const total = partes.reduce((s, [n]) => s + n, 0) || 1;
    return <span className="bwc-barra">{partes.map(([n, color], i) => <i key={i} style={{ width: `${(n / total) * 100}%`, background: color }} />)}</span>;
}

function CardCampana({ campana, onAbrir }) {
    const t = campana.datos?.taller;
    const c = campana.datos?.config;
    const estado = !c ? null : t?.falta ? [t.falta, 'var(--ln-warning, #e0a63a)']
        : c.activa ? [t?.proxima ? `● Activa · ${diaCorto(t.proxima.dia).toLowerCase()} ${c.hora} salen ${t.proxima.n}` : '● Activa', 'var(--ln-success, #1f9d6b)']
            : ['Apagada', 'var(--ln-text-faint, #8a8ea0)'];
    return (
        <button type="button" className="bwc-cat" style={{ '--c': 'var(--ln-brand, #FF3FA4)' }} onClick={onAbrir}>
            <span className="bwz-ic"><RefreshCw aria-hidden="true" /></span>
            <h2>Campaña del taller</h2>
            {t ? (
                <span className="bwc-prog">
                    <Barra partes={[[t.invitados, 'var(--ln-success, #1f9d6b)'], [t.faltan, 'color-mix(in srgb, var(--ln-brand, #FF3FA4) 35%, transparent)']]} />
                    <span className="bwz-hint"><b>{diaLargo(t.fecha)}</b> · {t.invitados} invitados · <b>{t.faltan}</b> por invitar</span>
                </span>
            ) : <span className="bwz-hint">{campana.datos ? 'No hay un taller por delante' : 'Cargando…'}</span>}
            <span className="bwc-pie">{estado && <Chip subtle color={estado[1]}>{estado[0]}</Chip>}<span className="bwc-ir">Ver la campaña</span></span>
        </button>
    );
}

function CardEstudiantes({ ultimo, onNuevo }) {
    const e = ultimo ? embudo(ultimo.conteo) : null;
    return (
        <button type="button" className="bwc-cat" style={{ '--c': 'var(--ln-success, #1f9d6b)' }} onClick={onNuevo}>
            <span className="bwz-ic"><GraduationCap aria-hidden="true" /></span>
            <h2>Mensaje a estudiantes</h2>
            <span className="bwz-hint">Por el número de fulfillment · contesta Dari</span>
            <span className="bwc-pie">
                <span className="bwz-hint">{ultimo ? <>Último: <b>{ultimo.nombre}</b> · {e.enviados} les llegó · {e.respondieron} contestaron</> : 'Todavía no hay ninguno'}</span>
                <span className="bwc-ir bwc-ir--p">Nuevo mensaje</span>
            </span>
        </button>
    );
}

function Envio({ b, onAbrir }) {
    const e = embudo(b.conteo);
    const estado = ESTADO[b.estado] || ESTADO.borrador;
    return (
        <button type="button" className="bwc-envio" onClick={() => onAbrir(b.id)}>
            <span className="bwc-dot" style={{ '--c': estado.color }} />
            <span><b>{b.nombre}</b><small>{QUIEN[b.contesta] === 'Triage' ? 'Estudiantes' : 'Captación'} · {estado.label} · {FECHA.format(new Date(b.mandado_en || b.creado_en))}{b.por ? ` · ${b.por}` : ''}</small></span>
            {b.total > 0 ? <Barra partes={[[e.enviados, 'var(--ln-success, #1f9d6b)'], [e.fallaron, 'var(--ln-danger, #e8624f)'], [e.pendientes, 'var(--ln-border-main, #555)']]} /> : <span />}
            <span className="bwc-num">{b.total ? `${e.enviados} / ${b.total}` : '—'}</span>
        </button>
    );
}

export default function Inicio({ lista, campana, onCampana, onNuevo, onAbrir, onPlantillas, onHistorial, onAyuda }) {
    const todos = lista.datos?.broadcasts || [];
    const ultimo = todos.find((b) => b.contesta === 'triage' && b.mandado_en);
    return (
        <div className="bwc-pagina">
            <div className="bwc-cats">
                <CardCampana campana={campana} onAbrir={onCampana} />
                <CardEstudiantes ultimo={ultimo} onNuevo={() => onNuevo('estudiantes')} />
            </div>
            <div className="bwc-sec"><h3>Próximos talleres</h3><BotonAyuda tema="talleres" onAyuda={onAyuda} /></div>
            <Talleres campana={campana} />
            <div className="bwc-sec"><h3>Últimos envíos</h3></div>
            {lista.error && <EmptyState icon={<Megaphone />} title={lista.error} />}
            <div className="bwc-envios">
                {todos.slice(0, 8).map((b) => <Envio key={b.id} b={b} onAbrir={onAbrir} />)}
                {lista.datos && !todos.length && <p className="bwz-hint">Todavía no hay envíos.</p>}
            </div>
            <div className="bwz-hub-pie">
                <Button variant="ghost" icon={<Plus />} onClick={() => onNuevo(null)}>Otro broadcast</Button>
                <Button variant="ghost" icon={<FileText />} onClick={onPlantillas}>Plantillas</Button>
                <Button variant="ghost" icon={<History />} onClick={onHistorial}>Envíos a mano de antes</Button>
                <Button variant="ghost" icon={<CalendarDays />} onClick={() => abrirVentana('broadcast-taller')}>Recordatorios de un taller</Button>
            </div>
        </div>
    );
}
