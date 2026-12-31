// La pantalla del Portal (diseño «Home Learnation», Mario, 31/12/2026, ADR-W717): una ciudad de noche con un edificio por grupo y,
// adelante, una lámina de vidrio por grupo. La de adelante muestra sus áreas grandes; las de atrás, una franja con las suyas, que
// también se tocan. Elegir un grupo (en su lámina o en su edificio) lo trae adelante y enciende el edificio.
//
// Con el teclado: Tab, las flechas pasan de grupo y el número (1 a 9) entra al área de la lámina de adelante.

import { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import Bandera from '../../../components/ficha/tabs/confirmacion/Bandera';
import { Isotipo } from '../../comercial/components/Shared';
import { primerNombre, saludo } from '../Eleccion';
import { paisDeLaZona, zonaDeLaPersona } from '../RelojEntrada';
import './ciudad.css';

const Escena = lazy(() => import('./Escena'));
const FRANJA = 44; // lo que se ve de cada lámina de atrás

// Sin WebGL, desenfoque ni movimiento: simulando, en modo liviano o con «reducir movimiento».
const vaQuieto = (user) => user.is_impersonating || ['no', 'bajo'].includes(document.documentElement.dataset.efectos)
    || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Hora() {
    const [ahora, setAhora] = useState(() => new Date());
    useEffect(() => {
        const t = setInterval(() => setAhora(new Date()), 5000);
        return () => clearInterval(t);
    }, []);
    const zona = zonaDeLaPersona();
    const con = (o) => new Intl.DateTimeFormat('es', { ...o, ...(zona ? { timeZone: zona } : {}) }).format(ahora);
    const lugar = zona ? paisDeLaZona(zona) : null;
    return (
        <div className="pc-reloj">
            <time className="pc-hora">{con({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</time>
            <div className="pc-donde">
                {lugar?.pais && <span className="pc-pais"><Bandera c={lugar.c} />{lugar.pais}</span>}
                <span className="pc-fecha pc-fecha--larga">{con({ weekday: 'long', day: 'numeric', month: 'long' })}</span>
                <span className="pc-fecha pc-fecha--corta">{con({ weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </div>
        </div>
    );
}

const Dibujo = ({ t, fino = false, clase }) => (t.trazo ? (
    <svg className={clase} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={fino ? 1.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={t.trazo} />
    </svg>
) : t.Icono ? <t.Icono className={clase} strokeWidth={fino ? 1.2 : 1.8} aria-hidden="true" /> : null);

const Chip = ({ t }) => <span className="pc-chip"><Dibujo t={t} /></span>;

/**
 * grupos: los de `enGrupos` (grupos.js), cada tarjeta con `onElegir`. inicial: el id del grupo de adelante al abrir.
 * abierta: un área que se abre en dos (Anuncios) — { grupo, titulo, tarjetas, onVolver } — en lugar de las de su grupo.
 * directo: null si no se ofrece «Directo».
 */
export default function PortalCiudad({ user, grupos, inicial, abierta = null, eligiendo, error, marcada, directo = null, onDirecto, onCerrar }) {
    const [quieto] = useState(() => vaQuieto(user));
    const [elegido, setElegido] = useState(inicial);
    const [sobre, setSobre] = useState(null);
    const n = grupos.length;
    const frente = Math.max(0, grupos.findIndex((g) => g.id === (abierta?.grupo || elegido)));
    const traer = (i) => { abierta?.onVolver(); setElegido(grupos[i].id); };
    const deFrente = abierta ? abierta.tarjetas : grupos[frente].tarjetas;

    useEffect(() => {
        const alTeclear = (e) => {
            if (eligiendo || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
            const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            const t = /^[1-9]$/.test(e.key) ? deFrente[Number(e.key) - 1] : null;
            if (!paso && !t) return;
            e.preventDefault();
            if (t) t.onElegir();
            else traer((frente + paso + n) % n);
        };
        window.addEventListener('keydown', alTeclear);
        return () => window.removeEventListener('keydown', alTeclear);
    });

    // La que se señala sube, y las que están detrás de ella suben con ella.
    const lugarDe = (i) => (i - frente + n) % n;
    const nombre = String(user.username || '').trim();
    const filas = Math.max(...grupos.map((g) => Math.ceil(g.tarjetas.length / 2)));

    return (
        <div className={`pc${quieto ? ' pc--quieto' : ''}`}>
            <Suspense fallback={null}>
                <Escena encendido={grupos[frente].edificio} hay={grupos.map((g) => g.edificio)} quieta={quieto}
                    onElegir={(edificio) => traer(grupos.findIndex((g) => g.edificio === edificio))} />
            </Suspense>

            <header className="pc-barra">
                <Hora />
                <div className="pc-acciones">
                    {directo !== null && (
                        <button type="button" className="pc-directo" role="switch" aria-checked={directo} aria-label="Entrar directo la próxima vez"
                            title="Entrar directo la próxima vez" onClick={() => onDirecto(!directo)}>
                            Directo<span className="pc-llave" aria-hidden="true"><i /></span>
                        </button>
                    )}
                    <button type="button" className="pc-cerrar" onClick={onCerrar} aria-label="Cerrar el Portal" title="Cerrar (Esc)"><X size={18} aria-hidden="true" /></button>
                </div>
            </header>

            <div className="pc-hero">
                <Isotipo idGrad="lnGradCiudad" />
                {user.is_impersonating
                    ? <h1 className="pc-hola pc-hola--sim"><small>{saludo(undefined, zonaDeLaPersona())}</small><span className="pc-quien">{nombre}</span></h1>
                    : <h1 className="pc-hola"><span>{saludo(undefined, zonaDeLaPersona())}, </span><span className="pc-quien">{primerNombre(nombre)}</span></h1>}
            </div>

            {error && <p className="lg-error pc-error" role="alert">{error}</p>}

            <div className="pc-laminas" style={{ '--atras': n - 1, '--filas': filas }}>
                {grupos.map((g, i) => {
                    const k = lugarDe(i);
                    const d = sobre === null || !grupos[sobre] ? -1 : k - lugarDe(sobre);
                    const alza = d < 0 ? 0 : (sobre === frente ? 16 : 36) - d;
                    const abre = k === 0 && abierta;
                    const entrar = () => setSobre(i);
                    const salir = () => setSobre((s) => (s === i ? null : s));
                    return (
                        <section key={g.id} aria-label={g.nombre} className={`pc-lamina${k ? ' pc-lamina--atras' : ''}${k && d === 0 ? ' pc-lamina--alta' : ''}`}
                            onMouseEnter={entrar} onMouseLeave={salir} onFocus={entrar} onBlur={salir}
                            style={{ color: g.color, zIndex: 10 - k, translate: `0 ${-alza}px`, transform: `translateY(${-FRANJA * k}px) scale(${1 - 0.04 * k})` }}>
                            <div className="pc-franja">
                                {abre ? (
                                    <button type="button" className="pc-abrir pc-abrir--volver" onClick={abierta.onVolver} aria-label={`Volver a ${g.nombre}`}>
                                        <ArrowLeft size={20} aria-hidden="true" />{abierta.titulo}
                                    </button>
                                ) : <button type="button" className="pc-abrir" aria-expanded={k === 0} onClick={() => traer(i)}>{g.nombre}</button>}
                                {k > 0 && (
                                    <div className="pc-minis">
                                        {g.tarjetas.map((t) => (
                                            <button key={t.clave} type="button" className="pc-mini" style={{ color: t.color }} aria-label={t.titulo} title={t.titulo}
                                                disabled={!!eligiendo} onClick={() => { setElegido(g.id); t.onElegir(); }}>
                                                {eligiendo === t.clave ? <Loader2 size={20} className="lg-gira" aria-hidden="true" /> : <Chip t={t} />}<b>{t.titulo}</b>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {k === 0 && (
                                <div className="pc-frente" key={abre ? 'abierta' : 'grupo'}>
                                    {deFrente.map((t, j) => (
                                        <button key={t.clave} type="button" className="pc-area" style={{ color: t.color }} disabled={!!eligiendo}
                                            aria-keyshortcuts={j < 9 ? String(j + 1) : undefined} onClick={() => t.onElegir()}>
                                            <Dibujo t={t} fino clase="pc-eco" />
                                            <Chip t={t} />
                                            {eligiendo === t.clave ? <Loader2 size={18} className="lg-gira pc-aviso" aria-hidden="true" />
                                                : marcada === t.clave && <span className="pc-aviso">Por defecto</span>}
                                            <span className="pc-nombre"><b>{t.titulo}</b>{t.detalle && <small>{t.detalle}</small>}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
