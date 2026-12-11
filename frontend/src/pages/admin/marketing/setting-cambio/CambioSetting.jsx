import React, { useCallback, useMemo, useState } from 'react';
import api from '../../../../services/api';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { Button, Select, Skeleton, SkeletonChart } from '../../../../components/standard';
import { FalloCarga, Humo, PanelCab, fmt, useMontado } from '../../../comercial/components/Shared';
import Acumulado from '../../../comercial/components/variabilidad/Acumulado';
import { VISTAS_GRAFICO, colorDePersona } from '../../../comercial/components/variabilidad/Graficos';
import { diaConSemana } from '../../../comercial/components/variabilidad/formato';
import {
    acumulado, atipicos, banda, diasPasados, mediaMovil, nombreDia, ritmo,
} from '../../../comercial/components/variabilidad/estadisticos';
import '../../../comercial/components/variabilidad/variabilidad.css';
import { DIM, DIMS, aportes, cambio, pasa, reparto, serieDe, sumar, totalDe } from './cuentas';
import Lupa, { DetalleDia } from './Lupa';
import Comparar from './Comparar';
import './cambio.css';

const pedirCambio = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/setting/cambio', { params: { desde, hasta }, ...config }).then((r) => r.data);

/**
 * Marketing › Setting › Change (ADR-W502, ADR-W520): una cifra de Setting por vez, en grande, día por día.
 *
 * Arriba, tres desplegables: la **cifra**, la **vista** (barras, curva o mapa) y las **capas** (comparar, picos y
 * caídas, tendencia, reparto). Debajo, los filtros: funnel, campaña, conjunto, creativo y palabra clave, cada uno con
 * la cifra de cada opción al lado. Al pie, el aporte de cada grupo al cambio contra el período anterior, para ver qué
 * movió la cifra; tocar un grupo lo filtra. Las cuentas viven en `cuentas.js`; el backend manda las sumas por día de
 * cada palabra y anuncio (`setting_cambio_service.vista`). Sigue al Filtro de la página.
 */

const VISTAS = [
    { value: 'barras', label: 'Barras' },
    { value: 'curva', label: 'Curva' },
    { value: 'mapa', label: 'Mapa' },
];
const CAPAS = [
    { value: 'comparar', label: 'Comparar', meta: 'período anterior' },
    { value: 'atipicos', label: 'Picos y caídas', meta: 'fuera de lo normal' },
    { value: 'tendencia', label: 'Tendencia', meta: 'media móvil y ritmo' },
    { value: 'reparto', label: 'Reparto', meta: 'por lo que abre abajo' },
];
const ORDENES = [
    { value: 'aporte', label: 'Más aporte al cambio' },
    { value: 'ahora', label: 'Mayor valor' },
    { value: 'volumen', label: 'Más volumen' },
];
const NOMBRE_SUMA = {
    gasto: 'de gasto', meta: 'resultados', entrantes: 'entrantes', cualificados: 'cualificados',
    agendas: 'agendas', ventas: 'ventas', cash: 'de cash',
};
const GLIFO = { pico: '▲', caida: '▼', cero: '○' };
const CLAVE = 'neurops.mk-cambio';
const INICIAL = { cifra: 'pct_cualif', vista: 'barras', capas: ['comparar'], referencia: 'previo', abrir: 'campana', orden: 'aporte', comparar: 'palabra', escala: 'misma' };
const MAX_FILAS = 8;

const leer = () => {
    try {
        const g = JSON.parse(window.localStorage.getItem(CLAVE) || 'null');
        return g && typeof g === 'object' ? { ...INICIAL, ...g } : INICIAL;
    } catch {
        return INICIAL;
    }
};

/** Las elecciones de la pantalla; se recuerdan en este navegador (los filtros no: cada visita arranca limpia). */
const useElecciones = () => {
    const [estado, setEstado] = useState(leer);
    const poner = useCallback((cambio_) => setEstado(actual => {
        const nuevo = { ...actual, ...cambio_ };
        try {
            window.localStorage.setItem(CLAVE, JSON.stringify(nuevo));
        } catch {
            // Recordar es una comodidad.
        }
        return nuevo;
    }), []);
    return [estado, poner];
};

