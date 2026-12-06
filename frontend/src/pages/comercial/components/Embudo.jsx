import React from 'react';
import { CardHead, Tip, useMontado } from './Shared';
import './embudoCanales.css';

/**
 * Embudo del doc 03: barras centradas con cuello trapezoidal entre una y la siguiente, color en
 * degradado de info a magenta, y el paso de menor conversión marcado en error.
 *
 * Vive en su propio archivo porque lo usan el dashboard de closers y el de setters, y cada vista
 * le arma los pasos distinto. El contrato es por fila, no global:
 *
 *   <Embudo pasos={[{ paso, n, ayuda, ir }]} sinCuello={false} sinFinal={false} />
 *
 * - `paso` es el nombre y `n` el conteo; el array va en orden, de arriba hacia abajo.
 * - `ayuda` es el texto del tooltip de esa fila. Opcional: sin él la fila no muestra el ícono.
 * - `tasa` reemplaza el porcentaje contra el paso anterior cuando la tasa del paso se mide con otra base
 *   (el show up de Asistieron es de la tarjeta de arriba: leads con resultado, no agendas); `subTasa` dice
 *   su numerador y denominador, para que el número se pueda leer.
 * - `sub` es una línea bajo la banda con la cuenta que la compone («150 vigentes + 73 descartadas»);
 *   con `irSub` es un botón. Opcional.
 * - `ir` es el drill-down de esa fila. Opcional: sin él el nombre no es clicable. Es por fila y no
 *   un callback genérico porque cada paso lleva a un filtro distinto de Revisar, y quién decide
 *   ese destino es la vista que arma los pasos, no el embudo.
 * - `sinCuello` apaga el cuello de botella para los embudos donde la etiqueta no aporta.
 * - `sinFinal` quita el "X% final" del pie (primer paso contra el último). El de closers lo apaga:
 *   ahí sería ventas sobre agendas, una tasa que no se muestra.
 * - `canales` parte cada barra en dos colores (02/11/2026: agendas directas y agendas desde triage):
 *   `[{ nombre, color, n, ir }]`, en el orden de `partes`. Cada paso trae `partes: [n0, n1]` (suman `n`) y,
 *   opcional, `irPartes: [ir0, ir1]`. Una parte en cero no se dibuja. Con `canales` el color del paso ya no
 *   es el degradado: los dos colores significan otra cosa. `children` va entre las filas y el pie.
 *
 * Cada fila muestra las DOS cifras a la vez, como en el doc 03: la cantidad dentro de la banda y
 * la tasa contra el paso anterior a la derecha. Hubo un selector Cantidad/Tasa que no agregaba
 * nada —en Cantidad la tasa ya estaba a la derecha, y Tasa solo la mudaba a la banda y borraba
 * el conteo—, así que se veía la misma tasa dos veces según el modo. Lo sacó el usuario.
 */
