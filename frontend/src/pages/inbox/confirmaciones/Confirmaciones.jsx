// Inbox › Confirmaciones (ADR-W623, mockup docs/mockups/inbox-confirmaciones): el mismo modelo que Conversaciones,
// para lo que hace Dari. A la izquierda, las llamadas por hora (Hoy · Mañana · Ya pasaron, la de ADR-W580); al medio, la
// conversación de WhatsApp del número de ventas (o el botón para escribirle con plantilla, si todavía no hay); a la
// derecha, la confirmación de la llamada (PanelConfirmacion).
import { useMemo, useState } from 'react';
import { MessageCircle, PhoneCall } from 'lucide-react';
import { Button, Chip, EmptyState, Panel, Segmented } from '../../../components/standard';
import { useAuth } from '../../../contexts/AuthContext';
import useEscribirWhatsapp from '../../../components/whatsapp/useEscribirWhatsapp';
import Detalle from '../conversaciones/Detalle';
import useAltoLibre from '../conversaciones/useAltoLibre';
import PanelConfirmacion from './PanelConfirmacion';
import useConfirmaciones, { diaLocal } from './useConfirmaciones';
import './confirmaciones.css';

const PRONTO = 2 * 60 * 60 * 1000; // «En las próximas 2 horas»

function estadoDe(l, pasada) {
    if (pasada) return { texto: 'Reportar', color: 'var(--danger)' };
    if (l.confirmation_stage === 'confirmado') return { texto: 'Confirmado', color: 'var(--success)' };
    if (l.confirmation_stage && l.confirmation_stage !== 'por_contactar') return { texto: 'Contactado', color: 'var(--warning)' };
    return { texto: 'Por contactar', color: 'var(--idle)' };
}

function Fila({ l, d, pasada, elegida, onElegir }) {
    const e = estadoDe(l, pasada);
    const inicio = new Date(l.start_time);
    const ult = d?.ultimo;
    return (
        <li>
            <button type="button" className={`cf-item${elegida ? ' cf-item--sel' : ''}`} onClick={onElegir} aria-pressed={elegida}>
                <span className="cf-reloj">{inicio.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}<small>{l.closer_name || '—'}</small></span>
                <span className="cf-cuerpo">
                    <span className="cf-l1"><strong>{l.lead_name}</strong>
                        {ult?.del_lead && <i className="cf-nuevo" aria-label="Espera respuesta" />}
                        <Chip color={e.color} className="cf-chip">{e.texto}</Chip>
                    </span>
                    <span className="cf-l2">{ult ? `${ult.del_lead ? '' : 'Vos: '}${ult.texto || 'Adjunto'}` : 'Sin conversación por WhatsApp'}</span>
                </span>
            </button>
        </li>
    );
}

