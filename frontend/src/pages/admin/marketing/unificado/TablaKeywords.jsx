import { Chip } from '../../../../components/standard';
import CajaDeTabla from '../anuncios/CajaDeTabla';
import { formatear } from '../anuncios/metricas';
import { diagnosticoDe, metricasDe, suficiencia, tonoDe, totalDe, veredictoDe } from './juicio';
import '../anuncios/tablaAnuncios.css';

export const COLOR_VEREDICTO = {
    escalar: 'var(--ui-success)', mantener: 'var(--info)', revisar: 'var(--warning, #E0A21E)', cortar: 'var(--ui-danger)', temprano: 'var(--ui-muted)',
};
// Quién descalificó, en el orden del embudo.
export const QUIEN = [
    { key: 'apertura', label: 'El flujo (preguntas de apertura)', corto: 'flujo', color: 'var(--ui-danger)' },
    { key: 'setter', label: 'El setter, a mano', corto: 'setter', color: '#7D63E6' },
    { key: 'formulario', label: 'El formulario de agenda', corto: 'formulario', color: 'var(--warning, #E0A21E)' },
    { key: 'closer', label: 'El closer en la llamada', corto: 'closer', color: 'var(--info)' },
];

export const pct = (v) => (v == null ? '—' : `${Math.round(v)}%`);
const Num = ({ children, tono = null }) => <td className={`mk-num${tono ? ` mku-t-${tono}` : ''}`}>{children}</td>;

const Barrita = ({ desc }) => {
    const total = QUIEN.reduce((s, q) => s + (desc[q.key] || 0), 0);
    if (!total) return <span className="t-cap mut">—</span>;
    return (
        <span className="mku-barrita" data-tip={`Quién descalificó|${QUIEN.map((q) => `${q.corto}: ${desc[q.key] || 0}`).join(' · ')}`}>
            {QUIEN.map((q) => <i key={q.key} style={{ width: `${((desc[q.key] || 0) * 100) / total}%`, background: q.color }} />)}
        </span>
    );
};

/** Una fila de la tabla (o el total, sin veredicto ni tonos por volumen). */
const Fila = ({ r, total = false, refs, minimos, juzgar, cohorte, moneda, elegida, onElegir }) => {
    const m = metricasDe(r, cohorte);
    const ok = total ? { e: true, a: true, v: true } : suficiencia(r, minimos, m);
    const ve = total ? null : veredictoDe(r, refs, minimos, juzgar, cohorte);
    const dx = total ? null : diagnosticoDe(r, refs, minimos);
    const t = (k, conDatos) => tonoDe(refs, k, m[k], conDatos);
    const dinero = (v) => formatear(v, 'money', moneda);
    const madurando = !total && r.dias != null && r.dias < minimos.madurez;
    const props = total ? { className: 'mk-total' } : {
        className: `mku-fila${elegida ? ' mk-fila--elegida' : ''}`, tabIndex: 0, 'aria-selected': elegida,
        onClick: () => onElegir(r.clave), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onElegir(r.clave); } },
    };
    return (
        <tr {...props}>
            <td className="mk-col-nombre">
                {total ? <b>Total Setting</b> : (
                    <span className="mku-kw"><b>{r.nombre}</b>
                        <small>{[r.campana, r.conjunto].filter(Boolean).join(' › ') || 'Sin campaña'}{r.dias != null ? ` · ${r.dias} días` : ''}</small></span>
                )}
            </td>
            <Num>{dinero(r.gasto)}</Num>
            <Num>{formatear(r.entrantes, 'num')}</Num><Num tono={t('ent', ok.e)}>{dinero(m.ent)}</Num>
            <Num>{formatear(r.cualificados, 'num')}</Num><Num tono={t('pcual', ok.e)}>{pct(m.pcual)}</Num>
            <Num tono={t('cual', ok.e)}>{dinero(m.cual)}</Num><td>{total ? null : <Barrita desc={r.desc} />}</td>
            <Num>{formatear(r.agendas, 'num')}</Num><Num tono={t('age', ok.a)}>{dinero(m.age)}</Num><Num tono={t('ab', ok.a)}>{pct(m.ab)}</Num>
            <Num>{formatear(m.ventas, 'num')}</Num><Num tono={t('cac', ok.v)}>{dinero(m.cac)}</Num><Num>{dinero(m.nc)}</Num>
            <td className={`mk-num mku-t-${t('roas', ok.v)}`}>{formatear(m.roas, 'veces')}{madurando && <small className="mku-madura">madurando</small>}</td>
            <td className="mku-veredicto">
                {ve && (
                    <>
                        <Chip color={COLOR_VEREDICTO[ve.v]}>{ve.t}</Chip>
                        <small className="mku-madura">{ve.e}</small>
                        {dx && <span className={`mku-dx mku-dx--${dx.tono}`}>{dx.t}</span>}
                    </>
                )}
            </td>
        </tr>
    );
};

/** Las palabras clave del período con su veredicto. `elegida`: la que tiene el detalle abierto. */
const TablaKeywords = ({ datos, juzgar, cohorte, elegida, onElegir }) => {
    const comun = { refs: datos.referencias, minimos: datos.referencias.minimos, juzgar, cohorte, moneda: datos.moneda };
    return (
        <>
            <div className="mku-cab">
                <h2 className="t-h3">Palabras clave del período</h2>
                <span className="t-cap mut">{datos.filas.length} con gasto o entrantes · clic en una fila: su detalle</span>
            </div>
            <CajaDeTabla>
                <table className="mk-tabla mk-tabla--meta mku-tabla">
                    <thead>
                        <tr className="mku-grupos">
                            <th className="mk-col-nombre" /><th />
                            <th colSpan={2}>Entrantes</th><th colSpan={4}>Cualificados · calidad</th>
                            <th colSpan={3}>Agendas</th><th colSpan={4}>Ventas</th><th />
                        </tr>
                        <tr>
                            <th className="mk-col-nombre">Palabra clave</th><th className="mk-num">Gasto</th>
                            <th className="mk-num">N</th><th className="mk-num">$ c/u</th>
                            <th className="mk-num">N</th><th className="mk-num">% cualif.</th><th className="mk-num">$ c/u</th><th>Quién descalifica</th>
                            <th className="mk-num">N</th><th className="mk-num">$ c/u</th><th className="mk-num">A+B</th>
                            <th className="mk-num">N</th><th className="mk-num">CAC</th><th className="mk-num">New Cash</th><th className="mk-num">ROAS</th>
                            <th>Veredicto</th>
                        </tr>
                    </thead>
                    <tbody>
                        {datos.filas.map((r) => <Fila key={r.clave} r={r} {...comun} elegida={elegida === r.clave} onElegir={onElegir} />)}
                    </tbody>
                    <tfoot><Fila r={totalDe(datos.filas)} total {...comun} /></tfoot>
                </table>
            </CajaDeTabla>
            <div className="mku-leyenda t-cap mut">
                <span><i style={{ background: 'var(--ui-success)' }} />Mejor que la referencia</span>
                <span><i style={{ background: 'var(--warning, #E0A21E)' }} />Hasta 25 % peor</span>
                <span><i style={{ background: 'var(--ui-danger)' }} />Más de 25 % peor</span>
                <span><i style={{ background: 'var(--ui-muted)' }} />Pocos datos o madurando</span>
                <span>Las referencias y los mínimos se cambian en Ajustes.</span>
            </div>
        </>
    );
};

export default TablaKeywords;
