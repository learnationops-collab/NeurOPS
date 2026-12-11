import { useState } from 'react';
import { Hand, Zap } from 'lucide-react';
import { Select } from '../../../../components/standard';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Panel, PanelCab, Tabs, Vacio, v } from '../../../comercial/components/PiezasAnalizar';
import { BANDERA, dia, num, pct, usd } from './cuentas';

const COLOR_RESPUESTA = { Estudiante: 'var(--brand-secondary)', 'Médico graduado': 'var(--info)', 'Otra carrera': 'var(--warning)' };
const COLOR_SEGMENTO = { A: 'var(--success)', B: 'var(--info)', C: 'var(--warning)', D: 'var(--error)', sin: 'var(--text-muted)' };

/** Barras con rótulo, número y %: cada una abre su lista. `items`: [[rótulo, n, color?]]. */
export const Barras = ({ items, total, onAbrir }) => {
    const max = Math.max(...items.map((x) => x[1]), 1);
    return items.map(([rot, n, color]) => {
        const Tag = onAbrir ? 'button' : 'span';
        return (
            <Tag key={rot} className="tc-barra sa-barra" {...(onAbrir ? { type: 'button', onClick: () => onAbrir(rot) } : {})}>
                <span className="tc-barra-nom">{rot}</span>
                <span className="sa-pista" style={{ '--c': color || 'var(--brand-secondary)' }}><i style={{ width: `${(100 * n) / max}%` }} /></span>
                <b>{num(n)}</b>
                <small>{pct(n, total) ?? '—'}%</small>
            </Tag>
        );
    });
};

/** Por qué no califican: lo que respondieron a la apertura los descalificados, y quién los descalificó. */
export const PorQue = ({ d, ver }) => {
    const [corte, setCorte] = useState('todas');
    const c = corte === 'todas' ? null : d.claves.find((x) => x.clave === corte);
    const resp = c ? c.respuestas : d.respuestas;
    const total = c ? c.descalificados : d.setting.descalificados;
    const apertura = c ? c.desc_apertura : d.setting.desc_apertura;
    const setter = c ? c.desc_setter : d.setting.desc_setter;
    const clave = c?.clave;
    const top = resp[0];
    // Las pestañas: las de más descalificados y, siempre, la de Estados Unidos (campañas «… | US», como MEMORY).
    const esUS = (x) => x.clave === 'MEMORY' || (x.funnels || []).some((f) => f.variante === 'US');
    const conDesc = d.claves.filter((x) => x.descalificados > 0).sort((a, b) => b.descalificados - a.descalificados);
    const principales = d.claves.filter((x) => x.descalificados >= 20).slice(0, 4);
    const pestanas = [...principales, ...conDesc.filter((x) => esUS(x) && !principales.includes(x)).slice(0, 1)];
    const rotulo = (x) => (esUS(x) ? `${BANDERA.US} ${x.nombre}` : x.nombre);
    const enPestana = corte === 'todas' || pestanas.some((x) => x.clave === corte);
    return (
        <Panel id="p-porque" className="tc-c7" cab={
            <PanelCab titulo="Por qué no califican" ayuda="Lo primero que respondieron después de la palabra los descalificados del período. Tocá una barra para ver esas personas y lo que escribieron.">
                <span className="sa-pq-cortes">
                    <Tabs valor={corte} onChange={setCorte} aria="Palabra clave"
                        ops={[['todas', <>Todas<span className="tc-cuenta">{d.setting.descalificados}</span></>], ...pestanas.map((x) => [x.clave, rotulo(x)])]} />
                    <Select size="sm" label="Todas las palabras clave" placeholder="Otra palabra"
                        className={enPestana ? undefined : 'sa-pq-sel-activo'}
                        value={enPestana ? '' : corte}
                        options={[{ value: '', label: 'Otra palabra' }, ...conDesc.map((x) => ({ value: x.clave, label: rotulo(x), meta: num(x.descalificados) }))]}
                        onChange={(k) => setCorte(k || 'todas')} />
                </span>
            </PanelCab>
        }>
            {!total ? <Vacio texto="Sin descalificados en el período." /> : (
                <>
                    <div className="tc-pq">
                        <div>
                            <Barras items={resp.map(([k, n]) => [k, n, COLOR_RESPUESTA[k] || 'var(--text-muted)'])} total={total}
                                onAbrir={(k) => ver('respuesta', { clave, valor: k, titulo: `Respondieron «${k}»${clave ? ` · ${clave}` : ''}` })} />
                        </div>
                        <div>
                            <div className="tc-pq-cab"><span className="tc-rot">Quién descalificó</span></div>
                            <Fichas className="mg-tira--panel" cols={1} items={[
                                { clave: 'apertura', Icono: Zap, rot: 'La apertura', valor: num(apertura), pct: pct(apertura, total), color: v('brand-secondary'),
                                    onClick: () => ver('desc_apertura', { clave, titulo: 'Los descalificó la apertura' }) },
                                { clave: 'setter', Icono: Hand, rot: 'El setter', valor: num(setter), pct: pct(setter, total), color: v('info'),
                                    onClick: () => ver('desc_setter', { clave, titulo: 'Los descalificó el setter' }) },
                            ]} />
                        </div>
                    </div>
                    {top && <div className="sa-lectura"><b>{pct(top[1], total)}% de los descalificados: «{top[0]}»</b> ({num(top[1])} de {num(total)}).</div>}
                </>
            )}
        </Panel>
    );
};

