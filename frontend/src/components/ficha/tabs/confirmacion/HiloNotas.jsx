import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import { IconButton } from '../../../standard';
import { instanteLegible } from '../../piezas/fecha';
import NotaFormateada, { esEstructurada } from '../../piezas/NotaFormateada';
import CampoConMenciones from '../../piezas/CampoConMenciones';
import useMovimiento from '../../piezas/useMovimiento';

// El color del avatar dice el rol sin leer nada: el hilo se escanea por bloques.
const TONO_ROL = { Triage: 'info', Setter: 'success', Closer: 'brand-secondary', Dirección: 'warning', Academia: 'brand-primary' };
const tonoDe = (rol) => TONO_ROL[rol] || 'idle';

/** El texto de una nota con cada «@Nombre» de a quienes se avisó resaltado. */
const conMencionesResaltadas = (texto, nombres = []) => {
    const lista = [...nombres].filter(Boolean).sort((a, b) => b.length - a.length)
        .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!lista.length) return texto;
    return String(texto).split(new RegExp(`(@(?:${lista.join('|')}))`, 'u')).map((parte, i) => (
        i % 2 ? <span key={i} className="cf-mencion">{parte}</span> : parte
    ));
};

const Nota = ({ n, mov }) => (
    <motion.div className="fi-nota cf-nota" {...mov}>
        <span className="fi-avatar" aria-hidden="true" style={{ '--c': `var(--${tonoDe(n.rol)})` }}>
            {(n.autor || '?').trim().charAt(0).toUpperCase()}
        </span>
        <div className="cf-nota-cuerpo">
            <div className="cf-nota-cab">
                <span className="t-sm">{n.autor}</span>
                {/* La fecha llega como `isoformat()` en UTC: se muestra en la hora de quien lee. */}
                <span className="t-cap mut">{[n.rol, instanteLegible(n.fecha)].filter(Boolean).join(' · ')}</span>
            </div>
            {/* Una nota larga con títulos y viñetas (triage, Academia) se lee con formato; un mensaje corto,
                tal cual, con sus «@» resaltados. */}
            <div className="t-sm fi-globo">
                {esEstructurada(n.texto) ? <NotaFormateada texto={n.texto} /> : conMencionesResaltadas(n.texto, n.notificados)}
            </div>
            {n.notificados?.length > 0 && (
                <span className="t-cap mut">Notificó a {n.notificados.join(', ')}</span>
            )}
        </div>
    </motion.div>
);

/**
 * Un hilo de notas del equipo (ADR-W346): cabecera con su ícono, lo que va fijo arriba (`fija`), los
 * mensajes y el campo con «@» para avisar a alguien. Lo que se escribe acá se manda con `onEnviar`
 * (texto y los ids a notificar); el tema del hilo lo pone quien lo usa.
 */
const HiloNotas = ({ titulo, icono: Icono, tono = 'brand-secondary', notas = [], equipo = [], fija = null, accion = null,
    bloqueado = false, onEnviar, orden = 0 }) => {
    const mov = useMovimiento();
    const lista = useRef(null);
    const [texto, setTexto] = useState('');
    // Las personas elegidas con «@»: a las que sigan nombradas en el texto al enviar se les avisa.
    const [nombrados, setNombrados] = useState([]);
    const [enviando, setEnviando] = useState(false);

    // Como un chat: lo último queda a la vista, también al llegar una nota nueva.
    useEffect(() => {
        const caja = lista.current;
        if (caja) caja.scrollTop = caja.scrollHeight;
    }, [notas.length]);

    const enviar = async () => {
        const limpio = texto.trim();
        if (!limpio || enviando || bloqueado) return;
        setEnviando(true);
        try {
            const notificar = nombrados.filter(p => limpio.includes(`@${p.nombre}`)).map(p => p.id);
            await onEnviar(limpio, notificar);
            setTexto('');
            setNombrados([]);
        } catch {
            // El error lo muestra el cascarón; la nota queda escrita para no volver a tipearla.
        } finally {
            setEnviando(false);
        }
    };

    const elegir = (persona) => setNombrados(prev => (prev.some(p => p.id === persona.id) ? prev : [...prev, persona]));
    // Las notas que ya estaban entran quietas; solo la que llega después se anima.
    const montado = useRef(false);
    useEffect(() => { montado.current = true; }, []);
    const entrada = mov.quieto || !montado.current ? { initial: false } : mov.campo(0);

    return (
        <motion.section className="cf-hilo" data-guia={titulo} style={{ '--c': `var(--${tono})` }} {...mov.campo(orden + 1)}>
            <header className="cf-hilo-cab">
                <span className="cf-hilo-ico" aria-hidden="true"><Icono /></span>
                <h3 className="cf-hilo-tit">{titulo}</h3>
                {notas.length > 0 && <small className="cf-hilo-cuenta" aria-hidden="true">{notas.length}</small>}
                {accion && <span className="cf-hilo-accion">{accion}</span>}
            </header>
            {fija}
            <div className="cf-hilo-lista" ref={lista}>
                {notas.length === 0 && <p className="t-cap mut40 cf-hilo-vacio">Sin notas todavía.</p>}
                {notas.map((n, i) => <Nota key={n.id || i} n={n} mov={entrada} />)}
            </div>
            {!bloqueado && (
                <div className="cf-hilo-campo">
                    <CampoConMenciones value={texto} onChange={setTexto} onEnviar={enviar} equipo={equipo}
                        onElegir={elegir} ariaLabel={`Escribí en ${titulo}`}
                        placeholder="Escribí… con @ avisás a alguien" />
                    <IconButton className="cf-enviar" label="Enviar nota" icon={<Send size={16} />}
                        data-tip="Enviar|Le llega un aviso a quien nombraste con @"
                        disabled={!texto.trim() || enviando} onClick={enviar} />
                </div>
            )}
        </motion.section>
    );
};

export default HiloNotas;
