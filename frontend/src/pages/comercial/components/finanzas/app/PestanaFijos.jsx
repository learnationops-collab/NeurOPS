import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import * as apiFz from '../finanzasApi';
import { nombreDelMes } from '../comun';
import { AREAS, iniciales, money, r2, sum } from './modelo';
import { numero } from './PanelAjustes';
import { Numero } from './piezas';

/**
 * Payroll › Fijos (04/12/2026, Mario): el sueldo base de cada persona, editable en el lugar. Los
 * cambios quedan en borrador (borde magenta) hasta «Guardar y aplicar»: se guardan en la nómina del
 * mes elegido y, si es este mes o uno que viene, también en el integrante, para los meses siguientes.
 * Un mes pasado se corrige solo a sí mismo.
 */
const mesDeHoy = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const texto = (v) => (v ? v.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '');

const PestanaFijos = ({ app, mes }) => {
    const { personas } = app;
    const [borrador, setBorrador] = useState({});
    const [guardando, setGuardando] = useState(false);
    useEffect(() => { setBorrador({}); }, [personas]);
    if (!personas) return <section className="card"><div className="vacio">Cargando la nómina…</div></section>;

    const valor = (p) => (p.k in borrador ? numero(borrador[p.k]) : p.base);
    const cambiados = personas.filter((p) => p.k in borrador && valor(p) !== p.base);
    const total = sum(personas, valor);
    const mx = Math.max(1, ...personas.map(valor));
    const haciaAdelante = mes && mes >= mesDeHoy();

    const guardar = async () => {
        setGuardando(true);
        try {
            for (const p of cambiados) {
                const v = r2(valor(p));
                if (haciaAdelante) await apiFz.editarIntegrante(p.k, { base_salary: v });
                await apiFz.guardarNomina({ member_id: p.k, month: mes, base_salary: v });
            }
            toast.success(haciaAdelante ? `Fijos guardados desde ${nombreDelMes(mes)}` : `Fijos de ${nombreDelMes(mes)} corregidos`);
            app.recargarNomina();
        } catch (error) {
            toast.error(error?.response?.data?.error || 'No se pudieron guardar los fijos');
        }
        setGuardando(false);
    };

    return (
        <section className={`card fj${cambiados.length ? ' pending' : ''}`}>
            <div className="head">
                <div><div className="eyebrow">Configuración</div><h2>Sueldos fijos</h2></div>
                <Numero valor={total} className="fj-tot" />
            </div>
            <div className="areas">
                {AREAS.map(([a, t, c]) => {
                    const ps = personas.filter((p) => p.a === a).sort((x, y) => y.base - x.base);
                    if (!ps.length) return null;
                    return (
                        <div key={a} style={{ '--c': c }}>
                            <div className="ah"><h3>{t}</h3><span>{money(sum(ps, valor), 0)}</span></div>
                            <div className="fj-list">
                                {ps.map((p, i) => {
                                    const v = valor(p);
                                    const pen = p.k in borrador && v !== p.base;
                                    return (
                                        <div key={p.k} className={`fj-row${pen ? ' pen' : ''}${v ? '' : ' cero'}`}>
                                            <div className="av">{iniciales(p.n)}</div>
                                            <div className="who"><b>{p.n}</b><small>{p.rol}</small></div>
                                            <div className="tr"><i className="grow" style={{ width: `${(v / mx) * 100}%`, '--d': `${i * 0.06}s` }} /></div>
                                            <label className="mm fj-in">
                                                <i>$</i>
                                                <input inputMode="decimal" aria-label={`Fijo de ${p.n}`} placeholder="0" disabled={!app.editable}
                                                    value={p.k in borrador ? borrador[p.k] : texto(p.base)}
                                                    onChange={(e) => setBorrador((b) => ({ ...b, [p.k]: e.target.value }))}
                                                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                                            </label>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="edfoot">
                <div className="sync">
                    {!app.editable ? 'Elegí un mes para editar los fijos.'
                        : cambiados.length ? `${cambiados.length} ${cambiados.length === 1 ? 'cambio' : 'cambios'} sin guardar`
                            : haciaAdelante ? `Valen desde ${nombreDelMes(mes)} en adelante` : `Solo ${nombreDelMes(mes)}`}
                </div>
                <div className="edbtns">
                    {cambiados.length > 0 && <button type="button" className="undo" onClick={() => setBorrador({})}>Descartar</button>}
                    <button type="button" className="save" disabled={!cambiados.length || guardando} onClick={guardar}>
                        {guardando ? 'Guardando…' : 'Guardar y aplicar'}
                    </button>
                </div>
            </div>
        </section>
    );
};

export default PestanaFijos;