/** Las agendas de Setting por el prefijo del WhatsApp; la barra verde, las que se presentaron. */
/** El cash de Setting por país (Mario, 11/12/2026): cuánto del cash cobrado deja cada país, de todas o de una palabra. */
const CashPais = ({ d, ver, clave }) => {
    const nombre = (k) => d.nombres_pais?.[k] || k;
    const claves = clave === 'todas' ? d.claves : d.claves.filter((x) => x.clave === clave);
    const t = {};
    claves.forEach((c) => (c.paises_ventas || []).forEach(([k, n, cash]) => {
        t[k] = t[k] || { key: k, ventas: 0, cash: 0 };
        t[k].ventas += n;
        t[k].cash += cash;
    }));
    const filas = Object.values(t).sort((a, b) => b.cash - a.cash);
    const total = filas.reduce((a, f) => a + f.cash, 0);
    const max = Math.max(...filas.map((f) => f.cash), 1);
    if (!filas.length) return <Vacio texto="Sin ventas en el período." />;
    return (
        <>
            <div className="sa-ppx sa-ppx-cab sa-ppx-cash"><span>País</span><span>Cash</span><span>%</span><span>Ventas</span><span>Ticket</span></div>
            {filas.map((f, i) => (
                <button key={f.key} type="button" className="sa-ppx sa-ppx-cash" style={{ '--i': i }}
                    title={`${nombre(f.key)}: ${usd(f.cash)} de ${usd(total)} (${pct(f.cash, total) ?? '—'}%) · ${f.ventas} ventas`}
                    onClick={() => ver('ventas', { clave: clave === 'todas' ? undefined : clave, titulo: `Ventas${clave === 'todas' ? '' : ` · ${claves[0]?.nombre}`}` })}>
                    <span className="sa-ppx-pais"><em>{BANDERA[f.key] || '🏳️'}</em>{nombre(f.key)}</span>
                    <span className="sa-ppx-barra sa-ppx-barra-cash">
                        <span style={{ width: `${(100 * f.cash) / max}%` }} />
                        <small>{usd(f.cash)}</small>
                    </span>
                    <span className="sa-ppx-n sa-ppx-pct">{pct(f.cash, total) ?? '—'}%</span>
                    <span className="sa-ppx-n">{f.ventas}</span>
                    <span className="sa-ppx-n">{usd(f.ventas ? f.cash / f.ventas : null)}</span>
                </button>
            ))}
        </>
    );
};

