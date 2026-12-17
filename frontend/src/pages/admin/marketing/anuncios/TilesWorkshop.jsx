import { Banknote, CalendarCheck, Coins, Inbox, PiggyBank, Repeat, ShoppingBag, Sparkles, Ticket } from 'lucide-react';
import { SkeletonKpi } from '../../../../components/standard';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import api from '../../../../services/api';
import { Fichas } from '../../../comercial/components/MiniGraficos';
import { Tile, v } from '../../../comercial/components/PiezasAnalizar';
import { TilesCierre } from '../setting-analizar/Cierre';
import { colorRoas, div, num, roas, usd, veces } from '../setting-analizar/cuentas';
import '../setting-analizar/analizarSetting.css';
import '../setting-analizar/cierre.css';

const pedirCierre = (desde, hasta, config = {}) =>
    api.get('/marketing/anuncios/workshop/cierre', { params: { desde, hasta }, ...config }).then((r) => r.data);

/**
 * Workshop › Dashboard (Mario, 17/12/2026), con la forma del de Setting. Arriba: leads entrantes y costo por lead, costo
 * por agenda y por venta, Cash collected (todo lo cobrado de clientes de Workshop, por origen y en neto, como «Ingresos
 * por fuente») partido en new cash, señas y cuotas con el ticket, y ROAS (new cash ÷ gasto) con ROI e inversión. Abajo,
 * lo que pasa en las llamadas de Workshop del período: show up, presentación y close rate (`setting_cierre_service.totales`).
 * `fuente`: la fila «workshop» de `fuentes_service`. `onVer(metrica, titulo)` abre la lista de esa cifra.
 */
const TilesWorkshop = ({ fuente: f, desde, hasta, version = 0, onVer }) => {
    const { datos: cierre } = useDatosCacheados(`mk:workshop-cierre:${desde}:${hasta}`,
        (signal) => pedirCierre(desde, hasta, { signal }), { version });
    if (!f) {
        return <div className="tc-kpis sa-tiles sa-tiles--4">{[0, 1, 2, 3].map((i) => <SkeletonKpi key={i} className="kpi" step={i} detail />)}</div>;
    }
    const total = f.cash_total || 0;
    const senas = f.senas_monto || 0;
    const ventasNuevas = Math.max((f.new_cash || 0) - senas, 0);
    const tasaCom = cierre?.comisiones?.closer ?? 0.1;
    const roasX = roas(f.new_cash, f.gasto);
    const roi = f.gasto ? (total * (1 - tasaCom) - f.gasto) / f.gasto : null;
    const ver = (que, { titulo }) => onVer(que, titulo);
    return (
        <>
            <div className="tc-kpis sa-tiles sa-tiles--4">
                <Tile label="Leads entrantes" valor={num(f.leads)} color={v('info')}
                    help="Los clics al grupo de WhatsApp desde las landings de los anuncios de Workshop. Costo por lead: gasto ÷ leads."
                    humo={[v('info'), v('brand-secondary'), v('success'), v('brand-primary')]}
                    ver={() => onVer('leads', 'Leads de Workshop')}
                    sub={<Fichas cols={2} items={[
                        { clave: 'cpl', Icono: Coins, rot: 'Costo por lead', valor: usd(f.cpl), color: v('warning') },
                        { clave: 'ag', Icono: CalendarCheck, rot: 'Agendas', valor: num(f.agendas), color: v('brand-secondary'),
                            onClick: () => onVer('agendas', 'Agendas de Workshop') },
                    ]} />} />
                <Tile label="Costo por agenda" valor={usd(f.costo_agenda)} color={v('brand-secondary')}
                    help="El gasto de los anuncios de Workshop dividido las agendas (por fecha de alta) y las ventas (pay in full y split)."
                    humo={[v('brand-secondary'), v('warning'), v('info'), v('brand-primary')]}
                    ver={() => onVer('agendas', 'Agendas de Workshop')}
                    sub={<Fichas cols={2} items={[
                        { clave: 'cv', Icono: ShoppingBag, rot: 'Por venta', valor: usd(f.costo_venta), color: v('warning') },
                        { clave: 'v', Icono: ShoppingBag, rot: 'Ventas', valor: num(f.ventas), color: v('success'),
                            onClick: () => onVer('ventas', 'Ventas de Workshop') },
                    ]} />} />
                <Tile label="Cash collected" valor={usd(total)} color={v('success')}
                    help="Todo lo cobrado en el período de clientes que vinieron por Workshop (por la agenda que los trajo, como «Ingresos por fuente»), neto de la pasarela. New cash: pay in full y split de clientes nuevos. Señas: los adelantos de clientes nuevos. Cuotas y otros: cuotas, upsells y renovaciones de ventas de antes. Ticket: new cash sin señas ÷ ventas."
                    humo={[v('success'), v('brand-secondary'), v('warning'), v('info')]}
                    ver={() => onVer('cash_total', 'Cash collected de Workshop')}
                    sub={<Fichas cols={4} items={[
                        { clave: 'nc', Icono: Sparkles, rot: 'New cash', valor: usd(ventasNuevas), color: v('success'),
                            titulo: `Pay in full y split · con las señas: ${usd(f.new_cash)}`, onClick: () => onVer('new_cash', 'New cash de Workshop') },
                        { clave: 'sn', Icono: Banknote, rot: 'Señas', valor: usd(senas), color: v('brand-secondary'),
                            onClick: () => onVer('new_cash', 'New cash de Workshop') },
                        { clave: 'cu', Icono: Repeat, rot: 'Cuotas y otros', valor: usd(Math.max(total - (f.new_cash || 0), 0)), color: v('info'),
                            titulo: 'Cuotas, upsells y renovaciones de ventas de antes', onClick: () => onVer('cash_anterior', 'Cuotas y otros de Workshop') },
                        { clave: 'tk', Icono: Ticket, rot: 'Ticket', valor: usd(div(ventasNuevas, f.ventas)), color: v('warning'), titulo: `${num(f.ventas)} ventas` },
                    ]} />} />
                <Tile label="ROAS" valor={veces(roasX)} color={colorRoas(roasX)}
                    help={`New cash (señas, pay in full y split) ÷ gasto en anuncios: lo que rinde el anuncio. ROI: todo el cash collected, menos la comisión de closing (${Math.round(tasaCom * 100)}%) y el gasto, sobre el gasto. Inversión: el gasto en los anuncios de Workshop.`}
                    humo={[v('brand-secondary'), v('success'), v('warning'), v('brand-primary')]}
                    ver={() => onVer('gasto', 'Gasto de Workshop')}
                    sub={<Fichas cols={2} items={[
                        { clave: 'roi', Icono: PiggyBank, rot: 'ROI', valor: veces(roi), color: roi == null ? v('text-muted') : roi >= 1 ? v('success') : roi >= 0 ? v('warning') : v('error'),
                            titulo: `ROAS con todo el cash: ${veces(roas(total, f.gasto))}` },
                        { clave: 'inv', Icono: Inbox, rot: 'Inversión', valor: usd(f.gasto), color: v('warning'), titulo: `${num(f.anuncios)} anuncios en Meta`,
                            onClick: () => onVer('gasto', 'Gasto de Workshop') },
                    ]} />} />
            </div>
            {cierre ? <TilesCierre t={cierre.total} ver={ver} de="Workshop" /> : (
                <div className="tc-kpis sa-tiles sa-tiles-cierre">{[0, 1, 2].map((i) => <SkeletonKpi key={i} className="kpi" step={i} detail />)}</div>
            )}
        </>
    );
};

export default TilesWorkshop;