const Embudo = ({ pasos, sinCuello = false, sinFinal = false, canales = null, children = null }) => {
    const montado = useMontado();
    const primero = pasos[0]?.n || 0;
    // Cero es nada: un paso en cero no tiene banda, solo su número (16/10/2026).
    const ancho = (n) => (n > 0 && primero ? Math.max(14, (n / primero) * 100) : 0);

    // Cuello de botella: el salto de menor conversión a partir del SEGUNDO (i >= 2). El primer
    // salto queda fuera a propósito: "de agendas a asistieron" (o "de entrantes a respondieron")
    // es casi siempre el más flojo —depende de que el lead aparezca, no de cómo se llevó la
    // llamada, y con el período en curso cuenta también las llamadas que todavía no pasaron— y si
    // compite se lleva la etiqueta todas las veces, tapando el cuello real del embudo. Era la
    // misma regla cuando el primer salto iba a "Confirmadas", que salió del embudo el 09/10/2026.
    let cuello = null;
    if (!sinCuello) {
        let peor = Infinity;
        pasos.forEach((p, i) => {
            if (i < 2) return;
            const previo = pasos[i - 1].n;
            if (!previo) return;
            const tasa = (p.n / previo) * 100;
            if (tasa < peor) { peor = tasa; cuello = i; }
        });
    }

    const color = (i) => {
        if (i === cuello) return 'var(--error)';
        const mezcla = pasos.length > 1 ? Math.round((i / (pasos.length - 1)) * 100) : 100;
        return `color-mix(in oklch, var(--brand-secondary) ${mezcla}%, var(--info))`;
    };
    // El cuello toma los dos colores de la barra de arriba, en su misma proporción.
    const fondoCuello = (p, i) => {
        if (!canales || !p.partes || !p.n) return color(i);
        const corte = (p.partes[0] / p.n) * 100;
        return `linear-gradient(90deg, ${canales[0].color} ${corte}%, ${canales[1].color} ${corte}%)`;
    };
    const final = primero ? ((pasos[pasos.length - 1].n / primero) * 100).toFixed(1) : '0.0';
    const irFinal = pasos[0]?.ir;

    return (
        <div className={canales ? 'panel dc-funnel--barras' : 'panel'}>
            <CardHead titulo="Embudo"
                tip="De agendas a ventas, paso por paso. El porcentaje de cada fila es contra el paso anterior.">
                {cuello !== null && (
                    <span className="dc-bottleneck">Cuello de botella · {pasos[cuello].paso}</span>
                )}
            </CardHead>
            {canales && (() => {
                const total = canales.reduce((a, c) => a + c.n, 0);
                const parte = (n) => (total ? Math.round((n / total) * 100) : 0);
                return (
                    <div className="dc-mix">
                        <div className="dc-mix-total">
                            <b className="num">{total}</b>
                            <small>{pasos[0]?.paso.toLowerCase()}</small>
                        </div>
                        <div className="dc-mix-cuerpo">
                            <div className="dc-mix-barra" aria-hidden="true">
                                {canales.map(c => c.n > 0 && (
                                    <i key={c.nombre} style={{ flex: montado ? c.n : 0.0001, background: c.color }} />
                                ))}
                            </div>
                            <div className="dc-mix-ley">
                                {canales.map(c => {
                                    const cuerpo = (
                                        <>
                                            <i style={{ background: c.color }} />
                                            <span className="dc-mix-nombre">{c.nombre}</span>
                                            <b className="num">{c.n}</b>
                                            <small className="num" style={{ color: c.color }}>{parte(c.n)}%</small>
                                        </>
                                    );
                                    return c.ir && c.n > 0 ? (
                                        <button key={c.nombre} type="button" className="dc-mix-item" onClick={c.ir}
                                            title={`Ver las ${c.n} agendas: ${c.nombre.toLowerCase()}`}>{cuerpo}</button>
                                    ) : <span key={c.nombre} className="dc-mix-item">{cuerpo}</span>;
                                })}
                            </div>
                        </div>
                    </div>
                );
            })()}
            {pasos.map((p, i) => {
                const pct = i === 0 ? null : pasos[i - 1].n ? ((p.n / pasos[i - 1].n) * 100).toFixed(1) : null;
                const anchoAqui = montado ? ancho(p.n) : 0;
                const anchoSig = i < pasos.length - 1 ? (montado ? ancho(pasos[i + 1].n) : 0) : null;
                const estiloCuello = i === cuello ? { color: 'var(--error)' } : undefined;
                return (
                    <div key={p.paso} className="dc-funnel-paso">
                        <div className="dc-funnel-row">
                            <span className="dc-funnel-cab" style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                                {p.ir ? (
                                    <button type="button" className="dc-funnel-label" style={{
                                        background: 'none', border: 0, padding: 0, cursor: 'pointer',
                                        textAlign: 'left', ...estiloCuello,
                                    }} onClick={p.ir}>
                                        {p.paso}
                                    </button>
                                ) : (
                                    <span className="dc-funnel-label" style={estiloCuello}>{p.paso}</span>
                                )}
                                {canales && p.partes && <small className="t-cap mut num">{p.n}</small>}
                                {p.chip && (
                                    <button type="button" className="dc-funnel-chip num" onClick={p.chip.ir}
                                        title={`Ver las ${p.chip.t}`}>{p.chip.t}</button>
                                )}
                                {p.ayuda && <Tip texto={p.ayuda} />}
                            </span>
                            <div style={{ display: 'flex', justifyContent: 'center' }}>
                                {p.n > 0 && canales && p.partes ? (
                                    <div className="dc-funnel-bar dc-funnel-bar--partes"
                                        style={{ width: `${anchoAqui}%`, transitionDelay: `${120 + i * 90}ms` }}>
                                        {p.partes.map((n, k) => n > 0 && (
                                            p.irPartes?.[k] ? (
                                                <button key={k} type="button" className="dc-funnel-parte"
                                                    style={{ flex: n, background: canales[k].color }}
                                                    title={`${canales[k].nombre}: ${n} de ${p.n} (${Math.round((n / p.n) * 100)}%)`}
                                                    onClick={p.irPartes[k]}>{n}</button>
                                            ) : (
                                                <span key={k} className="dc-funnel-parte"
                                                    title={`${canales[k].nombre}: ${n} de ${p.n} (${Math.round((n / p.n) * 100)}%)`}
                                                    style={{ flex: n, background: canales[k].color }}>{n}</span>
                                            )
                                        ))}
                                    </div>
                                ) : p.n > 0 ? (
                                    <div className="dc-funnel-bar"
                                        style={{ width: `${anchoAqui}%`, background: color(i), transitionDelay: `${120 + i * 90}ms` }}>
                                        {p.n}
                                    </div>
                                ) : (
                                    <div className="dc-funnel-bar dc-funnel-bar--cero">0</div>
                                )}
                            </div>
                            <span className="dc-funnel-pct" style={estiloCuello} title={p.subTasa}>
                                {p.tasa ? p.tasa : pct === null ? '' : `${pct}%`}
                            </span>
                        </div>
                        {p.sub && (
                            <div className="dc-funnel-row">
                                <span />
                                <div style={{ display: 'flex', justifyContent: 'center' }}>
                                    {p.irSub ? (
                                        <button type="button" className="t-cap mut num" onClick={p.irSub}
                                            style={{ background: 'none', border: 0, cursor: 'pointer', textDecoration: 'underline dotted' }}>
                                            {p.sub}
                                        </button>
                                    ) : <span className="t-cap mut num">{p.sub}</span>}
                                </div>
                                <span />
                            </div>
                        )}
                        {anchoSig !== null && (
                            <div className="dc-funnel-row">
                                <span />
                                <div style={{ display: 'flex', justifyContent: 'center' }}>
                                    <div className="dc-funnel-neck" style={{
                                        width: '100%', background: fondoCuello(p, i),
                                        transitionDelay: `${120 + i * 90}ms`,
                                        clipPath: `polygon(${(100 - anchoAqui) / 2}% 0, ${100 - (100 - anchoAqui) / 2}% 0, `
                                            + `${100 - (100 - anchoSig) / 2}% 100%, ${(100 - anchoSig) / 2}% 100%)`,
                                    }} />
                                </div>
                                <span />
                            </div>
                        )}
                    </div>
                );
            })}
            {children}
            {!sinFinal && <div className="leyenda" style={{ justifyContent: 'space-between' }}>
                <span className="t-cap mut num">
                    de {primero} {pasos[0]?.paso.toLowerCase()} a {pasos[pasos.length - 1]?.n} {pasos[pasos.length - 1]?.paso.toLowerCase()}
                </span>
                {sinFinal ? null : irFinal ? (
                    <button type="button" className="t-cap num"
                        style={{ background: 'none', border: 0, cursor: 'pointer' }}
                        onClick={irFinal}>
                        {final}% final
                    </button>
                ) : (
                    <span className="t-cap num">{final}% final</span>
                )}
            </div>}
        </div>
    );
};

export default Embudo;
