import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, ChevronRight, GripHorizontal, KeyRound, Loader2, PowerOff, RotateCcw } from 'lucide-react';
import { IconButton, Segmented, toast } from '../../../../components/standard';
import { COLUMNAS } from './columnasClaves';
import { avisarApagada, sinDms, sinPalabra } from './cuentas';
import EnMeta, { FunnelDe } from './EnMeta';
import IconoColumna from './IconoColumna';
import PaisesDeClave from './PaisesDeClave';
import SelectorColumnas from './SelectorColumnas';
import { useColumnas } from './useColumnas';

const SUMAS = ['entrantes', 'cualificados', 'pendientes', 'agendas', 'ventas', 'gasto', 'meta_mensajes', 'new_cash'];
const POR_KEY = Object.fromEntries(COLUMNAS.map((c) => [c.key, c]));
const PALABRA = { key: 'palabra', ancho: 280, min: 150, fija: true };
const ICONO_PALABRA = { Icono: KeyRound, tono: 'brand-secondary' };
const OTRAS = '__otras';
// Lo que ocupa el dock abajo (su alto, su margen y un aire): la tabla termina antes y scrollea adentro (Mario, 10/12/2026).
const RESERVA_DOCK = 124;
const ALTO_MIN = 360;
const SEPARACION_DOCK = 12;
// Lo mínimo de cada columna cuando la tabla reparte el ancho de la pantalla: más angosta que esto, scrollea.
const PISO = 84;
const PISO_PALABRA = 220;

/** El ancho de la caja de la tabla, al día con la ventana. */
const useAnchoDe = (ref) => {
    const [ancho, setAncho] = useState(0);
    useLayoutEffect(() => {
        if (!ref.current) return undefined;
        const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)));
        ro.observe(ref.current);
        return () => ro.disconnect();
    }, [ref]);
    return ancho;
};
const LLAVE_ORDEN = 'sa-claves-orden';

/**
 * Por qué columna van ordenadas las palabras (Mario, 17/12/2026): tocar el encabezado ordena de mayor a menor (los costos y
 * la palabra, de menor a mayor), tocarlo otra vez lo invierte y la tercera vuelve al orden de siempre. Queda guardado.
 */
const useOrden = () => {
    const [orden, setOrden] = useState(() => {
        try { return JSON.parse(localStorage.getItem(LLAVE_ORDEN)) || null; } catch { return null; }
    });
    useEffect(() => {
        try { if (orden) localStorage.setItem(LLAVE_ORDEN, JSON.stringify(orden)); else localStorage.removeItem(LLAVE_ORDEN); } catch { /* queda por esta visita */ }
    }, [orden]);
    const ordenar = (key, primero) => setOrden((o) => {
        if (o?.key !== key) return { key, dir: primero };
        if (o.dir === primero) return { key, dir: primero === 'asc' ? 'desc' : 'asc' };
        return null;
    });
    return [orden, ordenar];
};

const VALOR_PALABRA = (c) => c.nombre || '';

// Las palabras que se avisaron apagadas y Meta confirmó (Mario, 22/12/2026), con la tabla que las mostraba activas: mientras
// se vea esa misma tabla (también la guardada, al volver a Analysis) van pausadas; la que llega del servidor ya lo sabe.
const APAGADAS = new Map();
const YENDO_MS = 320;
const comoPausada = (c) => ({ ...c, activos: 0, anuncios_meta: (c.anuncios_meta || []).map((a) => ({ ...a, activo: false })) });

/**
 * «Ya la apagué» (Mario, 22/12/2026): mientras apaga anuncios en Meta, un toque en la fila le avisa a Work. La fila se va al
 * instante y Work relee en Meta el estado de sus anuncios; si Meta todavía la ve activa (quedó un conjunto o una campaña
 * prendida), vuelve y dice cuál.
 */
