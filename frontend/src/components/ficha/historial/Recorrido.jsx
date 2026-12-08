import React, { useState } from 'react';
import { MessageCircle, Pencil, PhoneCall, Quote, StickyNote } from 'lucide-react';
import { instanteLegible } from '../piezas/fecha';
import { datetimeLocalToUtcIso } from '../../../utils/datetime';
import { pideMotivo } from '../../../utils/motivoEstado';
import FilaAgenda from './FilaAgenda';
import FilaSeguimiento from './FilaSeguimiento';
import AgendarSeguimiento from './AgendarSeguimiento';
import ObjecionDeAgenda from './ObjecionDeAgenda';
import MotivoDeEstado from './MotivoDeEstado';
import { Adjunto, PasoDeLlamada } from './PasoDeLlamada';
import { pasosDe, rotuloDeLlamada, tonoDe } from './relato';
import './recorrido.css';

/**
 * El historial como PROCESO (ADR-W425; ADR-W429, Mario 08/12/2026): una sola línea de tiempo
 * vertical. Cada llamada es un nodo y debajo, en la misma línea, sus pasos en orden (se confirmó,
 * se presentó, vio la oferta, en qué terminó). Lo que se escribió cuelga del paso en que pasó: el
 * mensaje y la nota de confirmación, del «Se confirmó»; el motivo, del «Canceló» o «No se
 * presentó»; la objeción, del «Vio la oferta»; los seguimientos, de un paso propio al final.
 *
 * Corregir sigue en el sitio: el lápiz de la llamada abre la misma `FilaAgenda` de siempre, con sus
 * estados, fecha, fuente, closer y la papelera.
 */
