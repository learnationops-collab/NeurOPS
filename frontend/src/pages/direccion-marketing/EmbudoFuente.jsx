import { Bars, CifraConCuenta, Panel } from '../../components/standard';
import { formatear } from '../admin/marketing/anuncios/metricas';
import { SETTING, WORKSHOP } from '../admin/marketing/todos/comparacion';

// Los pasos de cada fuente y la lista que abre cada uno (`fuentes_registros_service.METRICAS`).
const PASOS = {
    setting: [
        { k: 'leads', m: 'leads', l: 'Leads' },
        { k: 'calificados', m: 'calificados', l: 'Calificados' },
        { k: 'agendas', m: 'agendas', l: 'Agendas' },
        { k: 'show_up', m: 'show_up', l: 'Se presentaron' },
        { k: 'ventas_asistieron', m: 'ventas_asistieron', l: 'Compraron' },
    ],
    workshop: [
        { k: 'leads', m: 'leads', l: 'Clics al grupo' },
        { k: 'agendas', m: 'agendas', l: 'Agendas' },
        { k: 'show_up', m: 'show_up', l: 'Se presentaron' },
        { k: 'ventas_asistieron', m: 'ventas_asistieron', l: 'Compraron' },
    ],
};

/**
 * Un embudo de una fuente (Mario, Stats numbers 09/11): cada paso con su número, el % que pasa del anterior y cuánto costó
 * cada uno (gasto ÷ el paso). Cada fila abre la lista del paso. Abajo, New Cash, gasto y ROAS New Cash.
 */
const EmbudoFuente = ({ fuente, moneda, ver }) => {
    const { color, label } = fuente.key === 'setting' ? SETTING : WORKSHOP;
    const d = (v) => formatear(v, 'money', moneda);
    const pasos = PASOS[fuente.key];
    const items = pasos.map((p, i) => {
        const n = Number(fuente[p.k]) || 0;
        const previo = i ? Number(fuente[pasos[i - 1].k]) || 0 : null;
        const paso = previo ? `${((n / previo) * 100).toFixed(1).replace('.', ',')}% pasan` : null;
        const costo = fuente.gasto > 0 && n ? `${d(fuente.gasto / n)} c/u` : null;
        return {
            key: p.m, value: n, label: p.l, color, display: formatear(n, 'num'),
            detail: [paso, costo].filter(Boolean).join(' · '),
            title: `Ver la lista: ${p.l}`,
        };
    });
    const titulo = (m) => `${pasos.find((p) => p.m === m)?.l} · ${label}`;
    return (
        <Panel className="dm-embudo dm-entra" style={{ '--dm-c': color }}>
            <div className="dm-embudo__cab">
                <h3 className="t-h3" style={{ color }}>{label}</h3>
                <CifraConCuenta metrica="gasto" titulo={`Gasto en Meta · ${label}`} onVer={(m, t) => ver({ fuentes: [fuente.key], metrica: m }, t)}
                    className="mut">{`${d(fuente.gasto)} gastados`}</CifraConCuenta>
            </div>
            <Bars variant="rows" scale="sqrt" label={`Embudo de ${label}`} items={items}
                onSelect={(m) => ver({ fuentes: [fuente.key], metrica: m }, titulo(m))} />
            <div className="dm-embudo__pie">
                <span>New Cash <b>{d(fuente.new_cash)}</b></span>
                <span>ROAS New Cash <b>{formatear(fuente.roas_new_cash, 'veces')}</b></span>
                <span>Costo por venta <b>{d(fuente.costo_venta)}</b></span>
            </div>
        </Panel>
    );
};

export default EmbudoFuente;