const useApagadas = () => {
    const [yendo, setYendo] = useState(() => new Set()); // tocadas: la fila se va (y el botón gira)
    const [ocultas, setOcultas] = useState(() => new Set()); // ya se fueron; esperan lo que diga Meta
    const cambiar = (set, k, poner) => set((a) => { const n = new Set(a); if (poner) n.add(k); else n.delete(k); return n; });
    const apagar = async (c, d) => {
        cambiar(setYendo, c.clave, true);
        const salida = setTimeout(() => cambiar(setOcultas, c.clave, true), YENDO_MS);
        try {
            const r = await avisarApagada(c.clave);
            if (r.activos === 0) {
                APAGADAS.set(c.clave, d);
                toast(`${c.nombre} apagada`);
            } else {
                toast(`Meta todavía ve ${r.activos === 1 ? '1 anuncio activo' : `${r.activos} anuncios activos`} de ${c.nombre}${r.siguen?.length ? `: ${r.siguen.join(', ')}` : ''}`, 'error');
            }
        } catch (e) {
            toast(e?.response?.data?.error || `No se pudo confirmar en Meta que ${c.nombre} esté apagada`, 'error');
        } finally {
            clearTimeout(salida);
            cambiar(setYendo, c.clave, false);
            cambiar(setOcultas, c.clave, false);
        }
    };
    return { yendo, ocultas, apagar };
};

/** El botón de apagar de la fila: aparece al pasar por la fila (siempre en pantallas táctiles). */
const Apagar = ({ c, yendo, onApagar }) => (
    <IconButton size="xs" className="sa-apagar" label={`Ya apagué ${c.nombre} en Meta`} data-tip="Ya la apagué"
        disabled={yendo} onClick={(e) => { e.stopPropagation(); onApagar(c); }}
        icon={yendo ? <Loader2 className="sa-girando" aria-hidden="true" /> : <PowerOff aria-hidden="true" />} />
);

/** Las palabras ordenadas por `orden`; las que no tienen el número (null) van siempre al final. */
const ordenadas = (filas, orden) => {
    const valor = orden?.key === 'palabra' ? VALOR_PALABRA : POR_KEY[orden?.key]?.valor;
    if (!valor) return filas;
    const signo = orden.dir === 'asc' ? 1 : -1;
    return [...filas].sort((a, b) => {
        const x = valor(a);
        const y = valor(b);
        if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1;
        if (typeof x === 'string') return signo * x.localeCompare(y, 'es', { sensitivity: 'base' });
        return signo * (x - y);
    });
};

/** La flecha chica del encabezado por el que está ordenada la tabla. */
const Sentido = ({ dir }) => (dir ? (
    <span className="sa-orden" aria-hidden="true">{dir === 'asc' ? <ArrowUp size={11} strokeWidth={2.8} /> : <ArrowDown size={11} strokeWidth={2.8} />}</span>
) : null);

/** El alto que le queda a la tabla desde donde empieza hasta arriba del dock; se recalcula al cambiar la ventana. */
const useAltoLibre = () => {
    const ref = useRef(null);
    const [alto, setAlto] = useState(null);
    useLayoutEffect(() => {
        const medir = () => {
            if (!ref.current) return;
            const arriba = ref.current.getBoundingClientRect().top;
            // Termina pegada arriba del dock (Mario, 17/12/2026): se mide dónde empieza; sin dock, la reserva de siempre.
            const dock = document.querySelector('nav.dock')?.getBoundingClientRect().top;
            const piso = dock && dock > arriba && dock <= window.innerHeight ? dock - SEPARACION_DOCK : window.innerHeight - RESERVA_DOCK;
            setAlto(Math.max(ALTO_MIN, Math.round(piso - Math.max(arriba, 0))));
        };
        medir();
        window.addEventListener('resize', medir);
        return () => window.removeEventListener('resize', medir);
    }, []);
    return [ref, alto];
};

