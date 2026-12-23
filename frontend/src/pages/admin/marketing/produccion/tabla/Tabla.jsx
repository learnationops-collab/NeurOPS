import { useMemo, useRef, useState } from 'react';
import { AlignLeft, Anchor, Clock, MousePointerClick } from 'lucide-react';
import { EmptyState, HeaderActions } from '../../../../../components/standard';
import { CeldaCriterio, CeldaEstado } from '../comun/Celda';
import Papelera from '../comun/Papelera';
import { useArrastre } from '../comun/useArrastre';
import { reordenar } from '../datos/acciones';
import { COLOR_PARTE, bloquesDe, criteriosDe, duracion, estadoDe, lista, palabrasPromedio, piezasDe, porOrden, sinEtiquetas, valoresDe, versionesDe } from '../datos/modelo';
import BarraSeleccion from './BarraSeleccion';
import Fila from './Fila';
import { Ajustes, Buscador } from './Herramientas';
import { usePreferencias } from './usePreferencias';

const normal = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const comparar = (a, b) => (typeof a === 'number' && typeof b === 'number' ? b - a
    : !a !== !b ? (a ? -1 : 1) : String(a ?? '').localeCompare(String(b ?? ''), 'es', { numeric: true }));
const PARTES = [['hook', Anchor, 'hooks'], ['body', AlignLeft, 'bloques'], ['cta', MousePointerClick, 'CTA']];

function Formula({ n }) {
    return (
        <span className="prd-formula">
            {PARTES.map(([k, Icono, que]) => (
                <span key={k} className="prd-parte" style={{ '--c': COLOR_PARTE[k] }} data-tip={`${n[k]} ${que}`}><Icono size={13} aria-hidden="true" />{n[k]}</span>
            ))}
        </span>
    );
}

/**
 * La tabla de creativos de una pestaña, como la de Mario: el nombre se escribe en la fila, el estado y cada
 * característica se cambian desde su chip, se ordena arrastrando y se eligen varios con la casilla del margen.
 * `propias`: columnas de la pestaña (van después del estado). `porDefecto`: las que se ven sin tocar nada.
 * `avanceDe(c)` → `{ pct, tip }`: la barra al lado del nombre. `acciones`: lo que va primero en la cabecera.
 */
