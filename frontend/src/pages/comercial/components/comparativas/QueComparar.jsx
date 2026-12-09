// «Qué comparar» (ADR-W447): el botón y su panel. Todo el catálogo de métricas en tarjetas por sección; prender
// una la suma como columna de la tabla y deja ponerle una meta. Reemplaza a los chips y al «Configurar ranking»
// (pesos, puntaje, mínimos, orden e «inicial» se fueron). Quién entra se elige en la píldora de personas de arriba.
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';
import { gruposDe, hayCambios, keysPrendidas } from '../rankingConfig';
import { ICONO_METRICA } from './iconos';

const UNIDAD = { pct: '%', money: '$', num: '#' };
const PISTA_BASE = 'Con meta, la cifra va en verde si llega y en rojo si no.';

const sinClave = (mapa, key) => {
    const { [key]: _quitada, ...resto } = mapa;
    return resto;
};

// Dentro de su sección sobra el nombre de la sección: «Close rate · por llamada» es «Por llamada» bajo «Close rate».
const nombreEnGrupo = (m) => {
    const prefijo = `${m.grupo} · `;
    if (!m.grupo || !m.label.startsWith(prefijo)) return m.label;
    const resto = m.label.slice(prefijo.length);
    return resto.charAt(0).toUpperCase() + resto.slice(1);
};

function Tarjeta({ m, on, meta, i, onAlternar, onMeta, onPista }) {
    const Icono = ICONO_METRICA[m.key];
    return (
        <div className={`qc-tarjeta${on ? ' qc-tarjeta--on' : ''}`} style={{ '--i': i }}
            onMouseEnter={() => onPista(m)} onMouseLeave={() => onPista(null)}>
            <button type="button" className="qc-alternar" aria-pressed={on} onClick={onAlternar}
                onFocus={() => onPista(m)} onBlur={() => onPista(null)}>
                <span className="qc-ico" aria-hidden="true">
                    {Icono && <Icono className="qc-ico__m" />}
                    <Check className="qc-ico__ok" />
                </span>
                <span className="qc-nombre">{nombreEnGrupo(m)}</span>
            </button>
            {on && (
                <label className="qc-meta">
                    <span className="sr-only">Meta de {m.label}</span>
                    <input type="number" inputMode="decimal" min="0" step="any" placeholder={`meta ${UNIDAD[m.formato] || ''}`}
                        value={meta ?? ''} onFocus={() => onPista(m)}
                        onChange={(e) => onMeta(e.target.value === '' ? null : Number(e.target.value))} />
                </label>
            )}
        </div>
    );
}

export default function QueComparar({ catalogo, config, onCambiar, onRestablecer }) {
    const [abierto, setAbierto] = useState(false);
    const [pista, setPista] = useState(null);
    const raiz = useRef(null);
    const panel = useRef(null);
    const enPantalla = useEnPantalla(panel);

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (raiz.current && !raiz.current.contains(e.target)) setAbierto(false); };
        const escape = (e) => {
            if (e.key !== 'Escape') return;
            setAbierto(false);
            raiz.current?.querySelector('[aria-expanded]')?.focus();
        };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('mousedown', fuera);
            document.removeEventListener('keydown', escape);
        };
    }, [abierto]);

    const prendidas = keysPrendidas(catalogo, config).filter(k => catalogo.some(m => m.key === k));
    const poner = (metricas) => onCambiar({ ...config, metricas });
    // Siempre queda una: sin columnas no hay nada que comparar.
    const alternar = (key) => {
        const on = prendidas.includes(key);
        if (on && prendidas.length <= 1) return;
        poner(on ? prendidas.filter(k => k !== key) : [...prendidas, key]);
    };
    const alternarGrupo = (g, todas) => {
        const keys = g.metricas.map(m => m.key);
        if (!todas) return poner([...new Set([...prendidas, ...keys])]);
        const quedan = prendidas.filter(k => !keys.includes(k));
        if (quedan.length) poner(quedan);
    };
    const ponerMeta = (key, valor) => onCambiar({
        ...config, metas: valor === null || !Number.isFinite(valor) ? sinClave(config.metas, key) : { ...config.metas, [key]: valor },
    });

    let i = 0;
    return (
        <div ref={raiz} className="config-envoltura qc">
            <button type="button" className={`pastilla qc-boton${abierto ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="dialog" onClick={() => setAbierto(a => !a)}>
                <SlidersHorizontal size={15} aria-hidden="true" />
                Qué comparar
                <span className="cuenta-burbuja" key={prendidas.length}>{prendidas.length}</span>
                <ChevronDown size={14} className="qc-boton__flecha" aria-hidden="true" />
            </button>
            {abierto && (
                <div ref={enPantalla} className="config-panel qc-panel" role="dialog" aria-label="Qué comparar">
                    <div className="qc-cab">
                        <p className="t-h3">Qué comparar</p>
                        <span className="qc-cuenta num">{prendidas.length} de {catalogo.length}</span>
                        <button type="button" className="ibtn ibtn--sm" style={{ marginLeft: 'auto' }}
                            onClick={() => setAbierto(false)} aria-label="Cerrar">
                            <X size={15} />
                        </button>
                    </div>
                    <div className="qc-cuerpo">
                        {gruposDe(catalogo).map(g => {
                            const todas = g.metricas.every(m => prendidas.includes(m.key));
                            return (
                                <section key={g.nombre} className="qc-grupo" aria-label={g.nombre}>
                                    <div className="qc-grupo__cab">
                                        <p className="t-rotulo">{g.nombre}</p>
                                        {g.metricas.length > 1 && (
                                            <button type="button" className="qc-todas" onClick={() => alternarGrupo(g, todas)}>
                                                {todas ? 'Ninguna' : 'Todas'}
                                            </button>
                                        )}
                                    </div>
                                    <div className="qc-grilla">
                                        {g.metricas.map(m => (
                                            <Tarjeta key={m.key} m={m} i={i++} on={prendidas.includes(m.key)}
                                                meta={config.metas[m.key]} onAlternar={() => alternar(m.key)}
                                                onMeta={(v) => ponerMeta(m.key, v)} onPista={setPista} />
                                        ))}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                    <div className="qc-pie">
                        <p className="qc-pista" aria-live="polite" key={pista?.key || 'base'}>
                            {pista ? <><b>{pista.label}</b> {pista.desc}</> : PISTA_BASE}
                        </p>
                        <button type="button" className="btn btn--linea btn--sm" disabled={!hayCambios(config)}
                            onClick={onRestablecer}>
                            <RotateCcw size={13} aria-hidden="true" />
                            Restablecer
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
