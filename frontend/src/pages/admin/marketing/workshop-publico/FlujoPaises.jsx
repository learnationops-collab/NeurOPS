import { useEffect, useRef, useState } from 'react';
import { BANDERA, colorRoas, div, num, roas, usd, veces } from '../setting-analizar/cuentas';
import { SIN, pctDe, suma } from './datos';
import { useEntrada } from './useEntrada';

const PASOS = [
    { k: 'gasto', rot: 'Gasto', f: usd, meta: true },
    { k: 'leads', rot: 'Leads', f: num, meta: true },
    { k: 'agendas', rot: 'Agendas', f: num },
    { k: 'presentes', rot: 'Show up', f: num },
    { k: 'ventas', rot: 'Ventas', f: num },
    { k: 'cash', rot: 'Cash', f: usd },
];
// El orden alterna tonos para que dos países vecinos no se confundan (validado con el script de dataviz, en claro y oscuro).
const COLORES = ['var(--cat-2)', 'var(--cat-1)', 'var(--cat-6)', 'var(--cat-4)', 'var(--cat-3)', 'var(--cat-5)'];
const GRIS = 'var(--text-muted)';
const AIRE = 3;

/** Los seis países con más movimiento, con su color; el resto junto, en gris. Todos están en la tabla. */
const conColor = (filas) => {
    const paises = filas.filter((f) => f.key !== SIN && f.key !== 'otros');
    const resto = [...paises.slice(COLORES.length), ...filas.filter((f) => f.key === SIN || f.key === 'otros')];
    const lista = paises.slice(0, COLORES.length).map((f, i) => ({ ...f, color: COLORES[i] }));
    if (resto.length) lista.push({ key: 'resto', label: 'Otros y sin país', color: GRIS, ...Object.fromEntries([...PASOS.map((p) => p.k), 'new_cash'].map((k) => [k, suma(resto, k)])) });
    return lista;
};

/** Dónde empieza y termina cada país en cada paso, apilados siempre en el mismo orden: las cintas no se cruzan. */
const tramos = (paises, pasos, largo) => pasos.map((p) => {
    const total = suma(paises, p.k);
    const util = largo - AIRE * (paises.length - 1);
    let desde = 0;
    return paises.map((f) => {
        const alto = total ? (util * (f[p.k] || 0)) / total : 0;
        const t = [desde, desde + alto];
        desde += alto + AIRE;
        return t;
    });
});

/** El ancho de la caja, para dibujar en píxeles y que nada se deforme. */
const useAncho = () => {
    const ref = useRef(null);
    const [ancho, setAncho] = useState(0);
    useEffect(() => {
        if (!ref.current) return undefined;
        const ojo = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)));
        ojo.observe(ref.current);
        return () => ojo.disconnect();
    }, []);
    return [ref, ancho];
};

/**
 * El flujo por país: cada paso reparte el 100% entre los países, y la cinta de cada uno se ensancha o se angosta según su parte. Se
 * ve quién pide la plata y quién la trae. Los puntos corren hasta el último paso al que ese país llegó. En el teléfono baja en vez
 * de ir a la derecha. Elegir un país lo deja solo y muestra sus cifras, que abren su lista.
 */
