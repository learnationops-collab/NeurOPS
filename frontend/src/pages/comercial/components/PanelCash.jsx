import { Megaphone, Ticket } from 'lucide-react';
import { fmt } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Delta } from './VsPrevio';
import { Panel, PanelCab, v } from './PiezasAnalizar';
import { Fichas } from './MiniGraficos';

/**
 * Panel Cash del dashboard comercial, compacto (ADR-W430; nació el 09/11/2026): el dinero del período, neto
 * de la pasarela. El Cash collected con sus días y abajo, en una franja, ticket y CAC (gasto de Meta en Setting
 * y Workshop ÷ clientes nuevos, `datos.adquisicion`; con filtro, su parte del gasto por agendas).
 * Lo que falta cobrar vive en `PanelPorCobrar`: es un saldo, no una cifra del período.
 */

/** Una cifra que abre su lista si tiene destino; si no, solo se lee. */
const Abre = ({ onClick, className, titulo, children }) => (onClick
    ? <button type="button" className={`${className} tc-ir`} onClick={onClick} aria-label={titulo}>{children}</button>
    : <div className={className}>{children}</div>);

const Dias = ({ dias, mejor }) => {
    const tope = Math.max(...dias.map(d => d.cash), 0);
    return (
        <div className="tc-dias" role="img"
            aria-label={mejor ? `Cash por día. Mejor día: ${fmt.money(mejor.cash)}, ${fmt.fecha(mejor.dia)}` : 'Cash por día'}>
            {dias.map((d, i) => (
                <i key={d.dia} title={`${fmt.fecha(d.dia)} · ${fmt.money(d.cash)}`}
                    data-pico={d.cash === tope && tope > 0 ? '1' : undefined} data-cero={d.cash === 0 ? '1' : undefined}
                    style={{ '--i': i, height: `${tope ? Math.max((d.cash / tope) * 100, d.cash ? 8 : 3) : 3}%` }} />
            ))}
        </div>
    );
};

const PanelCash = ({ bloque, previo, adquisicion, irA, className }) => {
    const cac = adquisicion?.actual;
    const cacPrevio = adquisicion?.previo;
    const mejor = bloque.mejor_dia;
    const ticket = bloque.ticket_neto ?? bloque.ticket ?? null;
    const ticketPrevio = previo ? (previo.ticket_neto ?? previo.ticket ?? null) : null;
    return (
        <Panel id="p-cash" className={className} cab={
            <PanelCab titulo="Cash" ayuda="Lo que entró en el período, neto de la comisión de la pasarela. Cada barra es un día." />
        }>
            <div className="tc-cash">
                <Abre className="tc-cash-hero" onClick={abrir(irA, D.cash_neto)} titulo={`Cash collected: ${fmt.money(bloque.cash_neto)}. Ver los cobros`}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <b className="tc-cash-n">{fmt.money(bloque.cash_neto)}</b>
                        <span title={previo?.cash_neto != null ? `Antes: ${fmt.money(previo.cash_neto)}` : undefined}>
                            <Delta actual={bloque.cash_neto} previo={previo?.cash_neto} />
                        </span>
                    </span>
                    <span className="tc-cash-sub">
                        {previo?.cash_neto != null && <span>antes {fmt.money(previo.cash_neto)}</span>}
                        {mejor?.cash > 0 && <span>mejor día {fmt.money(mejor.cash)} · {fmt.fecha(mejor.dia)}</span>}
                    </span>
                </Abre>
                <Dias dias={bloque.cash_por_dia || []} mejor={mejor} />
                {/* Ticket y CAC en la franja de los tiles (ADR-W438): la cuenta y la ayuda quedan en el title. */}
                <Fichas className="mg-tira--panel tc-cash-tira" items={[
                    { clave: 'ticket', Icono: Ticket, rot: 'Ticket', color: v('brand-secondary-light'), base: ticket == null ? 0 : undefined,
                        valor: fmt.money(ticket), extra: <Delta actual={ticket} previo={ticketPrevio} />, onClick: abrir(irA, D.ticket_promedio),
                        titulo: `Ticket promedio: lo cobrado en las ventas nuevas, neto, ÷ ${fmt.plural(bloque.ventas, 'venta', 'ventas')}.`
                            + (ticketPrevio != null ? ` Antes: ${fmt.money(ticketPrevio)}.` : '') },
                    { clave: 'cac', Icono: Megaphone, rot: 'CAC', color: v('info'), base: cac?.cac == null ? 0 : undefined,
                        valor: fmt.money(cac?.cac), extra: <Delta actual={cac?.cac ?? null} previo={cacPrevio?.cac ?? null} mejorBaja />,
                        titulo: (cac ? `Costo por cliente: ${fmt.money(cac.gasto)} de Meta (Setting y Workshop) ÷ ${fmt.plural(cac.clientes, 'cliente nuevo', 'clientes nuevos')}.`
                            : 'Costo por cliente: sin datos de Meta en el período.')
                            + (cac && cac.parte < 1 ? ` Con filtro, el gasto es la parte que le toca por sus agendas: ${Math.round(cac.parte * 100)}% de las del equipo.` : '')
                            + (cacPrevio?.cac != null ? ` Antes: ${fmt.money(cacPrevio.cac)}.` : '') },
                ]} />
            </div>
        </Panel>
    );
};

export default PanelCash;
