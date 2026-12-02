import React from 'react';
import { Panel, Segmented, Skeleton, SkeletonChart } from '../../../../components/standard';
import { OTROS } from './calculos';
import { COLORES } from './defAgendas';

// Colores de los grupos sin color propio, en orden; «Otros» va siempre en gris.
const PALETA = ['var(--brand-secondary)', 'var(--info)', 'var(--success)', 'var(--warning)', 'var(--brand-primary)',
    'var(--error)', 'var(--brand-navy)'];
const GRIS = 'var(--idle, #8a8fa3)';

const corta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Cuántas agendas cayeron cada día (con la fecha elegida en la barra), apiladas por closer, fuente, embudo, país o
 * resultado. Cada columna abre la lista de ese día (`onDia(dia, filas)`).
 */
const AgendasPorDia = ({ dias, base, color, onColor, onDia }) => {
    if (!dias) {
        return (
            <Skeleton label="Cargando las agendas por día…">
                <Panel><SkeletonChart variant="bars" height={220} /></Panel>
            </Skeleton>
        );
    }
    const tonoDe = new Map(dias.grupos.map((g, i) => [g.key, g.key === OTROS ? GRIS : g.tono || PALETA[i % PALETA.length]]));
    const tope = Math.max(1, ...dias.dias.map((d) => d.total));
    return (
        <Panel className="wag-dias">
            <div className="wag-cab">
                <p className="t-h3">Agendas por día <small className="mut">· fecha de {base.label.toLowerCase()}</small></p>
                <Segmented label="Color por" size="sm" value={color.value} onChange={onColor}
                    options={COLORES.map((c) => ({ value: c.value, label: c.label }))} />
            </div>
            {dias.dias.length === 0 ? (
                <p className="t-sm mut">No hay agendas con este filtro.</p>
            ) : (
                <div className="wag-grafico" role="list" aria-label="Agendas por día">
                    {dias.dias.map((d) => (
                        <button key={d.dia} type="button" role="listitem" className="wag-col" disabled={!d.total}
                            onClick={() => onDia(d)}
                            data-tip={`${corta(d.dia)} · ${plural(d.total, 'agenda', 'agendas')}|${
                                dias.grupos.filter((g) => d.grupos[g.key]).map((g) => `${g.key}: ${d.grupos[g.key]}`).join(' · ') || 'Sin agendas'}`}>
                            <span className="wag-n num">{d.total || ''}</span>
                            <span className="wag-pila" style={{ height: `${(d.total / tope) * 100}%` }}>
                                {dias.grupos.filter((g) => d.grupos[g.key]).map((g) => (
                                    <i key={g.key} style={{ flexGrow: d.grupos[g.key], background: tonoDe.get(g.key) }} />
                                ))}
                            </span>
                            <span className="wag-dia">{corta(d.dia)}</span>
                        </button>
                    ))}
                </div>
            )}
            <ul className="wag-leyenda">
                {dias.grupos.map((g) => (
                    <li key={g.key}><i style={{ background: tonoDe.get(g.key) }} />{g.key} <span className="num mut">{g.n}</span></li>
                ))}
                {dias.sinFecha > 0 && <li className="mut">{plural(dias.sinFecha, 'agenda sin esa fecha', 'agendas sin esa fecha')}</li>}
            </ul>
        </Panel>
    );
};

export default AgendasPorDia;