/** El valor con su unidad. Los costos chicos llevan centavos: «$1» no dice nada de un lead de $1,18. */
const valor = (m, v) => {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    if (m.unidad === '$') return Math.abs(v) < 100 && m.tipo === 'tasa' ? `$${v.toFixed(2)}` : fmt.money(v);
    if (m.unidad === '%') return `${Number(v).toFixed(1)}%`;
    if (m.unidad === 'x') return `${Number(v).toFixed(2)}x`;
    return fmt.num(Math.round(v));
};

/** El aporte con signo, en la unidad de la cifra («pts» en un %). */
const conSigno = (m, v) => {
    if (v === null || v === undefined) return '—';
    const signo = v > 0.0049 ? '+' : v < -0.0049 ? '−' : '';
    if (m.unidad === '%') return `${signo}${Math.abs(v).toFixed(1)} pts`;
    return `${signo}${valor(m, Math.abs(v))}`;
};

const ChipCambio = ({ c }) => {
    if (!c) return null;
    return (
        <span className="delta delta--g" style={{ '--c': `var(--${c.bueno ? 'success' : 'error'})` }}>
            {c.sube ? '▲' : '▼'} {Math.abs(c.valor)}{c.modo === 'pts' ? ' pts' : '%'}
        </span>
    );
};

/** «▲ 5.2 pts vs el día anterior», en verde si mejoró. */
const deltaDia = (m, v, otro, contra) => {
    const c = cambio(m, v, otro);
    if (!c) return <span className="mkc-globo-linea mut40">vs {contra}</span>;
    if (c.valor === 0) return <span className="mkc-globo-linea mut40">= igual que {contra}</span>;
    return (
        <span className="mkc-globo-linea">
            <b style={{ color: `var(--${c.bueno ? 'success' : 'error'})` }}>{c.sube ? '▲' : '▼'} {Math.abs(c.valor)}{c.modo === 'pts' ? ' pts' : '%'}</b>
            <span className="mut40"> vs {contra}</span>
        </span>
    );
};

const Punto = ({ tono }) => <i className="mkc-punto" style={{ background: `var(--${tono})` }} />;

/** «Período anterior» solo si el comparado termina el día antes de empezar el actual. */
const nombreRef = (clave, datos) => {
    if (clave === 'semana') return 'Semana anterior';
    const r = datos?.referencias?.previo;
    const inicio = datos?.dias?.[0];
    if (r && inicio) {
        const antes = new Date(`${inicio}T12:00:00`);
        antes.setDate(antes.getDate() - 1);
        if (r.end === antes.toISOString().slice(0, 10)) return 'Período anterior';
    }
    return 'Período comparado';
};

/** El gráfico grande. Se vuelve a montar al cambiar de cifra o de vista, así las barras crecen otra vez. */
const Lienzo = ({ Vista, ...props }) => {
    const montado = useMontado();
    return (
        <div className="mkc-lienzo">
            <Vista {...props} montado={montado} irDia={null} />
        </div>
    );
};

const Esqueleto = () => (
    <Skeleton label="Cargando la cifra…">
        <SkeletonChart className="panel caja" height={420} bars={14} step={0} />
    </Skeleton>
);

