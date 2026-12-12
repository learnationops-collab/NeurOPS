import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { List, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { IconButton, Button, subirACapa, toast } from '../components/standard';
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
    // Obligatoria (ADR-W569): no se cierra hasta el final ni se salta adelante de lo que ya se vio.
    const [alcanzado, setAlcanzado] = useState(Math.min(Math.max(0, desde || 0), pasos.length - 1));
    const [sonando, setSonando] = useState(auto);
    const [terminada, setTerminada] = useState(false);
    const [conVoz, setConVoz] = useState(() => localStorage.getItem('guias_voz') !== '0');
    const [vel, setVel] = useState(() => Number(localStorage.getItem('guias_vel')) || 1);
    const [palabra, setPalabra] = useState(-1);
    const [indice, setIndice] = useState(false);
    const [listo, setListo] = useState(false);
    const [objetivo, setObjetivo] = useState(null);
    const [pos, setPos] = useState(null);
    const raiz = useRef(null);
    const tarjeta = useRef(null);
    const siguienteTimer = useRef(null);
    const { hablar, callar } = useVoz();
    const paso = pasos[i];
    const ultimo = i === pasos.length - 1;
    const atado = obligatoria && !terminada;

    if (i > alcanzado) setAlcanzado(i);

    useLayoutEffect(() => { subirACapa(raiz.current); }, []);

    // 1. Llevar a la pantalla del paso y encontrar su elemento.
    useEffect(() => {
        let vivo = true;
        setListo(false);
        setObjetivo(null);
        (async () => {
            if (paso.ruta && !rutaCoincide(paso.ruta, location)) navigate(paso.ruta);
            let el = paso.objetivo ? await esperarObjetivo(paso.objetivo, paso.ruta ? 2200 : 900) : null;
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
            setObjetivo(el);
            setListo(true);
            if (!prueba) marcar(guia, i + 1);
        })();
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [i]);

    // 2. El foco sigue al elemento (scroll, cambios de tamaño, animaciones de la pantalla).
    useEffect(() => {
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
    }, [objetivo, indice, i]);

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
                siguienteTimer.current = setTimeout(() => setI(k => Math.min(k + 1, pasos.length - 1)), 700);
            },
        });
        return () => clearTimeout(siguienteTimer.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [i, sonando, listo, conVoz, vel]);

    const cerrar = useCallback(() => { if (atado) return; callar(); onCerrar(); }, [atado, callar, onCerrar]);
    const tope = obligatoria ? alcanzado : pasos.length - 1;
    const ir = useCallback((k) => {
        const destino = Math.min(Math.max(0, k), tope);
        if (destino !== i) setTerminada(false);
        setI(destino);
    }, [tope, i]);
    const alternar = useCallback(() => {
        if (terminada) { setTerminada(false); setI(0); setSonando(true); return; }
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
    return (
        <div ref={raiz} className="guia-capa" data-guia-reproductor role="dialog" aria-modal="true" aria-label={`Guía: ${guia.titulo}`}>
            <div className="guia-velo" onClick={(e) => e.stopPropagation()} aria-hidden="true" />
            {pos?.foco
                ? <div className="guia-foco" style={pos.foco} aria-hidden="true" />
                : <div className="guia-oscuro" aria-hidden="true" />}
            <div ref={tarjeta} className="guia-tarjeta" style={pos?.tarjeta}>
                <div className="guia-top">
                    <span className="guia-nombre">{guia.titulo}</span>
                    <span className="guia-num">{i + 1} de {pasos.length}</span>
                    {!atado && <IconButton icon={<X size={14} />} label="Salir de la guía (Esc)" size="xs" onClick={cerrar} />}
                </div>
                {atado && <div className="guia-sec">Guía obligatoria: se cierra al terminarla</div>}
                {paso.sec && <div className="guia-sec">{paso.sec}</div>}
                <h3 className="guia-titulo">{paso.titulo}</h3>
                <p className={`guia-voz${sonando ? ' guia-voz--hablando' : ''}`} aria-live="polite">
                    {palabras.map((p, n) => (
                        <span key={n} className={n < palabra ? 'ya' : n === palabra ? 'ahora' : undefined}>{p.t} </span>
                    ))}
                </p>
                <div className="guia-barra"><i style={{ width: `${((i + 1) / pasos.length) * 100}%` }} /></div>
                <div className="guia-ctrl">
                    <IconButton icon={<SkipBack size={15} />} label="Paso anterior (←)" onClick={() => ir(i - 1)} disabled={i === 0} />
                    <IconButton className="guia-play" icon={terminada ? <RotateCcw size={17} /> : sonando ? <Pause size={17} /> : <Play size={17} />}
                        label={terminada ? 'Ver de nuevo' : sonando ? 'Pausar (espacio)' : 'Reproducir (espacio)'} onClick={alternar} />
                    <IconButton icon={<SkipForward size={15} />} label="Paso siguiente (→)" onClick={() => ir(i + 1)} disabled={ultimo || i >= tope} />
                    <span className="guia-sp" />
                    <Button size="sm" variant="ghost" onClick={cambiarVel} title="Velocidad">{vel}×</Button>
                    <IconButton icon={conVoz ? <Volume2 size={15} /> : <VolumeX size={15} />} label={conVoz ? 'Sin voz' : 'Con voz'} pressed={!conVoz} onClick={cambiarVoz} />
                    <IconButton icon={<List size={15} />} label="Pasos" pressed={indice} onClick={() => setIndice(v => !v)} />
                </div>
                {terminada && <p className="guia-fin">Terminaste la guía. La podés volver a ver desde Toolbox › Guías.</p>}
                {terminada && obligatoria && <Button variant="primary" onClick={cerrar}>Listo</Button>}
                {indice && (
                    <ol className="guia-indice">
                        {pasos.map((p, k) => (
                            <li key={k}>
                                {(k === 0 || pasos[k - 1].sec !== p.sec) && p.sec && <span className="guia-indice-sec">{p.sec}</span>}
                                <button type="button" className={k === i ? 'on' : k < i ? 'hecho' : undefined} onClick={() => ir(k)} disabled={k > tope}>
                                    <span>{k + 1}</span>{p.titulo}
                                </button>
                            </li>
                        ))}
                    </ol>
                )}
            </div>
        </div>
    );
}