const hoyMasUnDia = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T10:00`;
};

const SelectorEstado = ({ etiqueta, valor, opciones, disabled, onCambiar }) => (
    <span className="ln-field" style={{ height: 34, minWidth: 0 }}>
        <select value={valor || ''} disabled={disabled} aria-label={etiqueta}
            title={opciones.find(o => o.key === valor)?.ayuda}
            onChange={(e) => onCambiar(e.target.value)}>
            {opciones.map(o => (
                // «Venta» no se fija a mano: es que exista una venta cruzada.
                <option key={o.key} value={o.key} disabled={o.editable === false} title={o.ayuda}>{o.label}</option>
            ))}
        </select>
    </span>
);

/** Por qué no se presentó, canceló o reagendó: lo que escribió quien lo marcó. */
const motivoComoAdjunto = (motivo, tono) => (
    <Adjunto key="motivo" icono={Quote} rotulo="Motivo" tono={tono}
        texto={motivo.falta ? 'Falta decir por qué se canceló.' : (motivo.texto || 'Sin motivo registrado.')}
        pie={[motivo.auto ? 'Registrado por el sistema' : motivo.quien,
            motivo.cuando ? instanteLegible(motivo.cuando) : null,
            motivo.nueva_cita ? `nueva cita ${instanteLegible(motivo.nueva_cita)}` : null].filter(Boolean).join(' · ')} />
);

const Recorrido = ({ agendas, seguimientos, confirmacion, etapa, citaAbierta, vocabulario, closerId,
    puedeEditar, puedeReasignar, puedeBorrar, onAccion }) => {
    const [corrigiendo, setCorrigiendo] = useState(null);
    const [agregando, setAgregando] = useState(false);
    const [cuando, setCuando] = useState(hoyMasUnDia);
    const [ocupada, setOcupada] = useState(null);
    // El estado que espera su motivo: «Reagendado», «No Show» y «Cancelado» no se corrigen sin él.
    const [pendiente, setPendiente] = useState(null);

    const preCall = vocabulario?.pre_call || [];
    const postCall = (vocabulario?.post_call || [])
        .map(o => (o.key === 'segunda_llamada' ? { ...o, label: 'Agendó 2ª llamada' } : o));
    const tipos = vocabulario?.tipos_seguimiento || [];
    // De la primera a la última: el proceso se lee hacia abajo.
    const enOrden = [...agendas].sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')));
    const sueltos = seguimientos.filter(s => !agendas.some(a => a.id === s.agenda_id));

    const corregir = async (agendaId, campo, valor) => {
        setOcupada(`${agendaId}:${campo}`);
        try {
            // El tercer argumento apunta la acción a ESTA agenda, no a la que abrió la ficha.
            await onAccion?.('estado_agenda', { campo, valor }, agendaId);
        } catch {
            // El aviso del cascarón ya lo dice; la fila vuelve a su valor al recargar la ficha.
        } finally {
            setOcupada(null);
        }
    };
    const elegirEstado = (a, campo, valor, opciones) => {
        if (!pideMotivo(valor)) { corregir(a.id, campo, valor); return; }
        setPendiente({ agendaId: a.id, campo, valor, etiqueta: opciones.find((o) => o.key === valor)?.label || valor });
    };
    const agendar = async () => {
        setOcupada('nueva');
        try {
            // El `datetime-local` da la hora LOCAL sin zona y el backend la guarda como UTC.
            await onAccion?.('crear_agenda', { fecha: datetimeLocalToUtcIso(cuando), closer_id: closerId || null });
            setAgregando(false);
        } catch {
            // Se queda abierto: el error más común es que ese closer ya tiene esa hora ocupada.
        } finally {
            setOcupada(null);
        }
    };

    const filaSeguimiento = (s, i) => (
        <FilaSeguimiento key={s.agenda_id ?? `${s.fecha}-${i}`} seguimiento={s} tipos={tipos}
            puedeEditar={puedeEditar && s.agenda_id != null}
            onCorregir={(cambios) => onAccion?.('corregir_seguimiento', cambios, s.agenda_id)}
            onBorrar={() => onAccion?.('borrar_seguimiento', {}, s.agenda_id)} />
    );

    /** Los pasos de una llamada con lo que se escribió en cada uno, en el orden en que pasó. */
    const pasosConAdjuntos = (a) => {
        const pasos = pasosDe(a);
        const adjuntos = Object.fromEntries(pasos.map(p => [p.clave, []]));
        const meta = {};
        // El mensaje y la nota de confirmación son de la llamada que abrió la ficha.
        if (a.id === citaAbierta) {
            meta.confirmacion = etapa || null;
            const m = confirmacion?.mensaje;
            const textoMensaje = typeof m === 'object' ? m?.texto : m;
            if (textoMensaje) {
                adjuntos.confirmacion.push(<Adjunto key="mensaje" icono={MessageCircle} rotulo="Mensaje para quien confirma"
                    texto={String(textoMensaje)}
                    pie={typeof m === 'object' ? [m.de, m.en ? instanteLegible(m.en) : null].filter(Boolean).join(' · ') : null} />);
            }
            if (confirmacion?.nota) {
                adjuntos.confirmacion.push(<Adjunto key="nota" icono={StickyNote} rotulo="Nota de confirmación"
                    texto={String(confirmacion.nota)} />);
            }
        }
        // El motivo va en el paso que salió mal: la asistencia o, si canceló antes, la confirmación.
        if (a.motivo) {
            const dondeMotivo = adjuntos.asistencia ? 'asistencia' : 'confirmacion';
            const tono = pasos.find(p => p.clave === dondeMotivo)?.tono;
            adjuntos[dondeMotivo].push(motivoComoAdjunto(a.motivo, tono));
        }
        // La objeción sale de la oferta; si no hubo oferta, del último paso.
        const dondeObjecion = adjuntos.oferta ? 'oferta' : pasos[pasos.length - 1].clave;
        adjuntos[dondeObjecion].push(
            <ObjecionDeAgenda key="objecion" agenda={a} puedeEditar={puedeEditar}
                onGuardar={(texto) => onAccion?.('guardar_objecion', { texto }, a.id)} />,
        );
        return { pasos, adjuntos, meta };
    };

    const pasoDeSeguimientos = (lista, orden) => (
        <PasoDeLlamada orden={orden}
            paso={{ clave: 'seguimiento', icono: 'seguimiento',
                tono: lista.every(s => s.realizado) ? 'success' : 'warning',
                texto: lista.length === 1 ? 'Seguimiento' : `${lista.length} seguimientos` }}>
            <div className="rc-seguimientos">{lista.map(filaSeguimiento)}</div>
        </PasoDeLlamada>
    );

    return (
        <section className="rc" aria-label="Recorrido del lead">
            {enOrden.length === 0 && <p className="rc-vacio">Este lead todavía no tiene ninguna llamada agendada.</p>}
            <ol className="rc-linea">
                {enOrden.map((a) => {
                    const { pasos, adjuntos, meta } = pasosConAdjuntos(a);
                    const fecha = instanteLegible(a.fecha) || 'Sin fecha';
                    const quien = [a.fuente_label, a.closer].filter(Boolean).join(' · ');
                    const titulo = rotuloDeLlamada(a);
                    const abierta = corrigiendo === a.id;
                    const suyos = seguimientos.filter(s => s.agenda_id === a.id);
                    return (
                        <li key={a.id} className="rc-parada" style={{ '--c': `var(--${tonoDe(pasos)})` }}>
                            <div className="rc-fila rc-cab">
                                <span className="rc-nodo rc-nodo--llamada" aria-hidden="true">
                                    <PhoneCall size={12} strokeWidth={2.6} />
                                </span>
                                <h3 className="rc-tit">{titulo}</h3>
                                <span className="rc-cuando num">{fecha}</span>
                                {quien && <span className="rc-quien trunc" title={quien}>{quien}</span>}
                                {puedeEditar && (
                                    <button type="button" className="ibtn ibtn--sm rc-lapiz" aria-expanded={abierta}
                                        aria-label={`Corregir la ${titulo} del ${fecha}`} title="Corregir esta llamada"
                                        onClick={() => setCorrigiendo(abierta ? null : a.id)}>
                                        <Pencil aria-hidden="true" />
                                    </button>
                                )}
                            </div>

                            {abierta && (
                                <div className="rc-fila rc-corregir">
                                    <FilaAgenda agenda={a} fuentes={vocabulario?.fuentes || []} closers={vocabulario?.closers || []}
                                        puedeEditar={puedeEditar} puedeReasignar={puedeReasignar}
                                        onEditar={(cambios) => onAccion?.('editar_agenda', cambios, a.id)}
                                        puedeBorrar={puedeBorrar} unica={agendas.length === 1}
                                        onBorrar={() => onAccion?.('eliminar_agenda', {}, a.id)}>
                                        {/* Una llamada cancelada no se confirmó ni dejó de confirmarse: el pre call ahí es ruido. */}
                                        {a.post_call !== 'cancelo' && (
                                            <SelectorEstado etiqueta={`Pre call de la agenda del ${fecha}`}
                                                valor={a.pre_call} opciones={preCall} disabled={ocupada === `${a.id}:pre_call`}
                                                onCambiar={(v) => elegirEstado(a, 'pre_call', v, preCall)} />
                                        )}
                                        <SelectorEstado etiqueta={`Post call de la agenda del ${fecha}`}
                                            valor={a.post_call} opciones={postCall} disabled={ocupada === `${a.id}:post_call`}
                                            onCambiar={(v) => elegirEstado(a, 'post_call', v, postCall)} />
                                    </FilaAgenda>
                                </div>
                            )}
                            {pendiente && pendiente.agendaId === a.id && (
                                <div className="rc-fila rc-corregir">
                                    <MotivoDeEstado estado={pendiente.valor} etiqueta={pendiente.etiqueta}
                                        onCancelar={() => setPendiente(null)}
                                        onConfirmar={async (motivo) => {
                                            await onAccion?.('estado_agenda',
                                                { campo: pendiente.campo, valor: pendiente.valor, motivo }, a.id);
                                            setPendiente(null);
                                        }} />
                                </div>
                            )}

                            <ol className="rc-pasos" aria-label={`Pasos de la ${titulo}`}>
                                {pasos.map((p, i) => (
                                    <PasoDeLlamada key={p.clave} paso={p} meta={meta[p.clave]} orden={i}>
                                        {adjuntos[p.clave]}
                                    </PasoDeLlamada>
                                ))}
                                {suyos.length > 0 && pasoDeSeguimientos(suyos, pasos.length)}
                            </ol>
                        </li>
                    );
                })}

                {sueltos.length > 0 && (
                    <li className="rc-parada" style={{ '--c': 'var(--warning)' }}>
                        <ol className="rc-pasos" aria-label="Seguimientos sin llamada">{pasoDeSeguimientos(sueltos, 0)}</ol>
                    </li>
                )}

                {puedeEditar && (
                    <li className="rc-parada rc-parada--sigue">
                        <div className="rc-fila rc-cab">
                            <span className="rc-nodo rc-nodo--sigue" aria-hidden="true" />
                            <h3 className="rc-tit">Qué sigue</h3>
                        </div>
                        <div className="rc-acciones">
                            {agregando ? (
                                <div className="rc-nueva">
                                    <span className="ln-field" style={{ height: 34 }}>
                                        <input type="datetime-local" name="nueva-llamada" autoComplete="off" value={cuando}
                                            aria-label="Fecha y hora de la llamada" onChange={(e) => setCuando(e.target.value)} />
                                    </span>
                                    <button type="button" className="btn btn--linea btn--sm"
                                        disabled={ocupada === 'nueva'} onClick={() => setAgregando(false)}>
                                        Cancelar
                                    </button>
                                    <button type="button" className="btn btn--sm"
                                        disabled={ocupada === 'nueva' || !cuando} onClick={agendar}>
                                        Agendar
                                    </button>
                                </div>
                            ) : (
                                <button type="button" className="btn btn--linea btn--sm" onClick={() => setAgregando(true)}>
                                    Agendar otra llamada
                                </button>
                            )}
                            {agendas.length > 0 && (
                                <AgendarSeguimiento agendas={agendas} seguimientos={seguimientos} tipos={tipos}
                                    closers={vocabulario?.closers || []} enLinea
                                    onAgendar={(datos, agendaId) => onAccion?.('agendar_seguimiento', datos, agendaId)} />
                            )}
                        </div>
                    </li>
                )}
            </ol>
        </section>
    );
};

export default Recorrido;