export const Paises = ({ d, ver }) => {
    const [vista, setVista] = useState('agendas');
    const [clave, setClave] = useState('todas');
    const max = Math.max(...d.paises.map((p) => p.agendas), 1);
    const conVentas = d.claves.filter((x) => (x.paises_ventas || []).length);
    return (
        <Panel id="p-paises" className="tc-c5" cab={(
            <PanelCab titulo="Por país" ayuda="País por el código del WhatsApp. Agendas: la barra verde, las que se presentaron; cayeron, no show y canceladas. Cash: cuánto del cash de Setting dejó cada país, de todas las palabras o de una.">
                <span className="sa-ck-ctrl">
                    {vista === 'cash' && conVentas.length > 0 && (
                        <Select size="sm" label="Palabra clave" value={clave} onChange={(k) => setClave(k || 'todas')}
                            options={[{ value: 'todas', label: 'Todas' }, ...conVentas.map((x) => ({ value: x.clave, label: x.nombre, meta: usd(x.new_cash) }))]} />
                    )}
                    <Tabs valor={vista} onChange={setVista} aria="Qué mirar por país" ops={[['agendas', 'Agendas'], ['cash', 'Cash']]} />
                </span>
            </PanelCab>
        )}>
            {vista === 'cash' ? <CashPais d={d} ver={ver} clave={clave} /> : !d.paises.length ? <Vacio texto="Sin agendas en el período." /> : (
                <>
                    <div className="sa-ppx sa-ppx-cab"><span>País</span><span>Agendas · presentes</span><span>Show up</span><span>Cayeron</span></div>
                    {d.paises.map((p) => (
                        <button key={p.key} type="button" className="sa-ppx" onClick={() => ver('pais', { valor: p.key, titulo: `Agendas de ${p.label}` })}>
                            <span className="sa-ppx-pais"><em>{BANDERA[p.key] || '🏳️'}</em>{p.label}</span>
                            <span className="sa-ppx-barra">
                                <span style={{ width: `${(100 * p.agendas) / max}%` }}><i style={{ width: `${(100 * p.presentes) / p.agendas}%` }} /></span>
                                <small>{p.agendas}</small>
                            </span>
                            <span className="sa-ppx-n">{pct(p.presentes, p.agendas)}%</span>
                            <span className="sa-ppx-n" title={`No show ${p.no_show} · canceladas ${p.canceladas}`}>{p.no_show + p.canceladas || '—'}</span>
                        </button>
                    ))}
                </>
            )}
        </Panel>
    );
};

/** ¿El segmento predice la venta? A/B/C/D de las agendas de todas las fuentes en el último mes y medio. */
export const Segmentos = ({ d, ver }) => {
    const { filas, desde, hasta } = d.segmentos;
    const visibles = filas.filter((f) => f.agendas);
    const mejor = visibles.reduce((m, f) => (pct(f.ventas, f.show_up) > pct(m?.ventas || 0, m?.show_up || 0) ? f : m), null);
    const ventas = visibles.reduce((a, f) => a + f.ventas, 0);
    return (
        <Panel id="p-segs" cab={
            <PanelCab titulo="¿El segmento predice la venta?" ayuda="Agendas de todas las fuentes del último mes y medio: hace falta ese volumen para que el cierre diga algo. El número grande es el cierre (ventas sobre presentes).">
                <span className="tc-mut" style={{ fontSize: 12 }}>{dia(desde)} – {dia(hasta)}</span>
            </PanelCab>
        }>
            {!visibles.length ? <Vacio texto="Sin agendas con segmento." /> : (
                <>
                    <div className="sa-sgs">
                        {visibles.map((f) => (
                            <button key={f.segmento} type="button" className="sa-sgs-item" style={{ '--c': COLOR_SEGMENTO[f.segmento] || 'var(--info)' }}
                                onClick={() => ver('segmento', { valor: f.segmento, titulo: `Agendas del segmento ${f.label}` })}>
                                <span className="sa-sgs-cab"><span className="sa-sgs-letra">{f.label}</span>{f.agendas} agendas</span>
                                <b>{pct(f.ventas, f.show_up) ?? '—'}%</b>
                                <span className="sa-med"><span>Show up</span><span className="sa-pista" style={{ '--c': 'var(--info)' }}><i style={{ width: `${pct(f.show_up, f.agendas)}%` }} /></span><b>{pct(f.show_up, f.agendas)}%</b></span>
                                <span className="sa-med"><span>Ventas</span><span className="sa-pista"><i style={{ width: `${pct(f.ventas, ventas)}%` }} /></span><b>{f.ventas}</b></span>
                            </button>
                        ))}
                    </div>
                    {mejor && ventas > 0 && (
                        <div className="sa-lectura"><b>{mejor.label} cierra el {pct(mejor.ventas, mejor.show_up)}% y trae {mejor.ventas} de las {ventas} ventas.</b></div>
                    )}
                </>
            )}
        </Panel>
    );
};
