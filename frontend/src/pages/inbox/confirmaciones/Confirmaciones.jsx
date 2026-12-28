// Inbox › Confirmaciones (ADR-W623, mockup docs/mockups/inbox-confirmaciones): el mismo modelo que Conversaciones,
// para lo que hace Dari. A la izquierda, las llamadas por hora (Hoy · Mañana · Después · Ya pasaron, la de ADR-W580); al medio, la
// conversación de WhatsApp del número de ventas (o el botón para escribirle con plantilla, si todavía no hay); a la
// derecha, la confirmación de la llamada (PanelConfirmacion).
import { useCallback, useMemo, useState } from 'react';
import { MessageCircle, PhoneCall } from 'lucide-react';
import { Button, EmptyState, Panel, Segmented } from '../../../components/standard';
import { useAuth } from '../../../contexts/AuthContext';
import useEscribirWhatsapp from '../../../components/whatsapp/useEscribirWhatsapp';
import Detalle from '../conversaciones/Detalle';
import useAltoLibre from '../conversaciones/useAltoLibre';
import { etapaDeConfirmacion } from '../../closer/confirmar/etapas';
import PanelConfirmacion from './PanelConfirmacion';
import useConfirmaciones, { diaLocal } from './useConfirmaciones';
import './confirmaciones.css';

const PRONTO = 2 * 60 * 60 * 1000; // «En las próximas 2 horas»

// Las tres etapas de la ficha y del tablero de Confirmar (ADR-W679): «En confirmación» ya tiene un mensaje nuestro y falta
// que responda.
const ETAPAS = {
    por_contactar: { texto: 'Sin confirmar', color: 'var(--warning)' },
    contactado: { texto: 'En confirmación', color: 'var(--info)' },
    confirmado: { texto: 'Confirmado', color: 'var(--success)' },
};
function estadoDe(l, pasada) {
    if (pasada) return { texto: 'Reportar', color: 'var(--danger)' };
    return ETAPAS[etapaDeConfirmacion(l)];
}

