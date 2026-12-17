import { Banknote, CalendarCheck, Coins, Inbox, PiggyBank, Repeat, ShoppingBag, Sparkles, Ticket, TrendingUp } from 'lucide-react';
import { SkeletonKpi } from '../../../../components/standard';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Tile, v } from '../../../comercial/components/PiezasAnalizar';
import { TilesCierre } from '../setting-analizar/Cierre';
import { colorRoas, div, num, roas, usd, veces } from '../setting-analizar/cuentas';
import { SETTING, WORKSHOP } from './comparacion';
import '../setting-analizar/analizarSetting.css';
import '../setting-analizar/cierre.css';

const SUMAN = ['leads', 'agendas', 'agendas_alta', 'ventas', 'gasto', 'new_cash', 'senas_monto', 'cash_total'];
const COMISION = { setting: { closer: 0.1, setter: 0.08 }, workshop: { closer: 0.1, setter: 0 } };

/**
 * Todos › Resumen (Mario, 17/12/2026): Setting y Workshop juntos, con los tiles de sus Dashboards. Son los dos embudos de
 * anuncios: Otras (VSL, referidos…) no tiene gasto y queda fuera, así el ROAS es el de lo invertido en Meta. Cada tile
 * dice debajo cuánto pone cada fuente; esas fichas abren su lista. Abajo, las llamadas de las dos fuentes del período (no se
 * parten por segmento: con un segmento elegido, `sinLlamadas` las oculta).
 */
const TilesGeneral = ({ setting: s, workshop: w, cierre, sinLlamadas, onVer }) => {
    const g = Object.fromEntries(SUMAN.map((k) => [k, (s[k] || 0) + (w[k] || 0)]));
    const com = cierre?.comisiones || COMISION;
    const neto = (f, c) => (f.cash_total || 0) * (1 - c.closer - c.setter);
    const roi = g.gasto ? (neto(s, com.setting) + neto(w, com.workshop) - g.gasto) / g.gasto : null;
    const senas = g.senas_monto;
    const ventasNuevas = Math.max(g.new_cash - senas, 0);
    const roasNc = roas(g.new_cash, g.gasto);
    const de = (fuente, metrica, titulo) => () => onVer(fuente.key, metrica, `${titulo} de ${fuente.label}`);
    const lado = (clave, Icono, fuente, valor, metrica, titulo) => ({ clave, Icono, rot: fuente.label, valor, color: fuente.color, onClick: de(fuente, metrica, titulo) });
    return (
        <>
            <div className="tc-kpis sa-tiles sa-tiles--4">
                <Tile label="Leads entrantes" valor={num(g.leads)} color={v('info')}
                    help="Setting: personas que entraron por una palabra clave. Workshop: clics al grupo de WhatsApp de las landings. Costo por lead: el gasto de los dos ÷ los leads de los dos."
                    humo={[v('info'), v('brand-secondary'), v('success'), v('brand-primary')]}
                    sub={<Fichas cols={2} items={[
                        { clave: 'cpl', Icono: Coins, rot: 'Costo por lead', valor: usd(div(g.gasto, g.leads)), color: v('warning') },
                        { clave: 'ag', Icono: CalendarCheck, rot: 'Agendas', valor: num(g.agendas), color: v('brand-secondary'), titulo: `${num(s.agendas)} de Setting · ${num(w.agendas)} de Workshop` },
                        lado('ls', Inbox, SETTING, num(s.leads), 'leads', 'Leads'),
                        lado('lw', Inbox, WORKSHOP, num(w.leads), 'leads', 'Leads'),
                    ]} />} />
                <Tile label="Costo por agenda" valor={usd(div(g.gasto, g.agendas_alta))} color={v('brand-secondary')}
                    help="El gasto de Setting y Workshop ÷ sus agendas (por fecha de alta). Por venta: ÷ las ventas (pay in full y split). Debajo, el costo por agenda de cada una."
                    humo={[v('brand-secondary'), v('warning'), v('info'), v('brand-primary')]}
                    sub={<Fichas cols={2} items={[
                        { clave: 'cv', Icono: ShoppingBag, rot: 'Por venta', valor: usd(div(g.gasto, g.ventas)), color: v('warning') },
                        { clave: 'v', Icono: ShoppingBag, rot: 'Ventas', valor: num(g.ventas), color: v('success'), titulo: `${num(s.ventas)} de Setting · ${num(w.ventas)} de Workshop` },
                        lado('cs', CalendarCheck, SETTING, usd(s.costo_agenda), 'agendas_alta', 'Agendas'),
                        lado('cw', CalendarCheck, WORKSHOP, usd(w.costo_agenda), 'agendas_alta', 'Agendas'),
                    ]} />} />
                <Tile label="Cash collected" valor={usd(g.cash_total)} color={v('success')}
                    help="Todo lo cobrado en el período de clientes de Setting y de Workshop (por la agenda que los trajo, como «Ingresos por fuente» de Closing), neto de la pasarela. New cash: pay in full y split. Señas: los adelantos. Cuotas y otros: cuotas, upsells y renovaciones de ventas de antes. Ticket: new cash sin señas ÷ ventas."
                    humo={[v('success'), v('brand-secondary'), v('warning'), v('info')]}
                    sub={<Fichas cols={4} items={[
                        { clave: 'nc', Icono: Sparkles, rot: 'New cash', valor: usd(ventasNuevas), color: v('success'), titulo: `Pay in full y split · con las señas: ${usd(g.new_cash)}` },
                        { clave: 'sn', Icono: Banknote, rot: 'Señas', valor: usd(senas), color: v('brand-secondary') },
                        { clave: 'cu', Icono: Repeat, rot: 'Cuotas y otros', valor: usd(Math.max(g.cash_total - g.new_cash, 0)), color: v('info'), titulo: 'Cuotas, upsells y renovaciones de ventas de antes' },
                        { clave: 'tk', Icono: Ticket, rot: 'Ticket', valor: usd(div(ventasNuevas, g.ventas)), color: v('warning'), titulo: `${num(g.ventas)} ventas` },
                    ]} />} />
                <Tile label="ROAS new cash" valor={veces(roasNc)} color={colorRoas(roasNc)}
                    help="New cash (señas, pay in full y split) ÷ gasto en anuncios de Setting y Workshop. ROAS total: con todo el cash collected. ROI: todo el cash, menos las comisiones (Setting: closer y setter; Workshop: closer) y el gasto, sobre el gasto."
                    humo={[v('brand-secondary'), v('success'), v('warning'), v('brand-primary')]}
                    sub={<Fichas cols={3} items={[
                        { clave: 'rt', Icono: TrendingUp, rot: 'ROAS total', valor: veces(roas(g.cash_total, g.gasto)), color: colorRoas(roas(g.cash_total, g.gasto)) },
                        { clave: 'roi', Icono: PiggyBank, rot: 'ROI', valor: veces(roi), color: roi == null ? v('text-muted') : roi >= 1 ? v('success') : roi >= 0 ? v('warning') : v('error') },
                        { clave: 'inv', Icono: Coins, rot: 'Inversión', valor: usd(g.gasto), color: v('warning'), titulo: `${usd(s.gasto)} en Setting · ${usd(w.gasto)} en Workshop` },
                    ]} />} />
            </div>
            {sinLlamadas ? null : cierre ? <TilesCierre t={cierre.total} de="Setting y Workshop" /> : (
                <div className="tc-kpis sa-tiles sa-tiles-cierre">{[0, 1, 2].map((i) => <SkeletonKpi key={i} className="kpi" step={i} detail />)}</div>
            )}
        </>
    );
};

export default TilesGeneral;
