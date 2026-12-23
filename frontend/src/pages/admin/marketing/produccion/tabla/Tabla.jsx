import { useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { EmptyState, HeaderActions, Select } from '../../../../../components/standard';
import Papelera from '../comun/Papelera';
import { useArrastre } from '../comun/useArrastre';
import { reordenar } from '../datos/acciones';
import { bloquesDe, criteriosDe, estadoDe, lista, palabrasPromedio, piezasDe, porOrden, sinEtiquetas, valoresDe, versionesDe } from '../datos/modelo';
import BarraSeleccion from './BarraSeleccion';
import { columnasDe } from './columnas';
import Configuracion from './Configuracion';
import Fila from './Fila';
import { Buscador } from './Herramientas';
import { PIE_BASE, cuentaPie, opcionesPie } from './resumen';
import { usePreferencias } from './usePreferencias';

const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const comparar = (a, b) => {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    const sinA = a == null || a === ''; const sinB = b == null || b === '';
    return sinA !== sinB ? (sinA ? 1 : -1) : String(a ?? '').localeCompare(String(b ?? ''), 'es', { numeric: true });
};
const NOMBRE = { key: 'nombre', header: 'Creativo' };

/** Una cuenta del pie: se toca y se elige qué contar en esa columna. */
function Pie({ col, modo, filas, onModo }) {
    const r = cuentaPie(col, modo, filas);
    return (
        <span className={`prd-sum${r ? '' : ' is-muda'}`} style={{ '--c': col.color && col.color !== '#8A94A6' ? col.color : 'var(--prd-t2)' }}>
            {r ? <><small>{r.corto}</small><b>{r.valor}</b></> : <Plus size={13} aria-hidden="true" />}
            <Select size="sm" label={`Qué contar en ${col.header}`} value={modo || 'nada'} options={opcionesPie(col)} onChange={onModo} />
        </span>
    );
}

/**
 * La tabla de creativos de una pestaña, como la de Mario: el nombre se escribe en la fila, el estado y cada
 * característica se cambian desde su chip, se ordena arrastrando y se eligen varios con la casilla del margen.
 * `propias`: columnas de la pestaña (van después del estado). `porDefecto`: las columnas que se ven sin tocar nada. `seguimiento(c)`: lo que va al lado del nombre (paso y avance).
 * `acciones(filas)`: lo que va primero en la cabecera.
 */
export default function Tabla({ datos, pestana, onAbrir, propias, porDefecto, seguimiento, acciones, vacio, filtro }) {
    const { pref, poner, limpiar } = usePreferencias(pestana.id);
    const [busca, setBusca] = useState('');
    const [elegidos, setElegidos] = useState(() => new Set());
    const [papelera, setPapelera] = useState(false);
    const ultimo = useRef(null);
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const crits = useMemo(() => criteriosDe(datos.criterios).filter((k) => !k.deAd && k.id !== 'conjunto'), [datos.criterios]);

    const todos = useMemo(() => {
        const ads = lista(datos.ads);
        const etiqueta = (c, k) => valoresDe(c, k.id).map((v) => k.valores.find((x) => x.id === v)?.label || v);
        return lista(datos.creativos).filter((c) => pestana.estados.includes(c.estado) && (!filtro || filtro(c))).sort(porOrden).map((c) => {
            const propiasDe = piezas.filter((p) => p.creativoId === c.id);
            return { ...c, _palabras: palabrasPromedio(c, propiasDe), _vers: versionesDe(c, propiasDe), _ads: ads.filter((a) => a.creativoId === c.id).length,
                _n: { hook: piezasDe(propiasDe, c.id, 'hook').length, body: bloquesDe(c).length, cta: piezasDe(propiasDe, c.id, 'cta').length },
                _texto: normal([c.nombre, sinEtiquetas(bloquesDe(c).join(' ')), ...propiasDe.map((p) => p.texto), ...crits.flatMap((k) => etiqueta(c, k))].join(' ')) };
        });
    }, [datos.creativos, datos.ads, piezas, crits, pestana, filtro]);

    const editores = useMemo(() => [...new Set(lista(datos.creativos).map((c) => (c.editor || '').trim()).filter(Boolean))].sort(), [datos.creativos]);
    const columnas = columnasDe({ crits, pestana, editores, onAbrir, propias });
    const elegidas = (pref.cols || porDefecto).filter((k) => columnas.some((x) => x.key === k));
    const visibles = elegidas.map((k) => columnas.find((x) => x.key === k));
    const filtrables = [
        { key: 'estado', label: 'Estado', icono: 'conversion', color: '#8A94A6', de: (c) => [c.estado], opciones: pestana.estados.map((id) => ({ ...estadoDe(id), value: id })) },
        { key: 'editor', label: 'Editor', icono: 'persona', color: '#F2994A', de: (c) => (c.editor ? [c.editor] : []), opciones: editores.map((e) => ({ value: e, label: e })) },
        ...crits.map((k) => ({ key: `c:${k.id}`, label: k.nombre, icono: k.icono, color: k.color, de: (c) => valoresDe(c, k.id), opciones: k.valores.map((v) => ({ ...v, value: v.id })) })),
    ];

    const q = normal(busca.trim());
    let filas = todos.filter((c) => (!q || c._texto.includes(q))
        && filtrables.every((f) => !pref.filtros[f.key]?.length || f.de(c).some((v) => pref.filtros[f.key].includes(v))));
    const porCol = pref.orden === 'nombre' ? (c) => c.nombre || '' : columnas.find((k) => k.key === pref.orden)?.orden;
    if (porCol) filas = [...filas].sort((a, b) => (pref.dir === 'desc' ? -1 : 1) * comparar(porCol(a), porCol(b)));
    const agrupar = (l, f) => [...f.opciones, { value: null, label: `Sin ${f.label.toLowerCase()}` }]
        .map((o) => ({ ...o, color: o.color || f.color, filas: l.filter((c) => (f.de(c)[0] ?? null) === o.value) })).filter((g) => g.filas.length);
    const grupo = filtrables.find((f) => f.key === pref.grupo);
    const grupo2 = grupo && filtrables.find((f) => f.key === pref.grupo2 && f.key !== pref.grupo);
    const grupos = grupo ? agrupar(filas, grupo).map((g) => ({ ...g, sub: grupo2 ? agrupar(g.filas, grupo2) : null })) : [{ value: 'todos', filas }];
    const ids = filas.map((c) => c.id);
    const arrastre = useArrastre(ids, (id, hasta) => reordenar('creativos', filas, id, hasta));
    const aMano = !porCol && !grupo;

    // Con Mayúsculas se elige todo lo que hay entre la última casilla tocada y esta.
    const elegir = (id, tramo) => {
        const n = new Set(elegidos);
        const desde = tramo && ultimo.current ? ids.indexOf(ultimo.current) : -1;
        if (desde >= 0) {
            const hasta = ids.indexOf(id);
            ids.slice(Math.min(desde, hasta), Math.max(desde, hasta) + 1).forEach((x) => n.add(x));
        } else if (n.has(id)) n.delete(id); else n.add(id);
        ultimo.current = id;
        setElegidos(n);
    };
    const aLaVista = ids.filter((id) => elegidos.has(id));
    const todas = ids.length > 0 && aLaVista.length === ids.length;
    const fila = (c) => (
        <Fila key={c.id} c={c} columnas={visibles} elegido={elegidos.has(c.id)} onElegir={elegir} onAbrir={onAbrir} arrastre={aMano ? arrastre : null} seguimiento={seguimiento?.(c)} />
    );
    const modoPie = (k) => pref.pie[k] || PIE_BASE[k] || 'nada';
    const pie = (col) => <Pie key={col.key} col={col} modo={modoPie(col.key)} filas={filas} onModo={(m) => poner({ pie: { ...pref.pie, [col.key]: m } })} />;

    // Lo que ocupan las columnas: si no entran, la tabla se desplaza de lado y el margen vuelve adentro.
    const ancho = 232 + 32 + visibles.reduce((n, k) => n + k.min + 12, 0);
    const cols = `minmax(232px,1.9fr) ${visibles.map((k) => (k.fija ? `${k.min}px` : `minmax(${k.min}px,1fr)`)).join(' ')}`;

    return (
        <>
            <HeaderActions>
                {acciones?.(filas)}
                <Buscador valor={busca} onCambio={setBusca} />
                <Configuracion columnas={columnas} visibles={elegidas} pref={pref} poner={poner} limpiar={limpiar} filtrables={filtrables} criterios={crits}
                    borrados={lista(datos.creativos, true).filter((c) => c.borrado).length} onPapelera={() => setPapelera(true)} />
            </HeaderActions>
            {!filas.length ? <EmptyState title={todos.length ? 'Nada con esa búsqueda o esos filtros' : vacio.titulo}>{todos.length ? null : vacio.detalle}</EmptyState> : (
                <div className={`prd-tabla${ancho > 1200 ? ' prd-tabla--larga' : ''}`} role="table" aria-label={pestana.label} style={{ '--cols': cols, '--min': `${ancho}px` }}>
                    <div className="prd-cabeza" role="row">
                        <div className="prd-fila__margen">
                            <button type="button" className="prd-casilla" role="checkbox" aria-checked={todas ? true : aLaVista.length ? 'mixed' : false} aria-label={todas ? 'Quitar la selección' : `Elegir los ${ids.length}`}
                                onClick={() => setElegidos(new Set(todas ? [] : ids))}>{aLaVista.length && !todas ? <Minus size={12} aria-hidden="true" /> : <Check size={12} aria-hidden="true" />}</button>
                        </div>
                        <span role="columnheader">Creativo</span>
                        {visibles.map((k) => <span key={k.key} role="columnheader">{k.header}</span>)}
                    </div>
                    {grupos.map((g) => (
                        <div key={g.value ?? 'sin'} role="rowgroup">
                            {grupo && <h3 className="prd-grupo" style={{ '--c': g.color }}><i />{g.label}<span>{g.filas.length}</span></h3>}
                            {g.sub ? g.sub.map((s) => (
                                <div key={s.value ?? 'sin'}><h4 className="prd-grupo prd-grupo--sub" style={{ '--c': s.color }}><i />{s.label}<span>{s.filas.length}</span></h4>{s.filas.map(fila)}</div>
                            )) : g.filas.map(fila)}
                        </div>
                    ))}
                    <div className="prd-pie">{pie(NOMBRE)}{visibles.map((k) => (k.muda ? <span key={k.key} /> : pie(k)))}</div>
                </div>
            )}
            {aLaVista.length > 0 && <BarraSeleccion ids={aLaVista} crits={crits} onSoltar={() => setElegidos(new Set())} />}
            {papelera && <Papelera datos={datos} onClose={() => setPapelera(false)} />}
        </>
    );
}