export default function Tabla({ datos, pestana, onAbrir, propias = [], porDefecto, avanceDe, acciones, vacio, filtro }) {
    const { pref, poner, limpiar } = usePreferencias(pestana.id);
    const [busca, setBusca] = useState('');
    const [elegidos, setElegidos] = useState(() => new Set());
    const [papelera, setPapelera] = useState(false);
    const ultimo = useRef(null);
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const crits = useMemo(() => criteriosDe(datos.criterios).filter((k) => !k.soloAd && !k.deAd), [datos.criterios]);
    const etiqueta = (c, k) => valoresDe(c, k.id).map((v) => k.valores.find((x) => x.id === v)?.label || v);

    const todos = useMemo(() => lista(datos.creativos).filter((c) => pestana.estados.includes(c.estado) && (!filtro || filtro(c))).sort(porOrden).map((c) => {
        const propiasDe = piezas.filter((p) => p.creativoId === c.id);
        return { ...c, _palabras: palabrasPromedio(c, propiasDe), _vers: versionesDe(c, propiasDe),
            _n: { hook: piezasDe(propiasDe, c.id, 'hook').length, body: bloquesDe(c).length, cta: piezasDe(propiasDe, c.id, 'cta').length },
            _texto: normal([c.nombre, sinEtiquetas(bloquesDe(c).join(' ')), ...propiasDe.map((p) => p.texto), ...crits.flatMap((k) => etiqueta(c, k))].join(' ')) };
    }), [datos.creativos, piezas, crits, pestana, filtro]);

    const columnas = [
        { key: 'estado', header: 'Estado', width: '132px', valor: (c) => pestana.estados.indexOf(c.estado) * -1, render: (c) => <CeldaEstado c={c} /> },
        ...propias,
        { key: 'duracion', header: 'Duración', width: '84px', valor: (c) => c._palabras,
            render: (c) => <span className="prd-dur">{c._palabras ? <><Clock size={14} aria-hidden="true" />{duracion(c._palabras)}</> : '—'}</span> },
        { key: 'formula', header: 'Fórmula', width: '178px', valor: (c) => c._vers, render: (c) => <Formula n={c._n} /> },
        { key: 'editor', header: 'Editor', width: '110px', valor: (c) => c.editor || '', render: (c) => <span className="prd-dur">{c.editor || '—'}</span> },
        ...crits.map((k) => ({ key: `c:${k.id}`, header: k.nombre, width: '134px', valor: (c) => etiqueta(c, k)[0] || '', render: (c) => <CeldaCriterio c={c} k={k} /> })),
    ];
    const elegidas = pref.cols || porDefecto;
    const visibles = columnas.filter((k) => elegidas.includes(k.key));
    const editores = [...new Set(todos.map((c) => c.editor).filter(Boolean))].sort();
    const filtrables = [
        { key: 'estado', label: 'Estado', de: (c) => [c.estado], opciones: pestana.estados.map((id) => ({ value: id, label: estadoDe(id).label })) },
        { key: 'editor', label: 'Editor', de: (c) => (c.editor ? [c.editor] : []), opciones: editores.map((e) => ({ value: e, label: e })) },
        ...crits.map((k) => ({ key: `c:${k.id}`, label: k.nombre, de: (c) => valoresDe(c, k.id), opciones: k.valores.map((v) => ({ value: v.id, label: v.label })) })),
    ];

    const q = normal(busca.trim());
    let filas = todos.filter((c) => (!q || c._texto.includes(q))
        && filtrables.every((f) => !pref.filtros[f.key]?.length || f.de(c).some((v) => pref.filtros[f.key].includes(v))));
    const porCol = pref.orden === 'nombre' ? (c) => c.nombre || '' : columnas.find((k) => k.key === pref.orden)?.valor;
    if (porCol) filas = [...filas].sort((a, b) => comparar(porCol(a), porCol(b)));
    const grupo = filtrables.find((f) => f.key === pref.grupo);
    const grupos = grupo
        ? [...grupo.opciones, { value: null, label: `Sin ${grupo.label.toLowerCase()}` }]
            .map((o) => ({ ...o, filas: filas.filter((c) => (grupo.de(c)[0] ?? null) === o.value) })).filter((g) => g.filas.length)
        : [{ value: 'todos', filas }];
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
    const conDuracion = filas.filter((c) => c._palabras);
    const pie = {
        duracion: conDuracion.length ? <span className="prd-dur" data-tip="Duración promedio">Prom {duracion(conDuracion.reduce((n, c) => n + c._palabras, 0) / conDuracion.length)}</span> : null,
        formula: `${filas.reduce((n, c) => n + c._vers, 0)} versiones`,
    };

    // Lo que ocupan las columnas (más el aire entre ellas y los márgenes): con menos lugar, la tabla se desplaza de lado.
    const ancho = 200 + 116 + 76 + visibles.reduce((n, k) => n + parseInt(k.width, 10) + 12, 12);

    return (
        <>
            <HeaderActions>
                {acciones}
                <Buscador valor={busca} onCambio={setBusca} />
                <Ajustes columnas={columnas} visibles={elegidas} pref={pref} poner={poner} limpiar={limpiar} filtrables={filtrables} onPapelera={() => setPapelera(true)} />
            </HeaderActions>
            {!filas.length ? <EmptyState title={todos.length ? 'Nada con esa búsqueda o esos filtros' : vacio.titulo}>{todos.length ? null : vacio.detalle}</EmptyState> : (
                <div className="prd-tabla" role="table" aria-label={pestana.label} style={{ '--cols': `minmax(200px,1.5fr) ${visibles.map((k) => k.width).join(' ')} 116px`, '--min': `${ancho}px` }}>
                    <div className="prd-cabeza" role="row">
                        <span role="columnheader">Creativo</span>
                        {visibles.map((k) => <span key={k.key} role="columnheader">{k.header}</span>)}
                        <span role="columnheader">Acciones</span>
                    </div>
                    {grupos.map((g) => (
                        <div key={g.value ?? 'sin'} role="rowgroup">
                            {grupo && <h3 className="prd-grupo">{g.label}<span>{g.filas.length}</span></h3>}
                            {g.filas.map((c) => (
                                <Fila key={c.id} c={c} columnas={visibles} elegido={elegidos.has(c.id)} onElegir={elegir} onAbrir={onAbrir}
                                    arrastre={aMano ? arrastre : null} avance={avanceDe?.(c)} />
                            ))}
                        </div>
                    ))}
                    <div className="prd-pie">
                        <span>{filas.length} {filas.length === 1 ? 'creativo' : 'creativos'}</span>
                        {visibles.map((k) => <span key={k.key}>{pie[k.key]}</span>)}
                        <span />
                    </div>
                </div>
            )}
            {aLaVista.length > 0 && <BarraSeleccion ids={aLaVista} crits={crits} onSoltar={() => setElegidos(new Set())} />}
            {papelera && <Papelera datos={datos} onClose={() => setPapelera(false)} />}
        </>
    );
}
