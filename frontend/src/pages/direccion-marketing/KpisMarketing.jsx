import { CifraConCuenta, Grid, Kpi } from '../../components/standard';
import { formatear } from '../admin/marketing/anuncios/metricas';
import Contador from './Contador';

const AMBAS = ['setting', 'workshop'];
const suma = (fuentes, k) => AMBAS.reduce((t, f) => t + (Number(fuentes[f]?.[k]) || 0), 0);
const div = (a, b) => (b ? a / b : null);

/**
 * Las cinco cifras del mes (Mario, Post-venta 12/11): close rate, New Cash, CAC, costo por lead y ROAS New Cash, de Setting y
 * Workshop juntos. Cada tarjeta abre su lista (`ver({ fuentes, metrica }, titulo)`) y la cuenta va en el tooltip.
 */
const KpisMarketing = ({ fuentes, moneda, ver }) => {
    const d = (v) => formatear(v, 'money', moneda);
    const n = (v) => formatear(Math.round(v), 'num');
    const pct = (v) => `${Number(v).toFixed(1).replace('.', ',')}%`;
    const veces = (v) => `${Number(v).toFixed(2).replace('.', ',')}x`;
    const t = {
        show: suma(fuentes, 'show_up'), compraron: suma(fuentes, 'ventas_asistieron'), newCash: suma(fuentes, 'new_cash'),
        gasto: suma(fuentes, 'gasto'), compradores: suma(fuentes, 'clientes_nuevos'), leads: suma(fuentes, 'leads'),
    };
    const abre = (metrica, titulo) => () => ver({ fuentes: AMBAS, metrica }, titulo);
    const onVer = (m, titulo) => ver({ fuentes: AMBAS, metrica: m }, titulo);
    const kpis = [
        { label: 'Close rate', valor: div(t.compraron * 100, t.show), formato: pct, abrir: abre('ventas_asistieron', 'Compraron tras asistir'),
          cuenta: { a: { t: `${n(t.compraron)} compraron`, m: 'ventas_asistieron', titulo: 'Compraron tras asistir' },
                    b: { t: `${n(t.show)} se presentaron`, m: 'show_up', titulo: 'Show up' } } },
        { label: 'New Cash', valor: t.newCash, formato: d, abrir: abre('new_cash', 'New Cash'), detalle: 'neto, ventas nuevas' },
        { label: 'CAC', valor: div(t.gasto, t.compradores), formato: d, abrir: abre('new_cash', 'Compradores'),
          cuenta: { a: { t: `${d(t.gasto)} gastados`, m: 'gasto', titulo: 'Gasto en Meta' },
                    b: { t: `${n(t.compradores)} compradores`, m: 'new_cash', titulo: 'Compradores' } } },
        { label: 'Costo por lead', valor: div(t.gasto, t.leads), formato: d, abrir: abre('gasto', 'Gasto en Meta'),
          cuenta: { a: { t: `${d(t.gasto)} gastados`, m: 'gasto', titulo: 'Gasto en Meta' },
                    b: { t: `${n(t.leads)} leads`, m: 'leads', titulo: 'Leads' } } },
        { label: 'ROAS New Cash', valor: div(t.newCash, t.gasto), formato: veces, abrir: abre('new_cash', 'New Cash'),
          cuenta: { a: { t: `${d(t.newCash)} de New Cash`, m: 'new_cash', titulo: 'New Cash' },
                    b: { t: `${d(t.gasto)} gastados`, m: 'gasto', titulo: 'Gasto en Meta' } } },
    ];
    return (
        <Grid variant="kpis" className="dm-kpis">
            {kpis.map((k, i) => (
                <Kpi key={k.label} label={k.label} onSelect={k.abrir} selectLabel="Ver lista" className={`dm-entra dm-i${i}`}
                    valueText={k.valor == null ? '—' : k.formato(k.valor)}
                    value={k.valor == null ? '—' : <Contador valor={k.valor} formato={k.formato} />}>
                    {k.cuenta
                        ? <small onClick={(e) => e.stopPropagation()}><CifraConCuenta cuenta={k.cuenta} onVer={onVer}>{`${k.cuenta.a.t} ÷ ${k.cuenta.b.t}`}</CifraConCuenta></small>
                        : <small>{k.detalle}</small>}
                </Kpi>
            ))}
        </Grid>
    );
};

export default KpisMarketing;
