import { Fragment, useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { Panel, PanelCab, Tabs } from '../../../comercial/components/PiezasAnalizar';
import { COLUMNAS } from './columnasClaves';
import { sinDms, sinPalabra } from './cuentas';
import EnMeta from './EnMeta';
import PaisesDeClave from './PaisesDeClave';
import { useColumnas } from './useColumnas';

const SUMAS = ['entrantes', 'cualificados', 'agendas', 'ventas', 'gasto', 'meta_mensajes', 'new_cash'];
const POR_KEY = Object.fromEntries(COLUMNAS.map((c) => [c.key, c]));
const ANCHO_PALABRA = 236;

/**
 * Palabras clave (ADR-W486): cada fila con su costo por lead, por cualificado, por agenda y por venta, el cash collected y
 * el ROAS. La flecha abre de qué países vienen sus agendas y ventas; el nombre, la ficha. Las columnas se mueven y se
 * achican (`useColumnas`). «Activas»: palabras con algún anuncio activo en Meta.
 */
const TablaClaves = ({ d, ver, cuadre, ficha }) => {
    const [todas, setTodas] = useState(false);
    const [abiertas, setAbiertas] = useState(() => new Set());
    const col = useColumnas('sa-claves-columnas', COLUMNAS);
    const landings = new Set(sinDms(d).map((c) => c.clave));
    const filas = d.claves.filter((c) => todas || c.activos > 0);
    const sinPal = sinPalabra(d);
    const s = { gasto: sinPal.reduce((a, c) => a + c.gasto, 0), mensajes: sinPal.reduce((a, c) => a + c.mensajes, 0) };
    const t = Object.fromEntries(SUMAS.map((k) => [k, filas.reduce((a, c) => a + (c[k] || 0), 0) + (d.otras[k] || 0)]));
    const abrir = (que, c, rot) => () => ver(que, { clave: c.clave, titulo: `${rot} · ${c.nombre}` });
    const h = { ver, cuadre, abrir, landings };
    const cols = col.orden.map((k) => POR_KEY[k]);
    const anchoTotal = ANCHO_PALABRA + cols.reduce((a, x) => a + col.ancho(x.key), 0);
    const alternar = (k) => setAbiertas((a) => { const n = new Set(a); if (n.has(k)) n.delete(k); else n.add(k); return n; });
    const celdas = (fn) => cols.map((x) => <td key={x.key}>{fn(x) ?? '—'}</td>);

    return (
        <Panel id="p-claves" cab={
            <PanelCab titulo="Palabras clave" ayuda="La flecha abre de qué países vienen las agendas y las ventas; el nombre, la ficha. Arrastrá un encabezado para moverlo y su borde para achicarlo.">
                <div className="sa-cab-der">
                    {col.cambiado && (
                        <button type="button" className="sa-icono" onClick={col.restablecer} title="Volver al orden y ancho original" aria-label="Volver al orden y ancho original">
                            <RotateCcw size={14} aria-hidden="true" />
                        </button>
                    )}
                    <Tabs valor={todas ? 'todas' : 'activas'} onChange={(x) => setTodas(x === 'todas')} aria="Qué palabras"
                        ops={[['activas', 'Activas'], ['todas', 'Todas']]} />
                </div>
            </PanelCab>
        }>
            <div className="sa-tw sa-tw--cols">
                <table style={{ width: anchoTotal }}>
                    <colgroup>
                        <col style={{ width: ANCHO_PALABRA }} />
                        {cols.map((x) => <col key={x.key} style={{ width: col.ancho(x.key) }} />)}
                    </colgroup>
                    <thead><tr>
                        <th>Palabra</th>
                        {cols.map((x) => (
                            <th key={x.key} {...col.propsCabecera(x.key)} title={x.ayuda ? `${x.ayuda}\nArrastrá para mover.` : 'Arrastrá para mover.'}>
                                <span className="sa-th">{x.rot}</span>
                                <span className="sa-borde" {...col.propsBorde(x.key, x.rot)} />
                            </th>
                        ))}
                    </tr></thead>
                    <tbody>
                        {filas.map((c) => {
                            const abierta = abiertas.has(c.clave);
                            return (
                                <Fragment key={c.clave}>
                                    <tr className={`${c.activos ? '' : 'sa-pausa'}${abierta ? ' sa-abierta' : ''}`}>
                                        <td>
                                            <span className="sa-kw-celda">
                                                <button type="button" className="sa-flecha" aria-expanded={abierta} onClick={() => alternar(c.clave)}
                                                    aria-label={`${abierta ? 'Cerrar' : 'Ver'} países de ${c.nombre}`}>
                                                    <ChevronRight size={14} aria-hidden="true" />
                                                </button>
                                                <button type="button" className="sa-kw" onClick={() => ficha(c.clave)}>
                                                    <b>{c.nombre}</b>
                                                </button>
                                                <EnMeta c={c} />
                                            </span>
                                        </td>
                                        {celdas((x) => x.fila(c, h))}
                                    </tr>
                                    {abierta && (
                                        <tr className="sa-desplegada">
                                            <td colSpan={cols.length + 1}><PaisesDeClave c={c} d={d} ver={ver} /></td>
                                        </tr>
                                    )}
                                </Fragment>
                            );
                        })}
                        {d.otras.claves > 0 && (
                            <tr>
                                <td><span className="sa-kw sa-kw--fija" title={d.otras.nombres.join(', ')}><b>Otras, sin gasto</b><small>{d.otras.claves} palabras</small></span></td>
                                {celdas((x) => x.otras?.(d.otras, h))}
                            </tr>
                        )}
                        {sinPal.length > 0 && (
                            <tr>
                                <td><span className="sa-kw sa-kw--fija" title={sinPal.map((c) => c.anuncio).join(', ')}><b>Sin palabra clave</b><small>{sinPal.length} anuncios</small></span></td>
                                {celdas((x) => x.sin?.(s, h))}
                            </tr>
                        )}
                        <tr className="sa-suma">
                            <td>Total</td>
                            {celdas((x) => x.total(t, h))}
                        </tr>
                    </tbody>
                </table>
            </div>
        </Panel>
    );
};

export default TablaClaves;