const FlujoPaises = ({ filas, conMeta, ver }) => {
    const [caja, ancho] = useAncho();
    const [elegido, setElegido] = useState(null);
    const [sobre, setSobre] = useState(null);
    const vertical = ancho > 0 && ancho < 620;
    const entrada = useEntrada(`${ancho > 0}-${conMeta}-${vertical}`);
    const paises = conColor(filas);
    const pasos = PASOS.filter((p) => conMeta || !p.meta);
    const activo = sobre || elegido;
    const uno = paises.find((p) => p.key === activo);

    const bloque = vertical ? 30 : Math.min(92, ancho * 0.085);
    const alto = vertical ? pasos.length * 62 - 32 : 300;
    const largo = vertical ? ancho : alto;
    const avance = vertical ? 62 : (ancho - bloque) / Math.max(pasos.length - 1, 1);
    const pos = tramos(paises, pasos, Math.max(largo, 0));
    const p = (a, b) => (vertical ? `${b},${a}` : `${a},${b}`);

    const cinta = (i, j) => {
        const [x0, x1] = [j * avance + bloque, (j + 1) * avance];
        const m = (x0 + x1) / 2;
        const [[a0, a1], [b0, b1]] = [pos[j][i], pos[j + 1][i]];
        return `M${p(x0, a0)} C${p(m, a0)} ${p(m, b0)} ${p(x1, b0)} L${p(x1, b1)} C${p(m, b1)} ${p(m, a1)} ${p(x0, a1)} Z`;
    };
    const centro = (i) => {
        const hasta = pasos.findIndex((x) => !paises[i][x.k]);
        const n = hasta < 0 ? pasos.length : hasta;
        const medio = (j) => (pos[j][i][0] + pos[j][i][1]) / 2;
        let d = n > 1 ? `M${p(0, medio(0))}` : '';
        for (let j = 0; j < n - 1; j += 1) {
            const [x0, x1] = [j * avance + bloque, (j + 1) * avance];
            d += ` L${p(x0, medio(j))} C${p((x0 + x1) / 2, medio(j))} ${p((x0 + x1) / 2, medio(j + 1))} ${p(x1, medio(j + 1))}`;
        }
        return d;
    };
    const elegir = (k) => setElegido((x) => (x === k ? null : k));

    return (
        <div className={`wf${vertical ? ' wf--baja' : ''}`} ref={entrada}>
            <div className="wf-paises" role="group" aria-label="Elegir un país">
                {paises.map((f) => {
                    const r = conMeta && f.gasto && f.agendas ? roas(f.new_cash, f.gasto) : null;
                    return (
                        <button key={f.key} type="button" className="wf-pais" aria-pressed={elegido === f.key} style={{ '--c': f.color }}
                            onClick={() => elegir(f.key)} onMouseEnter={() => setSobre(f.key)} onMouseLeave={() => setSobre(null)}
                            title={r == null ? undefined : `ROAS ${veces(r)} · ${usd(div(f.gasto, f.agendas))} por agenda`}>
                            <i aria-hidden="true" />{f.key !== 'resto' && <em aria-hidden="true">{BANDERA[f.key] || '🏳️'}</em>}{f.label}
                            {r != null && <b style={{ color: colorRoas(r) }}>{veces(r)}</b>}
                        </button>
                    );
                })}
            </div>
            <div className="wf-pasos" style={{ '--b': `${bloque}px` }}>
                {pasos.map((x) => {
                    const total = suma(paises, x.k);
                    const n = uno ? uno[x.k] || 0 : total;
                    const abre = n > 0 && !x.meta && uno?.key !== 'resto';
                    const cuerpo = <><span>{x.rot}</span><b>{x.f(n)}</b><small>{uno ? pctDe(n, total) : ' '}</small></>;
                    return abre ? (
                        <button key={x.k} type="button" className="wf-paso" title="Ver la lista"
                            onClick={() => ver(x.k, uno ? { corte: 'pais', valor: uno.key, titulo: `${x.rot} · ${uno.label}` } : { titulo: `${x.rot} de Workshop` })}>{cuerpo}</button>
                    ) : <span key={x.k} className="wf-paso">{cuerpo}</span>;
                })}
            </div>
            <div className="wf-lienzo" ref={caja} style={{ height: alto }}>
                {ancho > 0 && (
                    <svg width={ancho} height={alto} role="img" data-m={vertical ? 'baja' : 'flujo'}
                        aria-label={`Parte de cada país en ${pasos.map((x) => x.rot.toLowerCase()).join(', ')}. Las cifras están en la vista Tabla.`}>
                        {paises.map((f, i) => (
                            <g key={f.key} className={`wf-cinta${activo ? activo === f.key ? ' wf-on' : ' wf-off' : ''}`} style={{ '--c': f.color }}
                                onClick={() => elegir(f.key)} onMouseEnter={() => setSobre(f.key)} onMouseLeave={() => setSobre(null)}>
                                <title>{`${f.label}\n${pasos.map((x) => `${x.rot}: ${x.f(f[x.k] || 0)} (${pctDe(f[x.k] || 0, suma(paises, x.k))})`).join('\n')}`}</title>
                                {pasos.slice(1).map((x, j) => <path key={x.k} className="wf-tela" d={cinta(i, j)} />)}
                                {f.color !== GRIS && <path className="wf-corre" d={centro(i)} style={{ '--i': i }} />}
                                {pasos.map((x, j) => {
                                    const [a, b] = pos[j][i];
                                    if (b - a <= 0) return null;
                                    const [x0, y0, w, h] = vertical ? [a, j * avance, b - a, bloque] : [j * avance, a, bloque, b - a];
                                    const entra = vertical ? w >= 34 : h >= 17;
                                    return (
                                        <g key={x.k}>
                                            <rect x={x0} y={y0} width={w} height={h} rx={Math.min(6, w / 2, h / 2)} className="wf-bloque" />
                                            {entra && <text x={x0 + w / 2} y={y0 + h / 2} className="wf-pct">
                                                {!vertical && f.key !== 'resto' && h >= 26 ? `${BANDERA[f.key] || ''} ` : ''}{pctDe(f[x.k], suma(paises, x.k))}</text>}
                                        </g>
                                    );
                                })}
                            </g>
                        ))}
                    </svg>
                )}
            </div>
        </div>
    );
};

export default FlujoPaises;