/** El aporte de cada grupo, con una barra que sale del centro: a la derecha suma, a la izquierda resta. */
const Aportes = ({ m, filas, orden, dim, filtrados, onElegir, hayRef, refNombre }) => {
    const montado = useMontado();
    const [todas, setTodas] = useState(false);
    const ordenadas = useMemo(() => {
        const f = [...filas];
        if (orden === 'ahora') f.sort((a, b) => (b.ahora ?? -Infinity) - (a.ahora ?? -Infinity));
        else if (orden === 'volumen') f.sort((a, b) => b.volumen - a.volumen);
        else f.sort((a, b) => Math.abs(b.aporte || 0) - Math.abs(a.aporte || 0) || b.volumen - a.volumen);
        return f;
    }, [filas, orden]);
    const tope = Math.max(...filas.map(f => Math.abs(f.aporte || 0)), 0) || 1;
    const visibles = todas ? ordenadas : ordenadas.slice(0, MAX_FILAS);
    const unidadVol = m.de ? NOMBRE_SUMA[m.de[1]] : null;

    if (!filas.length) return <p className="t-cap mut40 mkc-vacio">Sin movimiento con este filtro.</p>;
    return (
        <>
            <div className="mkc-filas" role="list">
                {visibles.map((f, i) => {
                    const bueno = f.aporte === null ? null : (m.mejor === 'bajo' ? f.aporte <= 0 : f.aporte >= 0);
                    const ancho = f.aporte === null ? 0 : (Math.abs(f.aporte) / tope) * 50;
                    const elegido = filtrados.includes(f.key);
                    return (
                        <button key={f.key} type="button" role="listitem" className="mkc-fila" aria-pressed={elegido}
                            title={elegido ? `Quitar el filtro de ${f.nombre}` : `Filtrar por ${f.nombre}`}
                            style={{ '--i': i }} onClick={() => onElegir(f.key)}>
                            <span className="mkc-nom">
                                <b>{f.nombre}</b>
                                {f.sub && <small>{f.sub}</small>}
                            </span>
                            <span className="mkc-valores num">
                                {hayRef && <span className="mut40">{valor(m, f.antes)}</span>}
                                {hayRef && <span className="mut40 mkc-flecha">→</span>}
                                <b>{valor(m, f.ahora)}</b>
                            </span>
                            <span className="mkc-vol num mut40">
                                {unidadVol ? `${fmt.num(Math.round(f.volumen))} ${unidadVol}` : ''}
                            </span>
                            <span className="mkc-regla" aria-hidden={!hayRef}>
                                {hayRef && (
                                    <>
                                        <i className="mkc-eje" />
                                        <i className="mkc-tramo" style={{
                                            width: montado ? `${ancho}%` : 0,
                                            [f.aporte >= 0 ? 'left' : 'right']: '50%',
                                            background: `var(--${bueno ? 'success' : 'error'})`,
                                            transitionDelay: `${i * 40}ms`,
                                        }} />
                                    </>
                                )}
                            </span>
                            <span className="mkc-aporte num" style={{ color: hayRef && f.aporte ? `var(--${bueno ? 'success' : 'error'})` : undefined }}>
                                {hayRef ? conSigno(m, f.aporte) : ''}
                            </span>
                        </button>
                    );
                })}
            </div>
            <div className="mkc-pie">
                {hayRef && <span className="t-cap mut40">Contra {refNombre.toLowerCase()} · tocá uno para filtrar por {DIM[dim].label.toLowerCase()}</span>}
                {ordenadas.length > MAX_FILAS && (
                    <Button variant="ghost" onClick={() => setTodas(t => !t)}>
                        {todas ? 'Ver menos' : `Ver los ${ordenadas.length}`}
                    </Button>
                )}
            </div>
        </>
    );
};

