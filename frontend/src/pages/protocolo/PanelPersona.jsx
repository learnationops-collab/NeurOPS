// Al abrir a una persona: quién es, cómo contactarla, su etapa (se cambia ahí mismo), qué pasó en la última call,
// sus datos y el historial de pasos y notas. En escritorio va al costado de la lista; en el teléfono ocupa la pantalla.
import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, Instagram, Mail, MessageCircle, SendHorizontal, StickyNote, X } from 'lucide-react';
import { Avatar, IconButton, TextArea, toast } from '../../components/standard';
import { Bandera, Humo } from '../agendas_v2/ui/base';
import api from '../../services/api';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import Acciones from './Acciones';
import { Asignado, Etapa, UltimaCall } from './Tabla';
import { ACCIONES, dinero, etapaDe, fechaHora, linkInstagram, linkWhatsApp, segmentoDe } from './modelo';

const PASOS = { contacto: 'Contacto', seguimiento: 'Pasó a seguimiento', respondio: 'Respondió', rechazo: 'Rechazó', acepto: 'Aceptó', agendo: 'Call agendada', apago: 'Apagado', reabrio: 'Reabierto' };
const ICONO_PASO = { contacto: ACCIONES.contacto.Icono, seguimiento: ACCIONES.seguimiento.Icono, respondio: ACCIONES.respondio.Icono, rechazo: ACCIONES.rechazo.Icono,
    acepto: ACCIONES.acepto.Icono, agendo: etapaDe('agendada').Icono, apago: ACCIONES.apago.Icono, reabrio: ACCIONES.reabrio.Icono };
const ETAPA_DE_PASO = { contacto: 'seguimiento', seguimiento: 'seguimiento', respondio: 'propuesta', rechazo: 'mensual', acepto: 'acepto', agendo: 'agendada', apago: 'apagado', reabrio: 'bandeja' };

function datosDe(caso, protocolo) {
    const comunes = [['Número', caso.telefono], ['Inversión', caso.inversion], ['Formación', caso.formacion], ['Examen', caso.examen],
        ['Closer', caso.closer], ['Setter', caso.setter], ['Fuente', caso.fuente]];
    const propios = protocolo === 'cuotas'
        ? [['Vencido', dinero(caso.vencido)], ['Debe en total', dinero(caso.deuda)], ['Cuotas vencidas', caso.cuotas_vencidas], ['Atraso', caso.dias_atraso != null ? `${caso.dias_atraso}\u00a0días` : null],
            ['Programa', caso.programa], ['Cobra', caso.cobra]]
        : [['Agendas', caso.agendas]];
    return [...propios, ...comunes].filter(([, v]) => v != null && v !== '');
}

