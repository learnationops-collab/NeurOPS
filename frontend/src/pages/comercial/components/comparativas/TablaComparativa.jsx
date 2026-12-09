// La tabla de las Comparativas (ADR-W446, rehecha en ADR-W447): una fila por persona, una columna por métrica prendida,
// siempre de mayor a menor por la columna que ordena. Cada celda lleva su cifra y una barra contra la mejor de la
// columna (verde la mejor, rojo la más baja, o contra la meta si tiene). El encabezado ordena y muestra su
// descripción en una tarjeta; su borde derecho se arrastra para achicar o agrandar la columna. La celda abre la lista.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownWideNarrow, GripVertical } from 'lucide-react';
import { Delta, fmt, useMontado } from '../Shared';
import { DESTINOS_METRICA } from '../destinos';
import { cumpleMeta } from '../rankingConfig';
import { ICONO_METRICA } from './iconos';
import Via from './Via';
import { useMoverColumnas } from './useMoverColumnas';

const hay = (v) => v !== null && v !== undefined && !Number.isNaN(v);
const ANCHO_QUIEN = 210;
const ANCHO_METRICA = 132;
const KEY_QUIEN = '_quien';
const ANCHO_TIP = 264;

function Avatar({ nombre, rol, fuera }) {
    return (
        <span className={`avatar ctab-avatar${fuera ? ' ctab-avatar--fuera' : ''}${rol === 'setters' ? ' ctab-avatar--setter' : ''}`}>
            {fmt.iniciales(nombre)}
        </span>
    );
}

/** Las filas se deslizan a su lugar nuevo cuando cambia el orden (FLIP sobre `offsetTop`). */
function useDeslizar(ids) {
    const nodos = useRef(new Map());
    const antes = useRef(new Map());
    const clave = ids.join(',');
    useLayoutEffect(() => {
        const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const ahora = new Map();
        nodos.current.forEach((el, id) => { if (el) ahora.set(id, el.offsetTop); });
        if (!quieto) {
            ahora.forEach((top, id) => {
                const previo = antes.current.get(id);
                const el = nodos.current.get(id);
                if (previo === undefined || previo === top || !el?.animate) return;
                el.animate([{ transform: `translateY(${previo - top}px)` }, { transform: 'translateY(0)' }],
                    { duration: 560, easing: 'cubic-bezier(.32,.72,0,1)' });
            });
        }
        antes.current = ahora;
    }, [clave]);
    return (id) => (el) => { if (el) nodos.current.set(id, el); else nodos.current.delete(id); };
}

