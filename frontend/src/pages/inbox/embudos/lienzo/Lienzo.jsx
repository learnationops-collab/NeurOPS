// El lienzo por macroetapas (ADR-W299): columnas por etapa agrupadas en bandas, el camino principal en una línea
// y lo demás debajo. Se arrastra para moverse y la rueda acerca o aleja. Las cajas se ubican solas: primero se
// dibujan, se miden y después se acomodan las filas y se tiran los cables (cada salida tiene su `data-port`).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TRAMOS_EMBUDO } from '../useEmbudos';
import { Plus } from 'lucide-react';
import { CajaAgenda } from './Agenda';
import { CajaBot, CajaDisparador, CajaSetter, MarcaAvisos } from './Cajas';
import { RESALTAR, columnasVisibles } from './modelo';

const ANCHO = 290, PASO = 350, ARRIBA = 60, ENTRE = 36;
const COLOR = { bot: 'var(--info)', setter: '#7D63E6', disparador: 'var(--success)', agenda: 'var(--warning)' };
const colorTramo = (t) => TRAMOS_EMBUDO[t]?.color || 'var(--error)';

function camino([x1, y1], [x2, y2], misma) {
    if (!misma && x2 > x1 + 10) return Math.abs(y2 - y1) < 4 ? `M${x1},${y1} H${x2}` : `M${x1},${y1} H${x1 + 22} V${y2} H${x2}`;
    // Misma columna o hacia atrás: baja por la derecha y entra por arriba.
    return `M${x1},${y1} H${x1 + 14} V${y2 - 16} H${x2 + ANCHO / 2} V${y2}`;
}

