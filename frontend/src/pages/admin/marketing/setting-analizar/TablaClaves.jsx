import { useState } from 'react';
import { Panel, PanelCab, Tabs } from '../../../comercial/components/PiezasAnalizar';
import { campanasDe, div, metaDeClave, num, pct, pct1, sinDms, sinPalabra, usd, validado, veredictoDeClave } from './cuentas';

const SUMAS = ['entrantes', 'cualificados', 'agendas', 'ventas', 'gasto', 'meta_mensajes'];

/** Una cifra que abre su lista. */
const Cel = ({ n, children, onClick }) => (n ? <button type="button" className="sa-cel" onClick={onClick}>{children}</button> : <span className="tc-mut">0</span>);
const Marca = ({ v, titulo }) => <span className={`sa-dif sa-${v}`} title={titulo}>!</span>;

/**
 * Palabras clave (ADR-W486): cada fila con su % de cualificación y su costo por cualificado, agenda y venta. Cada cifra abre
 * su lista; el nombre, la ficha con el copy. «!» marca lo que no coincide con Meta. Las palabras sin gasto van juntas en
 * «Otras» y los anuncios sin palabra clave en su propia fila: suman a Meta y no a Work.
 */
const Campanas = ({ lista }) => (lista.length
    ? <small className="sa-camp" title={lista.join('\n')}>{lista[0]}{lista.length > 1 ? ` +${lista.length - 1}` : ''}</small> : null);

