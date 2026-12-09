import { Tarjeta, columnasDeTarjeta } from './TarjetasAnuncios';
import { estadoDe } from './arbolDeFilas';
import { valorDe } from './CeldasTabla';
import { formatear } from './metricas';

/**
 * Rendimiento en tarjetas, como árbol (ADR-W458): una tarjeta por campaña; abierta ocupa todo el ancho y
 * muestra sus conjuntos como tarjetas, y un conjunto abierto lista sus palabras clave en filas cortas.
 * El casillero de cada tarjeta elige para el gráfico todo lo de adentro.
 */

const CIFRAS = [
    { key: 'entrantes', label: 'Leads', formato: 'num' },
    { key: 'gasto', label: 'Gasto', formato: 'money' },
    { key: 'agendas', label: 'Agendas', formato: 'num' },
    { key: 'ventas', label: 'Ventas', formato: 'num' },
];

const Palabras = ({ nodos, elegidas, onElegir, moneda }) => (
    <table className="mk-tarjeta-palabras">
        <thead>
            <tr>
                <th scope="col"><span className="sr-only">Elegir</span></th>
                <th scope="col">Palabra clave</th>
                {CIFRAS.map((c) => <th key={c.key} scope="col" className="mk-num">{c.label}</th>)}
            </tr>
        </thead>
        <tbody>
            {nodos.map((n) => (
                <tr key={n.id} className={elegidas.has(n.clave) ? 'is-on' : ''} onClick={(e) => { if (!e.target.closest('input')) onElegir([n.clave]); }}>
                    <td><input type="checkbox" checked={elegidas.has(n.clave)} onChange={() => onElegir([n.clave])} aria-label={`Ver ${n.fila.nombre} en el gráfico`} /></td>
                    <td className="trunc" title={n.fila.nombre}>{n.fila.nombre}</td>
                    {CIFRAS.map((c) => <td key={c.key} className="mk-num num">{valorDe(n.fila, c, moneda)}</td>)}
                </tr>
            ))}
        </tbody>
    </table>
);

const TarjetasArbol = ({ raices, abierto, onAbrir, elegidas, onElegir, piezas, moneda, refs, totales }) => {
    const cols = columnasDeTarjeta(piezas);
    const rama = (n) => {
        const abierta = abierto(n);
        const sub = n.tipo === 'campana'
            ? `${n.hijos.length} ${n.hijos.length === 1 ? 'conjunto' : 'conjuntos'} · ${formatear(n.claves.length, 'num')} palabras clave`
            : `${formatear(n.claves.length, 'num')} ${n.claves.length === 1 ? 'palabra clave' : 'palabras clave'}`;
        const sel = estadoDe(n.claves, elegidas);
        return (
            <Tarjeta key={n.id} f={n.fila} cols={cols} moneda={moneda} refs={refs?.[n.tipo]} totales={totales} sub={sub}
                accion={abierta ? 'Cerrar' : n.tipo === 'campana' ? 'Ver sus conjuntos' : 'Ver sus palabras clave'}
                abierta={abierta} onTocar={() => onAbrir(n.id)} elegida={sel === 'si'} sel={sel} onElegir={() => onElegir(n.claves)}>
                {abierta && (n.tipo === 'campana'
                    ? <div className="tarjetas mk-tarjetas-hijas">{n.hijos.map(rama)}</div>
                    : <Palabras nodos={n.hijos} elegidas={elegidas} onElegir={onElegir} moneda={moneda} />)}
            </Tarjeta>
        );
    };
    return <div className="tarjetas mk-tarjetas">{raices.map(rama)}</div>;
};

export default TarjetasArbol;
