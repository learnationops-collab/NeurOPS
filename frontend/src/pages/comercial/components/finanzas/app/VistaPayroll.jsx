import React, { useState } from 'react';
import { Banknote, Lock, Percent } from 'lucide-react';
import { Segmented, Select } from '../../../../../components/standard';
import MenuEstado from './MenuEstado';
import PanelAjustes from './PanelAjustes';
import PanelComision from './PanelComision';
import PanelRecibio from './PanelRecibio';
import PestanaComisiones from './PestanaComisiones';
import PestanaFijos from './PestanaFijos';
import { AREAS, EST, MET, heroDe, iniciales, money, montoParaBanco, sum } from './modelo';
import { Humo, IconoCopiar, Numero, Titulo, useCopiado } from './piezas';

/**
 * Payroll (04/12/2026, Mario): tres pestañas junto al título. «Fijos», el sueldo base de cada uno;
 * «Comisiones», los % y quién cobra cuánto (antes era su propia vista del dock); y «A pagar», bases
 * más comisiones: el total del período con cuánto ya salió, lo que falta por Mercury y por AirTM, y
 * cada persona por área con su estado, su monto (un toque lo copia para el banco) y sus paneles.
 * Cada pestaña lleva su monto, así se lee la cuenta: fijos + comisiones = a pagar.
 */
export const PESTANA_PAYROLL = 'finanzas.payroll.pestana';
const IDS = ['fijos', 'comisiones', 'pagar'];
const leer = () => {
    try { const v = localStorage.getItem(PESTANA_PAYROLL); return IDS.includes(v) ? v : 'pagar'; } catch { return 'pagar'; }
};

const Chips = ({ p, onMetodo, editable, recibioAbierto, onRecibio }) => (
    <div className="chips">
        <span className="chip rl">{p.rol}</span>
        <button type="button" className="chip mt" style={{ '--c': MET[p.metodo][1] }} disabled={!editable}
            title="Cambiar método de pago" onClick={onMetodo}>{MET[p.metodo][0]}</button>
        {p.base > 0 && <span className="chip">Base <b>{money(p.base, 0)}</b></span>}
        {p.com > 0 && <span className="chip cm">Comisión <b>{money(p.com)}</b></span>}
        {p.bonos > 0 && <span className="chip dd">Bonos <b>{money(p.bonos)}</b></span>}
        {p.recibio > 0 && (
            <button type="button" className="chip ng chip-bt" aria-expanded={recibioAbierto} title="Ver qué pagos recibió por transferencia de un cliente"
                onClick={onRecibio}>Recibió <b>−{money(p.recibio)}</b></button>
        )}
        {p.desc > 0 && <span className="chip ng">Descuento <b>−{money(p.desc)}</b></span>}
    </div>
);

const Monto = ({ p }) => {
    const [marca, copiar] = useCopiado();
    const v = montoParaBanco(p);
    const nota = p.demas ? `De más ${money(p.demas)}` : p.falta > 0 && p.trans > 0 ? `Falta ${money(p.falta)}` : null;
    return (
        <>
            <button type="button" className={`cpa${marca ? ` ${marca}` : ''}`} title={`Copiar ${v}`} aria-label={`Copiar ${v}`}
                onClick={() => copiar(v)}>
                <b>{money(p.neto)}</b><IconoCopiar />
            </button>
            {nota && <button type="button" className="falta cpa2" title={`Copiar ${v}`} onClick={() => copiar(v)}>{nota}</button>}
        </>
    );
};

