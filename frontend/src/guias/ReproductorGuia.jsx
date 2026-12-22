import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, List, Lock, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { IconButton, Button, subirACapa, toast, volverArriba } from '../components/standard';
import { useGuias } from './GuiasContext';
import useVoz, { palabrasDe } from './useVoz';
import { buscarObjetivo, esperarObjetivo, ubicar } from './foco';
import './guias.css';

// La guía que se está reproduciendo, encima de la pantalla real (ADR-W459): cada paso abre su pantalla (ruta o
// un toque en `abrir`), resalta el elemento y la voz del navegador lee el texto. Va en la capa superior del
// navegador y tapa los clics: mientras corre no se abre otra ventana encima.

const VELOCIDADES = [1, 1.25, 1.5, 0.85];

function rutaCoincide(ruta, location) {
    const url = new URL(ruta, window.location.origin);
    if (url.pathname !== location.pathname) return false;
    const actual = new URLSearchParams(location.search);
    return [...url.searchParams].every(([k, v]) => actual.get(k) === v);
}

const mismaPagina = (ruta, location) => new URL(ruta, window.location.origin).pathname === location.pathname;

// La pantalla de un paso: la suya o, si no tiene, la del último paso que tuvo una (o la primera de la guía).
// Sin esto, un paso sin pantalla se abría donde estuviera la persona (el Portal) y resaltaba otra cosa.
// La heredada solo saca a la persona de otra página: dentro de la misma no la mueve (un paso anterior pudo
// abrir una pestaña con `abrir`).
function pantallaDe(pasos, i) {
    for (let k = i; k >= 0; k -= 1) if (pasos[k].ruta) return { ruta: pasos[k].ruta, propia: k === i };
    const primera = pasos.find(p => p.ruta);
    return primera ? { ruta: primera.ruta, propia: false } : null;
}

// Un enlace con ?guia=slug arranca esa guía apenas cargan las guías. El slug se guarda al cargar la página
// (antes de que el login o la redirección por rol saquen el parámetro) y se saca de la URL.
const CLAVE_ENLACE = 'guia_enlace';
const slugInicial = new URLSearchParams(window.location.search).get('guia');
if (slugInicial) sessionStorage.setItem(CLAVE_ENLACE, slugInicial);

