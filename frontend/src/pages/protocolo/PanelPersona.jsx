// Al abrir a una persona: quién es, cómo contactarla, el paso que toca, sus datos y lo que pasó (pasos y notas).
// En escritorio es un panel a la derecha; en el teléfono ocupa la pantalla.
import { useEffect, useRef, useState } from 'react';
import { Copy, ExternalLink, Instagram, Mail, MessageCircle, SendHorizontal, StickyNote, X } from 'lucide-react';
import { Avatar, IconButton, TextArea, toast } from '../../components/standard';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';
import api from '../../services/api';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import Acciones from './Acciones';
import { ChipEtapa } from './Tabla';
import { ACCIONES, dinero, etapaDe, fechaCorta, fechaHora, linkInstagram, linkWhatsApp } from './modelo';

const PASOS = { contacto: 'Contacto', respondio: 'Respondió', rechazo: 'Rechazó', acepto: 'Aceptó', agendo: 'Call agendada', apago: 'Apagado', reabrio: 'Reabierto' };
const ICONO_PASO = { contacto: ACCIONES.contacto.Icono, respondio: ACCIONES.respondio.Icono, rechazo: ACCIONES.rechazo.Icono, acepto: ACCIONES.acepto.Icono,
    agendo: etapaDe('agendada').Icono, apago: ACCIONES.apago.Icono, reabrio: ACCIONES.reabrio.Icono };
const ETAPA_DE_PASO = { contacto: 'seguimiento', respondio: 'propuesta', rechazo: 'mensual', acepto: 'acepto', agendo: 'agendada', apago: 'apagado', reabrio: 'bandeja' };

function datosDe(caso, protocolo) {
    const comunes = [['Número', caso.telefono], ['Inversión', caso.inversion], ['Formación', caso.formacion], ['Examen', caso.examen], ['Segmento', caso.segmento],
        ['Closer', caso.closer], ['Setter', caso.setter], ['Fuente', caso.fuente]];
    const propios = protocolo === 'cuotas'
        ? [['Vencido', dinero(caso.vencido)], ['Debe en total', dinero(caso.deuda)], ['Cuotas vencidas', caso.cuotas_vencidas], ['Atraso', caso.dias_atraso != null ? `${caso.dias_atraso}\u00a0días` : null],
            ['Programa', caso.programa], ['Cobra', caso.cobra]]
        : [['Última call', caso.fecha ? fechaCorta(caso.fecha) : null], ['Resultado', caso.resultado?.label], ['Agendas', caso.agendas]];
    return [...propios, ...comunes].filter(([, v]) => v != null && v !== '');
}

export default function PanelPersona({ protocolo, caso, tope, onCerrar, onPaso, onFicha, ocupado }) {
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
        const esc = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.ui-scrim')) onCerrar(); };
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

    const wa = linkWhatsApp(caso.telefono), ig = linkInstagram(caso.ig);
    const hilo = mas && !mas.error ? [
        ...mas.historial.map((h) => ({ ...h, k: 'p' + h.id, paso: true })),
        ...mas.notas.map((n) => ({ ...n, k: 'n' + n.id })),
    ].sort((a, b) => (a.t < b.t ? 1 : -1)) : [];
    const contexto = [['Objeción', caso.objecion], ['Por qué no cerró', caso.no_cierre]].filter(([, v]) => v);

    return (
        <aside className="pt-panel" ref={caja} tabIndex={-1} aria-label={`Ficha de ${caso.nombre}`}>
            <header className="pt-panel-cab">
                <Avatar name={caso.nombre} size="lg" />
                <div className="pt-panel-id">
                    <h2>{caso.nombre || 'Sin nombre'}</h2>
                    <span className="pt-panel-de">{caso.pais && <Bandera c={caso.pais} />}{caso.pais_nombre}<ChipEtapa caso={caso} tope={tope} /></span>
                </div>
                <IconButton label="Cerrar" icon={<X size={17} aria-hidden="true" />} onClick={onCerrar} />
            </header>

            <div className="pt-panel-cuerpo">
                <div className="pt-contacto">
                    {wa && <a className="ui-btn ui-btn--secondary ui-btn--sm" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={15} aria-hidden="true" />WhatsApp</a>}
                    {caso.telefono && <IconButton size="sm" label="Copiar el número" data-tip={`Copiar el número|${caso.telefono}`} icon={<Copy size={15} aria-hidden="true" />} onClick={copiar} />}
                    {ig && <a className="ui-ibtn ui-ibtn--sm" href={ig} target="_blank" rel="noreferrer" aria-label="Instagram" data-tip="Abrir Instagram"><Instagram size={15} aria-hidden="true" /></a>}
                    {caso.email && <a className="ui-ibtn ui-ibtn--sm" href={`mailto:${caso.email}`} aria-label="Mail" data-tip={caso.email}><Mail size={15} aria-hidden="true" /></a>}
                    {(mas?.appointment_id || caso.appointment_id) && (
                        <IconButton size="sm" label="Ficha completa" data-tip="Abrir la ficha completa" icon={<ExternalLink size={15} aria-hidden="true" />} onClick={() => onFicha(mas?.appointment_id || caso.appointment_id)} />
                    )}
                </div>

                <Acciones caso={caso} protocolo={protocolo} grande onPaso={(clave) => onPaso([caso], clave)} ocupado={ocupado} />

                <dl className="pt-datos">
                    {datosDe(caso, protocolo).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
                {contexto.map(([k, v]) => <div key={k} className="pt-cita"><small>{k}</small><p>{v}</p></div>)}

                {mas && !mas.error && mas.formulario.length > 0 && (
                    <details className="pt-form">
                        <summary>Formulario<em className="num">{mas.formulario.length}</em></summary>
                        <dl>{mas.formulario.map((r) => <div key={r.clave}><dt>{r.pregunta}</dt><dd>{String(r.respuesta)}</dd></div>)}</dl>
                    </details>
                )}

                <section className="pt-hilo" aria-label="Historial">
                    <form className="pt-nota" onSubmit={guardarNota}>
                        <TextArea aria-label="Nota" name="nota" placeholder="Anotá algo de la conversación…" value={nota} onChange={(e) => setNota(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) guardarNota(e); }} />
                        <IconButton type="submit" label="Guardar la nota" icon={<SendHorizontal size={16} aria-hidden="true" />} disabled={!nota.trim() || guardando} />
                    </form>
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
                                        <p>{h.paso ? <>{(h.tipo === 'acepto' && protocolo === 'cash' ? 'Entró al grupo' : PASOS[h.tipo]) || h.tipo}{h.motivo && <em> · {h.motivo}</em>}</> : h.texto}</p>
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
