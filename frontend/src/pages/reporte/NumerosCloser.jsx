// Los números del closer en una pantalla (ADR-W431): cinco cifras, el embudo de llamadas y los seguimientos.
// Cada cifra lleva a Mi cartera del día para corroborarla (`onVer`); sin Mi cartera a mano abre su detalle.
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import clsx from 'clsx';
import { useAbrirDetalle } from './Exp';
import { AnimCtx, Cuenta, useAlVerse, useLleno, useListo } from './animar';
import { plano } from './formato';
import { aNumero } from './bloques/comun';

const COLOR = { nuevo: 'var(--rp-d1)', cuotas: 'var(--rp-d2)', upsell: 'var(--rp-d3)', renovacion: 'var(--rp-d4)' };
const TONO_FUGA = { por_ocurrir: 'quieta', sin_resultado: 'falta' };

// Diferencia contra el promedio de los 7 días anteriores.
function Delta({ v, prom, puntos = false }) {
    if (!v || prom == null) return null;
    const dif = v - prom;
    if (Math.abs(dif) < 0.05 * (prom || 1)) return null;
    const n = puntos ? `${Math.abs(Math.round(dif))} pts` : `${prom ? Math.round(Math.abs(dif) / prom * 100) : 100}%`;
    return <span className={clsx('rp-t__delta', dif > 0 ? 'sube' : 'baja')} data-tip={`Contra tu promedio de 7 días|${plano(prom, puntos ? '%' : 'usd')}`}>{dif > 0 ? '+' : '−'}{n}</span>;
}

function Tile({ k = 0, rotulo, tip, onIr, className, children }) {
    return (
        <button type="button" className={clsx('rp-t', className)} style={{ '--i': k }} onClick={onIr}
            aria-label={`${rotulo}: ver en Mi cartera`} data-tip={tip}>
            <span className="rp-t__lbl">{rotulo}<ArrowUpRight size={13} aria-hidden="true" /></span>
            {children}
        </button>
    );
}

// La barra partida del cash: solo los tipos que tuvieron cobros.
function PartesCash({ partes, total }) {
    const lleno = useLleno();
    if (!partes.length || !total) return null;
    return (
        <>
            <span className={clsx('rp-partes', lleno && 'lleno')} role="img"
                aria-label={partes.map((p) => `${p.l} ${plano(p.v, 'usd')}`).join(', ')}>
                {partes.map((p) => (
                    <i key={p.k} style={{ flexGrow: Math.max(p.v, total * 0.04), background: COLOR[p.k] }}
                        data-tip={`${p.l}|${plano(p.v, 'usd')} · ${Math.round(p.v / total * 100)}%`} />
                ))}
            </span>
            <span className="rp-partes__ley">
                {partes.map((p) => <span key={p.k}><i style={{ background: COLOR[p.k] }} />{p.l}<b>{plano(p.v, 'usd')}</b></span>)}
            </span>
        </>
    );
}

function Medidor({ v }) {
    const lleno = useLleno();
    return <span className="rp-med" aria-hidden="true"><i style={{ transform: `scaleX(${lleno ? Math.min(100, Math.max(0, v || 0)) / 100 : 0})` }} /></span>;
}

function Slots({ valor, ocupacion, agendas, onCambio }) {
    const [txt, setTxt] = useState(valor == null ? '' : String(valor));
    const foco = useRef(false);
    useEffect(() => { if (!foco.current) setTxt(valor == null ? '' : String(valor)); }, [valor]);
    return (
        <label className={clsx('rp-slots', txt.trim() === '' && 'falta')}>
            Slots
            <input inputMode="numeric" value={txt} placeholder="—" autoComplete="off" name="slots"
                onFocus={() => { foco.current = true; }} onBlur={() => { foco.current = false; }}
                onChange={(e) => { setTxt(e.target.value); onCambio(aNumero(e.target.value)); }} />
            {ocupacion != null && <span data-tip={`Slots ocupados|${agendas} de ${valor}`}>{ocupacion}%</span>}
        </label>
    );
}

function Embudo({ ll, onIr }) {
    const lleno = useLleno();
    const tope = Math.max(1, ll.agendas);
    const pasos = [
        { k: 'agendas', l: 'Agendas', v: ll.agendas, c: 'var(--rp-d1)', tip: `Agendas|${ll.primeras} primeras · ${ll.segundas} segundas` },
        { k: 'presentes', l: 'Se presentaron', v: ll.presentes, c: 'var(--rp-d2)', fugas: ll.fugas },
        { k: 'oferta', l: 'Oferta', v: ll.oferta, c: 'var(--rp-d3)', baja: 'Sin oferta' },
        { k: 'ventas', l: 'Ventas', v: ll.ventas, c: 'var(--rp-d4)', baja: 'No compraron' },
    ];
    if (!ll.agendas) return <p className="rp-nada">Sin agendas</p>;
    return (
        <ol className="rp-emb">
            {pasos.map((p, i) => {
                const cae = i > 0 ? pasos[i - 1].v - p.v : 0;
                return (
                    <li key={p.k} style={{ '--i': i }}>
                        {p.fugas?.length > 0 && (
                            <span className="rp-emb__cae">
                                {p.fugas.map((f) => <em key={f.k} className={TONO_FUGA[f.k]}>{TONO_FUGA[f.k] ? '' : '−'}{f.v} {f.l.toLowerCase()}</em>)}
                            </span>
                        )}
                        {!p.fugas && cae > 0 && <span className="rp-emb__cae"><em data-tip={p.baja}>−{cae}</em></span>}
                        <button type="button" className="rp-emb__f" onClick={onIr} data-tip={p.tip} aria-label={`${p.l}: ${p.v}. Ver en Mi cartera`}>
                            <span>{p.l}</span>
                            <span className="rp-emb__b"><i style={{ background: p.c, transform: `scaleX(${lleno ? Math.max(p.v / tope, p.v ? 0.02 : 0) : 0})` }} /></span>
                            <b><Cuenta v={p.v} delay={i * 120} /></b>
                        </button>
                        {p.k === 'ventas' && ll.senas > 0 && <span className="rp-emb__mas"><em>+{ll.senas} {ll.senas === 1 ? 'seña' : 'señas'}</em></span>}
                    </li>
                );
            })}
        </ol>
    );
}

