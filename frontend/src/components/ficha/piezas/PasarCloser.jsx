import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronRight } from 'lucide-react';
import usePopover from './usePopover';
import useMovimiento from './useMovimiento';
import ModalConfirmacion from '../../ui/ModalConfirmacion';
import { LinkButton } from '../../standard';
import { mensajeDeError, obtenerClosersLibres } from '../fichaApi';

/**
 * «Pasar» de la cabecera de la ficha: el closer del lead y el desplegable para pasárselo a otro.
 *
 * Al abrirse pregunta quién está libre A LA HORA DE LA LLAMADA (`GET /ficha/<id>/closers-libres`): su Google
 * Calendar y sus agendas de Work, lo mismo que mira el pase (Mario, 04/12/2026). Antes decía «Libre» por no
 * tener agendas hoy y el pase lo frenaba igual. Elegir a uno ocupado abre un aviso: elegir otro, cancelar o
 * pasarlo de todas formas si ese closer confirmó que puede (queda anotado; el evento va a su calendario igual).
 */
const inicialesDe = (nombre) => String(nombre || '').trim().split(/\s+/).slice(0, 2)
    .map(p => p[0]?.toUpperCase() || '').join('');

const ES_OCUPADO = /ya tiene algo a esa hora/i;

const AvisoOcupado = ({ closer, onPasar, onOtro, onCerrar }) => {
    const [etapa, setEtapa] = useState('aviso');
    const sigue = useRef(false);
    if (etapa === 'aviso') {
        return (
            <ModalConfirmacion key="aviso" titulo={`${closer.nombre} tiene ocupado ese horario`}
                confirmar="Agendar de todas formas" cancelar="Cancelar"
                onConfirmar={() => { sigue.current = true; }}
                onCerrar={() => (sigue.current ? setEtapa('confirmar') : onCerrar())}>
                <span>En su calendario ya hay algo a la hora de esta llamada.</span>
                <span><LinkButton onClick={onOtro}>Pasarlo a otro closer</LinkButton></span>
            </ModalConfirmacion>
        );
    }
    return (
        <ModalConfirmacion key="confirmar" titulo={`¿${closer.nombre} te confirmó que puede?`}
            confirmar="Sí, me confirmó" cancelar="Cancelar" confirmando="Pasando…"
            onConfirmar={() => onPasar({ forzar: true, confirmado: true })} onCerrar={onCerrar}>
            <span>
                Pasalo solo si ya lo hablaste con {closer.nombre}. El evento se crea en su calendario igual,
                encima de lo que tiene, y queda anotado en la bitácora.
            </span>
        </ModalConfirmacion>
    );
};

const PasarCloser = ({ appointmentId, closers, closerActual, puedeTriage, onAccion }) => {
    const { abierto, alternar, cerrar, caja, pop } = usePopover();
    const mov = useMovimiento();
    const [libres, setLibres] = useState(null);
    const [ocupado, setOcupado] = useState(null);

    useEffect(() => {
        if (!abierto || !appointmentId) return undefined;
        const control = new AbortController();
        setLibres(null);
        obtenerClosersLibres(appointmentId, { signal: control.signal })
            .then(d => setLibres(d.closers || []))
            // Sin la lectura del calendario queda la lista de siempre: el pase igual revisa al final.
            .catch(() => { if (!control.signal.aborted) setLibres(false); });
        return () => control.abort();
    }, [abierto, appointmentId]);

    const lista = libres || closers; // `false`: no se pudo leer
    const revisando = abierto && libres === null;

    const pasar = (closer, extra = {}) => onAccion?.('reasignar_closer',
        { closer_id: closer.id, closer: closer.nombre, ...extra });

    const pasarA = (closer) => {
        cerrar();
        if (closer.nombre === closerActual) return;
        if (closer.estado === 'ocupado') { setOcupado(closer); return; }
        // Si se ocupó entre que se abrió la lista y el clic, el servidor lo frena: se ofrece lo mismo.
        pasar(closer)?.catch?.((e) => { if (ES_OCUPADO.test(mensajeDeError(e))) setOcupado(closer); });
    };

    const pasarATriage = (persona) => {
        cerrar();
        if (persona?.nombre === closerActual) return;
        onAccion?.('pasar_a_triage', persona ? { triage_id: persona.id } : undefined)?.catch?.(() => {});
    };

    // Ordenado en dos (Mario, 07/12/2026): Closing y Triage, cada persona con su estado a la hora de la llamada.
    const triage = (libres && libres.triage) || [];
    const opcion = (c, onClick) => {
        const on = c.nombre === closerActual;
        const pista = on ? 'Actual' : revisando ? 'Revisando…' : c.pista;
        return (
            <button key={c.id ?? c.nombre} type="button" className="fi-opcion" role="option"
                aria-selected={on} onClick={onClick}>
                <span>{c.nombre}</span>
                <span className="t-cap mut"
                    style={!on && c.estado === 'ocupado' ? { color: 'var(--warning)' } : undefined}>
                    {pista}
                </span>
            </button>
        );
    };
    const rotulo = (texto) => (
        <small className="t-rotulo" style={{ padding: 'var(--s2) var(--s3) var(--s1)', opacity: 0.7 }}>{texto}</small>
    );

    return (
        <div ref={caja} style={{ position: 'relative' }}>
            <button type="button" className="fi-closer-btn" aria-haspopup="listbox" aria-expanded={abierto}
                onClick={alternar}>
                {closerActual && <span className="fi-avatar" aria-hidden="true">{inicialesDe(closerActual)}</span>}
                <span>{closerActual || 'Sin asignar'}</span>
                <span className="t-cap" style={{ color: 'var(--brand-secondary)', fontWeight: 700 }}>Pasar</span>
                <span className="mut" style={{ display: 'flex' }}>
                    {abierto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </span>
            </button>
            {abierto && (
                <motion.div ref={pop} className="fi-pop" role="listbox" aria-label="Pasar el lead a" aria-busy={revisando}
                    {...mov.popover}
                    style={{ ...(mov.popover.style || {}), minWidth: 260, padding: 'var(--s2)', gap: 2,
                        left: 'calc(-1 * var(--s3))' }}>
                    {rotulo('Closing')}
                    {lista.map(c => opcion(c, () => pasarA(c)))}
                    {puedeTriage && rotulo('Triage')}
                    {puedeTriage && (triage.length
                        ? triage.map(t => opcion(t, () => pasarATriage(t)))
                        : opcion({ nombre: 'Triage', pista: revisando ? 'Revisando…' : 'La que esté libre' },
                            () => pasarATriage()))}
                </motion.div>
            )}
            {ocupado && (
                <AvisoOcupado closer={ocupado} onCerrar={() => setOcupado(null)}
                    onOtro={() => { setOcupado(null); alternar(); }}
                    onPasar={(extra) => pasar(ocupado, extra)} />
            )}
        </div>
    );
};

export default PasarCloser;
