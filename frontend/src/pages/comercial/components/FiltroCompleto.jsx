import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Search, X } from 'lucide-react';
import { esTablaDeAgendas } from './tablasDef';
import { rotuloModo } from './filtroFacetas';
import GuardadosRiel from './GuardadosRiel';
import './filtroCompleto.css';

/**
 * La ventana «Filtros» de Revisar (ADR-W424, Mario 08/12/2026): TODO lo que recorta la lista en un
 * solo lugar. Qué mostrar (el filtro rápido de antes), la búsqueda, la fecha, cumple o no cumple, las
 * facetas agrupadas por de qué hablan, y al costado los filtros guardados.
 *
 * Va en un portal con `.dc-shell` (tokens y estilos): Revisar vive también dentro del mazo del closer.
 * Analizar usa la misma ventana (ADR-W516), sin «Qué mostrar» ni buscador: `chips` y `setQuery` son opcionales.
 * `PanelConfigurar` queda para el calendario de Thalamus.
 */
const GRUPOS = [
    { key: 'llamada', titulo: 'La llamada', texto: 'Qué pasó antes, durante y después de cada llamada.',
        facetas: ['estado', 'pre_call', 'post_call', 'confirmada', 'asistio', 'presento', 'closing'] },
    { key: 'lead', titulo: 'El lead', texto: 'Quién es y de dónde llegó.',
        facetas: ['segmento', 'pais', 'fuente', 'canal', 'programa', 'palabra_clave'] },
    { key: 'equipo', titulo: 'El equipo', texto: 'Quién lo atendió.', facetas: ['closer', 'setter', 'triage'] },
];
const RESTO = { key: 'resto', titulo: 'Más condiciones', texto: 'Lo propio de esta tabla.' };