export default function PanelPersona({ protocolo, caso, tope, equipo, onAsignar, onCerrar, onPaso, onFicha }) {
    const [mas, setMas] = useState(null);
    const [nota, setNota] = useState('');
    const [guardando, setGuardando] = useState(false);
    const caja = useRef(null);

    useEffect(() => {
        let vivo = true;
        api.get(`/protocolo/${protocolo}/casos/${caso.id}`, { params: caso.appointment_id ? { appointment_id: caso.appointment_id } : {} })
            .then((r) => vivo && setMas(r.data)).catch(() => vivo && setMas({ error: true }));
        return () => { vivo = false; };
    }, [protocolo, caso.id, caso.appointment_id, caso.t_ultimo]);
    useEffect(() => {
        const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.ui-scrim, .ui-select__pop, .est-cal')) onCerrar(); };
        document.addEventListener('keydown', esc);
        caja.current?.focus({ preventScroll: true });
        return () => document.removeEventListener('keydown', esc);
    }, [onCerrar, caso.id]);

    const guardarNota = async (e) => {
        e.preventDefault();
        if (!nota.trim() || guardando) return;
        setGuardando(true);
        try {
            const r = await api.post(`/protocolo/${protocolo}/casos/${caso.id}/nota`, { texto: nota.trim(), appointment_id: caso.appointment_id });
            setMas((m) => (m && !m.error ? { ...m, notas: [r.data.nota, ...m.notas] } : m));
            setNota('');
        } catch (err) { toast(mensajeDeError(err), 'error'); } finally { setGuardando(false); }
    };
    const copiar = () => navigator.clipboard?.writeText(caso.telefono).then(() => toast('Número copiado'), () => toast('No se pudo copiar', 'error'));

    const wa = linkWhatsApp(caso.telefono), ig = linkInstagram(caso.ig), seg = segmentoDe(caso);
    const hilo = mas && !mas.error ? [
        ...mas.historial.map((h) => ({ ...h, k: 'p' + h.id, paso: true })),
        ...mas.notas.map((n) => ({ ...n, k: 'n' + n.id })),
    ].sort((a, b) => (a.t < b.t ? 1 : -1)) : [];
    const contexto = [['Objeción', caso.objecion], ['Por qué no cerró', caso.no_cierre]].filter(([, v]) => v);
    // Elegir la etapa también lleva la nota escrita. Si el paso quedó, el campo se vacía.
    const paso = async (clave, op) => {
        const ok = await onPaso([caso], clave, { ...op, nota: nota.trim() || undefined });
        if (ok) setNota('');
        return ok;
    };

    return (
        <aside className="pt-lado pt-persona caja" ref={caja} tabIndex={-1} aria-label={`Ficha de ${caso.nombre}`}>
            <Humo clase="humo--tarjeta humo--suave" />
            <header className="pt-lado-cab">
                <Avatar name={caso.nombre} size="lg" color={etapaDe(caso.etapa).color} />
                <div className="pt-persona-id">
                    <h2>{caso.nombre || 'Sin nombre'}</h2>
                    <span className="pt-persona-de"><Bandera c={caso.pais} />{caso.pais_nombre}<span className="seg-letra" style={{ '--c': seg.c }} data-tip={seg.n}>{seg.letra}</span></span>
                </div>
                <IconButton size="sm" label="Cerrar" icon={<X size={16} aria-hidden="true" />} onClick={onCerrar} />
            </header>

            <div className="pt-lado-cuerpo">
                <div className="pt-persona-fila">
                    <div className="pt-persona-est">
                        <Etapa caso={caso} protocolo={protocolo} tope={tope} onPaso={paso} />
                        <Asignado caso={caso} equipo={equipo} onAsignar={onAsignar} />
                    </div>
                    <div className="pt-contacto">
                        {wa && <a className="ui-ibtn ui-ibtn--sm pt-wa" href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" data-tip={`Abrir WhatsApp|${caso.telefono}`}><MessageCircle size={15} aria-hidden="true" /></a>}
                        {caso.telefono && <IconButton size="sm" label="Copiar el número" data-tip={`Copiar el número|${caso.telefono}`} icon={<Copy size={15} aria-hidden="true" />} onClick={copiar} />}
                        {ig && <a className="ui-ibtn ui-ibtn--sm" href={ig} target="_blank" rel="noreferrer" aria-label="Instagram" data-tip="Abrir Instagram"><Instagram size={15} aria-hidden="true" /></a>}
                        {caso.email && <a className="ui-ibtn ui-ibtn--sm" href={`mailto:${caso.email}`} aria-label="Mail" data-tip={caso.email}><Mail size={15} aria-hidden="true" /></a>}
                        {(mas?.appointment_id || caso.appointment_id) && (
                            <IconButton size="sm" label="Ficha completa" data-tip="Abrir la ficha completa" icon={<ExternalLink size={15} aria-hidden="true" />} onClick={() => onFicha(mas?.appointment_id || caso.appointment_id)} />
                        )}
                    </div>
                </div>

                {/* La nota va antes que los pasos: lo escrito viaja con el paso que se toque, o se guarda sola. */}
                <form className="pt-nota" onSubmit={guardarNota}>
                    <TextArea aria-label="Nota" name="nota" maxLength={500} placeholder="Qué pasó… se guarda con el paso que marques" value={nota} onChange={(e) => setNota(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) guardarNota(e); }} />
                    <IconButton type="submit" label="Guardar solo la nota" data-tip="Guardar solo la nota" icon={<SendHorizontal size={16} aria-hidden="true" />} disabled={!nota.trim() || guardando} />
                </form>
                <Acciones caso={caso} protocolo={protocolo} grande nota={nota} onPaso={paso} />

                {protocolo === 'cash' && caso.fecha && (
                    <div className="pt-ultima">
                        <small>Última call</small>
                        <UltimaCall caso={caso} />
                        {caso.closer && <span className="pt-ultima-d">{caso.closer}</span>}
                    </div>
                )}
                {contexto.map(([k, v]) => <div key={k} className="pt-cita"><small>{k}</small><p>{v}</p></div>)}

                <dl className="pt-datos">
                    {datosDe(caso, protocolo).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>

                {mas && !mas.error && mas.formulario.length > 0 && (
                    <details className="pt-form">
                        <summary>Formulario<span className="pt-cuenta num">{mas.formulario.length}</span></summary>
                        <dl>{mas.formulario.map((r) => <div key={r.clave}><dt>{r.pregunta}</dt><dd>{String(r.respuesta)}</dd></div>)}</dl>
                    </details>
                )}

                <section className="pt-hilo" aria-label="Historial">
                    {mas === null && <p className="pt-hilo-carga" role="status">Cargando el historial…</p>}
                    {mas?.error && <p className="pt-hilo-carga">No se pudo traer el historial. Cerrá y volvé a abrir.</p>}
                    {mas && !mas.error && !hilo.length && <p className="pt-hilo-carga">Todavía no se marcó ningún paso.</p>}
                    <ol>
                        {hilo.map((h, i) => {
                            const Icono = h.paso ? ICONO_PASO[h.tipo] || StickyNote : StickyNote;
                            return (
                                <li key={h.k} className={h.paso ? 'pt-ev' : 'pt-ev pt-ev--nota'} style={{ '--c': h.paso ? etapaDe(h.tipo === 'acepto' && protocolo === 'cash' ? 'grupo' : ETAPA_DE_PASO[h.tipo]).color : 'var(--text-muted)', '--d': Math.min(i, 8) * 30 + 'ms' }}>
                                    <span className="pt-ev-ico" aria-hidden="true"><Icono size={13} /></span>
                                    <div>
                                        <p>{h.paso ? <>{(h.tipo === 'acepto' && protocolo === 'cash' ? ACCIONES.grupo.label : PASOS[h.tipo]) || h.tipo}{h.motivo && <span className="pt-ev-mot"> · {h.motivo}</span>}</> : h.texto}</p>
                                        {h.paso && h.nota && <p className="pt-ev-nota">{h.nota}</p>}
                                        <small>{h.por} · <time dateTime={h.t}>{fechaHora(h.t)}</time></small>
                                    </div>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            </div>
        </aside>
    );
}
