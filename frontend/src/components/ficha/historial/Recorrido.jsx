import React, { useState } from 'react';
import { ArrowRight, Check, Clock, Minus, Pencil, Quote, X } from 'lucide-react';
import { instanteLegible } from '../piezas/fecha';
import { datetimeLocalToUtcIso } from '../../../utils/datetime';
import { pideMotivo } from '../../../utils/motivoEstado';
import FilaAgenda from './FilaAgenda';
import FilaSeguimiento from './FilaSeguimiento';
import AgendarSeguimiento from './AgendarSeguimiento';
import ObjecionDeAgenda from './ObjecionDeAgenda';
import MotivoDeEstado from './MotivoDeEstado';
import { momentosDe, rotuloDeLlamada, tonoDe } from './relato';
import './recorrido.css';

/**
 * El historial como PROCESO (ADR-W425, Mario 08/12/2026): una línea de tiempo con una parada por
 * llamada, de la primera a la última. Cada parada cuenta lo que pasó en orden (se confirmó, se
 * presentó, en qué terminó), con el motivo de un no show o una cancelación, la objeción y el
 * seguimiento que salió de esa llamada. Antes eran tres cajas por área (Confirmación, Agendas,
 * Seguimientos) y había que abrir las tres para reconstruir la historia.
 *
 * Corregir sigue en el sitio: el lápiz de la parada abre la misma `FilaAgenda` de siempre, con sus
 * estados, fecha, fuente, closer y la papelera.
 */
const ICONO = { success: Check, error: X, warning: Clock, info: ArrowRight, idle: Minus };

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

const Momentos = ({ momentos }) => (
    <ol className="rc-momentos">
        {momentos.map((m) => {
            const Icono = ICONO[m.tono] || Minus;
            return (
                <li key={m.clave} className="rc-momento" style={{ '--c': `var(--${m.tono})` }}>
                    <span className="rc-momento-ico" aria-hidden="true"><Icono size={12} strokeWidth={3} /></span>
                    {m.texto}
                </li>
            );
        })}
    </ol>
);

/** Por qué no se presentó, canceló o reagendó: lo que escribió quien lo marcó. */
const Motivo = ({ motivo }) => {
    const texto = motivo.falta ? 'Se canceló en Google y falta decir por qué.'
        : (motivo.texto || 'Sin motivo registrado.');
    const pie = [motivo.auto ? 'Registrado por el sistema' : motivo.quien,
        motivo.cuando ? instanteLegible(motivo.cuando) : null,
        motivo.nueva_cita ? `nueva cita ${instanteLegible(motivo.nueva_cita)}` : null].filter(Boolean).join(' · ');
    return (
        <p className="rc-cita">
            <Quote size={13} aria-hidden="true" />
            <span>
                <b>Motivo</b>
                {texto}
                {pie && <small>{pie}</small>}
            </span>
        </p>
    );
};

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

    return (
        <section className="rc" aria-label="Recorrido del lead">
            {enOrden.length === 0 && <p className="rc-vacio">Este lead todavía no tiene ninguna llamada agendada.</p>}
            <ol className="rc-linea">
                {enOrden.map((a) => {
                    const momentos = momentosDe(a);
                    const fecha = instanteLegible(a.fecha) || 'Sin fecha';
                    const quien = [a.fuente_label, a.closer].filter(Boolean).join(' · ');
                    const abierta = corrigiendo === a.id;
                    const suyos = seguimientos.filter(s => s.agenda_id === a.id);
                    // La nota y el mensaje de confirmación son de la llamada que abrió la ficha.
                    const notas = a.id === citaAbierta
                        ? [['Confirmación', etapa], ['Mensaje para quien confirma', confirmacion?.mensaje],
                            ['Nota de confirmación', confirmacion?.nota]]
                            .filter(([, t]) => t) : [];
                    return (
                        <li key={a.id} className="rc-parada" style={{ '--c': `var(--${tonoDe(momentos)})` }}>
                            <span className="rc-punto" aria-hidden="true" />
                            <div className="rc-cab">
                                <h3 className="rc-tit">{rotuloDeLlamada(a)}</h3>
                                <span className="rc-cuando num">{fecha}</span>
                                {quien && <span className="rc-quien trunc" title={quien}>{quien}</span>}
                                {puedeEditar && (
                                    <button type="button" className="ibtn ibtn--sm rc-lapiz" aria-expanded={abierta}
                                        aria-label={`Corregir la ${rotuloDeLlamada(a)} del ${fecha}`} title="Corregir esta llamada"
                                        onClick={() => setCorrigiendo(abierta ? null : a.id)}>
                                        <Pencil aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                            <Momentos momentos={momentos} />
                            {a.motivo && <Motivo motivo={a.motivo} />}
                            {notas.map(([rotulo, valor]) => {
                                // El mensaje llega como {texto, de, en}; la nota y la etapa, como texto.
                                const texto = typeof valor === 'object' ? valor?.texto : valor;
                                if (!texto) return null;
                                const pie = typeof valor === 'object'
                                    ? [valor.de, valor.en ? instanteLegible(valor.en) : null].filter(Boolean).join(' · ') : null;
                                return (
                                    <p key={rotulo} className="rc-cita rc-cita--nota">
                                        <span><b>{rotulo}</b>{String(texto)}{pie && <small>{pie}</small>}</span>
                                    </p>
                                );
                            })}

                            {abierta && (
                                <div className="rc-corregir">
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
                                <MotivoDeEstado estado={pendiente.valor} etiqueta={pendiente.etiqueta}
                                    onCancelar={() => setPendiente(null)}
                                    onConfirmar={async (motivo) => {
                                        await onAccion?.('estado_agenda',
                                            { campo: pendiente.campo, valor: pendiente.valor, motivo }, a.id);
                                        setPendiente(null);
                                    }} />
                            )}
                            <ObjecionDeAgenda agenda={a} puedeEditar={puedeEditar}
                                onGuardar={(texto) => onAccion?.('guardar_objecion', { texto }, a.id)} />

                            {suyos.length > 0 && (
                                <div className="rc-sub">
                                    <h4 className="rc-sub-tit">Seguimiento de esta llamada</h4>
                                    {suyos.map(filaSeguimiento)}
                                </div>
                            )}
                        </li>
                    );
                })}

                {sueltos.length > 0 && (
                    <li className="rc-parada" style={{ '--c': 'var(--warning)' }}>
                        <span className="rc-punto" aria-hidden="true" />
                        <div className="rc-cab"><h3 className="rc-tit">Seguimientos</h3></div>
                        <div className="rc-sub">{sueltos.map(filaSeguimiento)}</div>
                    </li>
                )}

                {puedeEditar && (
                    <li className="rc-parada rc-parada--sigue" style={{ '--c': 'var(--idle)' }}>
                        <span className="rc-punto" aria-hidden="true" />
                        <div className="rc-cab"><h3 className="rc-tit">Qué sigue</h3></div>
                        <div className="rc-acciones">
                            {agregando ? (
                                <>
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
                                </>
                            ) : (
                                <button type="button" className="btn btn--linea btn--sm" onClick={() => setAgregando(true)}>
                                    Agendar otra llamada
                                </button>
                            )}
                        </div>
                        {agendas.length > 0 && (
                            <AgendarSeguimiento agendas={agendas} seguimientos={seguimientos} tipos={tipos}
                                closers={vocabulario?.closers || []}
                                onAgendar={(datos, agendaId) => onAccion?.('agendar_seguimiento', datos, agendaId)} />
                        )}
                    </li>
                )}
            </ol>
        </section>
    );
};

export default Recorrido;
