import { useEffect, useState } from 'react';
import { ListChecks, Plus, X } from 'lucide-react';
import { Button, IconButton, Input } from '../../../../../components/standard';
import * as apiFz from '../finanzasApi';
import { numero } from './PanelAjustes';
import { PAL, money, persona, profitDe, r2, sum, tipoDe } from './modelo';
import { Humo } from './piezas';
import { Barra, ETIQUETA, Editar, Monto, Ventana, coma, money0, tieneSaldos, useAnimacion } from './profitPiezas';

/**
 * Profit › Mes actual (07/12/2026, Mario): cómo viene el mes en curso antes de cerrarlo. Lo ingresado
 * (las ventas reportadas del mes, netas) contra lo que el mes tiene que dejar listo para el siguiente:
 * el déficit que arrastra el mes anterior (su Profit, si quedó negativo), la nómina fija, las comisiones
 * que van sumando y el plan (retiro, anuncios, software), que se edita y se guarda en la foto del mes.
 * Con el ritmo de lo que va entrando, la proyección al cierre y cuánto hace falta por día.
 */
export const PLAN_INICIAL = [
    { nombre: 'Pago Mario', monto: 3000 },
    { nombre: 'Anuncios', monto: 4500 },
    { nombre: 'Software', monto: 150 },
];
const colorPlan = (n, i) => (/anunc|public/i.test(n) ? 'var(--pub)' : /software/i.test(n) ? 'var(--sec)'
    : /mario/i.test(n) ? 'var(--ok)' : PAL[(i + 2) % PAL.length]);

const mesAnterior = (mes) => {
    const [a, m] = mes.split('-').map(Number);
    return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
};
const nombreMes = (mes) => new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-AR', { month: 'long' });

/** El Profit del mes anterior (con sus saldos y su nómina): lo que el mes en curso arrastra. */
const useArrastre = (mes) => {
    const [dato, setDato] = useState({ mes: null, pro: null });
    useEffect(() => {
        if (!mes) return undefined;
        let vivo = true;
        const prev = mesAnterior(mes);
        Promise.all([apiFz.getLiquidez(prev), apiFz.getNomina(prev)])
            .then(([foto, { nomina }]) => {
                if (vivo) setDato({ mes, pro: tieneSaldos(foto) ? profitDe({ personas: nomina.map(persona), foto, presupuesto: 0 }).pro : null });
            })
            .catch(() => vivo && setDato({ mes, pro: null }));
        return () => { vivo = false; };
    }, [mes]);
    // undefined mientras llega el del mes pedido.
    return !mes ? null : dato.mes === mes ? dato.pro : undefined;
};

/** Los días del mes y cuántos pasaron: el de hoy si es el mes en curso, todos si ya cerró. */
const diasDe = (mes) => {
    const [a, m] = mes.split('-').map(Number);
    const total = new Date(a, m, 0).getDate();
    const hoy = new Date();
    const actual = hoy.getFullYear() === a && hoy.getMonth() + 1 === m;
    const futuro = new Date(a, m - 1, 1) > hoy;
    return { total, pasados: futuro ? 0 : actual ? hoy.getDate() : total };
};

const EditorPlan = ({ plan, onGuardar, onCerrar }) => {
    const [filas, setFilas] = useState(() => plan.map((g) => ({ nombre: g.nombre, monto: coma(g.monto) })));
    const poner = (i, campo, x) => setFilas((l) => l.map((f, j) => (j === i ? { ...f, [campo]: x } : f)));
    const total = sum(filas, (f) => numero(f.monto));
    return (
        <Ventana id="pfe-plan" icono={<ListChecks />} titulo="Plan del mes" subtitulo="Lo que el mes tiene que dejar listo, además de la nómina."
            onCerrar={onCerrar} guardar="Guardar plan" pie={<>Plan <b>{money(total)}</b></>}
            onGuardar={() => onGuardar({ plan: filas.filter((f) => f.nombre.trim()).map((f) => ({ nombre: f.nombre.trim(), monto: numero(f.monto) })) })}>
            <div className="pfe-lista">
                <div className="pfe-fila pfe-cab pfe-2"><span>Concepto</span><span>Monto</span><span /></div>
                {filas.map((f, i) => (
                    <div key={i} className="pfe-fila pfe-2">
                        <Input value={f.nombre} maxLength={40} placeholder="Concepto" aria-label="Concepto"
                            onChange={(e) => poner(i, 'nombre', e.target.value)} />
                        <Monto valor={f.monto} onCambio={(x) => poner(i, 'monto', x)} rotulo={`Monto de ${f.nombre || 'el concepto'}`} />
                        <IconButton size="sm" icon={<X />} label={`Quitar ${f.nombre || 'el concepto'}`}
                            onClick={() => setFilas((l) => l.filter((_, j) => j !== i))} />
                    </div>
                ))}
            </div>
            <Button type="button" variant="ghost" icon={<Plus />} className="pfe-mas"
                onClick={() => setFilas((l) => [...l, { nombre: '', monto: '0' }])}>
                Agregar concepto
            </Button>
        </Ventana>
    );
};