const FiltroCompleto = ({ def, filas, facetas, setFacetas, modo, setModo, modos, tabla, basis, setBasis,
    chips = null, chipActivo, setChip, cuentaDe, query = '', setQuery = null, resultado, unidad, onLimpiar, onCerrar, onAplicarGuardado,
    accionesPie = null }) => {
    const caja = useRef(null);
    useEffect(() => { caja.current?.focus(); }, []);

    // Las opciones se cuentan sobre TODAS las filas del período: contadas sobre lo filtrado, tildar un
    // valor haría desaparecer a sus vecinos.
    const opcionesDe = (faceta) => {
        const conteo = new Map();
        filas.forEach(f => {
            const v = faceta.de(f);
            if (v) conteo.set(v, (conteo.get(v) || 0) + 1);
        });
        return [...conteo.entries()].sort((a, b) => b[1] - a[1]);
    };
    const ayudaDe = (faceta, valor) => {
        if (!faceta.ayuda) return undefined;
        const fila = filas.find(f => faceta.de(f) === valor);
        return (fila && faceta.ayuda(fila)) || undefined;
    };
    const alternar = (faceta, valor) => {
        const actuales = facetas[faceta.key] || [];
        setFacetas({ ...facetas,
            [faceta.key]: actuales.includes(valor) ? actuales.filter(v => v !== valor) : [...actuales, valor] });
    };

    const visibles = def.facetas.filter(fa => !fa.oculta);
    const ubicadas = new Set(GRUPOS.flatMap(g => g.facetas));
    const secciones = [
        ...GRUPOS.map(g => ({ ...g, lista: g.facetas.map(k => visibles.find(fa => fa.key === k)).filter(Boolean) })),
        { ...RESTO, lista: visibles.filter(fa => !ubicadas.has(fa.key)) },
    ].filter(s => s.lista.length);
    const condiciones = def.facetas.reduce((a, fa) => a + (facetas[fa.key]?.length || 0), 0);
    // Analizar no tiene «Qué mostrar» ni buscador (ADR-W516): sólo las condiciones.
    const hayAlgo = condiciones > 0 || (chips?.length > 0 && chipActivo !== chips[0].key) || (query || '').trim() !== '';
    // Lo puesto, arriba y cada cosa con su X (ADR-W440): antes era una fila suelta sobre la tabla.
    const puestas = def.facetas.flatMap(fa => (facetas[fa.key] || []).map(valor => ({ faceta: fa, valor })));

    return createPortal(
        <div className="dc-shell scrim fc-capa" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
            <div ref={caja} className="fc" role="dialog" aria-modal="true" aria-label="Filtro completo" tabIndex={-1}>
                <header className="fc-cab">
                    <div>
                        <h2 className="fc-tit">Filtros</h2>
                        <p className="fc-nota">Elegí qué querés ver. La lista y los números de arriba cambian al instante.</p>
                    </div>
                    <button type="button" className="ibtn ibtn--sm" onClick={onCerrar} aria-label="Cerrar">
                        <X size={16} aria-hidden="true" />
                    </button>
                </header>

                <div className="fc-cuerpo">
                    <GuardadosRiel tabla={tabla} def={def} facetas={facetas} modo={modo} onAplicar={onAplicarGuardado} />

                    <div className="fc-main">
                        {puestas.length > 0 && (
                            <section className="fc-sec">
                                <h3 className="fc-rotulo">{rotuloModo(modo).replace(':', '')}</h3>
                                <div className="fc-ops">
                                    {puestas.map(({ faceta, valor }) => (
                                        <button key={`${faceta.key}-${valor}`} type="button" className="fc-op" aria-checked="true" role="checkbox"
                                            aria-label={`Quitar ${faceta.label}: ${valor}`} onClick={() => alternar(faceta, valor)}>
                                            <span className="trunc">{valor === 'Sí' || valor === 'No' ? `${faceta.label}: ${valor}` : valor}</span>
                                            <X size={12} aria-hidden="true" />
                                        </button>
                                    ))}
                                </div>
                            </section>
                        )}
                        {setQuery && (<section className="fc-sec">
                            <label className="busca fc-busca">
                                <Search size={15} aria-hidden="true" />
                                <input type="search" name="buscar-en-lista" autoComplete="off" value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Buscar por nombre, @ig, email…" aria-label="Buscar en la lista" />
                            </label>
                        </section>)}

                        {chips?.length > 0 && (<section className="fc-sec">
                            <h3 className="fc-rotulo">Qué mostrar</h3>
                            <div className="fc-ops" role="radiogroup" aria-label="Qué mostrar">
                                {chips.map(c => (
                                    <button key={c.key} type="button" className="fc-op" role="radio"
                                        aria-checked={chipActivo === c.key} onClick={() => setChip(c)}>
                                        {c.label}
                                        <small className="num">{cuentaDe(c)}</small>
                                    </button>
                                ))}
                            </div>
                        </section>)}

                        <section className="fc-sec fc-sec--fila">
                            {esTablaDeAgendas(tabla) && setBasis && (
                                <div>
                                    <h3 className="fc-rotulo">El período cuenta por</h3>
                                    <div className="seg">
                                        {[['meet', 'Fecha de la llamada'], ['creacion', 'Fecha en que se agendó']].map(([k, label]) => (
                                            <button key={k} type="button" aria-pressed={basis === k} onClick={() => setBasis(k)}>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div>
                                <h3 className="fc-rotulo">Con las condiciones de abajo</h3>
                                <div className="seg">
                                    {modos.opciones.map(([k, label]) => (
                                        <button key={k} type="button" aria-pressed={modo === k} onClick={() => setModo(k)}>
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                <p className="fc-nota">
                                    {modo === 'no_cumple' ? 'Ves lo que NO coincide con todo lo elegido.' : 'Ves lo que coincide con todo lo elegido.'}
                                </p>
                            </div>
                        </section>

                        {secciones.map(s => (
                            <section key={s.key} className="fc-sec">
                                <h3 className="fc-sec-tit">{s.titulo}<small>{s.texto}</small></h3>
                                {s.lista.map(faceta => {
                                    const sel = facetas[faceta.key] || [];
                                    const opciones = opcionesDe(faceta);
                                    if (!opciones.length) return null;
                                    return (
                                        <div key={faceta.key} className="fc-faceta">
                                            <p className="fc-rotulo">{faceta.label}{sel.length > 0 ? ` · ${sel.length}` : ''}</p>
                                            <div className="fc-ops">
                                                {opciones.map(([valor, n]) => (
                                                    <button key={valor} type="button" className="fc-op" role="checkbox"
                                                        aria-checked={sel.includes(valor)} title={ayudaDe(faceta, valor)}
                                                        onClick={() => alternar(faceta, valor)}>
                                                        <span className="trunc">{valor}</span>
                                                        <small className="num">{n}</small>
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </section>
                        ))}
                    </div>
                </div>

                <footer className="fc-pie">
                    <div className="fc-pie-izq">
                        <span className="fc-nota" aria-live="polite">
                            {hayAlgo ? `${condiciones} ${condiciones === 1 ? 'condición puesta' : 'condiciones puestas'}`
                                : 'Sin filtros: se ve todo el período.'}
                        </span>
                        {accionesPie}
                    </div>
                    <button type="button" className="btn btn--linea btn--sm" disabled={!hayAlgo} onClick={onLimpiar}>
                        <RotateCcw size={13} aria-hidden="true" />
                        Limpiar
                    </button>
                    <button type="button" className="btn btn--sm fc-ver" onClick={onCerrar}>
                        Ver {resultado} {unidad}
                    </button>
                </footer>
            </div>
        </div>,
        document.body,
    );
};

export default FiltroCompleto;
