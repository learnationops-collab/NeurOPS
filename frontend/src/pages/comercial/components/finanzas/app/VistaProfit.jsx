import React, { useEffect, useRef, useState } from 'react';
import { numero } from './PanelAjustes';
import { cuentasDe, money, profitDe, r2, sum } from './modelo';
import { BotonAnimar, Humo, Titulo, tween, wait } from './piezas';

/**
 * Profit: lo que queda libre en las cuentas. Los saldos se cargan ANTES de pagar el payroll (botón
 * Saldos): desde ese momento el payroll que resta queda fijo aunque se marque gente como pagada, porque
 * esa plata sale de estas mismas cuentas. Lo ya pagado se ve rayado, igual que lo gastado en anuncios.
 */
const fechaFoto = (iso) => {
    if (!iso) return 'Sin saldos';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `Saldos al ${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/**
 * Los saldos, configurables (Mario, 04/12/2026): cada cuenta con su nombre y su monto; se agregan, se
 * renombran y se borran. Abajo, lo gastado en anuncios y lo que entra el mes siguiente.
 */
const EditorSaldos = ({ foto, gastadoPlataforma, onGuardar, onCerrar }) => {
    const coma = (x) => String(x ?? 0).replace('.', ',');
    const [filas, setFilas] = useState(() => cuentasDe(foto).map((c) => ({ ...c, monto: coma(c.monto) })));
    const [ads, setAds] = useState(() => coma(foto?.ads_spent ?? gastadoPlataforma ?? 0));
    const [sig, setSig] = useState(() => Array.from({ length: 2 }, (_, i) => coma((foto?.next_income || [])[i] ?? 0)));
    const primero = useRef(null);
    useEffect(() => { primero.current?.focus(); primero.current?.select(); }, []);
    const poner = (i, campo, x) => setFilas((l) => l.map((f, j) => (j === i ? { ...f, [campo]: x } : f)));
    const guardar = () => {
        const accounts = {};
        filas.forEach((f) => {
            const nombre = f.nombre.trim().slice(0, 40);
            if (nombre) accounts[nombre] = [r2((accounts[nombre]?.[0] || 0) + numero(f.monto))];
        });
        onGuardar({ accounts, ads_spent: numero(ads), next_income: sig.map(numero) });
    };
    const monto = (valor, alCambiar, rotulo, ref) => (
        <label><i>$</i><input ref={ref} inputMode="decimal" value={valor} aria-label={rotulo} onChange={(e) => alCambiar(e.target.value)} /></label>
    );
    return (
        <div className="saled" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); guardar(); } else if (e.key === 'Escape') onCerrar(); }}>
            <div className="se-g">
                {filas.map((f, i) => (
                    <div key={i} className="se-r se-cta" style={{ '--c': f.color }}>
                        <span><input className="se-nom" value={f.nombre} maxLength={40} aria-label="Nombre de la cuenta"
                            placeholder="Cuenta" onChange={(e) => poner(i, 'nombre', e.target.value)} /></span>
                        <div className="se-in">
                            {monto(f.monto, (x) => poner(i, 'monto', x), `Saldo de ${f.nombre || 'la cuenta'}`, i === 0 ? primero : undefined)}
                            <button type="button" className="se-x" aria-label={`Quitar ${f.nombre || 'la cuenta'}`} title="Quitar"
                                onClick={() => setFilas((l) => l.filter((_, j) => j !== i))}>×</button>
                        </div>
                    </div>
                ))}
                <button type="button" className="se-mas" onClick={() => setFilas((l) => [...l, { clave: `n${l.length}`, nombre: '', color: 'var(--sec)', monto: '0' }])}>
                    + Agregar cuenta
                </button>
                <div className="se-sep" />
                <div className="se-r" style={{ '--c': 'var(--neu)' }}><span>Anuncios gastado</span><div className="se-in">{monto(ads, setAds, 'Anuncios gastado')}</div></div>
                <div className="se-r" style={{ '--c': 'var(--mag)' }}>
                    <span>Mes siguiente</span>
                    <div className="se-in">
                        {sig.map((x, i) => (
                            <React.Fragment key={i}>{i > 0 && <em>+</em>}{monto(x, (y) => setSig((l) => l.map((z, j) => (j === i ? y : z))), `Mes siguiente ${i + 1}`)}</React.Fragment>
                        ))}
                    </div>
                </div>
            </div>
            <div className="se-f">
                <button type="button" className="undo" onClick={onCerrar}>Cancelar</button>
                <button type="button" className="save" onClick={guardar}>Guardar saldos</button>
            </div>
        </div>
    );
};

const Liquidez = ({ app }) => {
    const [editando, setEditando] = useState(false);
    const [lq, setLq] = useState(1);
    const [w, setW] = useState(1);
    const presupuesto = app.anuncios?.budget || 0;
    const datos = profitDe({ personas: app.personas || [], foto: app.foto, presupuesto });
    const { liq, res, pro, mb } = datos;
    const cuentas = cuentasDe(app.foto);

    const shown = Math.min(res.length, Math.floor(lq * res.length + 1e-9));
    const part = lq * res.length - shown;
    let usado = 0;
    const seg = res.map((r, i) => {
        const f = i < shown ? 1 : i === shown ? part : 0;
        usado += r[1] * f;
        return [r[1] * f, r[2]];
    });
    const base = Math.max(liq, sum(res, (r) => r[1])) || 1;

    const animar = async () => {
        setLq(0); setW(0);
        await wait(250);
        await tween(900, setW);
        await wait(250);
        await tween(2200, setLq);
        setLq(1);
    };

    return (
        <section className="liq aura">
            <Humo />
            <div className="head" style={{ margin: 0 }}>
                <div><div className="eyebrow">Liquidez</div><h2>Lo que queda libre</h2></div>
                <div className="lqb">
                    {app.editable && (
                        <button type="button" className="salb" aria-expanded={editando} title="Actualizar saldos" onClick={() => setEditando((e) => !e)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>Saldos
                        </button>
                    )}
                    <BotonAnimar onAnimar={animar} auto={!!app.foto} />
                </div>
            </div>
            {editando && (
                <EditorSaldos foto={app.foto} gastadoPlataforma={app.anuncios?.spent}
                    onCerrar={() => setEditando(false)}
                    onGuardar={async (f) => { setEditando(false); await app.guardarFoto(f); }} />
            )}
            {!app.foto ? (
                <div className="vacio">{app.editable ? 'Cargá los saldos de las cuentas antes de pagar el payroll.' : 'Elegí un mes para ver la liquidez.'}</div>
            ) : (
                <div className="lgrid">
                    <div className="lbig">
                        <div className="l">Disponible</div>
                        <div className="n">{money(liq * w)}</div>
                        <div className="lbar">
                            {cuentas.map((c) => (
                                <i key={c.clave} title={`${c.nombre} ${money(c.monto)}`} style={{ width: `${liq ? (c.monto / liq) * 100 * w : 0}%`, background: c.color }} />
                            ))}
                        </div>
                        <div className="lchips">
                            {cuentas.map((c) => <span key={c.clave} className="lc" style={{ '--c': c.color }}>{c.nombre}<b>{money(c.monto)}</b></span>)}
                        </div>
                    </div>
                    <div className="lbig">
                        <div className="l">Profit</div>
                        <div className={`n ok${pro < 0 ? ' neg' : ''}`}>{money(r2(liq - usado))}</div>
                        <div className="lbar">
                            {[...seg, [Math.max(0, liq - usado), 'var(--ok)']].map(([x, c], i) => (
                                <i key={i} style={{ width: `${(x / base) * 100}%`, background: c }} />
                            ))}
                        </div>
                        <div className="wf">
                            {res.map(([n, x, c, ps], i) => (
                                <div key={n} className={`wr${i < shown || (i === shown && part > 0) ? '' : ' out'}`} style={{ '--c': c }}>
                                    <span>{n}</span>
                                    <div className="mb">{ps.map(([y, k, t], j) => <i key={j} className={k} title={t} style={{ width: `${mb ? (y / mb) * 100 : 0}%` }} />)}</div>
                                    <b>−{money(x)}</b>
                                </div>
                            ))}
                            <div className={`wr pf${lq < 1 ? ' out' : ''}`} style={{ '--c': 'var(--ok)' }}><span>Profit</span><div /><b className={pro < 0 ? 'neg' : undefined}>{money(pro)}</b></div>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
};

const VistaProfit = ({ app }) => (
    <>
        <Titulo num="03" texto="Profit" chip={fechaFoto(app.foto?.taken_at)} />
        {app.foto === undefined || !app.personas ? <section className="card"><div className="vacio">Cargando…</div></section> : <Liquidez app={app} />}
    </>
);

export default VistaProfit;