const MesActual = ({ app, mes, vuelta }) => {
    const w = useAnimacion(vuelta);
    const arrastre = useArrastre(mes);
    const [editando, setEditando] = useState(false);

    if (!mes) return <section className="card"><div className="vacio">Elegí un mes para ver cómo viene.</div></section>;
    if (!app.cobros || arrastre === undefined) return <section className="card"><div className="vacio">Cargando el mes…</div></section>;

    const prev = nombreMes(mesAnterior(mes));
    const personas = (app.personas || []).filter((p) => !p.fijo);
    const plan = Array.isArray(app.foto?.plan) ? app.foto.plan : PLAN_INICIAL;

    // Lo ingresado: las ventas reportadas del mes (netas), por tipo de pago; y lo que sobró del anterior.
    const filas = app.cobros.filas || [];
    const porTipo = new Map();
    filas.forEach((f) => {
        const v = r2(f.neto);
        if (v > 0) porTipo.set(tipoDe(f), r2((porTipo.get(tipoDe(f)) || 0) + v));
    });
    const ingresos = [...(arrastre > 0 ? [{ n: `Sobrante de ${prev}`, v: arrastre, c: 'var(--ok)' }] : []),
        ...[...porTipo.entries()].sort((a, b) => b[1] - a[1]).map(([n, v], i) => ({ n, v, c: PAL[i % PAL.length] }))];
    const ventas = filas.filter((f) => r2(f.neto) > 0).length;
    const ing = sum(ingresos, (x) => x.v);

    const fija = sum(personas, (p) => p.base + p.bonos);
    const com = sum(personas, (p) => p.com);
    const necesario = [...(arrastre < 0 ? [{ n: `Déficit de ${prev}`, v: r2(-arrastre), c: 'var(--bad)' }] : []),
        { n: 'Nómina fija', v: fija, c: 'var(--blue)' },
        { n: 'Comisiones', v: com, c: 'var(--vio)' },
        ...plan.map((g, i) => ({ n: g.nombre, v: r2(g.monto), c: colorPlan(g.nombre, i) }))];
    const nec = sum(necesario, (x) => x.v);

    const saldo = r2(ing - nec);
    const neg = saldo < 0;
    const escala = Math.max(ing, nec) || 1;
    const cobertura = nec ? (ing / nec) * 100 : 100;
    const chicos = (l) => l.filter((x) => x.v > 0 && x.v / escala <= ETIQUETA);

    const { total, pasados } = diasDe(mes);
    const quedan = total - pasados;
    const ventasMes = sum(ingresos.filter((x) => !x.n.startsWith('Sobrante')), (x) => x.v);
    const porDia = pasados ? ventasMes / pasados : 0;
    const proyeccion = r2(ing + porDia * quedan);
    const necesitaPorDia = neg && quedan ? -saldo / quedan : 0;
    const editar = app.editable && <Editar que="el plan del mes" onEditar={() => setEditando(true)} />;
    const guardar = async (cambio) => { setEditando(false); await app.guardarFoto(cambio, 'Plan guardado'); };

    return (
        <div className="pfh">
            <div className="pfh-col">
                <section className="pfh-pn pfh-eq aura">
                    <Humo tam="mid" />
                    <div className="pfh-k">
                        <div className="pfh-kh"><span className="eb">Ingresado</span></div>
                        <b>{money(ing * w)}</b>
                        <small className="pfh-sub">{ventas} {ventas === 1 ? 'venta reportada' : 'ventas reportadas'}</small>
                    </div>
                    <span className="pfh-op" aria-hidden="true">−</span>
                    <div className="pfh-k gold">
                        <div className="pfh-kh"><span className="eb">Necesario</span>{editar}</div>
                        <b>{money(nec * w)}</b>
                        <small className="pfh-sub">para dejar listo el próximo mes</small>
                    </div>
                    <span className="pfh-op" aria-hidden="true">=</span>
                    <div className={`pfh-res ${neg ? 'neg' : 'pos'}`}>
                        <div><span className="eb">{neg ? 'Falta' : 'Sobra'}</span><b>{money(Math.abs(saldo) * w)}</b></div>
                        <div className="pfh-cov"><b>{`${(Math.min(cobertura, 999) * w).toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`}</b><span>cubierto</span></div>
                    </div>
                </section>

                <section className="pfh-pn pfh-bars">
                    <div className="pfh-bh"><span className="eb">Ingresado vs. necesario</span><span>Escala {money0(escala)}</span></div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Ingresado</span>
                        <Barra items={ingresos} escala={escala} w={w} hueco={neg ? { clase: 'deficit', v: -saldo, t: `Falta ${money(-saldo)}` } : null} />
                        <div className="pfh-meta">
                            <span>{chicos(ingresos).map((x) => `${x.n} ${money0(x.v)}`).join(' · ')}</span>
                            {neg && <span className="neg">Falta {money(-saldo)}</span>}
                        </div>
                    </div>
                    <div className="pfh-fila">
                        <span className="pfh-rl">Necesario</span>
                        <Barra items={necesario} escala={escala} w={w} hueco={!neg && saldo > 0 ? { clase: 'excedente', v: saldo, t: `Sobra ${money(saldo)}` } : null} />
                        <div className="pfh-meta">
                            {!neg && saldo > 0 ? <span className="pos">Sobra {money(saldo)}</span> : <span />}
                            <span>{chicos(necesario).map((x) => `${x.n} ${money0(x.v)}`).join(' · ')}</span>
                        </div>
                    </div>
                </section>
            </div>

            <div className="pfh-col">
                <section className="pfh-pn pfh-ej">
                    <div><span className="eb">Ritmo</span><b className="pfh-tot">{money0(porDia * w)}<small> por día</small></b></div>
                    <div className="pfh-dias" aria-label={`Día ${pasados} de ${total}`}>
                        {Array.from({ length: total }, (_, i) => <i key={i} className={i < pasados ? 'on' : ''} style={{ '--d': `${i * 18}ms` }} />)}
                    </div>
                    <ul className="pfh-li">
                        <li style={{ '--c': 'var(--sec)' }}><span>Día {pasados} de {total}</span><b>{quedan} {quedan === 1 ? 'queda' : 'quedan'}</b><em /></li>
                        <li style={{ '--c': proyeccion >= nec ? 'var(--ok)' : 'var(--amb)' }}>
                            <span>Proyección al cierre</span><b>{money0(proyeccion)}</b><em>{nec ? `${Math.round((proyeccion / nec) * 100)}%` : ''}</em>
                        </li>
                        {neg && quedan > 0 && (
                            <li style={{ '--c': 'var(--bad)' }}><span>Para cubrir</span><b>{money0(necesitaPorDia)}</b><em>/día</em></li>
                        )}
                    </ul>
                </section>
                <section className="pfh-pn pfh-ads">
                    <span className="eb">Nómina del mes</span>
                    <div className="pfh-adv">
                        <span><b>{money0(fija + com)}</b></span>
                        <span className="pfh-nota">{personas.length} personas</span>
                    </div>
                    <div className="pfh-track pfh-split">
                        <i style={{ width: `${(fija + com ? (fija / (fija + com)) * 100 : 0) * w}%`, background: 'var(--blue)' }} />
                        <i style={{ width: `${(fija + com ? (com / (fija + com)) * 100 : 0) * w}%`, background: 'var(--vio)' }} />
                    </div>
                    <span className="pfh-nota">Fija {money0(fija)} · Comisiones {money0(com)}, suben con cada venta</span>
                </section>
            </div>
            {editando && <EditorPlan plan={plan} onGuardar={guardar} onCerrar={() => setEditando(false)} />}
        </div>
    );
};

export default MesActual;