function Seguimientos({ s, onIr }) {
    const lleno = useLleno();
    const cifras = [['lista', 'En lista'], ['hechos', 'Hechos'], ['respondieron', 'Respondieron'], ['pendientes', 'Pendientes']];
    const avance = s.lista ? s.hechos / s.lista : 0;
    return (
        <button type="button" className="rp-seg" onClick={onIr} aria-label="Seguimientos: abrir la lista">
            <span className="rp-med rp-med--g" aria-hidden="true"><i style={{ transform: `scaleX(${lleno ? avance : 0})` }} /></span>
            <span className="rp-seg__n">
                {cifras.map(([k, l], i) => (
                    <span key={k} className={clsx(k === 'pendientes' && s.pendientes > 0 && 'falta')}>
                        <b><Cuenta v={s[k]} delay={i * 80} /></b>{l}
                    </span>
                ))}
            </span>
        </button>
    );
}

export default function NumerosCloser({ numeros, fecha, slots, onSlots, onVer }) {
    const ref = useRef(null);
    const visto = useAlVerse(ref);
    const listo = useListo(visto);
    const abrir = useAbrirDetalle();
    const c = numeros.closer;
    const kpi = Object.fromEntries((numeros.kpis || []).map((k) => [k.clave, k]));
    // A Mi cartera del día; si esta pantalla no la tiene (el reporte de otra persona), al detalle del número.
    const ir = (clave, tabla) => () => (onVer ? onVer(tabla, fecha) : kpi[clave] && abrir({ ...kpi[clave], fecha }));
    const cash = kpi.cash || {}, rev = kpi.revenue || {}, show = kpi.show_rate || {}, close = kpi.close_llamada || {};
    return (
        <AnimCtx.Provider value={listo}>
            <div ref={ref} className="rp-nc">
                <div className="rp-nc__kpis">
                    <Tile k={0} rotulo="Cash collected" className="rp-t--cash" onIr={ir('cash', 'ventas')}>
                        <span className="rp-t__val"><Cuenta v={cash.v} f="usd" /><Delta v={cash.v} prom={cash.prom} /></span>
                        <PartesCash partes={c.cash || []} total={cash.v} />
                    </Tile>
                    <Tile k={1} rotulo="Revenue" onIr={ir('revenue', 'ventas')} tip="Revenue|Lo vendido, no lo cobrado">
                        <span className="rp-t__val"><Cuenta v={rev.v} f="usd" delay={60} /><Delta v={rev.v} prom={rev.prom} /></span>
                    </Tile>
                    <Tile k={2} rotulo="Show up" onIr={ir('show_rate', 'agendas')} tip={show.cuenta ? `Show up|${show.cuenta} llamadas` : undefined}>
                        <span className="rp-t__val"><Cuenta v={show.v} f="%" delay={120} /><Delta v={show.v} prom={show.prom} puntos /></span>
                        <Medidor v={show.v} />
                    </Tile>
                    <Tile k={3} rotulo="Close rate" onIr={ir('close_llamada', 'agendas')} tip={close.cuenta ? `Close rate|${close.cuenta} que se presentaron` : undefined}>
                        <span className="rp-t__val"><Cuenta v={close.v} f="%" delay={180} /><Delta v={close.v} prom={close.prom} puntos /></span>
                        <Medidor v={close.v} />
                    </Tile>
                    {c.comision && (
                        <Tile k={4} rotulo="Comisión" onIr={ir('cash', 'ventas')} tip={`Comisión|${Math.round(c.comision.tasa * 1000) / 10}% del cash`}>
                            <span className="rp-t__val"><Cuenta v={c.comision.dia} f="usd" delay={240} /></span>
                            <span className="rp-t__pie">Mes <b>{plano(c.comision.mes, 'usd')}</b></span>
                        </Tile>
                    )}
                </div>
                <div className="rp-nc__bajo">
                    <section className="rp-caja2" aria-labelledby="rp-nc-ll">
                        <header>
                            <h3 id="rp-nc-ll">Llamadas</h3>
                            <Slots valor={slots} ocupacion={c.llamadas.ocupacion} agendas={c.llamadas.agendas} onCambio={onSlots} />
                        </header>
                        <Embudo ll={c.llamadas} onIr={ir('show_rate', 'agendas')} />
                    </section>
                    <section className="rp-caja2" aria-labelledby="rp-nc-seg">
                        <header><h3 id="rp-nc-seg">Seguimientos</h3></header>
                        <Seguimientos s={c.seguimientos} onIr={() => onVer?.('seguimientos', fecha)} />
                    </section>
                </div>
            </div>
        </AnimCtx.Provider>
    );
}