export default function Confirmaciones() {
    const { user } = useAuth() || {};
    const { llamadas, pasadas, extra, activos, error, recargar, actualizar } = useConfirmaciones();
    const [tab, setTab] = useState('hoy');
    const [elegidaId, setElegidaId] = useState(null);
    const [bandeja, alto] = useAltoLibre();
    const wa = useEscribirWhatsapp({ onEnviado: () => recargar() });

    const porTab = useMemo(() => {
        const hoy = diaLocal(new Date());
        const manana = diaLocal(new Date(Date.now() + 86400000));
        const de = (dia) => (llamadas || []).filter((l) => l.start_time && diaLocal(new Date(l.start_time)) === dia);
        return { hoy: de(hoy), manana: de(manana), pasaron: pasadas || [] };
    }, [llamadas, pasadas]);
    const lista = porTab[tab];
    const pasada = tab === 'pasaron';
    const elegida = lista.find((l) => l.id === elegidaId) || null;
    const contactoId = elegida ? extra[elegida.id]?.contacto_id : null;

    const resumen = useMemo(() => {
        const n = { confirmado: 0, contactado: 0, porContactar: 0 };
        lista.forEach((l) => {
            const t = estadoDe(l, false).texto;
            if (t === 'Confirmado') n.confirmado++; else if (t === 'Contactado') n.contactado++; else n.porContactar++;
        });
        return n;
    }, [lista]);

    // Hoy se parte en «En las próximas 2 horas» y «Más tarde»; el resto va de corrido.
    const grupos = useMemo(() => {
        if (tab !== 'hoy') return [{ titulo: null, filas: lista }];
        const ya = Date.now();
        const pronto = lista.filter((l) => new Date(l.start_time) - ya <= PRONTO);
        const despues = lista.filter((l) => new Date(l.start_time) - ya > PRONTO);
        return [{ titulo: 'En las próximas 2 horas', filas: pronto }, { titulo: 'Más tarde', filas: despues }].filter((g) => g.filas.length);
    }, [tab, lista]);

    const panel = elegida && (
        <PanelConfirmacion key={elegida.id} llamada={elegida} datos={extra[elegida.id]} activos={activos}
            onActualizar={actualizar} onCambio={recargar} />
    );

    return (
        <div className="cv cf-inbox-vista" ref={bandeja} style={{ '--cv-der': '380px', ...(alto ? { height: alto, minHeight: 0 } : null) }}>
            <Panel as="section" size="sm" className="cv-lista cf-lista" aria-label="Llamadas por confirmar">
                <div className="cf-lista-cab">
                    <Segmented size="sm" value={tab} onChange={(v) => { setTab(v); setElegidaId(null); }} options={[
                        { value: 'hoy', label: 'Hoy', count: porTab.hoy.length },
                        { value: 'manana', label: 'Mañana', count: porTab.manana.length },
                        { value: 'pasaron', label: 'Ya pasaron', count: porTab.pasaron.length },
                    ]} />
                    {!pasada && lista.length > 0 && (
                        <div className="cf-resumen">
                            <Chip color="var(--success)">{resumen.confirmado} confirmadas</Chip>
                            <Chip color="var(--warning)">{resumen.contactado} contactadas</Chip>
                            <Chip color="var(--idle)">{resumen.porContactar} por contactar</Chip>
                        </div>
                    )}
                    {pasada && <p className="cf-ayuda">Las de los closers cuya hora pasó y nadie reportó: abrí cada una y marcá qué pasó.</p>}
                </div>
                {error && <EmptyState>{error}</EmptyState>}
                {!error && !llamadas && <EmptyState>Cargando…</EmptyState>}
                {!error && llamadas && !lista.length && (
                    <EmptyState icon={<PhoneCall size={20} />}>{pasada ? 'No quedan llamadas sin reportar.' : 'No hay llamadas para confirmar.'}</EmptyState>
                )}
                <ul className="cf-ul">
                    {grupos.map((g) => (
                        <li key={g.titulo || 'todas'} className="cf-grupo">
                            {g.titulo && <p className="cf-grupo-tit">{g.titulo}</p>}
                            <ul>
                                {g.filas.map((l) => (
                                    <Fila key={l.id} l={l} d={extra[l.id]} pasada={pasada} elegida={l.id === elegidaId} onElegir={() => setElegidaId(l.id)} />
                                ))}
                            </ul>
                        </li>
                    ))}
                </ul>
            </Panel>
            {!elegida && (
                <Panel size="sm" className="cv-detalle cv-detalle--vacio"><EmptyState icon={<PhoneCall size={22} />}>Elegí una llamada.</EmptyState></Panel>
            )}
            {elegida && contactoId && <Detalle key={contactoId} id={contactoId} yo={user?.id ?? null} onCambio={recargar} derecha={panel} />}
            {elegida && !contactoId && (
                <>
                    <Panel size="sm" className="cv-detalle cf-sin-chat">
                        <EmptyState icon={<MessageCircle size={22} />}>
                            <p>Todavía no le escribiste a {elegida.lead_name} por WhatsApp.</p>
                            {wa.linea
                                ? <Button variant="primary" onClick={() => wa.abrir(elegida.id, elegida.lead_name)}>Escribirle por WhatsApp</Button>
                                : <p className="cf-ayuda">Tu usuario no tiene el número de ventas para escribir.</p>}
                        </EmptyState>
                    </Panel>
                    <div className="cv-derecha">{panel}</div>
                </>
            )}
            {wa.modal}
        </div>
    );
}
