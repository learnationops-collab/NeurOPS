// El filtro del protocolo, al lado del buscador (ADR-W677): un solo botón que despliega todo (cuándo fue la última call,
// etapa, segmento, qué pasó, inversión…). Cada sección acepta varias opciones y dice cuánta gente hay en cada una con lo
// demás ya filtrado. Lo elegido queda a la vista arriba de la lista (`Puestos`) y se saca de ahí.
import { useMemo, useState } from 'react';
import { Check, X, Zap } from 'lucide-react';
import { FilterGroup, FilterMenu, FilterOptions } from '../../components/standard';
import { Bandera } from '../agendas_v2/ui/base';
import { Calendario } from './Periodo';
import { LetraSegmento, Nivel } from './Tabla';
import { OBJECIONES, bajaPrimero, conFiltro, dimensionesDe, etapaDe, etapasDe, objecionDe, opcionesDe, pagoDe, paraDe, pasa, resultadoDe } from './modelo';
import { textoDe } from './tramos';

const TODO = { k: 'todo' };
const VISTA = 'vista';
const juntos = (v) => (v.length > 2 ? `${v.slice(0, 2).join(', ')} +${v.length - 2}` : v.join(', '));
const corto = (k, v) => (k === 'segmento' ? v.map((x) => x.replace('Segmento ', '')) : v);
const dimsDe = (lista, mias, casos) => dimensionesDe(lista, casos).filter((d) => !(mias && d.k === 'asignado'));
const AYUDA_OBJECION = { 'Logística': 'La marcó el closer o el equipo', 'Miedo': 'La marcó el closer o el equipo', 'Logística · IA': 'La clasificó la IA leyendo lo que escribió el closer', 'Miedo · IA': 'La clasificó la IA leyendo lo que escribió el closer', 'Sin clasificar': 'Está escrita, pero no dice el motivo' };
const elegidasDe = (vista, k) => vista.filtros?.[k] || [];

/** El ícono de una opción, el mismo que lleva en la tabla. */
function Marca({ k, caso }) {
    if (!caso) return null;
    if (k === 'segmento') return <LetraSegmento caso={caso} />;
    if (k === 'pais') return <Bandera c={caso.pais} />;
    if (k === 'inversion') return caso.inversion_nivel == null ? null : <Nivel caso={caso} solo />;
    const e = k === 'etapa' ? etapaDe(caso.etapa) : k === 'resultado' ? resultadoDe(caso) : k === 'objecion' ? objecionDe(caso) : k === 'pago' ? pagoDe(caso) : k === 'para' ? paraDe(caso) : null;
    return e && <e.Icono size={15} style={{ color: e.color || e.c }} aria-hidden="true" />;
}

function Opciones({ d, lista, casos, vista, setVista }) {
    const elegidas = elegidasDe(vista, d.k), { protocolo } = lista;
    const opciones = useMemo(() => {
        const hay = opcionesDe(casos, vista, d.k);
        // En la lista completa los tipos de objeción se ven todos, y las etapas siempre, también los que no tienen a nadie.
        if (d.k === 'objecion' && lista.completa) return [...OBJECIONES.map((x) => hay.find((o) => o.value === x.label) || { value: x.label, count: 0, caso: { objecion_tipo: x.id } }), ...hay.filter((o) => !OBJECIONES.some((x) => x.label === o.value))];
        if (d.k !== 'etapa') return hay;
        return etapasDe(protocolo, Object.fromEntries(hay.map((o) => [o.caso?.etapa, o.count]))).map((e) => hay.find((o) => o.value === e.label) || { value: e.label, count: 0, caso: { etapa: e.id } });
    }, [casos, vista, d.k, lista, protocolo]);
    const max = Math.max(1, ...opciones.map((o) => o.count));
    const tocar = (v) => setVista(conFiltro(vista, d.k, elegidas.includes(v) ? elegidas.filter((x) => x !== v) : [...elegidas, v]));
    return (
        <div className="pt-ops" role="group" aria-label={d.label}>
            {opciones.map((o, i) => (
                <button key={o.value} type="button" className="pt-op" data-tip={AYUDA_OBJECION[o.value]} aria-pressed={elegidas.includes(o.value)} style={{ '--w': (o.count / max) * 100 + '%', '--d': Math.min(i, 12) * 18 + 'ms' }} onClick={() => tocar(o.value)}>
                    <span className="pt-op-t" aria-hidden="true"><Check size={12} /></span>
                    <Marca k={d.k} caso={o.caso} />
                    <span className="trunc">{o.value}</span>
                    <b className="num">{o.count}</b>
                </button>
            ))}
        </div>
    );
}

