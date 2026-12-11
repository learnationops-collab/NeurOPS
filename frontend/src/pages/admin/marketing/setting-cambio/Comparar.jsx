import { useMemo, useState } from 'react';
import { Select } from '../../../../components/standard';
import { PanelCab, fmt } from '../../../comercial/components/Shared';
import { nombreDia } from '../../../comercial/components/variabilidad/estadisticos';
import { diaConSemana, diaCorto } from '../../../comercial/components/variabilidad/formato';
import { DIM, DIMS, cambio, serieDe, sumar, totalDe } from './cuentas';
import { diaBajo, tendencia, xDe } from './Lupa';

const PALETA = ['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6', 'warning', 'info'];
const ESCALAS = [{ value: 'misma', label: 'Misma escala' }, { value: 'propia', label: 'Escala propia' }];
const POR_DEFECTO = 4;
const MAXIMO = 8;

/** Una fila: el nombre y la cifra a la izquierda, su curva a la derecha; el día bajo el mouse es el mismo en todas. */
const Fila = ({ f, j, m, n, pasados, tope, h, setH, conRef, valor, ChipCambio, NOMBRE_SUMA, dias }) => {
    const color = `var(--${PALETA[j % PALETA.length]})`;
    const x = (i) => xDe(i, n, 'curva') * 100;
    const y = (v) => 100 - ((v || 0) / (tope || 1)) * 88 - 6;
    const pts = f.vals.slice(0, pasados).map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`);
    const refPts = conRef && f.refVals ? f.refVals.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`) : null;
    const area = pts.length ? `M${x(0)},100 L${pts.join(' L')} L${x(pts.length - 1)},100 Z` : '';
    const enDia = h !== null && h < pasados;
    const t = enDia ? tendencia(f.vals.slice(0, pasados), h, m.unidad === '%') : null;
    const mover = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setH(diaBajo((e.clientX - r.left) / r.width, n, 'curva'));
    };
    return (
        <div className="mkc-cmp-fila" style={{ '--c': color, '--i': j }}>
            <div className="mkc-cmp-lado">
                <span className="mkc-cmp-nom" title={f.sub ? `${f.nombre} · ${f.sub}` : f.nombre}>
                    <i style={{ background: color }} />{f.nombre}
                </span>
                <span className="mkc-cmp-cifra num">
                    <b>{valor(m, enDia ? f.vals[h] : f.total)}</b>
                    {!enDia && conRef && <ChipCambio c={f.c} />}
                    {enDia && t && (
                        <span className={`mkc-tend${t.sube ? ' mkc-tend--sube' : t.baja ? ' mkc-tend--baja' : ''}`}
                            data-bueno={t.sube ? m.mejor !== 'bajo' : t.baja ? m.mejor === 'bajo' : undefined}>
                            {t.sube ? '↗' : t.baja ? '↘' : '→'}
                        </span>
                    )}
                </span>
                <small className="mut40 num">
                    {enDia ? diaConSemana(dias[h], nombreDia(dias[h]))
                        : m.de ? `${fmt.num(Math.round(f.volumen))} ${NOMBRE_SUMA[m.de[1]]}` : 'en el período'}
                </small>
            </div>
            <div className="mkc-cmp-lienzo" onMouseMove={mover} onMouseLeave={() => setH(null)}>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                        <linearGradient id={`mkc-cmp-${j}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={color} stopOpacity=".38" />
                            <stop offset="100%" stopColor={color} stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <line className="curva-grilla" x1="0" x2="100" y1="94" y2="94" />
                    {refPts && <polyline className="mkc-cmp-ref" points={refPts.join(' ')} />}
                    {area && <path className="mkc-cmp-area" d={area} fill={`url(#mkc-cmp-${j})`} />}
                    {pts.length > 0 && <polyline className="mkc-cmp-linea" points={pts.join(' ')} stroke={color} />}
                </svg>
                {h !== null && (
                    <>
                        <i className="mkc-cmp-guia" style={{ left: `${x(h)}%` }} />
                        {enDia && <i className="mkc-cmp-punto" style={{ left: `${x(h)}%`, top: `${y(f.vals[h])}%`, background: color }} />}
                    </>
                )}
            </div>
        </div>
    );
};

/**
 * Comparar (Mario, 11/12/2026): varias palabras, campañas, conjuntos, creativos o funnels, una debajo de la otra, con
 * la cifra elegida día por día. Pasar el mouse por una mueve el día en todas: se ve quién subió y quién bajó ese día.
 * Respeta los filtros de arriba.
 */
const Comparar = ({ m, unidades, idx, n, cuantas, pasados, dias, refKey, refNombre, conRef, dim, escala, poner, valor, ChipCambio, NOMBRE_SUMA }) => {
    const [elegidos, setElegidos] = useState({});
    const [h, setH] = useState(null);

    const grupos = useMemo(() => {
        const d = DIM[dim];
        const mapa = new Map();
        unidades.forEach((u) => {
            const k = d.de(u);
            if (!mapa.has(k)) mapa.set(k, []);
            mapa.get(k).push(u);
        });
        return [...mapa.entries()].map(([k, us]) => {
            const s = sumar(us, 'actual', n, cuantas);
            const r = refKey ? sumar(us, refKey, n, cuantas) : null;
            const total = totalDe(m, s, idx, pasados);
            const antes = r ? totalDe(m, r, idx, pasados) : null;
            const volumen = m.de ? s[idx[m.de[1]]].slice(0, pasados).reduce((a, b) => a + b, 0) : total || 0;
            return {
                key: k, nombre: d.nombre(k), sub: d.sub ? d.sub(k) : null, vals: serieDe(m, s, idx), refVals: r ? serieDe(m, r, idx) : null,
                total, c: cambio(m, total, antes), volumen,
            };
        }).filter((g) => g.volumen > 0).sort((a, b) => b.volumen - a.volumen);
    }, [unidades, dim, m, idx, n, cuantas, pasados, refKey]);

    const validos = (elegidos[dim] || []).filter((k) => grupos.some((g) => g.key === k));
    const sel = validos.length ? validos : grupos.slice(0, POR_DEFECTO).map((g) => g.key);
    const filas = sel.map((k) => grupos.find((g) => g.key === k)).filter(Boolean);
    const topeDe = (f) => Math.max(...f.vals.slice(0, pasados), ...(conRef && f.refVals ? f.refVals : []), 0);
    const comun = Math.max(...filas.map(topeDe), 0);

    return (
        <section className="panel caja mkc-comparar">
            <PanelCab titulo="Comparar"
                tip="Cada uno con su curva, uno debajo del otro, con los filtros de arriba. Pasá el mouse: el día se mueve en todos y cada uno dice su cifra y si venía subiendo o bajando. Con «Comparar» en Capas, la línea punteada es la referencia. Misma escala: se comparan las alturas; propia: se ve la forma de cada uno.">
                <span className="mkc-controles">
                    <span className="t-rotulo">Por</span>
                    <Select size="sm" label="Comparar por" value={dim}
                        options={DIMS.map((d) => ({ value: d.key, label: d.label }))} onChange={(v) => poner({ comparar: v })} />
                    <Select size="sm" multiple label="Qué comparar" className="mkc-cmp-sel" value={sel}
                        options={grupos.map((g) => ({ value: g.key, label: g.sub ? `${g.nombre} · ${g.sub}` : g.nombre, meta: valor(m, g.total) }))}
                        onChange={(v) => setElegidos((e) => ({ ...e, [dim]: v.slice(0, MAXIMO) }))} />
                    <Select size="sm" label="Escala" value={escala} options={ESCALAS} onChange={(v) => poner({ escala: v })} />
                </span>
            </PanelCab>
            {!filas.length ? <p className="t-cap mut40 mkc-vacio">Nada para comparar con este filtro.</p> : (
                <div className="mkc-cmp">
                    {filas.map((f, j) => (
                        <Fila key={f.key} f={f} j={grupos.indexOf(f)} m={m} n={n} pasados={pasados} h={h} setH={setH}
                            tope={escala === 'propia' ? topeDe(f) : comun} conRef={conRef} valor={valor} ChipCambio={ChipCambio}
                            NOMBRE_SUMA={NOMBRE_SUMA} dias={dias} />
                    ))}
                    <div className="mkc-cmp-fila mkc-cmp-eje" aria-hidden="true">
                        <span />
                        <div className="mkc-cmp-dias">
                            {dias.map((d, i) => (i % 3 === 0 || i === n - 1) && (
                                <span key={d} style={{ left: `${xDe(i, n, 'curva') * 100}%` }} className={h === i ? 'mkc-cmp-hoy' : undefined}>{diaCorto(d)}</span>
                            ))}
                            {h !== null && h % 3 !== 0 && h !== n - 1 && (
                                <span style={{ left: `${xDe(h, n, 'curva') * 100}%` }} className="mkc-cmp-hoy">{diaCorto(dias[h])}</span>
                            )}
                        </div>
                    </div>
                    {conRef && <span className="t-cap mut40 mkc-cmp-ley"><i />{refNombre}</span>}
                </div>
            )}
        </section>
    );
};

export default Comparar;