function useEnlaceGuia(guias, reproducir) {
    const location = useLocation();
    const navigate = useNavigate();
    const enUrl = new URLSearchParams(location.search).get('guia');
    if (enUrl) sessionStorage.setItem(CLAVE_ENLACE, enUrl);
    const slug = enUrl || sessionStorage.getItem(CLAVE_ENLACE);
    useEffect(() => {
        if (!slug || !guias.length) return;
        sessionStorage.removeItem(CLAVE_ENLACE);
        if (enUrl) {
            const params = new URLSearchParams(location.search);
            params.delete('guia');
            const q = params.toString();
            navigate({ pathname: location.pathname, search: q ? `?${q}` : '' }, { replace: true });
        }
        const guia = guias.find(g => g.slug === slug);
        if (guia) reproducir(guia, 0);
        else toast('Esa guía ya no existe', 'error');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [slug, guias]);
}

export default function ReproductorGuia() {
    const { enCurso, detener, marcarVistos, guias, reproducir } = useGuias();
    useEnlaceGuia(guias, reproducir);
    if (!enCurso || !(enCurso.guia?.pasos || []).length) return null;
    return <Reproductor key={`${enCurso.guia.id}-${enCurso.desde}`} {...enCurso} onCerrar={detener} marcar={marcarVistos} />;
}

function Reproductor({ guia, desde, auto, prueba, obligatoria, onCerrar, marcar }) {
    const navigate = useNavigate();
    const location = useLocation();
    const pasos = guia.pasos;
    const [i, setI] = useState(Math.min(Math.max(0, desde || 0), pasos.length - 1));
    const [alcanzado, setAlcanzado] = useState(Math.min(Math.max(0, desde || 0), pasos.length - 1));
    const [dir, setDir] = useState(1);
    const [sonando, setSonando] = useState(auto);
    const [terminada, setTerminada] = useState(false);
    const [conVoz, setConVoz] = useState(() => localStorage.getItem('guias_voz') !== '0');
    const [vel, setVel] = useState(() => Number(localStorage.getItem('guias_vel')) || 1);
    const [palabra, setPalabra] = useState(-1);
    const [indice, setIndice] = useState(false);
    const [listo, setListo] = useState(false);
    const [objetivo, setObjetivo] = useState(null);
    const [pos, setPos] = useState(null);
    // La tarjeta aparece recién cuando sabe dónde va (antes salía en una esquina o al centro y volaba).
    const [visible, setVisible] = useState(false);
    const [movil, setMovil] = useState(false);
    const raiz = useRef(null);
    const tarjeta = useRef(null);
    const siguienteTimer = useRef(null);
    const { hablar, callar } = useVoz();
    const paso = pasos[i];
    const ultimo = i === pasos.length - 1;

    if (i > alcanzado) setAlcanzado(i);
    // Obligatoria (ADR-W569): no se cierra hasta llegar al último paso. Se puede avanzar leyendo, sin esperar
    // a la voz: un paso por vez, sin saltar a pasos que todavía no pasaron por la pantalla.
    const atado = obligatoria && alcanzado < pasos.length - 1;
    const tope = obligatoria ? Math.min(alcanzado + 1, pasos.length - 1) : pasos.length - 1;

    useLayoutEffect(() => { subirACapa(raiz.current); }, []);
    // Lo que se abre después en la capa superior (la ventana de herramientas de un paso, un menú) tapaba la guía:
    // se oía la voz sin tarjeta ni foco y no se podía avanzar. Cada vez que algo se abre ahí, la guía vuelve arriba.
    useEffect(() => {
        const alAbrir = (e) => {
            if (e.newState === 'open' && raiz.current && e.target !== raiz.current) volverArriba(raiz.current);
        };
        document.addEventListener('toggle', alAbrir, true);
        return () => document.removeEventListener('toggle', alAbrir, true);
    }, []);

    // 1. Llevar a la pantalla del paso y encontrar su elemento.
    useEffect(() => {
        let vivo = true;
        setListo(false);
        setObjetivo(null);
        (async () => {
            const pantalla = pantallaDe(pasos, i);
            const cambia = pantalla && (pantalla.propia ? !rutaCoincide(pantalla.ruta, location) : !mismaPagina(pantalla.ruta, location));
            if (cambia) navigate(pantalla.ruta);
            let el = paso.objetivo ? await esperarObjetivo(paso.objetivo, cambia ? 2200 : 900) : null;
            if (!el && paso.abrir && vivo) {
                const boton = buscarObjetivo(paso.abrir);
                if (boton) {
                    boton.click();
                    el = paso.objetivo ? await esperarObjetivo(paso.objetivo, 1500) : null;
                }
            }
            if (!vivo) return;
            if (el) {
                const r = el.getBoundingClientRect();
                if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' });
            }
            if (raiz.current) volverArriba(raiz.current);
            setObjetivo(el);
            setListo(true);
            if (!prueba) marcar(guia, i + 1);
        })();
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [i]);

    // 2. El foco sigue al elemento (scroll, cambios de tamaño, animaciones de la pantalla). Mientras busca el
    // elemento del paso nuevo, la tarjeta se queda donde estaba: no pasa por el centro.
    useEffect(() => {
        if (!listo) return undefined;
        let previo = '';
        const medir = () => {
            const t = tarjeta.current;
            const nuevo = ubicar(objetivo?.isConnected ? objetivo : null, t?.offsetWidth || 380, t?.offsetHeight || 240);
            const clave = JSON.stringify(nuevo);
            if (clave !== previo) { previo = clave; setPos(nuevo); }
        };
        medir();
        const id = setInterval(medir, 300);
        window.addEventListener('resize', medir);
        window.addEventListener('scroll', medir, true);
        return () => { clearInterval(id); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
    }, [objetivo, indice, i, listo, terminada]);

    useEffect(() => { if (listo && pos) setVisible(true); }, [listo, pos]);
    useEffect(() => {
        if (!visible) return undefined;
        const id = requestAnimationFrame(() => requestAnimationFrame(() => setMovil(true)));
        return () => cancelAnimationFrame(id);
    }, [visible]);

    // 3. La voz: lee el paso y, al terminar, pasa al siguiente.
    useEffect(() => {
        clearTimeout(siguienteTimer.current);
        setPalabra(-1);
        if (!sonando || !listo) { callar(); return undefined; }
        hablar(paso.voz, {
            velocidad: vel, conVoz,
            onPalabra: setPalabra,
            onFin: () => {
                setPalabra(Number.MAX_SAFE_INTEGER);
                if (ultimo) { setSonando(false); setTerminada(true); return; }
                siguienteTimer.current = setTimeout(() => { setDir(1); setI(k => Math.min(k + 1, pasos.length - 1)); }, 700);
            },
        });
        return () => clearTimeout(siguienteTimer.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [i, sonando, listo, conVoz, vel]);

    const cerrar = useCallback(() => { if (atado) return; callar(); onCerrar(); }, [atado, callar, onCerrar]);
    const ir = useCallback((k) => {
        const destino = Math.min(Math.max(0, k), tope);
        if (destino === i) return;
        setTerminada(false);
        setDir(destino > i ? 1 : -1);
        setI(destino);
    }, [tope, i]);
    const alternar = useCallback(() => {
        if (terminada) { setTerminada(false); setDir(-1); setI(0); setSonando(true); return; }
        setSonando(s => !s);
    }, [terminada]);

    useEffect(() => {
        const tecla = (e) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); }
            else if (e.key === 'ArrowRight') ir(i + 1);
            else if (e.key === 'ArrowLeft') ir(i - 1);
            else if (e.key === ' ' && !e.target.closest?.('button, input, textarea')) { e.preventDefault(); alternar(); }
        };
        // Ctrl+J (Herramientas) corta la guía: una sola ventana a la vez.
        window.addEventListener('keydown', tecla, true);
        window.addEventListener('abrir-herramientas', cerrar);
        return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('abrir-herramientas', cerrar); };
    }, [cerrar, ir, alternar, i]);

    const cambiarVel = () => {
        const v = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length];
        setVel(v);
        localStorage.setItem('guias_vel', String(v));
    };
    const cambiarVoz = () => {
        setConVoz(c => { localStorage.setItem('guias_voz', c ? '0' : '1'); return !c; });
    };

    const palabras = palabrasDe(paso.voz);
    const hablando = sonando && listo && !terminada;
    // Cuánto del paso ya se leyó: llena su tramo de la barra.
    const leido = terminada || palabra === Number.MAX_SAFE_INTEGER ? 1 : palabra < 0 ? 0 : (palabra + 1) / Math.max(1, palabras.length);
    const claseTarjeta = ['guia-tarjeta', visible && 'guia-tarjeta--visible', movil && 'guia-tarjeta--movil', hablando && 'guia-tarjeta--hablando']
        .filter(Boolean).join(' ');
    return (
        <div ref={raiz} className="guia-capa" data-guia-reproductor role="dialog" aria-modal="true" aria-label={`Guía: ${guia.titulo}`}>
            <div className="guia-velo" onClick={(e) => e.stopPropagation()} aria-hidden="true" />
            {visible && (pos?.foco
                ? <>
                    <div className="guia-foco" style={pos.foco} aria-hidden="true" />
                    <div key={`ping-${i}`} className="guia-foco-ping" style={pos.foco} aria-hidden="true" />
                </>
                : <div className="guia-oscuro" aria-hidden="true" />)}
            <div ref={tarjeta} className={claseTarjeta} style={pos?.tarjeta}>
                <div className="guia-top">
                    <span className={`guia-ondas${hablando && conVoz ? ' guia-ondas--on' : ''}`} aria-hidden="true"><i /><i /><i /><i /></span>
                    <span className="guia-nombre">{guia.titulo}</span>
                    <span className="guia-num"><b key={i}>{i + 1}</b> de {pasos.length}</span>
                    {!atado && <IconButton icon={<X size={14} />} label="Salir de la guía (Esc)" size="xs" onClick={cerrar} />}
                </div>
                {atado && <div className="guia-oblig"><Lock size={11} aria-hidden="true" />Obligatoria: se cierra al llegar al último paso</div>}

                <div key={i} className={`guia-paso guia-paso--${dir > 0 ? 'adelante' : 'atras'}`}>
                    {paso.sec && <div className="guia-sec">{paso.sec}</div>}
                    <h3 className="guia-titulo">{paso.titulo}</h3>
                    <p className={`guia-voz${hablando ? ' guia-voz--hablando' : ''}`} aria-live="polite">
                        {palabras.map((p, n) => (
                            <Fragment key={n}>
                                <span style={{ '--n': Math.min(n, 36) }} className={n < palabra ? 'ya' : n === palabra ? 'ahora' : undefined}>{p.t}</span>{' '}
                            </Fragment>
                        ))}
                    </p>
                </div>

                <div className="guia-tramos">
                    {pasos.map((p, k) => (
                        <button key={k} type="button" className="guia-tramo" disabled={k > tope} onClick={() => ir(k)}
                            aria-label={`Paso ${k + 1}: ${p.titulo}`} aria-current={k === i ? 'step' : undefined}>
                            <i style={{ '--f': k < i ? 1 : k === i ? leido : 0 }} />
                        </button>
                    ))}
                </div>

                <div className="guia-ctrl">
                    <IconButton icon={<SkipBack size={15} />} label="Paso anterior (←)" onClick={() => ir(i - 1)} disabled={i === 0} />
                    <IconButton className={`guia-play${hablando ? ' guia-play--on' : ''}`}
                        icon={<span key={terminada ? 'r' : sonando ? 'p' : 's'} className="guia-play-ic">
                            {terminada ? <RotateCcw size={17} /> : sonando ? <Pause size={17} /> : <Play size={17} />}
                        </span>}
                        label={terminada ? 'Ver de nuevo' : sonando ? 'Pausar (espacio)' : 'Reproducir (espacio)'} onClick={alternar} />
                    <IconButton icon={<SkipForward size={15} />} label="Paso siguiente (→)" onClick={() => ir(i + 1)} disabled={ultimo} />
                    <span className="guia-sp" />
                    <Button size="sm" variant="ghost" onClick={cambiarVel} title="Velocidad">{vel}×</Button>
                    <IconButton icon={conVoz ? <Volume2 size={15} /> : <VolumeX size={15} />} label={conVoz ? 'Leer sin voz' : 'Leer con voz'} pressed={!conVoz} onClick={cambiarVoz} />
                    <IconButton className="guia-lista" icon={<List size={15} />} label="Pasos" aria-expanded={indice} onClick={() => setIndice(v => !v)} />
                </div>

                {terminada && (
                    <div className="guia-fin">
                        <svg className="guia-fin-ok" viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" /><path d="M7.2 12.4l3.2 3.2 6.4-6.6" />
                        </svg>
                        <p>Terminaste la guía. La podés volver a ver desde Toolbox › Guías.</p>
                        <Button size="sm" variant="primary" onClick={cerrar}>Listo</Button>
                    </div>
                )}
                {indice && (
                    <ol className="guia-indice">
                        {pasos.map((p, k) => (
                            <li key={k} style={{ '--n': Math.min(k, 14) }}>
                                {(k === 0 || pasos[k - 1].sec !== p.sec) && p.sec && <span className="guia-indice-sec">{p.sec}</span>}
                                <button type="button" className={k === i ? 'on' : k < i ? 'hecho' : undefined} onClick={() => ir(k)} disabled={k > tope}>
                                    <span>{k < i ? <Check size={12} /> : k + 1}</span>{p.titulo}
                                </button>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
}
