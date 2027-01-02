import { useEffect, useState } from 'react';
import { numero } from './PanelAjustes';
import { profitDe, proyeccionDe } from './modelo';
import { verMonto } from './montos';
import { Humo } from './piezas';
import { Lapiz, money0, tieneSaldos, useAnimacion } from './profitPiezas';

/**
 * Profit › Proyector (Mario, 24/12/2026): dónde puede terminar el mes si entra más plata. Lo Disponible y
 * lo Comprometido quedan como están; a eso se le suma un cobro nuevo (de $1.000 a $5.000, o el monto que
 * se escriba) al que antes se le sacan las comisiones: closing (entre el director comercial y el closer)
 * y setting. Lo que queda se suma al Profit de hoy. No guarda nada en el servidor: los porcentajes y el
 * monto quedan en el navegador.
 */
const GUARDADO = 'finanzas.proyector';
const ESCALONES = [1000, 2000, 3000, 4000, 5000];
const INICIAL = { closing: '15', setting: '8', otro: '', elegido: 3000 };
const leer = () => {
    try { return { ...INICIAL, ...JSON.parse(localStorage.getItem(GUARDADO) || '{}') }; } catch { return INICIAL; }
};
const pct = (x) => `${x.toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;
const mas = (n, dec = 2) => `${n < 0 ? '−' : '+'}${verMonto(Math.abs(n), dec)}`;

const Campo = ({ nombre, valor, onCambio, antes, despues, color }) => (
    <label className="pfp-campo" style={{ '--c': color }}>
        <span>{color && <i aria-hidden="true" />}{nombre}</span>
        <span className="pfp-in">
            {antes && <em aria-hidden="true">{antes}</em>}
            <input inputMode="decimal" size={1} autoComplete="off" name={`proyector-${nombre}`} value={valor} placeholder="0" onChange={(e) => onCambio(e.target.value)} />
            {despues && <em aria-hidden="true">{despues}</em>}
        </span>
    </label>
);

const Proyector = ({ app, onEditar, vuelta }) => {
    const w = useAnimacion(vuelta);
    const [s, setS] = useState(leer);
    useEffect(() => { try { localStorage.setItem(GUARDADO, JSON.stringify(s)); } catch { /* sin almacenamiento */ } }, [s]);
    const poner = (campo) => (x) => setS((v) => ({ ...v, [campo]: x }));

    if (!tieneSaldos(app.foto)) {
        return (
            <section className="card pf">
                <div className="vacio">
                    {app.editable ? <>Cargá los saldos de las cuentas para proyectar el mes. <button type="button" className="salb" onClick={() => onEditar('saldos')}><Lapiz />Cargar saldos</button></>
                        : 'Elegí un mes con saldos cargados.'}
                </div>
            </section>
        );
    }

    const { liq, gastos, pro } = profitDe({ personas: app.personas || [], foto: app.foto, presupuesto: app.anuncios?.budget || 0, gastadoAnuncios: app.anuncios?.spent });
    // Entre las dos comisiones no se pueden llevar más que el cobro.
    const closing = Math.min(100, Math.max(0, numero(s.closing)));
    const setting = Math.min(100 - closing, Math.max(0, numero(s.setting)));
    const tasas = { closing, setting };
    const otro = Math.max(0, numero(s.otro));
    const montos = [...new Set([0, ...ESCALONES, otro])].sort((a, b) => a - b);
    const filas = montos.map((m) => proyeccionDe(pro, m, tasas));
    const sel = filas.find((f) => f.extra === s.elegido) || filas.find((f) => f.extra === INICIAL.elegido);

    // Todas las barras a la misma escala: del cero (o del déficit de hoy) al cobro más grande.
    const lo = Math.min(0, pro);
    const hi = Math.max(0, pro + montos[montos.length - 1]) || 1;
    const en = (x) => ((x - lo) / (hi - lo)) * 100;
    const tramo = (clase, a, b, t) => b > a && <i key={clase} className={clase} title={t} style={{ left: `${en(a) * w}%`, width: `${(en(b) - en(a)) * w}%` }} />;
    const leyenda = [['hoy', 'Profit de hoy'], ['neto', 'Queda'], ['clo', `Closing ${pct(closing)}`], ['set', `Setting ${pct(setting)}`]];
    const escribirOtro = (x) => setS((v) => ({ ...v, otro: x, elegido: Math.max(0, numero(x)) || v.elegido }));

    return (
        <div className="pfh pfp">
            <div className="pfh-col">
                <section className="pfh-pn pfp-eq aura">
                    <Humo tam="mid" />
                    <div className="pfh-k"><div className="pfh-kh"><span className="eb">Disponible</span></div><b>{verMonto(liq * w)}</b></div>
                    <span className="pfh-op" aria-hidden="true">+</span>
                    <div className="pfh-k pfp-nuevo"><div className="pfh-kh"><span className="eb">Queda de lo nuevo</span></div><b key={sel.extra}>{verMonto(sel.neto * w)}</b></div>
                    <span className="pfh-op" aria-hidden="true">−</span>
                    <div className="pfh-k gold"><div className="pfh-kh"><span className="eb">Comprometido</span></div><b>{verMonto(gastos * w)}</b></div>
                </section>

                <section className="pfh-pn pfp-esc">
                    <header className="pfp-cab">
                        <span className="eb">Si entra antes de fin de mes</span>
                        <span className="pfp-ley">{leyenda.map(([c, t]) => <span key={c} className={c}><i aria-hidden="true" />{t}</span>)}</span>
                    </header>
                    <ol className="pfp-li">
                        {filas.map((f) => {
                            const on = f.extra === sel.extra;
                            return (
                                <li key={f.extra}>
                                    <button type="button" className={`pfp-row${on ? ' on' : ''}${f.pro < 0 ? ' neg' : ''}`} aria-pressed={on} onClick={() => poner('elegido')(f.extra)}>
                                        <span className="pfp-mas">{f.extra ? `+${money0(f.extra)}` : 'Hoy'}</span>
                                        <span className="pfp-track" aria-hidden="true">
                                            {tramo(pro < 0 ? 'hoy rojo' : 'hoy', Math.min(0, pro), Math.max(0, pro), `Profit de hoy ${verMonto(pro)}`)}
                                            {tramo('neto', pro, pro + f.neto, `Queda ${verMonto(f.neto)}`)}
                                            {tramo('clo', pro + f.neto, pro + f.neto + f.closing, `Closing ${verMonto(f.closing)}`)}
                                            {tramo('set', pro + f.neto + f.closing, pro + f.extra, `Setting ${verMonto(f.setting)}`)}
                                            {lo < 0 && <u style={{ left: `${en(0)}%` }} />}
                                        </span>
                                        <b className="pfp-val">{verMonto(f.pro)}</b>
                                        <em className="pfp-dif">{f.extra ? mas(f.neto, 0) : ''}</em>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </section>
            </div>

            <div className="pfh-col">
                <section className="pfh-pn pfp-fin aura">
                    <Humo tam="mid" />
                    <div className={`pfh-res ${sel.pro < 0 ? 'neg' : 'pos'}`}>
                        <div><span className="eb">Profit a fin de mes</span><b key={sel.extra} className="pfp-num">{verMonto(sel.pro * w)}</b></div>
                    </div>
                    <ul className="pfp-cuenta" key={sel.extra}>
                        <li><span>Profit de hoy</span><b>{verMonto(pro)}</b></li>
                        <li><span>Entra</span><b>{mas(sel.extra)}</b></li>
                        <li className="clo"><span><i aria-hidden="true" />Closing {pct(closing)}</span><b>{mas(-sel.closing)}</b></li>
                        <li className="set"><span><i aria-hidden="true" />Setting {pct(setting)}</span><b>{mas(-sel.setting)}</b></li>
                        <li className="fin"><span>Queda de lo nuevo</span><b>{mas(sel.neto)}</b></li>
                    </ul>
                </section>
                <section className="pfh-pn pfp-sup">
                    <span className="eb">Supuestos</span>
                    <Campo nombre="Closing" valor={s.closing} onCambio={poner('closing')} despues="%" color="var(--vio)" />
                    <Campo nombre="Setting" valor={s.setting} onCambio={poner('setting')} despues="%" color="var(--pub)" />
                    <Campo nombre="Otro monto" valor={s.otro} onCambio={escribirOtro} antes="$" />
                    <p className="pfp-nota">De cada $1.000 quedan <b>{money0(proyeccionDe(0, 1000, tasas).neto)}</b></p>
                </section>
            </div>
        </div>
    );
};

export default Proyector;
