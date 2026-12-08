import { fmt } from './Shared';
import { ventaSuma } from './tablasDef';
import { itemTotalAcademia } from './academia';
import { itemsDeAgendas } from './tiraAgendas';
import { itemsDeLeads } from './tiraLeads';

/** "1 cliente" / "3 clientes": el rótulo de una cuenta concuerda con su número. */
const segun = (n, uno, varios) => (n === 1 ? uno : varios);

/**
 * Los números de la tira de Revisar, recalculados sobre las filas que muestra la lista (búsqueda y
 * filtros) con las mismas reglas del backend: la tira tiene que cerrar con lo que se ve debajo.
 * Cada número lleva una `key` estable (el rótulo cambia entre singular y plural).
 * `leads`: las filas por lead de Agendas, o null si se mira por llamada.
 */
export const totalesDe = (tabla, lista, def, leads = null) => {
    const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null);
        // "1,057 de 1,836": las bajadas con separador de miles, como los números.
    const de = (a, b) => `${fmt.num(a)} de ${fmt.num(b)}`;

    if (tabla === 'ventas') {
        // Una venta no completada no es cash: quien opera la ve en la lista para corregirla
        // («No completadas», o pidiendo su estado), pero la tira cuenta solo las completadas,
        // igual que `totales_ventas` en el backend. Así ningún número de la dirección se mueve.
        const cobros = lista.filter(ventaSuma);
        const fuera = lista.length - cobros.length;
        // Todo en neto (04/11/2026): lo cobrado menos la comisión de la pasarela.
        const cash = cobros.reduce((a, f) => a + f.monto_neto, 0);
        // El ticket promedia solo lo cobrado en las ventas nuevas: las cuotas y las señas
        // suman al cash pero no son ventas (igual que `totales_ventas` en el backend).
        const nuevas = cobros.filter(f => f.es_venta);
        const ventas = nuevas.length;
        const cashVentas = nuevas.reduce((a, f) => a + f.monto, 0); // el ticket se ve en bruto y en neto
        const cashVentasNeto = nuevas.reduce((a, f) => a + f.monto_neto, 0);
        const deCobros = fmt.plural(cobros.length, 'cobro', 'cobros');
        return [
            { key: 'cash', label: 'cash neto', valor: fmt.money(Math.round(cash * 100) / 100),
                color: 'var(--text-on-surface)',
                // Con no completadas a la vista, la bajada dice cuántas quedaron afuera: si no, la
                // lista mostraría más filas que cobros cuenta la tira, sin explicación.
                hint: fuera ? `${deCobros} · ${fmt.num(fuera)} no ${fuera === 1 ? 'suma' : 'suman'}` : deCobros,
                ayuda: fuera ? 'Lo cobrado, neto de la comisión de la pasarela, en las ventas completadas de la lista. Las no completadas '
                    + '(pendientes, reembolsadas, canceladas) se ven para corregirlas, pero no son cash.'
                    : 'Todo lo cobrado en la lista, neto de la comisión de la pasarela: ventas, cuotas y señas.' },
            { key: 'ventas', label: segun(ventas, 'venta', 'ventas'), valor: fmt.num(ventas),
                color: 'var(--brand-secondary)',
                ayuda: 'Pago completo y split pay. Una seña es una reserva: no cuenta como venta.' },
            { key: 'ticket', label: 'ticket', color: 'var(--text-on-surface)',
                valor: fmt.money(ventas ? Math.round((cashVentas / ventas) * 100) / 100 : null),
                hint: ventas ? `neto ${fmt.money(Math.round((cashVentasNeto / ventas) * 100) / 100)}` : undefined,
                ayuda: 'Ticket promedio: lo cobrado en las ventas nuevas dividido por cuántas '
                    + 'fueron. Las cuotas y las señas no entran.' },
                            itemTotalAcademia(cobros),
        ].filter(Boolean);
    }

    if (tabla === 'clientes') {
        const deuda = lista.reduce((a, f) => a + f.deuda, 0);
        const conDeuda = lista.filter(f => f.deuda > 0.01).length;
        const vencidas = lista.filter(f => f.cuota_vencida);
        const vencido = vencidas.reduce((a, f) => a + (f.cuota_monto || 0), 0);
        const pagado = lista.reduce((a, f) => a + f.pagado, 0);
        // Un dado de baja no debe nada pero no está "al día": se cuenta aparte. Si la lista lo
        // muestra («Dados de baja», o su estado pedido en el filtro), lo que pagó suma en
        // "cobrado", que es plata que entró (mismo criterio que `totales_clientes`).
        const bajas = lista.filter(f => f.baja).length;
        const alDia = lista.length - conDeuda - bajas;
        return [
            { key: 'clientes', label: segun(lista.length, 'cliente', 'clientes'),
                valor: fmt.num(lista.length), color: 'var(--text-on-surface)',
                // Sin ceros: en «Con deuda» "0 al día" y en «Dados de baja» "0 al día" son ruido.
                // Con saldo, al día y de baja suman la cuenta (el "con saldo" va en deuda).
                hint: [alDia ? `${fmt.num(alDia)} al día` : null, bajas ? `${fmt.num(bajas)} de baja` : null]
                    .filter(Boolean).join(' · ') || null },
            // La aclaración va en el "i" y no en el rótulo (antes decía "deuda · de esta
            // cartera"): el panel Cash de Analizar muestra otro "por cobrar", atribuido por quién
            // tiene HOY la agenda del cliente y sobre todos los saldos del sistema. Los dos son
            // correctos y dan distinto; el "i" es lo que evita que parezca que uno está mal.
            { key: 'deuda', label: 'deuda', valor: fmt.money(Math.round(deuda * 100) / 100),
                color: conDeuda ? 'var(--error)' : 'var(--success)', hint: `${fmt.num(conDeuda)} con saldo`,
                ayuda: 'Lo que deben hoy los clientes de esta lista. No coincide con el «por cobrar» '
                    + 'de Cash, que atribuye cada saldo por otra regla.' },
            { key: 'vencido', label: 'vencido', valor: fmt.money(Math.round(vencido * 100) / 100),
                color: 'var(--warning)',
                hint: fmt.plural(vencidas.length, 'cuota', 'cuotas') },
            { key: 'cobrado', label: 'cobrado', valor: fmt.money(Math.round(pagado * 100) / 100),
                color: 'var(--success)',
                ayuda: 'Todo lo que pagaron los clientes de esta lista desde su primer cobro: no '
                    + 'depende del período.' },
            itemTotalAcademia(lista),
        ].filter(Boolean);
    }

    if (tabla === 'leads') {
        const respondieron = lista.filter(f => f.respondio).length;
        const cualificados = lista.filter(f => f.cualificado).length;
        const agendaron = lista.filter(f => f.agendo).length;
        const mensajes = lista.reduce((a, f) => a + f.mensajes, 0);
        return [
            { key: 'leads', label: segun(lista.length, 'lead', 'leads'), valor: fmt.num(lista.length),
                color: 'var(--text-on-surface)', hint: fmt.plural(mensajes, 'mensaje', 'mensajes'),
                ayuda: 'Los leads de la lista, con los filtros puestos.' },
            { key: 'respuesta', label: 'respuesta', valor: fmt.pct(pct(respondieron, lista.length)),
                color: 'var(--info)', hint: de(respondieron, lista.length),
                ayuda: 'Los que respondieron, sobre todos los leads.' },
            { key: 'cualificacion', label: 'cualificación', valor: fmt.pct(pct(cualificados, respondieron)),
                color: 'var(--success)', hint: de(cualificados, respondieron),
                ayuda: 'Los cualificados, sobre los que respondieron.' },
            { key: 'conversion', label: 'conversión', valor: fmt.pct(pct(agendaron, lista.length)),
                color: 'var(--brand-secondary)', hint: fmt.plural(agendaron, 'agendó', 'agendaron'),
                ayuda: 'Los que agendaron, sobre todos los leads.' },
        ];
    }

    // Agendas: por lead (`tiraLeads`) o, vistas por llamada, por persona con el show up de 1ª y 2ª aparte.
    return leads ? itemsDeLeads(leads) : itemsDeAgendas(lista, def);
};