export default function TablaComparativa({ columnas, filas, rol, yo, activa, metas, anchos, onOrdenar, onAncho, onReordenar, irAPersona }) {
    const montado = useMontado();
    const envoltura = useRef(null);
    const espera = useRef(null);
    const [tip, setTip] = useState(null);
    const refFila = useDeslizar(filas.map(f => f.id));

    // Las columnas recién prendidas entran con su propio movimiento; en la primera carga entra la tabla entera.
    const keys = columnas.map(c => c.key);
    const [cols, setCols] = useState({ actuales: keys, nuevas: [] });
    if (cols.actuales.join() !== keys.join()) setCols({ actuales: keys, nuevas: keys.filter(k => !cols.actuales.includes(k)) });
    const { nuevas } = cols;
    const mover = useMoverColumnas(keys, onReordenar);
    useEffect(() => () => clearTimeout(espera.current), []);

    const extremos = useMemo(() => {
        const salida = {};
        columnas.forEach(c => {
            const v = filas.map(f => f[c.key]).filter(hay);
            salida[c.key] = v.length ? { max: Math.max(...v), min: Math.min(...v) } : null;
        });
        return salida;
    }, [columnas, filas]);

    const tono = (c, valor) => {
        const cumple = cumpleMeta(valor, metas[c.key]);
        if (cumple !== null) return hay(valor) ? (cumple ? 'alta' : 'baja') : '';
        const ext = extremos[c.key];
        if (!ext || !hay(valor) || ext.max === ext.min || filas.length < 2) return '';
        return valor === ext.max ? 'alta' : valor === ext.min ? 'baja' : '';
    };

    const mostrarTip = (c, th, ya = false) => {
        clearTimeout(espera.current);
        const poner = () => {
            const caja = envoltura.current?.getBoundingClientRect();
            if (!caja) return;
            const r = th.getBoundingClientRect();
            const centro = r.left - caja.left + r.width / 2;
            setTip({ c, left: Math.max(0, Math.min(centro - ANCHO_TIP / 2, caja.width - ANCHO_TIP)), top: r.bottom - caja.top + 6 });
        };
        if (ya) poner(); else espera.current = setTimeout(poner, 180);
    };
    const ocultarTip = () => { clearTimeout(espera.current); setTip(null); };

    const anchoDe = (key, base) => anchos[key] ?? base;
    // El mínimo de la tabla va en variables: en el teléfono el CSS angosta puesto y persona sin que sobre relleno.
    const medidas = {
        '--ctab-quien': `${anchoDe(KEY_QUIEN, ANCHO_QUIEN)}px`,
        '--ctab-metricas': `${columnas.reduce((a, c) => a + anchoDe(c.key, ANCHO_METRICA), 0)}px`,
    };
    // El pie resume LO QUE SE VE (Mario, 09/12/2026, ADR-W469): lo que se suma, sumado; las tasas y el ticket,
    // promediados pesando a cada persona por su volumen (`sobre`: el denominador de la tasa). Sin ese
    // dato, el promedio simple de quienes tienen valor.
    const pie = useMemo(() => {
        const salida = {};
        columnas.forEach(c => {
            const con = filas.filter(f => hay(f[c.key]));
            const suma = con.reduce((a, f) => a + f[c.key], 0);
            if (!con.length) salida[c.key] = null;
            else if (c.suma) salida[c.key] = suma;
            else {
                const pesos = con.map(f => (c.sobre ? Number(f[c.sobre]) || 0 : 0));
                const peso = pesos.reduce((a, b) => a + b, 0);
                salida[c.key] = peso > 0 ? con.reduce((a, f, i) => a + f[c.key] * pesos[i], 0) / peso : suma / con.length;
            }
        });
        return salida;
    }, [columnas, filas]);
    const entra = (key) => `${nuevas.includes(key) ? ' ctab-nueva' : ''}${mover.clase(key)}`;

    return (
        <div className="ctab-wrap" ref={envoltura}>
            <div className="mapa-scroll ctab-scroll" onScroll={ocultarTip}>
                <table className="ctab" style={medidas}>
                    <colgroup>
                        <col className="ctab-col-pos" style={{ width: 44 }} />
                        <col className="ctab-col-quien" style={{ width: anchoDe(KEY_QUIEN, ANCHO_QUIEN) }} />
                        {/* El relleno se lleva lo que sobra: las métricas quedan juntas contra el borde derecho. */}
                        <col />
                        {columnas.map(c => <col key={c.key} style={{ width: anchoDe(c.key, ANCHO_METRICA) }} />)}
                    </colgroup>
                    <thead>
                        <tr>
                            <th scope="col" className="ctab-pos"><span className="sr-only">Puesto</span></th>
                            <th scope="col" className="ctab-quien ctab-th-quien">
                                <span className="sr-only">Persona</span>
                                <Via k={KEY_QUIEN} etiqueta="la columna de personas" onAncho={onAncho} />
                            </th>
                            <th aria-hidden="true" className="ctab-relleno" />
                            {columnas.map(c => {
                                const on = c.key === activa;
                                const Icono = ICONO_METRICA[c.key];
                                return (
                                    <th key={c.key} scope="col" className={`${on ? 'ctab-on' : ''}${entra(c.key)}`}
                                        aria-sort={on ? 'descending' : 'none'} {...mover.destino(c.key)}
                                        onMouseEnter={(e) => { if (!mover.arrastrando) mostrarTip(c, e.currentTarget); }} onMouseLeave={ocultarTip}>
                                        <button type="button" onClick={() => onOrdenar(c.key)}
                                            aria-label={`Ordenar por ${c.label}. Alt y flechas para moverla`}
                                            aria-describedby={tip?.c.key === c.key ? 'ctab-tip' : undefined}
                                            {...mover.asa(c.key)} onDragStartCapture={ocultarTip}
                                            onFocus={(e) => mostrarTip(c, e.currentTarget.parentElement, true)} onBlur={ocultarTip}>
                                            <GripVertical className="ctab-th-asa" aria-hidden="true" />
                                            {Icono && <Icono className="ctab-th-ico" aria-hidden="true" />}
                                            <span className="ctab-th-txt">{c.corto || c.label}</span>
                                            {on && <ArrowDownWideNarrow className="ctab-th-dir" aria-hidden="true" />}
                                        </button>
                                        <Via k={c.key} etiqueta={c.label} onAncho={onAncho} />
                                    </th>
                                );
                            })}
                        </tr>
                    </thead>
                    <tbody>
                        {filas.map((f, i) => (
                            <tr key={f.id} ref={refFila(f.id)} style={{ '--i': i }} className={f.id === yo ? 'ctab-yo' : undefined}>
                                <td className="ctab-pos"><span className={i === 0 ? 'ctab-1' : undefined} key={`${activa}-${i}`}>{i + 1}</span></td>
                                <th scope="row" className="ctab-quien">
                                    <div className="ctab-quien__in">
                                        <Avatar nombre={f.nombre} rol={rol} fuera={f.fuera} />
                                        <span className="ctab-nombre">
                                            <span className="ctab-nombre__txt">{f.nombre}</span>
                                            {f.id === yo && <em>vos</em>}
                                        </span>
                                    </div>
                                </th>
                                <td className="ctab-relleno" />
                                {columnas.map(c => {
                                    const valor = f[c.key];
                                    const ext = extremos[c.key];
                                    const largo = hay(valor) && ext?.max > 0 ? Math.max(3, (valor / ext.max) * 100) : 0;
                                    const destino = DESTINOS_METRICA[rol]?.[c.key];
                                    const Celda = destino && irAPersona ? 'button' : 'span';
                                    const accion = destino && irAPersona ? {
                                        type: 'button', onClick: () => irAPersona(f.id, destino),
                                        'aria-label': `${f.nombre}: ${c.label} ${fmt.porFormato(valor, c.formato)}. Abrir su lista`,
                                    } : {};
                                    return (
                                        <td key={c.key} className={`${tono(c, valor)}${c.key === activa ? ' ctab-on' : ''}${entra(c.key)}`}>
                                            <Celda className="ctab-celda" {...accion}>
                                                <span className="ctab-cifra">
                                                    {c.key === activa && <Delta delta={f.deltas?.[c.key]} />}
                                                    {hay(valor) ? fmt.porFormato(valor, c.formato) : <span className="ctab-nada">—</span>}
                                                </span>
                                                <span className="ctab-barra" aria-hidden="true"><i style={{ width: montado ? `${largo}%` : 0 }} /></span>
                                            </Celda>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td className="ctab-pos" />
                            <th scope="row" className="ctab-quien">
                                <div className="ctab-quien__in">
                                    <span className="ctab-nombre ctab-nombre--equipo">
                                        <span className="ctab-nombre__txt">Equipo</span>
                                    </span>
                                </div>
                            </th>
                            <td className="ctab-relleno" />
                            {columnas.map(c => (
                                <td key={c.key} className={`${c.key === activa ? 'ctab-on' : ''}${entra(c.key)}`}>
                                    <span className="ctab-celda">
                                        <span className="ctab-cifra">{hay(pie[c.key]) ? fmt.porFormato(pie[c.key], c.formato) : '—'}</span>
                                        {hay(pie[c.key]) && <small>{c.suma ? 'total' : 'promedio'}</small>}
                                    </span>
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>
            {tip && (
                <div id="ctab-tip" role="tooltip" className="ctab-tip" style={{ left: tip.left, top: tip.top, width: ANCHO_TIP }}>
                    <p className="ctab-tip__t">{tip.c.label}</p>
                    {tip.c.desc && <p className="ctab-tip__d">{tip.c.desc}</p>}
                    <p className="ctab-tip__pie">
                        {tip.c.key === activa ? 'Ordena · mayor a menor' : 'Tocá para ordenar'} · arrastrá para mover
                        {hay(metas[tip.c.key]) && <> · meta {fmt.porFormato(metas[tip.c.key], tip.c.formato)}</>}
                    </p>
                </div>
            )}
        </div>
    );
}