export const FilaPersona = ({ p, app, titulo, abierto, onAbrir }) => {
    if (p.fijo) {
        return (
            <div className="pr off">
                <div className="av">{iniciales(p.n)}</div>
                <div className="who"><b>{p.n}</b><div className="chips"><span className="chip">{p.rol}</span></div></div>
                <div className="amt"><b>$0</b></div>
                <div className="sc"><span className="fix">Sin pago en el período</span></div>
            </div>
        );
    }
    const cm = `c:${p.k}`;
    const rc = `r:${p.k}`;
    return (
        <div className={`pr${[p.k, cm, rc].includes(abierto) ? ' open' : ''}`}>
            <div className="av">{iniciales(p.n)}</div>
            <div className="who"><b>{p.n}</b><Chips p={p} editable={app.editable} onMetodo={() => app.metodo(p)}
                recibioAbierto={abierto === rc} onRecibio={() => onAbrir(abierto === rc ? null : rc)} /></div>
            <div className="amt"><Monto p={p} /></div>
            <div className="sc">
                <MenuEstado persona={p} deshabilitado={!app.editable} onElegir={(e) => app.estado(p, e)} />
                <div className="bts">
                    {p.clave && (
                        <button type="button" className="aj" aria-expanded={abierto === cm} onClick={() => onAbrir(abierto === cm ? null : cm)}>Comisiones</button>
                    )}
                    <button type="button" className="aj" aria-expanded={abierto === p.k} onClick={() => onAbrir(abierto === p.k ? null : p.k)}>
                        Ajustes{p.mov.length ? ` · ${p.mov.length}` : ''}
                    </button>
                </div>
            </div>
            {abierto === p.k && <PanelAjustes p={p} titulo={titulo} editable={app.editable} onGuardar={(m) => app.movimientos(p, m)} />}
            {abierto === rc && <PanelRecibio p={p} />}
            {abierto === cm && <PanelComision p={p} payroll={app.payroll} titulo={titulo} editable={app.editable} onExcluir={app.excluir} />}
        </div>
    );
};

// Compacto (04/12/2026, Mario): sin el mes en grande (ya está junto al título), el total y la misma
// información en una sola franja: lo que salió y lo que falta, y lo que falta por Mercury y por AirTM.
const Hero = ({ personas }) => {
    const h = heroDe(personas);
    const base = Math.max(h.tot, sum(h.seg, (s) => s[1])) || 1;
    const mx = Math.max(1, ...h.metodos.map((x) => x[1]));
    return (
        <header className="hero hero-c aura">
            <Humo tam="mid" />
            <div className="hc-tot">
                <div className="l">Total del período</div>
                <div className="n"><Numero valor={h.tot} dec={2} /></div>
                <div className="stbar">{h.seg.map(([l, v, c]) => <i key={l} title={`${l} ${money(v)}`} style={{ width: `${(v / base) * 100}%`, background: c }} />)}</div>
            </div>
            <div className="hc-tiles">
                {h.seg.map(([l, v, c]) => <div key={l} className="pill" style={{ '--c': c }}><span>{l}</span><b>{money(v)}</b></div>)}
                {h.metodos.map(([m, v, n]) => (
                    <div key={m} className="mc" style={{ '--c': MET[m][1] }} title={`${n} ${n === 1 ? 'persona' : 'personas'}`}>
                        <span>Falta por {MET[m][0]}</span><b>{money(v)}</b>
                        <i><em style={{ width: `${(v / mx) * 100}%` }} /></i>
                    </div>
                ))}
            </div>
        </header>
    );
};

// Filtros de «A pagar» (07/12/2026, Mario): dos desplegables junto a las pestañas, uno por estado del
// pago y otro por medio de pago, que se combinan. Cada opción cuenta cuántos hay con el otro filtro
// puesto. El total y las franjas de arriba siguen siendo del período entero; filtran la lista.
const GRUPOS = {
    estado: { dic: EST, campo: 'estado', todos: 'Todos los estados', label: 'Filtrar por estado del pago' },
    metodo: { dic: MET, campo: 'metodo', todos: 'Todos los medios', label: 'Filtrar por medio de pago' },
};
const pasa = (p, f) => !p.fijo && (!f.estado || p.estado === f.estado) && (!f.metodo || p.metodo === f.metodo);