export default function Lienzo({ modelo, grupos, verGrupo, resaltar, sel, onElegir, onVerGrupo, flujo, palabras, prueba, prendidos,
    problemas = {}, flujosEmbudo = 1, onAgregarEtapa, agenda }) {
    const mundo = useRef(null);
    const marco = useRef(null);
    const [vista, setVista] = useState({ x: 24, y: 96, z: 0.85 });
    const encuadrado = useRef(false);
    const [pos, setPos] = useState({});
    const [cables, setCables] = useState([]);
    const arrastre = useRef(null);

    const visibles = useMemo(() => columnasVisibles(modelo.columnas, verGrupo), [modelo, verGrupo]);
    const xDe = useMemo(() => Object.fromEntries(visibles.map((c, j) => [c.i, j * PASO])), [visibles]);
    const cajas = useMemo(() => modelo.cajas.filter((c) => xDe[c.col] != null), [modelo, xDe]);
    const apagada = (c) => resaltar.size > 0 && ![...resaltar].some((k) => RESALTAR[k].es(c));
    const porId = useMemo(() => Object.fromEntries(cajas.map((c) => [c.id, c])), [cajas]);

    // 1) Medir y ubicar las filas. 2) Con las cajas en su lugar, tirar los cables.
    useLayoutEffect(() => {
        const el = mundo.current;
        if (!el) return;
        const alto = (id) => el.querySelector(`[data-caja="${CSS.escape(id)}"]`)?.offsetHeight || 0;
        const eje = Math.max(0, ...cajas.filter((c) => c.fila === 0).map((c) => alto(c.id)));
        const nuevo = {}, abajo = {};
        [...cajas].sort((a, b) => a.fila - b.fila).forEach((c) => {
            if (c.fila === 0) { nuevo[c.id] = { x: xDe[c.col], y: 0 }; return; }
            const y = abajo[c.col] ?? eje + ARRIBA;
            nuevo[c.id] = { x: xDe[c.col], y };
            abajo[c.col] = y + alto(c.id) + ENTRE;
        });
        if (JSON.stringify(nuevo) !== JSON.stringify(pos)) { setPos(nuevo); return; }
        // Al abrir, que entre todo el ancho del embudo si se puede.
        if (!encuadrado.current && marco.current && visibles.length) {
            encuadrado.current = true;
            const ancho = visibles.length * PASO + (onAgregarEtapa ? PASO : 0);
            // Nunca por debajo de 0,85: más chico no se lee. Lo que no entra se ve arrastrando.
            const z = Math.min(1, Math.max(0.85, (marco.current.clientWidth - 48) / ancho));
            setVista({ x: 24, y: 96 * z + 12, z });
        }
        const lista = [];
        modelo.cables.forEach(([a, s, b, tipo]) => {
            const pa = pos[a], pb = pos[b];
            const salida = el.querySelector(`[data-port="${CSS.escape(`${a}|${s}`)}"]`);
            if (!pa || !pb || !salida) return;
            const y1 = pa.y + salida.offsetTop + salida.offsetHeight / 2;
            const altoB = alto(b);
            // Entra a la altura de la que sale si la caja llega hasta ahí: así el camino queda recto.
            const y2 = tipo === 'eje' && y1 > pb.y + 20 && y1 < pb.y + altoB - 14 ? y1 : pb.y + 24;
            lista.push({ key: `${a}|${s}|${b}`, a, b, tipo, d: camino([pa.x + ANCHO + 5, y1], [pb.x, y2], pa.x >= pb.x) });
        });
        if (JSON.stringify(lista) !== JSON.stringify(cables)) setCables(lista);
    });

    const bandas = grupos.map((g) => {
        const cols = visibles.filter((c) => c.grupo === g.id);
        const xs = cols.map((c) => xDe[c.i]);
        return xs.length ? { ...g, propia: cols.some((c) => c.bot), x: Math.min(...xs), w: Math.max(...xs) - Math.min(...xs) + ANCHO } : null;
    }).filter(Boolean);
    const maxY = Math.max(400, ...cajas.map((c) => (pos[c.id]?.y || 0) + 300));

    const bajar = (e) => {
        if (e.button !== 0 || e.target.closest('button,[data-caja],input,textarea')) return;
        arrastre.current = { x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y, movio: false };
    };
    const mover = (e) => {
        const a = arrastre.current;
        if (!a) return;
        if (Math.abs(e.clientX - a.x) + Math.abs(e.clientY - a.y) > 3) a.movio = true;
        setVista((v) => ({ ...v, x: a.vx + e.clientX - a.x, y: a.vy + e.clientY - a.y }));
    };
    const soltar = () => {
        if (arrastre.current && !arrastre.current.movio) onElegir(null);
        arrastre.current = null;
    };
    // La rueda acerca o aleja sin mover la página (por eso va con `passive: false`).
    useEffect(() => {
        const el = marco.current;
        if (!el) return undefined;
        const rueda = (e) => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            const mx = e.clientX - r.left, my = e.clientY - r.top;
            setVista((v) => {
                const z = Math.min(1.3, Math.max(0.35, v.z * (e.deltaY < 0 ? 1.1 : 0.9)));
                return { z, x: mx - ((mx - v.x) * z) / v.z, y: my - ((my - v.y) * z) / v.z };
            });
        };
        el.addEventListener('wheel', rueda, { passive: false });
        return () => el.removeEventListener('wheel', rueda);
    }, []);

    return (
        <div className="lz" ref={marco} onMouseDown={bajar} onMouseMove={mover} onMouseUp={soltar} onMouseLeave={() => { arrastre.current = null; }}>
            <div className="lz-mundo" ref={mundo} style={{ transform: `translate(${vista.x}px,${vista.y}px) scale(${vista.z})` }}>
                {bandas.map((g) => (
                    <button key={g.id} type="button" className="lz-banda" style={{ left: g.x - 16, width: g.w + 32 }}
                        onClick={() => onVerGrupo(verGrupo === g.id ? null : g.id)} data-tip={verGrupo === g.id ? 'Ver todo el embudo' : `Ver solo ${g.nombre}`}>
                        <b>{g.nombre}</b><span>{g.fases.length} etapa{g.fases.length === 1 ? '' : 's'}</span>
                        {g.propia
                            ? <span className="lz-comp lz-comp--propia">Propia de este flujo</span>
                            : flujosEmbudo > 1 && <span className="lz-comp" data-tip={`Compartida|La usan los ${flujosEmbudo} flujos del embudo: un cambio acá les llega a todos.`}>Compartida · {flujosEmbudo} flujos</span>}
                    </button>
                ))}
                {visibles.map((c) => (
                    <div key={c.key}>
                        <div className="lz-col" style={{ left: xDe[c.i] - 16, width: ANCHO + 32, height: maxY + 70 }} />
                        <div className="lz-colcab" style={{ left: xDe[c.i], '--c': colorTramo(c.tramo) }}>
                            {c.titulo}<span>{c.detalle || TRAMOS_EMBUDO[c.tramo]?.nombre || 'Fuera del embudo'}</span>
                        </div>
                    </div>
                ))}
                {onAgregarEtapa && !verGrupo && (
                    <button type="button" className="lz-colnueva" style={{ left: visibles.length * PASO }} onClick={(e) => { e.stopPropagation(); onAgregarEtapa(); }}>
                        <Plus size={15} />Agregar etapa
                    </button>
                )}
                <svg className="lz-cables" width="1" height="1">
                    {cables.map((k) => {
                        const cerca = sel && (sel === k.a || sel === k.b);
                        const fuera = apagada(porId[k.a] || {}) || apagada(porId[k.b] || {});
                        return <path key={k.key} d={k.d} className={`lz-${k.tipo}${sel ? (cerca ? ' lz-on' : ' lz-dim') : fuera ? ' lz-dim' : ''}`} />;
                    })}
                </svg>
                {cajas.map((c) => {
                    const p = pos[c.id] || { x: xDe[c.col], y: c.fila * 300 };
                    const clase = `lz-caja${sel === c.id ? ' lz-sel' : ''}${apagada(c) ? ' lz-apag' : ''}`;
                    const suyos = c.tipo === 'bot' ? [...new Set([c.nodo, ...(c.nodo.variantes || []).map((v) => v.nodo)]
                        .flatMap((n) => [n.id, ...(n.seguimientos || []).map((x) => x.nodo.id)]).concat(c.nodo.condicion?.id || []))]
                        .flatMap((n) => problemas[n] || []) : [];
                    return (
                        <div key={c.id} data-caja={c.id} className={clase} style={{ left: p.x, top: p.y, '--c': COLOR[c.tipo] }}
                            onClick={(e) => { e.stopPropagation(); onElegir(c.id, 'caja'); }}>
                            <MarcaAvisos problemas={suyos} />
                            {c.tipo === 'disparador' && <CajaDisparador id={c.id} palabras={palabras} prueba={prueba} entradas={flujo?.metricas?.entradas} />}
                            {c.tipo === 'bot' && (
                                <CajaBot id={c.id} nodo={c.nodo} metricas={flujo?.metricas?.nodos}
                                    principal={new Set(modelo.cables.filter(([a, , , t]) => a === c.id && t === 'eje').map(([, s]) => s))}
                                    terminal={modelo.cables.some(([a, s]) => a === c.id && s === '_fin')} />
                            )}
                            {c.tipo === 'agenda' && agenda && <CajaAgenda id={c.id} tipo={c.agenda} agenda={agenda} />}
                            {c.tipo === 'setter' && (
                                <CajaSetter id={c.id} etapa={c.etapa} titulo={modelo.nombre[c.fase]} salida={c.salida} prendidos={prendidos}
                                    conSiguiente={modelo.cables.some(([a, s]) => a === c.id && s === 'sig')} onElegir={onElegir} />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