const TablaClaves = ({ d, ver, cuadre, ficha }) => {
    const [todas, setTodas] = useState(false);
    const landings = new Set(sinDms(d).map((c) => c.clave));
    const filas = d.claves.filter((c) => todas || c.activos > 0 || c.entrantes >= 10);
    const sinPal = sinPalabra(d);
    const gastoSinPal = sinPal.reduce((a, c) => a + c.gasto, 0);
    const t = Object.fromEntries(SUMAS.map((k) => [k, filas.reduce((a, c) => a + (c[k] || 0), 0) + (d.otras[k] || 0)]));
    const metaPor = (c) => {
        const n = metaDeClave(c);
        if (!n) return '—';
        const vv = veredictoDeClave(c);
        return <>
            <Cel n={n} onClick={() => cuadre(`clave:${c.clave}`)}>{num(n)}</Cel>
            {!validado(vv) && <Marca v={vv} titulo={`Work: ${num(c.conversaciones)} escribieron ${c.nombre}`} />}
        </>;
    };
    const porc = (c) => {
        const p = pct(c.cualificados, c.entrantes);
        if (p == null) return '—';
        const color = p >= 40 ? 'var(--success)' : p >= 30 ? 'var(--info)' : 'var(--error)';
        return (
            <span className="sa-pista-pct">
                <span className="sa-pista" style={{ '--c': color }}><i style={{ width: `${p}%` }} /></span>
                <Cel n onClick={() => ver('cualificados', { clave: c.clave, titulo: `Cualificados · ${c.nombre}` })}>{p}%</Cel>
            </span>
        );
    };
    const abrir = (que, c, rot) => () => ver(que, { clave: c.clave, titulo: `${rot} · ${c.nombre}` });
    return (
        <Panel id="p-claves" cab={
            <PanelCab titulo="Palabras clave" ayuda="Cada cifra abre su lista; el nombre abre la ficha con el copy. «!» marca lo que no coincide con Meta. Meta: sus resultados (clic + vista).">
                <Tabs valor={todas ? 'todas' : 'activas'} onChange={(x) => setTodas(x === 'todas')} aria="Qué palabras"
                    ops={[['activas', 'Activas'], ['todas', 'Todas, también pausadas']]} />
            </PanelCab>
        }>
            <div className="sa-tw">
                <table>
                    <thead><tr>
                        <th>Palabra</th><th>Meta</th><th>Entrantes</th><th>Cualificados</th><th>% cualif.</th><th>$ / cualif.</th>
                        <th>Agendas</th><th>$ / agenda</th><th>Ventas</th><th>$ / venta</th><th>Gasto</th>
                    </tr></thead>
                    <tbody>
                        {filas.map((c) => (
                            <tr key={c.clave} className={c.activos ? undefined : 'sa-pausa'}>
                                <td>
                                    <button type="button" className="sa-kw" onClick={() => ficha(c.clave)}>
                                        <b>{c.nombre}</b><small>{c.activos ? `${c.activos} de ${c.anuncios} activos` : 'Pausada'}</small>
                                        <Campanas lista={campanasDe(d, c.clave)} />
                                    </button>
                                </td>
                                <td>{metaPor(c)}</td>
                                <td><Cel n={c.entrantes} onClick={abrir('entrantes', c, 'Entrantes')}>{num(c.entrantes)}</Cel></td>
                                <td><Cel n={c.cualificados} onClick={abrir('cualificados', c, 'Cualificados')}>{num(c.cualificados)}</Cel></td>
                                <td>{porc(c)}</td>
                                <td>{usd(div(c.gasto, c.cualificados))}</td>
                                <td><Cel n={c.agendas} onClick={abrir('agendas', c, 'Agendas')}>{c.agendas}</Cel></td>
                                <td>{usd(div(c.gasto, c.agendas))}</td>
                                <td><Cel n={c.ventas} onClick={abrir('ventas', c, 'Ventas')}>{c.ventas}</Cel></td>
                                <td>{usd(div(c.gasto, c.ventas))}</td>
                                <td>
                                    <Cel n={c.gasto} onClick={() => (landings.has(c.clave) ? cuadre('gasto') : ver('gasto', { clave: c.clave, titulo: `Gasto · ${c.nombre}` }))}>
                                        {usd(c.gasto)}
                                    </Cel>
                                    {landings.has(c.clave) && <Marca v="rev" titulo="Incluye campañas que no traen DMs (landings)" />}
                                </td>
                            </tr>
                        ))}
                        {d.otras.claves > 0 && (
                            <tr>
                                <td><span className="sa-kw" title={d.otras.nombres.join(', ')}><b>Otras, sin gasto</b><small>{d.otras.claves} palabras</small></span></td>
                                <td>—</td><td>{num(d.otras.entrantes)}</td><td>{num(d.otras.cualificados)}</td>
                                <td>{pct1(d.otras.cualificados, d.otras.entrantes)}</td><td>—</td><td>{d.otras.agendas}</td><td>—</td>
                                <td>{d.otras.ventas}</td><td>—</td><td>—</td>
                            </tr>
                        )}
                        {sinPal.length > 0 && (
                            <tr>
                                <td><span className="sa-kw" title={sinPal.map((c) => c.anuncio).join(', ')}><b>Sin palabra clave</b><small>{sinPal.length} anuncios</small></span></td>
                                <td>{num(sinPal.reduce((a, c) => a + c.mensajes, 0))}</td><td>0</td><td>0</td><td>—</td><td>—</td><td>0</td><td>—</td><td>0</td><td>—</td>
                                <td><Cel n onClick={() => cuadre('gasto')}>{usd(gastoSinPal)}</Cel><Marca v="mal" titulo="Meta gastó y Work no lo reparte" /></td>
                            </tr>
                        )}
                        <tr className="sa-suma">
                            <td>Total</td><td>{num(t.meta_mensajes)}</td><td>{num(t.entrantes)}</td><td>{num(t.cualificados)}</td>
                            <td>{pct1(t.cualificados, t.entrantes)}</td><td>{usd(div(t.gasto, t.cualificados))}</td><td>{t.agendas}</td>
                            <td>{usd(div(t.gasto, t.agendas))}</td><td>{t.ventas}</td><td>{usd(div(t.gasto, t.ventas))}</td><td>{usd(t.gasto)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </Panel>
    );
};

export default TablaClaves;
