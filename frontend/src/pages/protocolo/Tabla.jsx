// La lista del protocolo: una tabla con filas tildables, encabezados que ordenan y grupos. En el teléfono cada fila se
// compacta (nombre, etapa, dato clave y el paso que toca); el resto se ve al abrir a la persona.
import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageCircle } from 'lucide-react';
import { Button } from '../../components/standard';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';
import Acciones from './Acciones';
import { COLUMNAS, atrasado, detalleDeEtapa, dinero, etapaDe, fechaCorta, linkWhatsApp } from './modelo';

const TANDA = 80;

function Tilde({ checked, mixto = false, onChange, label }) {
    return (
        <input type="checkbox" className="pt-tilde" aria-label={label} checked={checked} ref={(el) => { if (el) el.indeterminate = mixto; }}
            onClick={(e) => e.stopPropagation()} onChange={(e) => onChange(e.target.checked)} />
    );
}

export function ChipEtapa({ caso, tope }) {
    const e = etapaDe(caso.etapa), detalle = detalleDeEtapa(caso, tope);
    return (
        <span className={'pt-etapa' + (atrasado(caso) ? ' pt-etapa--tarde' : '')} style={{ '--c': e.color }}>
            <span className="pt-etapa-n"><e.Icono size={13} aria-hidden="true" />{e.label}</span>
            {detalle && <small className="num">{detalle}</small>}
        </span>
    );
}

/** Cuánto dijo que puede invertir, en cuatro escalones. */
function Nivel({ caso }) {
    if (caso.inversion_nivel == null) return <span className="pt-sin">–</span>;
    return (
        <span className="pt-nivel" data-tip={caso.inversion}>
            <span className="pt-nivel-b" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= caso.inversion_nivel ? 'on' : undefined} />)}</span>
            <span>{caso.inversion}</span>
        </span>
    );
}

const CELDAS = {
    telefono: (c) => {
        const wa = linkWhatsApp(c.telefono);
        if (!c.telefono) return <span className="pt-sin">–</span>;
        return wa
            ? <a className="pt-tel num" href={wa} target="_blank" rel="noreferrer" data-tip="Abrir WhatsApp" onClick={(e) => e.stopPropagation()}><MessageCircle size={13} aria-hidden="true" />{c.telefono}</a>
            : <span className="num">{c.telefono}</span>;
    },
    inversion: (c) => <Nivel caso={c} />,
    formacion: (c) => c.formacion || <span className="pt-sin">–</span>,
    etapa: (c, tope) => <ChipEtapa caso={c} tope={tope} />,
    fecha: (c) => (c.fecha ? <span className="pt-dos"><span className="num">{fechaCorta(c.fecha)}</span>{c.resultado?.label && <small>{c.resultado.label}</small>}</span> : <span className="pt-sin">–</span>),
    closer: (c) => (c.closer ? c.closer.split(' ')[0] : <span className="pt-sin">–</span>),
    vencido: (c) => <b className="num pt-monto">{dinero(c.vencido)}</b>,
    atraso: (c) => <span className="num">{c.dias_atraso != null ? `${c.dias_atraso}\u00a0d` : '–'}</span>,
    programa: (c) => c.programa || <span className="pt-sin">–</span>,
};

export default function Tabla({ protocolo, grupos, orden, onOrden, elegidos, onElegir, abierto, onAbrir, onPaso, tope, ocupado }) {
    const columnas = COLUMNAS[protocolo];
    const [cuantas, setCuantas] = useState(TANDA);
    const total = grupos.reduce((n, g) => n + g.filas.length, 0);
    const visibles = grupos.flatMap((g) => g.filas);
    const todas = visibles.length > 0 && visibles.every((c) => elegidos.has(c.id));
    const algunas = visibles.some((c) => elegidos.has(c.id));
    // Se dibujan hasta `cuantas` filas en total, repartidas entre los grupos en orden.
    const tramos = grupos.reduce((l, g) => { const ya = l.reduce((n, t) => n + t.filas.length, 0); return ya < cuantas ? [...l, { g, filas: g.filas.slice(0, cuantas - ya) }] : l; }, []);

    return (
        <div className="pt-caja">
            <table className="pt-tabla">
                <thead>
                    <tr>
                        <th scope="col" className="pt-c-tilde"><Tilde checked={todas} mixto={algunas && !todas} label="Elegir todas" onChange={(v) => onElegir(visibles, v)} /></th>
                        {columnas.map(([k, n]) => (
                            <th key={k} scope="col" data-c={k} aria-sort={orden.k === k ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
                                <button type="button" onClick={() => onOrden(k)}>{n}{orden.k === k && (orden.asc ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />)}</button>
                            </th>
                        ))}
                        <th scope="col" className="pt-c-acc"><span className="pt-vh">Paso</span></th>
                    </tr>
                </thead>
                {tramos.map(({ g, filas }) => {
                    const delGrupo = g.filas.every((c) => elegidos.has(c.id)), parte = g.filas.some((c) => elegidos.has(c.id));
                    return (
                        <tbody key={g.nombre ?? 'todas'}>
                            {g.nombre != null && (
                                <tr className="pt-grupo">
                                    <td className="pt-c-tilde"><Tilde checked={delGrupo} mixto={parte && !delGrupo} label={`Elegir ${g.nombre}`} onChange={(v) => onElegir(g.filas, v)} /></td>
                                    <th scope="colgroup" colSpan={columnas.length + 1}>
                                        <span>{g.nombre}</span><em className="num">{g.filas.length}</em>
                                        {protocolo === 'cuotas' && <em className="num pt-grupo-suma">{dinero(g.filas.reduce((s, c) => s + (c.vencido || 0), 0))}</em>}
                                    </th>
                                </tr>
                            )}
                            {filas.map((c, i) => (
                                <tr key={c.id} className={'pt-fila' + (abierto === c.id ? ' pt-fila--abierta' : '') + (elegidos.has(c.id) ? ' pt-fila--elegida' : '')}
                                    style={{ '--d': Math.min(i, 12) * 18 + 'ms' }} onClick={() => onAbrir(c.id)}>
                                    <td className="pt-c-tilde"><Tilde checked={elegidos.has(c.id)} label={`Elegir a ${c.nombre}`} onChange={(v) => onElegir([c], v)} /></td>
                                    <th scope="row" data-c="nombre">
                                        <button type="button" className="pt-nombre" onClick={(e) => { e.stopPropagation(); onAbrir(c.id); }}>
                                            <Bandera c={c.pais} titulo={c.pais_nombre} /><span className="trunc">{c.nombre || 'Sin nombre'}</span>
                                        </button>
                                    </th>
                                    {columnas.slice(1).map(([k]) => <td key={k} data-c={k}>{CELDAS[k](c, tope)}</td>)}
                                    <td className="pt-c-acc"><Acciones caso={c} protocolo={protocolo} onPaso={(clave) => onPaso([c], clave)} ocupado={ocupado} /></td>
                                </tr>
                            ))}
                        </tbody>
                    );
                })}
            </table>
            {total > cuantas && <div className="pt-mas"><Button onClick={() => setCuantas((n) => n + TANDA * 2)}>Ver más · quedan {total - cuantas}</Button></div>}
        </div>
    );
}
