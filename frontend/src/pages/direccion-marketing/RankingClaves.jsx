import { useMemo, useState } from 'react';
import { Button, CifraConCuenta, Panel, Segmented } from '../../components/standard';
import { formatear, ordenar } from '../admin/marketing/anuncios/metricas';
import useFlip from './useFlip';

const ORDENES = [
    { value: 'roas_new_cash', label: 'Por ROAS', dir: 'desc' },
    { value: 'costo_agenda', label: 'Por costo por agenda', dir: 'asc' },
    { value: 'pct_calificados', label: 'Por % calificados', dir: 'desc' },
    { value: 'gasto', label: 'Por gasto', dir: 'desc' },
];
const TOPE = 12;
// Semáforo del ROAS: verde desde 3x, amarillo desde 1x (recupera lo gastado), rojo abajo.
const tono = (r) => (r == null ? '' : r >= 3 ? 'dm-bien' : r >= 1 ? 'dm-medio' : 'dm-mal');

/**
 * Palabras clave de Setting (Mario, Estrategia 16/11 y 23/11; antes lo armaba Kerwin a mano): una fila por palabra con leads,
 * % calificados, agendas, costo por agenda, ventas, costo por venta, gasto y ROAS New Cash. Se ordena por lo que se elija
 * (las filas se deslizan a su lugar) y cada cifra abre su lista acotada a la palabra.
 */
const RankingClaves = ({ claves, moneda, ver }) => {
    const [orden, setOrden] = useState('roas_new_cash');
    const [todas, setTodas] = useState(false);
    const dir = ORDENES.find((o) => o.value === orden).dir;
    const filas = useMemo(() => ordenar(claves, orden, dir), [claves, orden, dir]);
    const visibles = todas ? filas : filas.slice(0, TOPE);
    const caja = useFlip(`${orden}-${todas}`);
    const d = (v) => formatear(v, 'money', moneda);
    const n = (v) => formatear(v, 'num');
    const cifra = (f, metrica, texto, titulo) => (
        <CifraConCuenta metrica={metrica} titulo={`${titulo} · ${f.nombre}`} className="num"
            onVer={(m, t) => ver({ fuentes: ['setting'], metrica: m, clave: f.clave }, t)}>{texto}</CifraConCuenta>
    );
    return (
        <Panel className="dm-claves dm-entra">
            <div className="dm-cab">
                <h3 className="t-h3">Palabras clave</h3>
                <Segmented size="sm" label="Ordenar las palabras clave" value={orden} onChange={setOrden}
                    options={ORDENES.map(({ value, label }) => ({ value, label }))} />
            </div>
            <div className="dm-tabla" ref={caja} role="table" aria-label="Palabras clave de Setting">
                <div className="dm-fila dm-fila--cab" role="row" data-orden={orden}>
                    {['Palabra', 'Leads', '% calificados', 'Agendas', '$ por agenda', 'Ventas', '$ por venta', 'Gasto', 'ROAS'].map((c) =>
                        <span key={c} role="columnheader">{c}</span>)}
                </div>
                {visibles.map((f, i) => (
                    <div key={f.clave} data-flip={f.clave} role="row" className={`dm-fila dm-entra${f.roas_new_cash != null && f.roas_new_cash < 1 ? ' dm-fila--pierde' : ''}`}
                        style={{ '--dm-j': Math.min(i, 12) }} data-orden={orden}>
                        <b role="cell">{f.nombre}</b>
                        <span role="cell">{cifra(f, 'leads', n(f.entrantes), 'Leads')}</span>
                        <span role="cell" className="dm-calif">
                            <i style={{ '--dm-w': `${Math.min(100, f.pct_calificados || 0)}%` }} aria-hidden="true" />
                            {cifra(f, 'calificados', formatear(f.pct_calificados, 'pct'), 'Calificados')}
                        </span>
                        <span role="cell">{cifra(f, 'agendas', n(f.agendas), 'Agendas')}</span>
                        <span role="cell" className="num">{d(f.costo_agenda)}</span>
                        <span role="cell">{cifra(f, 'ventas', n(f.ventas), 'Ventas')}</span>
                        <span role="cell" className="num">{d(f.costo_venta)}</span>
                        <span role="cell">{cifra(f, 'gasto', d(f.gasto), 'Gasto en Meta')}</span>
                        <span role="cell" className={`num dm-roas ${tono(f.roas_new_cash)}`}>
                            {cifra(f, 'new_cash', formatear(f.roas_new_cash, 'veces'), 'New Cash')}
                        </span>
                    </div>
                ))}
            </div>
            {filas.length > TOPE && (
                <Button variant="ghost" onClick={() => setTodas((v) => !v)}>
                    {todas ? 'Ver las primeras' : `Ver las ${filas.length} palabras`}
                </Button>
            )}
        </Panel>
    );
};

export default RankingClaves;
