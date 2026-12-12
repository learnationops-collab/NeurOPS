// Paso 6 (ADR-W522): revisar y mandar. Antes de mandar, el resumen (cada tarjeta lleva a su paso) y cuántos salen
// cada día por el tope del número. Después, cómo va: enviados, leídos, contestaron, la cola, «Frenar» y, si se sumó
// gente, «Mandar a los nuevos».
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Inbox, Pause, Send, Trash2 } from 'lucide-react';
import { Button, ConfirmDelete, Kpi, toast } from '../../../components/standard';
import { useAuth } from '../../../contexts/AuthContext';
import { VACIO, guardarActivo } from '../../../pages/inbox/conversaciones/filtros';
import { cerrarVentana } from '../../ventanasStore';
import { QUIEN } from './Hub';
import Grupos from './Grupos';
import { Vista } from './Mandar';
import { embudo, useBroadcast } from './useBroadcast';
import { mensajeDe, plan } from './useBroadcasts';

const DIA = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const HORA = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

function Resumen({ b, ir }) {
    const tarjetas = [
        ['quien', 'A quién', `${b.audiencia.cargados} en la lista`, b.cargas.map((c) => c.origen).join(' · ') || 'Nadie todavía'],
        ['afuera', 'Les llega', String(b.audiencia.se_puede), `${b.audiencia.cargados - b.audiencia.se_puede} quedan afuera`],
        ['contesta', 'Quién contesta', QUIEN[b.contesta], b.flujo ? `Arranca «${b.flujo.nombre}» apenas contestan` : 'Sin flujo: contesta una persona'],
    ];
    return (
        <div className="bwz-sum">
            {tarjetas.map(([k, t, v, s]) => (
                <button key={k} type="button" className="bwz-sum-c" onClick={() => ir(k)}>
                    <span className="bwz-lbl">{t}</span><b>{v}</b><small>{s}</small>
                </button>
            ))}
        </div>
    );
}

function Dias({ b }) {
    const { dias } = plan(b.audiencia.por_mandar, b.hoy);
    const desde = b.programado_para ? new Date(b.programado_para) : new Date();
    return (
        <div className="bwz-dias">
            {dias.map((n, k) => {
                const d = new Date(desde.getTime() + k * 86400000);
                return <span key={k} data-hoy={k === 0 || undefined}><small>{k === 0 && !b.programado_para ? 'hoy' : DIA.format(d)}</small><b>{n}</b></span>;
            })}
        </div>
    );
}

function Avance({ b }) {
    const e = embudo(b.conteo);
    return (
        <div className="bwz-kpis">
            <Kpi label="Les llegó" value={e.enviados}><small>de {b.total} en el lote</small></Kpi>
            <Kpi label="Leyeron" value={pct(e.leidos, e.enviados)}><small>{e.leidos} personas</small></Kpi>
            <Kpi label="Contestaron" value={pct(e.respondieron, e.enviados)}><small>{e.respondieron} personas</small></Kpi>
            <Kpi label="En cola" value={e.pendientes}><small>{e.fallaron ? `${e.fallaron} fallaron` : 'salen de 9 a 21 h'}</small></Kpi>
        </div>
    );
}

export default function PasoMandar({ b, abierto, ir, onSalir }) {
    const wa = useBroadcast();
    const navigate = useNavigate();
    const { user } = useAuth() || {};
    const [ocupado, setOcupado] = useState(false);
    const [borrando, setBorrando] = useState(false);
    const correr = (accion, ok) => {
        setOcupado(true);
        return accion().then((r) => toast(ok(r))).catch((e) => toast(mensajeDe(e, 'No se pudo'), 'error')).finally(() => setOcupado(false));
    };
    const verInbox = () => {
        guardarActivo(user?.id ?? null, { ...VACIO, canal: 'wa', broadcast: b.nombre }, 'chats');
        cerrarVentana('broadcast-wa');
        // El Inbox lee el filtro guardado al montarse: si ya está abierto, se recarga para tomarlo.
        if (window.location.pathname.startsWith('/inbox')) window.location.reload();
        else navigate('/inbox');
    };
    const previa = (wa.plantillas || []).find((p) => p.name === b.plantillas[0]?.nombre);
    const n = b.audiencia.por_mandar;
    const falta = !b.plantillas.length ? 'Falta elegir la plantilla' : !n ? 'No queda nadie nuevo para mandar' : null;
    const programado = b.programado_para && new Date(b.programado_para) > new Date();
    const mandar = () => correr(abierto.mandar, (r) => (programado
        ? `${r.en_cola} en cola: salen desde el ${HORA.format(new Date(b.programado_para))}`
        : `${r.en_cola} en cola: hoy salen hasta completar el tope`));
    const pendientes = embudo(b.conteo).pendientes;
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">{b.mandado_en ? `Así va «${b.nombre}»` : 'Revisá antes de mandar'}</h2>
            {b.mandado_en ? <Avance b={b} /> : <Resumen b={b} ir={ir} />}
            {b.mandado_en && <Grupos b={b} />}
            <div className="bwz-split bwz-split--msg">
                <div className="bwz-col">
                    {n > 0 && (
                        <div className="bwz-card">
                            <span className="bwz-lbl">{b.mandado_en ? `Hay ${n} nuevos para mandar` : 'Cómo sale'}</span>
                            <Dias b={b} />
                            <small className="bwz-hint">El número manda hasta {b.hoy.tope} personas por día y ya usó {b.hoy.usados} en las últimas 24 h. Sale de 9 a 21 h de Argentina{programado ? `, desde el ${HORA.format(new Date(b.programado_para))}` : ''}.</small>
                        </div>
                    )}
                    {borrando && (
                        <ConfirmDelete name={b.nombre} article="el broadcast " detail="La gente cargada pierde la etiqueta; los contactos quedan."
                            onCancel={() => setBorrando(false)}
                            onConfirm={() => abierto.borrar().then(onSalir).catch((e) => toast(mensajeDe(e, 'No se pudo borrar'), 'error'))} />
                    )}
                </div>
                <aside className="bwz-aside bwz-aside--wa" aria-label="Lo que ve la persona">
                    <span className="bwz-lbl">{b.plantillas.length > 1 ? `Al azar entre ${b.plantillas.length}` : 'Lo que ve la persona'}</span>
                    {previa ? <Vista plantilla={previa} /> : <p className="bwz-hint">{b.plantillas.length ? 'Trayendo la plantilla…' : 'Sin plantilla todavía.'}</p>}
                </aside>
            </div>
            <footer className="bwz-pie bwz-pie--fin">
                <Button variant="ghost" onClick={onSalir}>Volver</Button>
                {!b.mandado_en && <Button variant="danger" icon={<Trash2 />} onClick={() => setBorrando(true)}>Borrar</Button>}
                <span className="bwz-pie-sp" />
                {b.mandado_en && <Button icon={<Inbox />} onClick={verInbox}>Ver en el Inbox</Button>}
                {pendientes > 0 && (
                    <Button variant="danger" icon={<Pause />} disabled={ocupado}
                        onClick={() => correr(abierto.frenar, (r) => `Frenado: ${r.frenados} no van a salir`)}>Frenar</Button>
                )}
                {falta && !b.mandado_en && <span className="bwz-pie-ayuda">{falta}</span>}
                {n > 0 && (
                    <Button variant="primary" size="md" icon={<Send />} disabled={ocupado || Boolean(falta)} onClick={mandar}>
                        {b.mandado_en ? `Mandar a los ${n} nuevos` : `Mandar a ${n}`}
                    </Button>
                )}
            </footer>
        </div>
    );
}