const CambioSetting = ({ rango, version, recargar }) => {
    const { datos, error } = useDatosCacheados(`mk:cambio-setting2:${rango.desde}:${rango.hasta}`,
        (signal) => pedirCambio(rango.desde, rango.hasta, { signal }), { version });
    const [el, poner] = useElecciones();
    const [filtros, setFiltros] = useState({});

    const listo = !!datos?.unidades;
    const metricas = listo ? datos.metricas : [];
    const m = metricas.find(x => x.key === el.cifra) || metricas[0];
    const idx = useMemo(() => Object.fromEntries((datos?.sumas || []).map((k, i) => [k, i])), [datos]);
    const n = datos?.dias?.length || 0;
    const cuantas = datos?.sumas?.length || 0;
    const capas = new Set(el.capas);
    const refs = listo ? Object.keys(datos.referencias || {}) : [];
    const refKey = refs.includes(el.referencia) ? el.referencia : refs[0] || null;
    const refNombre = refKey ? nombreRef(refKey, datos) : '';

    const filtradas = useMemo(
        () => (listo ? datos.unidades.filter(u => pasa(u, filtros)) : []),
        [listo, datos, filtros],
    );

    const calc = useMemo(() => {
        if (!listo || !m) return null;
        const pasados = diasPasados(datos.dias, datos.hoy);
        const ahoraS = sumar(filtradas, 'actual', n, cuantas);
        const antesS = refKey ? sumar(filtradas, refKey, n, cuantas) : null;
        const serie = { key: m.key, label: m.label, unidad: m.unidad, tipo: m.tipo, meta: null };
        const vals = serieDe(m, ahoraS, idx);
        const refVals = antesS ? serieDe(m, antesS, idx) : null;
        const ahora = totalDe(m, ahoraS, idx, pasados);
        const antes = antesS ? totalDe(m, antesS, idx, pasados) : null;
        const cuenta = m.de ? [ahoraS[idx[m.de[0]]], ahoraS[idx[m.de[1]]]]
            .map(s => s.slice(0, pasados).reduce((a, b) => a + b, 0)) : null;
        return { pasados, serie, vals, refVals, ahora, antes, cuenta, ahoraS, c: cambio(m, ahora, antes) };
    }, [listo, m, datos, filtradas, refKey, n, cuantas, idx]);

    // Las opciones de cada filtro: lo que dejan los OTROS filtros, de más a menos volumen, con su cifra al lado.
    const opciones = useMemo(() => {
        if (!listo || !m || !calc) return {};
        return Object.fromEntries(DIMS.map(d => {
            const base = datos.unidades.filter(u => pasa(u, filtros, d.key));
            const filas = aportes(m, base, d.key, null, idx, n, cuantas, calc.pasados)
                .filter(f => f.volumen > 0 || (filtros[d.key] || []).includes(f.key))
                .sort((a, b) => b.volumen - a.volumen);
            return [d.key, filas.map(f => ({ value: f.key, label: f.sub ? `${f.nombre} · ${f.sub}` : f.nombre, meta: valor(m, f.ahora) }))];
        }));
    }, [listo, m, calc, datos, filtros, idx, n, cuantas]);

    const filasAporte = useMemo(
        () => (listo && m && calc ? aportes(m, filtradas, el.abrir, refKey, idx, n, cuantas, calc.pasados) : []),
        [listo, m, calc, filtradas, el.abrir, refKey, idx, n, cuantas],
    );

    if (!listo && error) return <FalloCarga texto="No se pudo cargar Change" onReintentar={recargar} />;

    const hayFiltro = Object.values(filtros).some(v => v?.length);
    const alternarFiltro = (dim, key) => setFiltros(f => {
        const actual = f[dim] || [];
        return { ...f, [dim]: actual.length === 1 && actual[0] === key ? [] : [key] };
    });

    let grafico = null;
    if (calc) {
        const { serie, vals, refVals, pasados } = calc;
        const b = banda(vals, pasados, serie);
        const lista = capas.has('atipicos') ? atipicos(vals, datos.dias, pasados, b, serie) : [];
        const marcas = Object.fromEntries(lista.slice(0, 8).map(a => [a.i, a.clase]));
        const mm = capas.has('tendencia') ? mediaMovil(vals, pasados, serie) : null;
        const acum = capas.has('tendencia') && !m.de ? acumulado(vals, pasados) : null;
        const ref = capas.has('comparar') ? refVals : null;
        const refAcum = acum && ref ? acumulado(ref, ref.length) : null;
        const grupos = capas.has('reparto') ? reparto(m, filtradas, el.abrir, idx, n, cuantas) : null;
        const apilar = grupos && !m.de && el.vista === 'barras' ? grupos : null;
        const lineas = grupos && el.vista === 'curva' ? grupos : null;
        const max = vals.length ? Math.max(...vals) : 0;
        const tope = Math.max(max, ...(ref || []).filter(v => v !== null), ...(lineas || []).flatMap(p => p.vals), 0);
        const ex = {
            ref, banda: capas.has('atipicos') && b.confiable ? b : null, mm, marcas, apilar, lineas,
            pasados: el.capas.length ? pasados : n, foco: null, accion: '',
        };
        const Vista = VISTAS_GRAFICO[el.vista] || VISTAS_GRAFICO.barras;
        const activa = { vals, tone: m.tone, label: m.key };
        const unico = vals.filter(v => v === max).length === 1;
        grafico = (
            <>
                <Lupa n={n} modo={el.vista} render={(i) => (
                    <DetalleDia i={i} m={m} dias={datos.dias} vals={vals} refVals={ref} refNombre={refNombre} pasados={pasados}
                        valor={valor} delta={deltaDia} cuenta={m.de ? m.de.slice(0, 2).map((k) => {
                            const x = calc.ahoraS[idx[k]][i];
                            return `${k === 'gasto' || k === 'cash' ? fmt.money(x) : fmt.num(Math.round(x))} ${NOMBRE_SUMA[k]}`;
                        }).join(' / ') : null} />
                )}>
                    <Lienzo key={`${m.key}-${el.vista}`} Vista={Vista} serie={serie} activa={activa} dias={datos.dias}
                        max={max} tope={tope || max} unico={unico} ex={ex} />
                </Lupa>
                <div className="serie-ley t-cap mut40">
                    {ref && el.vista !== 'mapa' && <span><i className="ley-ref" />{refNombre}</span>}
                    {ex.banda && el.vista !== 'mapa' && <span><i className="ley-banda" />Banda normal</span>}
                    {mm && el.vista !== 'mapa' && <span><i className="ley-mm" />Media móvil de 7 días</span>}
                    {(apilar || lineas) && grupos.map(p => (
                        <span key={p.nombre}><i className="ley-persona" style={{ background: `var(--${colorDePersona(p, p.k)})` }} />{p.nombre}</span>
                    ))}
                    {grupos && m.de && el.vista === 'barras' && <span>El reparto de una tasa se ve en Curva.</span>}
                </div>
                {acum && <Acumulado serie={serie} tone={m.tone} acum={acum} refAcum={refAcum}
                    ritmo={ritmo(acum, pasados, n, null)} n={n} />}
                {capas.has('atipicos') && lista.length > 0 && (
                    <div className="atipicos">
                        {lista.slice(0, 4).map(a => (
                            <span key={a.i} className={`atipico atipico--${a.clase} mkc-quieto`}>
                                <b>{GLIFO[a.clase]}</b>
                                {diaConSemana(datos.dias[a.i], nombreDia(datos.dias[a.i]))} · {valor(m, vals[a.i])}
                            </span>
                        ))}
                    </div>
                )}
            </>
        );
    }

    const cuentaTexto = calc?.cuenta && m?.de
        ? calc.cuenta.map((v, i) => {
            const k = m.de[i];
            const num = k === 'gasto' || k === 'cash' ? fmt.money(v) : fmt.num(Math.round(v));
            return `${num} ${NOMBRE_SUMA[k]}`;
        }).join(' / ')
        : 'total del período';

    return (
        <div className="vista sa-cambio mkc">
            <div className="fila barra-tabla mkc-barra">
                <span className="t-rotulo">Cifra</span>
                <Select size="sm" label="Cifra" value={m?.key || ''} disabled={!listo} className="mkc-sel-cifra"
                    options={metricas.map(x => ({ value: x.key, label: x.label, icon: <Punto tono={x.tone} /> }))}
                    onChange={(cifra) => poner({ cifra })} />
                <span className="t-rotulo mkc-sep">Vista</span>
                <Select size="sm" label="Vista" value={el.vista} options={VISTAS} onChange={(vista) => poner({ vista })} />
                <span className="t-rotulo mkc-sep">Capas</span>
                <Select size="sm" label="Capas" multiple value={el.capas} options={CAPAS} placeholder="Ninguna"
                    onChange={(c) => poner({ capas: c })} />
                {capas.has('comparar') && refs.length > 1 && (
                    <Select size="sm" label="Contra qué comparar" value={refKey}
                        options={refs.map(r => ({ value: r, label: nombreRef(r, datos) }))}
                        onChange={(referencia) => poner({ referencia })} />
                )}
                {listo && (
                    <span className="t-cap mut40 mkc-fechas">
                        {fmt.fechaLarga(datos.dias[0])} al {fmt.fechaLarga(datos.dias[n - 1])}
                    </span>
                )}
            </div>

            <div className="fila mkc-filtros" role="group" aria-label="Filtros">
                <span className="t-rotulo">Filtrar</span>
                {DIMS.map(d => (
                    <Select key={d.key} size="sm" multiple label={d.label} placeholder={d.todos} disabled={!listo}
                        className={(filtros[d.key] || []).length ? 'mkc-sel-activo' : undefined}
                        value={filtros[d.key] || []} options={opciones[d.key] || []}
                        onChange={(v) => setFiltros(f => ({ ...f, [d.key]: v }))} />
                ))}
                {hayFiltro && <Button variant="ghost" onClick={() => setFiltros({})}>Limpiar</Button>}
            </div>

            {!listo ? <Esqueleto /> : !m ? null : (
                <>
                    <section className="panel caja mkc-grande">
                        <Humo colores={[`var(--${m.tone})`, 'var(--brand-primary)', `var(--${m.tone})`, 'var(--brand-navy)']} tarjeta />
                        <PanelCab titulo={`${m.label} por día`} tip={m.help}>
                            <span className="mkc-total">
                                <span className="mkc-total-fila">
                                    {capas.has('comparar') && <ChipCambio c={calc.c} />}
                                    <span className="num mkc-cifra">{valor(m, calc.ahora)}</span>
                                </span>
                                <span className="t-cap mut40 num">
                                    {cuentaTexto}
                                    {capas.has('comparar') && calc.antes !== null && ` · antes ${valor(m, calc.antes)}`}
                                    {calc.pasados < n && ` (${calc.pasados} d)`}
                                </span>
                            </span>
                        </PanelCab>
                        {grafico}
                    </section>

                    <Comparar m={m} unidades={filtradas} idx={idx} n={n} cuantas={cuantas} pasados={calc.pasados} dias={datos.dias}
                        refKey={refKey} refNombre={refNombre} conRef={capas.has('comparar')} dim={el.comparar} escala={el.escala}
                        poner={poner} valor={valor} ChipCambio={ChipCambio} NOMBRE_SUMA={NOMBRE_SUMA} />

                    <section className="panel caja mkc-movio">
                        <PanelCab titulo={`Aporte al cambio de ${m.label.toLowerCase()}`}
                            tip={m.de
                                ? 'Cuánto sumó o restó cada uno a la cifra del total. Cuenta su nivel y su peso: uno que crece con una tasa baja la baja aunque la suya no se mueva. La suma de los aportes es el cambio.'
                                : 'La diferencia de cada uno contra la referencia, los mismos días. La suma de los aportes es el cambio.'}>
                            <span className="mkc-controles">
                                <span className="t-rotulo">Por</span>
                                <Select size="sm" label="Abrir por" value={el.abrir}
                                    options={DIMS.map(d => ({ value: d.key, label: d.label }))}
                                    onChange={(abrir) => poner({ abrir })} />
                                <Select size="sm" label="Ordenar" value={el.orden} options={ORDENES}
                                    onChange={(orden) => poner({ orden })} />
                            </span>
                        </PanelCab>
                        <Aportes m={m} filas={filasAporte} orden={el.orden} dim={el.abrir} hayRef={!!refKey}
                            refNombre={refNombre} filtrados={filtros[el.abrir] || []}
                            onElegir={(key) => alternarFiltro(el.abrir, key)} />
                    </section>
                </>
            )}
        </div>
    );
};

export default CambioSetting;