const FiltroPagar = ({ personas, filtro, onCambiar }) => (
    <>
        {Object.entries(GRUPOS).map(([g, { dic, campo, todos, label }]) => {
            const base = personas.filter((p) => pasa(p, { ...filtro, [g]: '' }));
            const options = [{ value: '', label: `${todos} · ${base.length}` },
                ...Object.entries(dic).map(([v, [l, c]]) => ({ value: v, label: `${l} · ${base.filter((p) => p[campo] === v).length}`,
                    icon: <i style={{ display: 'block', width: 8, height: 8, borderRadius: '50%', background: c }} />, iconColor: c }))];
            return <Select key={g} size="sm" label={label} value={filtro[g]} options={options} onChange={(v) => onCambiar({ ...filtro, [g]: v })} />;
        })}
    </>
);

const APagar = ({ app, titulo, personas, abierto, setAbierto, filtro }) => {
    const lista = filtro.estado || filtro.metodo ? personas.filter((p) => pasa(p, filtro)) : personas;
    return (
        <>
            <Hero personas={personas} />
            <section className="card">
                <div className="areas">
                    {AREAS.map(([a, t, c]) => {
                        const ps = lista.filter((p) => p.a === a);
                        if (!ps.length) return null;
                        return (
                            <div key={a} style={{ '--c': c }}>
                                <div className="ah"><h3>{t}</h3><span>{money(sum(ps.filter((p) => !p.fijo), (p) => p.neto))}</span></div>
                                <div className="plist">
                                    {ps.map((p) => <FilaPersona key={p.k} p={p} app={app} titulo={titulo} abierto={abierto} onAbrir={setAbierto} />)}
                                </div>
                            </div>
                        );
                    })}
                    {!lista.length && <div className="vacio">Nadie con ese filtro en el período.</div>}
                </div>
                {!app.editable && <div className="sync">Con un rango personalizado los pagos se ven sumados. Para marcar estados, elegí un mes.</div>}
            </section>
        </>
    );
};

const VistaPayroll = ({ app, titulo, mes, abierto: abiertoInicial = null }) => {
    const [abierto, setAbierto] = useState(abiertoInicial);
    const [pestana, setPestana] = useState(leer);
    const [filtro, setFiltro] = useState({ estado: '', metodo: '' });
    const elegir = (p) => {
        setPestana(p);
        try { localStorage.setItem(PESTANA_PAYROLL, p); } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
    };
    const { personas } = app;
    const cuenta = (f) => (personas ? money(f(), 0) : null);
    const pestanas = [
        { value: 'fijos', label: 'Fijos', icon: <Lock size={14} />, count: cuenta(() => sum(personas, (p) => p.base)) },
        { value: 'comisiones', label: 'Comisiones', icon: <Percent size={14} />, count: cuenta(() => sum(personas, (p) => p.com)) },
        { value: 'pagar', label: 'A pagar', icon: <Banknote size={14} />, count: cuenta(() => heroDe(personas).tot) },
    ];
    return (
        <>
            <Titulo num="02" texto="Payroll"
                chip={(
                    <>
                        {pestana === 'pagar' && personas && <FiltroPagar personas={personas} filtro={filtro} onCambiar={setFiltro} />}
                        <Segmented size="sm" label="Pestañas de Payroll" value={pestana} options={pestanas} onChange={elegir} />
                    </>
                )} />
            <div className="vista-in" key={pestana} style={{ display: 'grid', gap: 20, minWidth: 0 }}>
                {pestana === 'fijos' && <PestanaFijos app={app} mes={mes} />}
                {pestana === 'comisiones' && <PestanaComisiones app={app} titulo={titulo} mes={mes} />}
                {pestana === 'pagar' && (!personas ? <section className="card"><div className="vacio">Cargando la nómina…</div></section>
                    : <APagar app={app} titulo={titulo} personas={personas} abierto={abierto} setAbierto={setAbierto} filtro={filtro} />)}
            </div>
        </>
    );
};

export default VistaPayroll;