/** La flecha que abre o cierra lo de abajo de una fila. */
const Flecha = ({ abierta, onClick, que }) => (
    <button type="button" className="sa-flecha" aria-expanded={abierta} onClick={onClick} aria-label={`${abierta ? 'Cerrar' : 'Ver'} ${que}`}>
        <ChevronRight size={15} aria-hidden="true" />
    </button>
);

/** El encabezado de una columna: su ícono; el nombre aparece al pasar el mouse o al tocarlo (queda hasta tocar afuera). */
const Cabecera = ({ x, i, col, abierto, onTocar, dir }) => {
    const cab = col.propsCabecera(x.key);
    return (
        <th {...cab} aria-label={`${x.nombre}: ordenar`} aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
            data-nombre={abierto || undefined} data-orden={dir || undefined} style={{ '--i': i }}
            onClick={() => { if (!col.acabaDeArrastrar()) onTocar(x.key); }}
            onKeyDown={(e) => {
                cab.onKeyDown(e);
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTocar(x.key); }
            }}>
            <span className="sa-hd">
                <span className="sa-grip" aria-hidden="true"><GripHorizontal size={11} strokeWidth={2.6} /></span>
                <span className="sa-hd-ic"><IconoColumna x={x} chico /><Sentido dir={dir} /></span>
                <span className="sa-hd-txt">{(x.cab || [x.nombre]).map((l) => <span key={l}>{l}</span>)}</span>
            </span>
            <span className="sa-hd-nombre" role="tooltip">
                <b>{x.nombre}</b>
                {x.ayuda && <small>{x.ayuda}</small>}
            </span>
            <span className="sa-borde" {...col.propsBorde(x.key, x.nombre)} onClick={(e) => e.stopPropagation()} />
        </th>
    );
};

/**
 * Palabras clave (ADR-W486, W492, W498): se ordenan tocando el encabezado de cualquier columna (`useOrden`); cada fila con su funnel, su costo por lead, por cualificado, por agenda y por
 * venta, el cash collected y el ROAS. La flecha abre de qué países vienen sus agendas y ventas; el nombre, la ficha.
 * «Otras, sin gasto» se abre en sus palabras. Las columnas se mueven, se achican y se eligen (`useColumnas`); la palabra
 * queda fija a la izquierda. «Activas»: palabras con algún anuncio activo en Meta. Sin recuadro ni título (Mario, 10/12/2026):
 * los controles (columnas, Activas · Todas) van en la cabecera de la página, en `slot`; los encabezados son íconos.
 */
