import React from 'react';
import { Panel, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { KPIS } from './calculos';
import { fmtPct } from './KpisAgendas';

// Cada cifra abre la lista que la suma: las agendas de ese closer que cumplen la condición de la columna.
const COLUMNAS = [
    { key: 'agendas', label: 'Agendas' },
    { key: 'asistieron', label: 'Asistieron' },
    { key: 'showUp', label: 'Show up', pct: true, lista: 'asistieron' },
    { key: 'ventas', label: 'Ventas' },
    { key: 'cierre', label: 'Cierre', pct: true, lista: 'ventas' },
    { key: 'senas', label: 'Señas' },
    { key: 'pendientes', label: 'Sin resultado' },
];

/** Las agendas filtradas por closer: volumen y resultados de cada uno. */
const TablaClosers = ({ closers, onVer }) => {
    if (!closers) {
        return <Skeleton label="Cargando los closers…"><SkeletonPanel className="wag-closers" rows={5} rowHeight={40} /></Skeleton>;
    }
    return (
        <Panel className="wag-closers">
            <p className="t-h3">Por closer</p>
            {closers.length === 0 ? <p className="t-sm mut">No hay agendas con este filtro.</p> : (
                <div className="wag-tabla-caja">
                    <table className="wag-tabla">
                        <thead>
                            <tr><th>Closer</th>{COLUMNAS.map((c) => <th key={c.key} className="num">{c.label}</th>)}</tr>
                        </thead>
                        <tbody>
                            {closers.map((fila) => (
                                <tr key={fila.closer}>
                                    <th scope="row">{fila.closer}</th>
                                    {COLUMNAS.map((c) => {
                                        const lista = c.lista || c.key;
                                        const valor = c.pct ? fmtPct(fila[c.key]) : fila[c.key];
                                        return (
                                            <td key={c.key} className="num">
                                                {fila[lista] ? (
                                                    <button type="button" className="wag-cifra"
                                                        onClick={() => onVer(fila.filas.filter(KPIS[lista].de), `${KPIS[lista].titulo} · ${fila.closer}`)}>
                                                        {valor}
                                                    </button>
                                                ) : <span className="mut">{c.pct ? valor : 0}</span>}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Panel>
    );
};

export default TablaClosers;