/** `casos`: la lista antes de filtrar. `cuantos`: cuántas personas quedan. `onPeriodo` null: la lista no filtra por fecha. */
export default function Filtro({ lista, casos, vista, setVista, periodo, onPeriodo, mias, cuantos, onLimpiar }) {
    const [seccion, setSeccion] = useState('etapa');
    const dims = useMemo(() => dimsDe(lista, mias, casos).concat(dimensionesDe(lista).filter((d) => elegidasDe(vista, d.k).length && !dimsDe(lista, mias, casos).some((x) => x.k === d.k))), [lista, mias, casos, vista]);
    const conPeriodo = onPeriodo && periodo.k !== 'todo';
    const puestos = dims.filter((d) => elegidasDe(vista, d.k).length).length + (conPeriodo ? 1 : 0);
    const abierta = dims.find((d) => d.k === seccion);
    const secciones = [
        ...(onPeriodo ? [{ key: 'periodo', label: 'Última call', value: conPeriodo || lista.dias ? textoDe(periodo, lista.dias) : '' }] : []),
        ...dims.map((d) => { const v = elegidasDe(vista, d.k); return { key: d.k, label: d.label, value: v.length ? juntos(corto(d.k, v)) : '' }; }),
        { key: VISTA, label: 'Orden y grupos', value: vista.grupo ? 'Por ' + dimensionesDe(lista).find((d) => d.k === vista.grupo)?.label.toLowerCase() : '' },
    ];
    return (
        <FilterMenu className="pt-filtro" active={puestos} sections={secciones} section={seccion === 'periodo' && !onPeriodo ? 'etapa' : seccion} onSection={setSeccion} onClear={onLimpiar}
            footer={<><b className="num">{cuantos}</b> {cuantos === 1 ? 'persona' : 'personas'}</>}>
            {seccion === 'periodo' && onPeriodo ? (
                <div className="est-cal pt-cal" key={JSON.stringify(periodo)}><Calendario valor={periodo} onElegir={onPeriodo} dias={lista.dias} /></div>
            ) : seccion === VISTA ? (
                <>
                    <FilterGroup title="Agrupar por">
                        <FilterOptions required value={vista.grupo} onChange={(v) => setVista({ grupo: v })} options={[{ value: '', label: 'Nada' }, ...dims.map((d) => ({ value: d.k, label: d.label }))]} />
                    </FilterGroup>
                    <FilterGroup title="Ordenar por">
                        <FilterOptions required value={vista.orden.k} onChange={(k) => setVista({ orden: { k, asc: !bajaPrimero(k) } })} options={[{ value: 'proxima', label: 'Lo que toca' }, ...lista.columnas.filter(([k]) => k !== 'telefono').map(([k, n]) => ({ value: k, label: n === 'Seg' ? 'Segmento' : n }))]} />
                    </FilterGroup>
                </>
            ) : <Opciones key={(abierta || dims[0]).k} d={abierta || dims[0]} lista={lista} casos={casos} vista={vista} setVista={setVista} />}
        </FilterMenu>
    );
}

/** Lo que está filtrando la lista: «Pendientes» se prende y se apaga; el resto se saca con un toque. */
export function Puestos({ lista, casos, vista, setVista, periodo, onPeriodo, mias, onLimpiar }) {
    const pendientes = useMemo(() => casos.filter((c) => pasa(c, { ...vista, cuales: 'toca' })).length, [casos, vista]);
    const soloToca = vista.cuales === 'toca';
    const chips = [
        ...(onPeriodo && periodo.k !== 'todo' ? [{ k: 'periodo', n: 'Última call', t: textoDe(periodo, lista.dias), sacar: () => onPeriodo(TODO) }] : []),
        ...dimsDe(lista, mias).filter((d) => elegidasDe(vista, d.k).length).map((d) => ({ k: d.k, n: d.label, t: juntos(corto(d.k, elegidasDe(vista, d.k))), sacar: () => setVista(conFiltro(vista, d.k, [])) })),
    ];
    return (
        <div className="pt-puestos" role="group" aria-label="Filtros puestos">
            <button type="button" className="pt-pz pt-pz--toca" aria-pressed={soloToca} data-tip={soloToca ? 'Ver también lo que no toca hoy' : 'Ver solo lo que toca hoy'} onClick={() => setVista({ cuales: soloToca ? 'todas' : 'toca' })}>
                <Zap size={14} aria-hidden="true" />Pendientes<b className="num">{pendientes}</b>
            </button>
            {chips.map((c) => (
                <button key={c.k} type="button" className="pt-pz" aria-label={`Sacar ${c.n}: ${c.t}`} onClick={c.sacar}>
                    <small>{c.n}</small><span className="trunc">{c.t}</span><X size={13} aria-hidden="true" />
                </button>
            ))}
            {chips.length > 1 && <button type="button" className="pt-limpiar" onClick={onLimpiar}>Limpiar</button>}
        </div>
    );
}
