// La columna derecha de Inbox › Confirmaciones (ADR-W623): la llamada, sus recordatorios automáticos y la pestaña
// Confirmación de la ficha tal cual (etapa, resultado con motivo, las dos notas con @). La ficha se carga y se escribe
// por las mismas vías que el modal (`obtenerFicha`, `ejecutarAccion`); «Abrir ficha» abre la completa.
import { useCallback, useEffect, useState } from 'react';
import { BellRing, ExternalLink, HelpCircle } from 'lucide-react';
import { Button, EmptyState, Panel, Switch, toast } from '../../../components/standard';
import FichaLeadModal from '../../../components/ficha/FichaLeadModal';
import TabConfirmacion from '../../../components/ficha/tabs/TabConfirmacion';
import { ejecutarAccion, mensajeDeError, obtenerFicha } from '../../../components/ficha/fichaApi';
import { leerEstado } from '../../../components/ficha/estadoFicha';
import { parseUtcIso } from '../../../utils/datetime';
import { inboxApi } from '../api';

const NOMBRE = { r24: '24 h antes', r1: '1 h antes' };
const hora = (iso) => (iso ? parseUtcIso(iso).toLocaleString('es', { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '');

// Qué decir de cada recordatorio y si se puede tocar (solo los que todavía no salieron). Apagado no dice nada: lo muestra
// el interruptor; quién lo apagó, al pasar el mouse.
function estadoDe(r) {
    switch (r.estado) {
        case 'programado': return { texto: `sale ${hora(r.a)}`, on: true, toca: true };
        case 'apagado': return { texto: '', tip: r.detalle, on: false, toca: true };
        case 'enviado': return { texto: `enviado ${hora(r.en)}`, on: true, toca: false };
        case 'error': return { texto: `no salió: ${r.detalle || 'error'}`, on: false, toca: false };
        case 'saltado': return { texto: r.detalle || 'no salió', on: false, toca: false };
        case 'pasado': return { texto: 'ya pasó la hora', on: false, toca: false };
        case 'no_aplica': return { texto: 'agendada antes de prenderlos', on: false, toca: false };
        default: return { texto: '', on: false, toca: false };
    }
}

// El primer mensaje automático (ADR-W644): qué pasó, si ya le tocó.
function textoPrimero(p) {
    if (p.estado === 'enviado') return `enviado ${hora(p.en)}`;
    return `no salió: ${p.detalle || 'error'}`;
}

function Recordatorios({ agendaId, primero, lista, activos, onActualizar }) {
    const [tocando, setTocando] = useState(null);
    const cambiar = async (tipo, on) => {
        setTocando(tipo);
        try {
            onActualizar(await inboxApi.recordatorio(agendaId, tipo, on));
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo cambiar el recordatorio', 'error');
        } finally {
            setTocando(null);
        }
    };
    return (
        <div className="cf-inbox-rec">
            <p className="cf-inbox-tit"><BellRing size={14} aria-hidden="true" /> Mensajes automáticos
                {!activos && (
                    <button type="button" className="cf-rec-ayuda" aria-label="Apagados para todo el equipo: se prenden en Embudos, Conversión, Agenda"
                        data-tip="Apagados para todo el equipo|Se prenden en Embudos › Conversión › Agenda"><HelpCircle size={14} aria-hidden="true" /></button>
                )}
            </p>
            {primero && <div className="cf-inbox-fila"><span>Primer mensaje <span className="cf-inbox-sub">{textoPrimero(primero)}</span></span></div>}
            <div className="cf-rec-grilla">
                {(lista || []).map((r) => {
                    const e = estadoDe(r);
                    return (
                        <div key={r.tipo} className="cf-inbox-fila" data-tip={e.tip || undefined}>
                            <span>{NOMBRE[r.tipo]}{e.texto && <span className="cf-inbox-sub">{e.texto}</span>}</span>
                            {e.toca && activos
                                ? <Switch checked={e.on} label={`WhatsApp ${NOMBRE[r.tipo]}: ${e.on ? 'apagar' : 'prender'}`} disabled={tocando === r.tipo}
                                    onChange={(on) => cambiar(r.tipo, on)} />
                                : <Switch checked={e.on} />}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// `cambios`: cuenta lo que se hizo en el chat; al subir, la ficha se vuelve a leer. `cancelo`: {texto} del mensaje marcado.
export default function PanelConfirmacion({ llamada, datos, activos, cambios = 0, cancelo = null, onActualizar, onCambio }) {
    const agendaId = llamada.id;
    const [ficha, setFicha] = useState(null);
    const [error, setError] = useState(null);
    const [leidaEn, setLeidaEn] = useState(null);
    const [completa, setCompleta] = useState(null); // la pestaña con la que se abre la ficha completa

    const cargar = useCallback(async () => {
        try {
            setFicha(await obtenerFicha({ appointmentId: agendaId }));
            setLeidaEn(new Date());
            setError(null);
        } catch (e) {
            setError(mensajeDeError(e));
        }
    }, [agendaId]);
    useEffect(() => { setFicha(null); cargar(); }, [cargar]);
    useEffect(() => { if (cambios) cargar(); }, [cambios, cargar]);

    const onAccion = useCallback(async (nombre, payload = {}, otra = null) => {
        try {
            const r = await ejecutarAccion(nombre, otra ?? agendaId, payload);
            await cargar();
            onCambio?.();
            toast('Guardado.', 'success');
            return r;
        } catch (e) {
            if (!e?.response?.data?.campo) toast(mensajeDeError(e), 'error');
            throw e;
        }
    }, [agendaId, cargar, onCambio]);

    return (
        <>
            <Panel size="sm" className="cf-inbox">
                <div className="cf-inbox-cab">
                    <div className="cf-inbox-llamada">
                        <span className="cf-inbox-sub">Llamada con {llamada.closer_name || 'sin closer'}</span>
                        <strong>{parseUtcIso(llamada.start_time).toLocaleString('es', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>
                    </div>
                    <Button size="sm" variant="ghost" icon={<ExternalLink size={14} />} onClick={() => setCompleta('conf')}>Abrir ficha</Button>
                </div>
                <Recordatorios agendaId={agendaId} primero={datos?.primero} lista={datos?.recordatorios} activos={activos} onActualizar={onActualizar} />
                <div className="cf-inbox-tab">
                    {error && <EmptyState>{error}</EmptyState>}
                    {!error && !ficha && <EmptyState>Cargando la confirmación…</EmptyState>}
                    {/* Los estilos de la ficha cuelgan de `.dc-shell`: embebida, sin su fondo ni su alto. */}
                    {ficha && (
                        <div className="dc-shell dc-shell--embebido">
                            <TabConfirmacion ficha={ficha} cancelo={cancelo} onAccion={onAccion} irA={(tab) => setCompleta(tab)}
                                puedeEditar={leerEstado(ficha).puedeEditar} onEnfoque={() => {}} leidaEn={leidaEn} onVerificar={cargar} />
                        </div>
                    )}
                </div>
            </Panel>
            {completa && (
                <FichaLeadModal appointmentId={agendaId} pestanaInicial={completa}
                    onCerrar={() => { setCompleta(null); cargar(); }} onCambio={() => { cargar(); onCambio?.(); }} />
            )}
        </>
    );
}