function Fila({ l, d, pasada, elegida, onElegir }) {
    const e = estadoDe(l, pasada);
    const inicio = new Date(l.start_time);
    const ult = d?.ultimo;
    return (
        <li>
            <button type="button" className={`cf-item${elegida ? ' cf-item--sel' : ''}`} onClick={onElegir} aria-pressed={elegida} data-guia={l.lead_name}>
                <span className="cf-reloj">{inicio.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}<small>{l.closer_name || '—'}</small></span>
                <span className="cf-cuerpo">
                    <span className="cf-l1"><strong>{l.lead_name}</strong>
                        {ult?.del_lead && <i className="cf-nuevo" aria-label="Espera respuesta" />}
                    </span>
                    <span className="cf-l2"><b style={{ '--c': e.color }}>{e.texto}</b>{ult ? `${ult.del_lead ? '' : 'Vos: '}${ult.texto || 'Adjunto'}` : 'Sin conversación por WhatsApp'}</span>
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
    const [envios, setEnvios] = useState(0); // al mandar la plantilla con el chat abierto, se vuelve a pedir
    const wa = useEscribirWhatsapp({ onEnviado: () => { setEnvios((n) => n + 1); recargar(); } });

    const porTab = useMemo(() => {
        const hoy = diaLocal(new Date());
        const manana = diaLocal(new Date(Date.now() + 86400000));
        const de = (dia) => (llamadas || []).filter((l) => l.start_time && diaLocal(new Date(l.start_time)) === dia);
        const despues = (llamadas || []).filter((l) => l.start_time && diaLocal(new Date(l.start_time)) > manana)
            .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
        return { hoy: de(hoy), manana: de(manana), despues, pasaron: pasadas || [] };
    }, [llamadas, pasadas]);
    const lista = porTab[tab];
    const pasada = tab === 'pasaron';
    const elegida = lista.find((l) => l.id === elegidaId) || null;
    const contactoId = elegida ? extra[elegida.id]?.contacto_id : null;

    const cuantas = (etapa) => lista.filter((l) => etapaDeConfirmacion(l) === etapa).length;
    // Lo que se hace en el chat (confirmar, anotar) se ve al momento en la columna de la llamada.
    const [cambios, setCambios] = useState(0);
    const [cancelo, setCancelo] = useState(null); // {id, texto}: el mensaje con el que canceló, para registrarlo al lado
    const alCambiarChat = useCallback(() => { setCambios((n) => n + 1); recargar(); }, [recargar]);

    // Hoy se parte en «En las próximas 2 horas» y «Más tarde»; Después, por día; el resto va de corrido.
    const grupos = useMemo(() => {
        if (tab === 'despues') {
            const dias = new Map();
            lista.forEach((l) => {
                const d = new Date(l.start_time);
                const titulo = d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'numeric' });
                dias.set(titulo, [...(dias.get(titulo) || []), l]);
            });
            return [...dias].map(([titulo, filas]) => ({ titulo, filas }));
        }
        if (tab !== 'hoy') return [{ titulo: null, filas: lista }];
        const ya = Date.now();
        const pronto = lista.filter((l) => new Date(l.start_time) - ya <= PRONTO);
        const despues = lista.filter((l) => new Date(l.start_time) - ya > PRONTO);
        return [{ titulo: 'En las próximas 2 horas', filas: pronto }, { titulo: 'Más tarde', filas: despues }].filter((g) => g.filas.length);
    }, [tab, lista]);

    const panel = elegida && (
        <PanelConfirmacion key={elegida.id} llamada={elegida} datos={extra[elegida.id]} activos={activos} cambios={cambios}
            cancelo={cancelo?.id === elegida.id ? cancelo : null}
            onActualizar={actualizar} onCambio={recargar} />
    );

    return (
        <div className={`cv cf-inbox-vista${elegida ? ' cv--abierta' : ''}`} ref={bandeja} style={{ '--cv-der': '380px', ...(alto ? { height: alto, minHeight: 0 } : null) }}>
            <Panel as="section" size="sm" className="cv-lista cf-lista" aria-label="Llamadas por confirmar">
                <div className="cf-lista-cab">
                    <Segmented size="sm" value={tab} onChange={(v) => { setTab(v); setElegidaId(null); }} options={[
                        { value: 'hoy', label: 'Hoy', count: porTab.hoy.length },
                        { value: 'manana', label: 'Mañana', count: porTab.manana.length },
                        { value: 'despues', label: 'Después', count: porTab.despues.length },
                        { value: 'pasaron', label: 'Ya pasaron', count: porTab.pasaron.length },
                    ]} />
                    {!pasada && lista.length > 0 && (
                        <div className="cf-resumen">
                            {Object.keys(ETAPAS).map((k) => <span key={k} style={{ '--c': ETAPAS[k].color }}><b>{cuantas(k)}</b>{ETAPAS[k].texto}</span>)}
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
                                    <Fila key={l.id} l={l} d={extra[l.id]} pasada={pasada} elegida={l.id === elegidaId} onElegir={() => { setElegidaId(l.id); setCancelo(null); }} />
                                ))}
                            </ul>
                        </li>
                    ))}
                </ul>
            </Panel>
            {!elegida && (
                <Panel size="sm" className="cv-detalle cv-detalle--vacio"><EmptyState icon={<PhoneCall size={22} />}>Elegí una llamada.</EmptyState></Panel>
            )}
            {elegida && contactoId && (
                <Detalle key={`${contactoId}:${envios}`} id={contactoId} yo={user?.id ?? null} onCambio={alCambiarChat} derecha={panel}
                    llamada={{ id: elegida.id, confirmada: etapaDeConfirmacion(elegida) === 'confirmado', pasada,
                        onPlantilla: wa.linea ? () => wa.abrir(elegida.id, elegida.lead_name) : null,
                        onCancelo: (texto) => setCancelo({ id: elegida.id, texto }) }} />
            )}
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