const TablaClaves = ({ d, ver, cuadre, ficha, slot }) => {
    const [todas, setTodas] = useState(false);
    const [abiertas, setAbiertas] = useState(() => new Set());
    const [corrida, setCorrida] = useState(false);
    const [cajaRef, alto] = useAltoLibre();
    const [nombre, setNombre] = useState(null);
    const [orden, ordenar] = useOrden();
    const { yendo, ocultas, apagar } = useApagadas();
    // Tocar un encabezado ordena por esa columna y muestra su nombre (en el celular no hay hover).
    const tocar = (k) => { ordenar(k, POR_KEY[k]?.barato ? 'asc' : 'desc'); setNombre(k); };
    const dirDe = (k) => (orden?.key === k ? orden.dir : null);
    useEffect(() => {
        if (!nombre) return undefined;
        const fuera = (e) => { if (!e.target.closest?.(`th[data-col="${nombre}"]`)) setNombre(null); };
        document.addEventListener('pointerdown', fuera);
        return () => document.removeEventListener('pointerdown', fuera);
    }, [nombre]);
    const cajaAncho = useAnchoDe(cajaRef);
    // Pegada a los costados (Mario, 17/12/2026): las columnas se reparten el ancho de la caja en proporción a su ancho guardado,
    // así la tabla llena la pantalla la achiques o la agrandes. El borde convierte el corrimiento del mouse a esa proporción.
    const reparto = useRef({ total: 1, caja: 1 });
    const arrastre = (key, w0) => {
        const { total, caja } = reparto.current;
        const r = (caja * w0) / total;
        return (dx) => {
            const resto = caja - r - dx;
            return resto > 40 ? w0 + (dx * total) / resto : w0 + dx;
        };
    };
    const col = useColumnas('sa-claves-columnas', [PALABRA, ...COLUMNAS], { arrastre });
    const landings = new Set(sinDms(d).map((c) => c.clave));
    const claves = d.claves.map((c) => (APAGADAS.get(c.clave) === d && c.activos > 0 ? comoPausada(c) : c));
    const filas = ordenadas(claves.filter((c) => todas || (c.activos > 0 && !ocultas.has(c.clave))), orden);
    const sinPal = sinPalabra(d);
    const s = { gasto: sinPal.reduce((a, c) => a + c.gasto, 0), mensajes: sinPal.reduce((a, c) => a + c.mensajes, 0) };
    const t = Object.fromEntries(SUMAS.map((k) => [k, filas.reduce((a, c) => a + (c[k] || 0), 0) + (d.otras[k] || 0)]));
    const abrir = (que, c, rot) => () => ver(que, { clave: c.clave, titulo: `${rot} · ${c.nombre}` });
    const h = { ver, cuadre, abrir, landings };
    const cols = col.visibles.map((k) => POR_KEY[k]);
    const anchoTotal = col.ancho('palabra') + cols.reduce((a, x) => a + col.ancho(x.key), 0);
    const piso = PISO_PALABRA + cols.length * PISO;
    useLayoutEffect(() => { reparto.current = { total: anchoTotal, caja: Math.max(cajaAncho, piso) }; });
    const parte = (k) => `${((100 * col.ancho(k)) / anchoTotal).toFixed(3)}%`;
    const alternar = (k) => setAbiertas((a) => { const n = new Set(a); if (n.has(k)) n.delete(k); else n.add(k); return n; });
    const celdas = (fn) => cols.map((x) => (
        <td key={x.key} className={col.arrastrada === x.key ? 'sa-col-mov' : undefined}>{fn(x) ?? '—'}</td>
    ));
    const otrasAbierta = abiertas.has(OTRAS);
    const filasOtras = d.otras.filas || [];

    const controles = (
        <>
            {col.cambiado && (
                <IconButton label="Volver a las columnas de siempre" data-tip="Columnas de siempre" onClick={col.restablecer}
                    icon={<RotateCcw aria-hidden="true" />} />
            )}
            <SelectorColumnas columnas={COLUMNAS} col={col} />
            <Segmented value={todas ? 'todas' : 'activas'} label="Qué palabras" onChange={(v) => setTodas(v === 'todas')}
                options={[{ value: 'activas', label: 'Activas' }, { value: 'todas', label: 'Todas' }]} />
        </>
    );

    return (
        <section className="sa-claves" id="p-claves" aria-label="Palabras clave">
            {slot ? createPortal(controles, slot) : <div className="sa-cab-der">{controles}</div>}
            <div ref={cajaRef} style={alto ? { maxHeight: alto } : undefined} className={`sa-tw sa-tw--cols${col.arrastrada ? ' sa-tw--moviendo' : ''}${corrida ? ' sa-tw--corrida' : ''}`}
                onScroll={(e) => { const x = e.currentTarget.scrollLeft > 0; if (x !== corrida) setCorrida(x); }}>
                <table style={{ width: '100%', minWidth: piso }}>
                    <colgroup>
                        <col style={{ width: parte('palabra') }} />
                        {cols.map((x) => <col key={x.key} style={{ width: parte(x.key) }} />)}
                    </colgroup>
                    <thead><tr>
                        <th className="sa-fija sa-th-orden" aria-label="Palabra: ordenar" tabIndex={0} data-orden={dirDe('palabra') || undefined}
                            aria-sort={dirDe('palabra') ? (dirDe('palabra') === 'asc' ? 'ascending' : 'descending') : undefined}
                            onClick={() => ordenar('palabra', 'asc')}
                            onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ordenar('palabra', 'asc'); } }}>
                            <span className="sa-hd sa-hd--palabra"><IconoColumna x={ICONO_PALABRA} /><span>Palabra</span><Sentido dir={dirDe('palabra')} /></span>
                            <span className="sa-borde" {...col.propsBorde('palabra', 'Palabra')} onClick={(e) => e.stopPropagation()} />
                        </th>
                        {cols.map((x, i) => <Cabecera key={x.key} x={x} i={i + 1} col={col} abierto={nombre === x.key} onTocar={tocar} dir={dirDe(x.key)} />)}
                    </tr></thead>
                    <tbody>
                        {filas.map((c, i) => {
                            const abierta = abiertas.has(c.clave);
                            return (
                                <Fragment key={c.clave}>
                                    <tr className={`sa-fila${c.activos ? '' : ' sa-pausa'}${abierta ? ' sa-abierta' : ''}${yendo.has(c.clave) && !todas ? ' sa-yendo' : ''}`} style={{ '--i': i }}>
                                        <td className="sa-fija">
                                            <span className="sa-kw-celda">
                                                <Flecha abierta={abierta} onClick={() => alternar(c.clave)} que={`países de ${c.nombre}`} />
                                                <span className="sa-kw-linea">
                                                    <button type="button" className="sa-kw" onClick={() => ficha(c.clave)}><b>{c.nombre}</b></button>
                                                    <FunnelDe c={c} />
                                                </span>
                                                <EnMeta c={c} />
                                            </span>
                                            {c.activos > 0 && <Apagar c={c} yendo={yendo.has(c.clave)} onApagar={(x) => apagar(x, d)} />}
                                        </td>
                                        {celdas((x) => x.fila(c, h))}
                                    </tr>
                                    {abierta && (
                                        <tr className="sa-desplegada">
                                            <td colSpan={cols.length + 1}><PaisesDeClave c={c} d={d} ver={ver} /></td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                        {d.otras.claves > 0 && (
                            <tr className={`sa-fila${otrasAbierta ? ' sa-abierta' : ''}`} style={{ '--i': filas.length }}>
                                <td className="sa-fija">
                                    <span className="sa-kw-celda">
                                        <Flecha abierta={otrasAbierta} onClick={() => alternar(OTRAS)} que="las palabras sin gasto" />
                                        <button type="button" className="sa-kw" onClick={() => alternar(OTRAS)}><b>Otras, sin gasto</b></button>
                                        <small className="sa-kw-pausa">{d.otras.claves} palabras</small>
                                    </span>
                                </td>
                                {celdas((x) => x.otras?.(d.otras, h))}
                            </tr>
                        )}
                        {otrasAbierta && filasOtras.map((o, i) => (
                            <tr key={o.clave} className="sa-sub" style={{ '--i': i }}>
                                <td className="sa-fija"><span className="sa-sub-nom" title={o.nombre}>{o.nombre}</span></td>
                                {celdas((x) => x.otras?.(o, h))}
                            </tr>
                        ))}
                        {sinPal.length > 0 && (
                            <tr>
                                <td className="sa-fija"><span className="sa-kw sa-kw--fija" title={sinPal.map((c) => c.anuncio).join(', ')}><b>Sin palabra clave</b><small>{sinPal.length} anuncios</small></span></td>
                                {celdas((x) => x.sin?.(s, h))}
                            </tr>
                        )}
                        <tr className="sa-suma">
                            <td className="sa-fija">Total</td>
                            {celdas((x) => x.total(t, h))}
                        </tr>
                    </tbody>
                </table>
            </div>
        </section>
    );
};

export default TablaClaves;
