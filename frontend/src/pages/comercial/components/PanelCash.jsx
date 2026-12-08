import { fmt, Tip } from './Shared';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { DESTINOS_CLOSER as D } from './destinos';
import { Delta } from './VsPrevio';
import { Panel, PanelCab } from './PiezasAnalizar';

/**
 * Panel Cash del dashboard comercial, compacto (ADR-W430; nació el 09/11/2026): el dinero del período, neto
 * de la pasarela. El Cash collected con sus días y abajo dos promedios, ticket y CAC (gasto de Meta en Setting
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

const Promedio = ({ label, help, valor, previo, onClick, pie, mejorBaja }) => (
    <Abre className="tc-prom" onClick={onClick} titulo={`${label}: ${fmt.money(valor)}. Ver los registros`}>
        <span className="tc-rot">{label}<Tip titulo={label} texto={help} /></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <b className="tc-prom-n">{valor == null ? '—' : fmt.money(valor)}</b>
            <span title={previo != null ? `Antes: ${fmt.money(previo)}` : undefined}><Delta actual={valor} previo={previo} mejorBaja={mejorBaja} /></span>
        </span>
        <small className="tc-cash-sub">{pie}</small>
    </Abre>
);

const PanelCash = ({ bloque, previo, adquisicion, irA, className }) => {
    const cac = adquisicion?.actual;
    const cacPrevio = adquisicion?.previo;
    const mejor = bloque.mejor_dia;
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
                <div className="tc-proms">
                    <Promedio label="Ticket" onClick={abrir(irA, D.ticket_promedio)}
                        help="Ticket promedio: lo cobrado en las ventas nuevas, neto, ÷ cuántas fueron."
                        valor={bloque.ticket_neto ?? bloque.ticket} previo={previo ? (previo.ticket_neto ?? previo.ticket) : null}
                        pie={fmt.plural(bloque.ventas, 'venta', 'ventas')} />
                    <Promedio label="CAC" mejorBaja
                        help={'Costo por cliente: gasto de Meta (Setting y Workshop) ÷ clientes nuevos.'
                            + (cac && cac.parte < 1
                                ? ` Con filtro, el gasto es la parte que le toca por sus agendas: ${Math.round(cac.parte * 100)}% de las del equipo.`
                                : '')}
                        valor={cac?.cac ?? null} previo={cacPrevio?.cac ?? null}
                        pie={cac ? `${fmt.money(cac.gasto)} en ads · ${fmt.plural(cac.clientes, 'cliente', 'clientes')}` : 'sin datos'} />
                </div>
            </div>
        </Panel>
    );
};

export default PanelCash;
