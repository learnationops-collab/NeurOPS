import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Calendar, Check, ChevronDown, Compass, Eye, Minus, UserCheck, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { EsqueletoTablero, Humo, PillMenu } from '../Shared';
import TasasComision from './TasasComision';
import ExcluirVentas from './ExcluirVentas';
import DetalleNomina from './DetalleNomina';
import VentasDePersona from './VentasDePersona';
import Cifra from '../Cifra';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';
import RangoFechas, { rangoDe, textoRango } from '../RangoFechas';
import { Cifron, HUMOS, dinero } from './comun';
import { esFresco, guardarCache, leerCache } from '../../../../services/cacheDeVistas';
import { lineaSinVerificar } from './verificacion';
import * as apiFz from './finanzasApi';

/**
 * Sección Payroll del dashboard comercial (desde el 08/10/2026; antes /admin/payroll): la comisión
 * de cada persona en un rango de fechas, un tile por persona. Arriba, el cash del período y lo que
 * se paga a quienes se ven: sueldo base (prorrateado por días en un mes a medias, ver
 * `nomina_service.sueldo_base_del_rango`), comisiones y el total.
 *
 * Tocar un tile abre sus ventas acá mismo, en lugar de los tiles y en el mismo período
 * (`VentasDePersona`, 08/10/2026): con cada una se la saca de la nómina o se la vuelve a sumar, y se
 * le cambia el setter o el closer. Antes el tile llevaba a Revisar › Ventas de /admin/comercial, la
 * vista de la dirección, y Kerwin pidió no tener que pasar por ahí. Quién está abierto lo dice la URL
 * (`ver`, lo maneja `DashboardComercial`), así el botón atrás vuelve a los tiles. «Excluir ventas» de
 * la barra (`ExcluirVentas`) sigue siendo la lista de todas las ventas del período juntas.
 *
 * «Exportar PDF» imprime la página: el CSS de impresión deja solo esto, con el encabezado que acá
 * no se ve (`.fz-impresion`: período y grupos, que en pantalla dice la barra) y, en hoja nueva, el
 * detalle de ventas de cada persona que se ve (`DetalleNomina`); con una persona abierta, el suyo.
 */

const v = (tono) => `var(--${tono})`;
const iso = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
// En el PDF va el año siempre: el papel se guarda y se mira meses después.
const fechaLarga = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

export const PERIODOS_PAYROLL = [
    { key: 'mes', label: 'Este mes' },
    { key: 'mes_pasado', label: 'Mes pasado' },
    { key: '30d', label: 'Últimos 30 días' },
    { key: 'hoy', label: 'Hoy' },
    { key: 'custom', label: 'Personalizado', quedaAbierto: true },
];

/** {preset, desde, hasta} de un período rápido, en fechas locales (como la página vieja). */
export const rangoPayroll = (preset) => {
    const hoy = new Date();
    if (preset === 'mes_pasado') {
        return { preset, desde: iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)),
            hasta: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)) };
    }
    if (preset === '30d') return { preset, desde: iso(new Date(hoy.getTime() - 30 * 864e5)), hasta: iso(hoy) };
    if (preset === 'hoy') return { preset, desde: iso(hoy), hasta: iso(hoy) };
    return { preset: 'mes', desde: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: iso(hoy) };
};

/** La píldora del período, para la barra de arriba (como la del período del tablero). */
export const MenuPeriodoPayroll = ({ rango, onCambiar }) => {
    const elegido = PERIODOS_PAYROLL.find(p => p.key === rango.preset);
    const custom = rango.preset === 'custom';
    return (
        <PillMenu icono={<Calendar size={14} />} rotulo="período"
            texto={custom ? textoRango(rango) : elegido?.label}
            detalle={custom ? null : textoRango(rango)}
            valor={rango.preset} opciones={PERIODOS_PAYROLL} ancho={custom ? 324 : undefined}
            pie={custom ? (
                <RangoFechas rotulo="Período" desde={rango.desde} hasta={rango.hasta}
                    onCambiar={({ desde, hasta }) => {
                        if (rangoDe(desde, hasta)) onCambiar({ preset: 'custom', desde, hasta });
                    }} />
            ) : null}
            onChange={(k) => onCambiar(k === 'custom' ? { ...rango, preset: 'custom' } : rangoPayroll(k))} />
    );
};

const SETTER = { rol: 'Setter', Icono: Compass, tono: 'info', ventas: 'ventas atribuidas' };
const CLOSER = { rol: 'Closer', Icono: UserCheck, tono: 'brand-secondary', ventas: 'ventas cerradas' };
const FULFILLMENT = { rol: 'Fulfillment', Icono: Users, tono: 'success', ventas: 'ingresos' };

// Filas completas, nunca una tarjeta suelta: los dos setters, los cuatro closers con el director
// (Nerina y Gabriel desde el 08/10/2026), y los cinco de Fulfillment. `id` es la clave del filtro
// por grupos de la barra (`FiltroGrupos`). Marlon cobra dos partidas (`desglose`): sus ventas
// propias, como closer, y las de los otros closers sin renovaciones, como director; su tile suma
// las dos y abajo dice cuánto es cada una.
export const GRUPOS = [
    { id: 'setting', titulo: 'Setting', columnas: 'fz-grid--2', personas: [
        { ...SETTER, id: 'elias', nombre: 'Elias' }, { ...SETTER, id: 'paula', nombre: 'Paula' }] },
    { id: 'closing', titulo: 'Closing', columnas: 'fz-grid--5', personas: [
        ...[['jeancarlo', 'Jean Carlo'], ['aguilar', 'Andrés Aguilar'], ['facundo', 'Facundo'], ['nerina', 'Nerina'], ['gabriel', 'Gabriel']]
            .map(([id, nombre]) => ({ ...CLOSER, id, nombre })),
        { id: 'marlon', nombre: 'Marlon', rol: 'Director', Icono: UserCheck, tono: 'warning',
            ventas: 'ventas propias y de closers' }] },
    { id: 'fulfillment', titulo: 'Fulfillment', columnas: 'fz-grid--5', personas: [
        ['andy', 'Andy'], ['dari', 'Dari'], ['santi', 'Santi'], ['belu', 'Belu'], ['pedro', 'Pedro'],
    ].map(([id, nombre]) => ({ ...FULFILLMENT, id, nombre })) },
];

// Qué grupos se ven: los tres por defecto, y queda el último elegido (por navegador).
const GRUPOS_GUARDADOS = 'payroll.grupos';

export const leerGrupos = () => {
    try {
        const guardados = JSON.parse(localStorage.getItem(GRUPOS_GUARDADOS) || 'null');
        const validos = Array.isArray(guardados) ? guardados.filter(id => GRUPOS.some(g => g.id === id)) : [];
        if (validos.length) return validos;
    } catch { /* sin almacenamiento o un valor roto: los tres */ }
    return GRUPOS.map(g => g.id);
};

const guardarGrupos = (ids) => {
    try {
        localStorage.setItem(GRUPOS_GUARDADOS, JSON.stringify(ids));
    } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
};

/**
 * El filtro por grupos, para la barra de arriba: cada grupo se prende y se apaga, y siempre queda
 * al menos uno (sin ninguno la sección quedaría vacía sin decir por qué).
 *
 * Tocar un grupo vuelve a «Todas las personas» (`onCambiarPersonas([])`, 08/10/2026): las elegidas
 * de un grupo apagado quedaban guardadas y, al prenderlo otra vez, volvían a filtrar y escondían
 * los otros grupos (se prendía Fulfillment y desaparecían Setting y Closing).
 */
export const FiltroGrupos = ({ visibles, onCambiar, personas = [], onCambiarPersonas }) => (
    <div className="tabs" role="group" aria-label="Grupos de la nómina">
        {GRUPOS.map(g => {
            const prendido = visibles.includes(g.id);
            return (
                <button key={g.id} type="button" className="tab" aria-pressed={prendido}
                    disabled={prendido && visibles.length === 1}
                    title={prendido && visibles.length === 1 ? 'Siempre queda al menos un grupo' : undefined}
                    onClick={() => {
                        const siguientes = prendido ? visibles.filter(id => id !== g.id)
                            : GRUPOS.map(x => x.id).filter(id => id === g.id || visibles.includes(id));
                        guardarGrupos(siguientes);
                        onCambiar(siguientes);
                        if (personas.length && onCambiarPersonas) {
                            guardarPersonas([]);
                            onCambiarPersonas([]);
                        }
                    }}>
                    <span className="punto" style={{ background: prendido ? 'currentColor' : 'var(--text-muted-40)' }} />
                    {g.titulo}
                </button>
            );
        })}
    </div>
);

// Qué personas se ven, entre las de los grupos prendidos: ninguna elegida es todas. También queda
// la última elección; las de un grupo apagado se guardan pero no cuentan.
const PERSONAS = GRUPOS.flatMap(g => g.personas);
const PERSONAS_GUARDADAS = 'payroll.personas';

export const leerPersonas = () => {
    try {
        const guardadas = JSON.parse(localStorage.getItem(PERSONAS_GUARDADAS) || '[]');
        return Array.isArray(guardadas) ? guardadas.filter(id => PERSONAS.some(p => p.id === id)) : [];
    } catch {
        return [];
    }
};

const guardarPersonas = (ids) => {
    try {
        localStorage.setItem(PERSONAS_GUARDADAS, JSON.stringify(ids));
    } catch { /* sin almacenamiento: dura mientras la página está abierta */ }
};

/** Las elegidas que están en los grupos prendidos (`[]` si no hay ninguna: se ven todas). */
const elegidasVisibles = (grupos, elegidas) => GRUPOS.filter(g => grupos.includes(g.id))
    .flatMap(g => g.personas).filter(p => elegidas.includes(p.id));

/** Columnas para n tiles sin una fila con uno solo: 2, 3, 4 o 5 (6 y 9 de a tres; 7 y 8 de a cuatro). */
const columnasPara = (n) => (n <= 5 ? Math.max(n, 2) : n % 3 === 0 ? 3 : n <= 8 ? 4 : 5);

const nombres = (personas) => (personas.length <= 2
    ? personas.map(p => p.nombre).join(' y ') : `${personas.length} personas`);

/**
 * El desplegable de personas, para la barra de arriba (al lado de los grupos): una o varias de los
 * grupos prendidos, con su casilla, y «Todas» para volver a verlas a todas. El menú queda abierto
 * mientras se eligen.
 *
 * El título de cada grupo es también una casilla (08/10/2026): elige a todo el grupo de una vez o,
 * si ya estaba entero, lo quita. Con solo algunas de sus personas elegidas queda a medias («mixed»).
 */
export const FiltroPersonas = ({ grupos, elegidas, onCambiar }) => {
    const [abierto, setAbierto] = useState(false);
    const ref = useRef(null);
    const menuRef = useRef(null);
    const visibles = GRUPOS.filter(g => grupos.includes(g.id));
    const marcadas = elegidasVisibles(grupos, elegidas);

    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        return () => document.removeEventListener('mousedown', fuera);
    }, [abierto]);

    // Como el de `PillMenu`: si el menú no entra en la pantalla, se corre lo justo.
    const enPantalla = useEnPantalla(menuRef);

    const cambiar = (ids) => { guardarPersonas(ids); onCambiar(ids); };
    const alternar = (id) => cambiar(elegidas.includes(id) ? elegidas.filter(x => x !== id)
        : PERSONAS.map(p => p.id).filter(x => x === id || elegidas.includes(x)));
    const alternarGrupo = (g) => {
        const ids = g.personas.map(p => p.id);
        cambiar(ids.every(id => elegidas.includes(id)) ? elegidas.filter(x => !ids.includes(x))
            : PERSONAS.map(p => p.id).filter(x => ids.includes(x) || elegidas.includes(x)));
    };

    return (
        <div style={{ position: 'relative' }} ref={ref}>
            <button type="button" className={`pastilla${marcadas.length ? ' pastilla--on' : ''}`}
                aria-expanded={abierto} aria-haspopup="true" onClick={() => setAbierto(a => !a)}>
                <Users size={14} />
                <span className="trunc">{marcadas.length ? nombres(marcadas) : 'Todas las personas'}</span>
                <ChevronDown size={14} />
            </button>
            {abierto && (
                <div ref={enPantalla} className="menu" role="menu" aria-label="Personas de la nómina">
                    <button type="button" className="menu-item" role="menuitemradio"
                        aria-checked={!marcadas.length} onClick={() => cambiar([])}>
                        <span className="trunc">Todas las personas</span>
                        {!marcadas.length && <Check size={13} style={{ marginLeft: 'auto' }} />}
                    </button>
                    {visibles.map(g => {
                        const delGrupo = g.personas.filter(p => marcadas.includes(p)).length;
                        const entero = delGrupo === g.personas.length;
                        return (
                            <div key={g.id} role="group" aria-label={g.titulo}>
                                <hr className="menu-sep" />
                                <button type="button" className="menu-item menu-item--ico fz-menu-grupo" role="menuitemcheckbox"
                                    aria-checked={entero ? true : delGrupo ? 'mixed' : false} onClick={() => alternarGrupo(g)}
                                    title={entero ? `Quitar a todo ${g.titulo}` : `Elegir a todo ${g.titulo}`}>
                                    <span className="menu-caja" aria-hidden="true">
                                        {entero ? <Check size={11} /> : delGrupo ? <Minus size={11} /> : null}
                                    </span>
                                    <small className="t-rotulo">{g.titulo}</small>
                                </button>
                                {g.personas.map(p => {
                                    const marcada = marcadas.some(m => m.id === p.id);
                                    return (
                                        <button key={p.id} type="button" className="menu-item menu-item--ico"
                                            role="menuitemcheckbox" aria-checked={marcada} onClick={() => alternar(p.id)}>
                                            <span className="menu-caja" aria-hidden="true">{marcada && <Check size={11} />}</span>
                                            <span className="trunc">{p.nombre}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

// Las dos partidas de Marlon, en el orden en que se leen (el JSON llega con las claves ordenadas).
const PARTIDAS = [['propia', 'propias'], ['director', 'director']];
const pctDe = (n) => (n == null ? '—' : `${n}%`);

/**
 * Las líneas de abajo del tile: cuántas ventas y el neto (con el sueldo base si tiene: la cifra
 * grande es solo la comisión), o, con dos partidas, un renglón por partida con su % y cuánto es.
 * Los % de Marlon no van arriba, al lado del chip: en un quinto de ancho no entraban y cortaban el
 * chip (medido a 1000 px).
 *
 * Si recibió plata de un cliente por transferencia (09/10/2026), un renglón más, en rojo: el
 * descuento y lo que queda por pagarle (`a_pagar` = base + comisión − transferencias). Se llama
 * «descuentos», como la columna de la Nómina. La cifra grande y los KPIs siguen siendo lo que cuesta.
 */
export const lineaDeTransferencias = (datos) => {
    const recibidas = datos.transferencias_recibidas || 0;
    if (recibidas <= 0.004) return null;
    const neto = datos.a_pagar ?? ((datos.sueldo_base || 0) + (datos.comision_total || 0) - recibidas);
    return `descuentos ${dinero(-recibidas)} · ${neto < -0.004 ? `debe devolver ${dinero(-neto)}` : `a pagar ${dinero(neto)}`}`;
};

/**
 * La línea del Cash que dice cuánto entró por transferencia y a quién (pedido del usuario,
 * 09/10/2026: «falta contar lo que ingresó por transferencia para que las cuentas cuadren»). Ya está
 * dentro del cash: dice qué parte no pasó por Stripe ni Hotmart. Es de TODO el período, no de las
 * personas que estás viendo, como el cash. Sin transferencias, nada.
 */
export const lineaDeTransferenciasDelCash = (transferencias) => {
    if (!transferencias || transferencias.total <= 0.004) return null;
    const quienes = (transferencias.destinos || []).filter(d => d.total > 0.004).map(d => d.label);
    if ((transferencias.sin_marcar?.total || 0) > 0.004) quienes.push('sin marcar a quién');
    return `transferencias ${dinero(transferencias.total)}${quienes.length ? ` · ${quienes.join(', ')}` : ''}`;
};

const lecturaDe = (persona, datos) => {
    const base = datos.sueldo_base > 0 ? `base ${dinero(datos.sueldo_base)}` : null;
    const transferencias = lineaDeTransferencias(datos);
    if (datos.desglose) {
        return [...PARTIDAS.filter(([k]) => datos.desglose[k]).map(([k, rotulo]) =>
            `${rotulo} ${pctDe(datos.desglose[k].porcentaje)} · ${dinero(datos.desglose[k].comision_total)}`), base,
        transferencias].filter(Boolean);
    }
    return [[`${datos.total_ventas} ${persona.ventas} · neto ${dinero(datos.total_recaudado_neto)}`, base]
        .filter(Boolean).join(' · '), transferencias, lineaSinVerificar(datos, dinero)].filter(Boolean);
};

const Tile = ({ persona, datos, onVer }) => {
    const { Icono } = persona;
    // Fulfillment no tiene un % fijo (cada venta trae el suyo, y lo muestra la auditoría): en un
    // tile de un quinto de ancho, «% por programa» se partía en dos renglones al lado del chip.
    // Marlon tiene uno por partida, y van abajo (`lecturaDe`).
    const pct = datos.porcentaje_comision == null ? null : `${datos.porcentaje_comision}%`;
    const lineas = lecturaDe(persona, datos);
    return (
        <button type="button" className="kpi caja fz-persona" onClick={onVer} disabled={!onVer}
            title={onVer ? `Ver las ventas de ${persona.nombre}` : 'Sin ventas en este período'}>
            <Humo colores={persona.tono === 'success' ? HUMOS.ingreso : persona.tono === 'warning' ? HUMOS.gasto : HUMOS.marca} />
            <div className="kpi-cab">
                <span className="chip" style={{ '--c': v(persona.tono) }}><Icono /> {persona.rol}</span>
                {pct && <span className="t-cap mut40 num">{pct}</span>}
            </div>
            <p className="fz-persona-nom">{persona.nombre}</p>
            <div className="kpi-cifra">
                <Cifra tag="p" className="kpi-n" valor={dinero(datos.comision_total)} style={{ color: v('success') }} />
                <p className="kpi-sub num">
                    {lineas.length === 1 ? lineas[0] : lineas.map(l => (
                        <span key={l} style={{ display: 'block' }}
                            className={l.startsWith('descuentos') ? 'fz-persona-descuento' : undefined}>{l}</span>
                    ))}
                </p>
            </div>
            {onVer && (
                <span className="kpi-acciones" aria-hidden="true">
                    <span className="kpi-acc"><Eye size={14} /> Ver ventas</span>
                </span>
            )}
        </button>
    );
};

const Payroll = ({ desde, hasta, ver = null, onVer, grupos, personas = [], tasasAbiertas, onCerrarTasas, excluirAbierto, onCerrarExcluir }) => {
    // Recordado por período (cacheDeVistas): volver a Payroll no lo vuelve a pedir.
    const claveCache = `finanzas:payroll:${desde}|${hasta}`;
    const [datos, setDatos] = useState(() => leerCache(claveCache)?.datos ?? null);

    // Solo vale la respuesta del último pedido (09/10/2026): al pasar de «Este mes» a «Mes pasado»
    // antes de que terminara de cargar, la respuesta de octubre llegaba después y pisaba la de
    // septiembre, con el rótulo diciendo septiembre.
    const ultimo = useRef(0);
    const cargar = useCallback(() => {
        const pedido = ++ultimo.current;
        return apiFz.getPayroll(desde, hasta)
            .then((d) => { guardarCache(claveCache, d); if (pedido === ultimo.current) setDatos(d); })
            .catch(() => { if (pedido === ultimo.current) toast.error('No se pudo cargar la nómina'); });
    }, [desde, hasta, claveCache]);
    useEffect(() => {
        const guardado = leerCache(claveCache);
        setDatos(guardado ? guardado.datos : null);
        if (!esFresco(guardado)) cargar();
    }, [cargar]); // eslint-disable-line react-hooks/exhaustive-deps

    // El detalle de ventas del PDF se arma solo mientras se imprime: siempre montado eran cientos
    // de filas escondidas y cada nombre dos veces en la página. `flushSync` porque el navegador
    // toma la hoja apenas termina `beforeprint` (vale también para Ctrl+P).
    const [imprimiendo, setImprimiendo] = useState(false);
    useEffect(() => {
        const antes = () => flushSync(() => setImprimiendo(true));
        const despues = () => setImprimiendo(false);
        window.addEventListener('beforeprint', antes);
        window.addEventListener('afterprint', despues);
        return () => {
            window.removeEventListener('beforeprint', antes);
            window.removeEventListener('afterprint', despues);
        };
    }, []);

    const modal = tasasAbiertas && (
        <TasasComision onCerrar={onCerrarTasas} onGuardado={() => { onCerrarTasas(); setDatos(null); cargar(); }} />
    );
    if (!datos) return <><EsqueletoTablero rotulo="Calculando la nómina…" />{modal}</>;
    // Recalcula sin volver al esqueleto: los tiles cambian detrás del modal a cada venta tocada.
    const excluir = excluirAbierto && (
        <ExcluirVentas datos={datos} personas={GRUPOS.flatMap(g => g.personas)}
            onCerrar={onCerrarExcluir} onCambio={cargar} />
    );

    // Sus ventas se abren acá mismo (`VentasDePersona`), también si están todas excluidas: desde ahí
    // se vuelven a sumar. Sin ninguna venta en el período no hay nada que abrir.
    const verVentas = (persona) => ((datos[persona.id]?.sales || []).length && onVer
        ? () => onVer(persona.id) : null);
    const abierta = ver ? PERSONAS.find(p => p.id === ver && datos[p.id]) : null;

    // Los grupos prendidos y, adentro, las personas elegidas (o todas): los tiles, la suma de
    // comisiones y el PDF dicen lo mismo.
    const marcadas = elegidasVisibles(grupos, personas);
    const visibles = GRUPOS.filter(g => grupos.includes(g.id)).map(g => ({
        ...g, personas: g.personas.filter(p => !marcadas.length || marcadas.includes(p)),
    })).filter(g => g.personas.length);
    const sumar = (campo) => visibles.flatMap(g => g.personas)
        .reduce((total, p) => total + (datos[p.id]?.[campo] || 0), 0);
    const comisiones = sumar('comision_total');
    const sueldoBase = sumar('sueldo_base');
    // Lo que cobraron de clientes por transferencia (09/10/2026): se les descuenta del Total, que es
    // lo que se les paga. El peso sobre el cash sigue siendo el de lo que cuesta (base + comisiones).
    const descuentos = sumar('transferencias_recibidas');
    const conDescuento = visibles.flatMap(g => g.personas).filter(p => (datos[p.id]?.transferencias_recibidas || 0) > 0.004);
    const costo = sueldoBase + comisiones;
    const total = costo - descuentos;
    const cash = datos.totales || { cash_neto: 0, cash_bruto: 0, ventas: 0 };
    const porTransferencia = lineaDeTransferenciasDelCash(cash.transferencias);
    // El peso es el de la nómina entera (sueldo base + comisiones) desde el 08/10/2026: con el fijo
    // afuera, el de Fulfillment parecía casi nada.
    const peso = cash.cash_neto ? (costo / cash.cash_neto) * 100 : null;
    const deQuien = marcadas.length ? `a ${nombres(marcadas)}`
        : visibles.length === GRUPOS.length ? 'de todo el equipo' : `de ${visibles.map(g => g.titulo).join(' y ')}`;
    // Elegidas algunas personas van juntas en una grilla, sin los títulos de grupo (el chip de cada
    // tile ya dice cuál es): de a una por grupo quedaba un tile suelto por renglón y media pantalla
    // vacía. Las columnas siguen a la cantidad, para que no quede una fila con uno solo.
    const secciones = marcadas.length
        ? [{ id: 'elegidas', titulo: null, personas: marcadas, columnas: `fz-grid--${columnasPara(marcadas.length)}` }]
        : visibles;

    return (
        <>
            <div className="fz-impresion">
                <p className="t-eyebrow">
                    Payroll · {abierta ? abierta.nombre
                        : marcadas.length ? marcadas.map(p => p.nombre).join(', ') : visibles.map(g => g.titulo).join(', ')}
                </p>
                <h1 className="t-h2">Nómina · {fechaLarga(desde)} – {fechaLarga(hasta)}</h1>
            </div>
            {abierta && (
                <VentasDePersona key={abierta.id} persona={abierta} datos={datos[abierta.id]} desde={desde} hasta={hasta}
                    onVolver={() => onVer(null)} onCambio={cargar} />
            )}
            {/* Seis, de a tres: arriba el cash, el fijo y las comisiones; abajo los descuentos, lo que
                se paga (base + comisiones − descuentos = total) y el peso. */}
            {!abierta && <div className="fz-grid fz-grid--3">
                <Cifron rotulo="Cash del período" valor={dinero(cash.cash_neto)} tono="success" humo={HUMOS.ingreso}
                    sub={<>
                        {`${cash.ventas} ${cash.ventas === 1 ? 'venta' : 'ventas'} · bruto ${dinero(cash.cash_bruto)}`}
                        {porTransferencia && <><br /><span>{porTransferencia}</span></>}
                    </>}
                    ayuda="Todo lo cobrado en el período, neto de la comisión de Stripe y Hotmart: la base sobre la que se calculan las comisiones. Incluye lo que entró por transferencia, que no paga comisión de pasarela: debajo dice cuánto fue y a la cuenta de quién." />
                <Cifron rotulo="Sueldo base" valor={dinero(sueldoBase)} tono="info" humo={HUMOS.info}
                    sub="El fijo del período"
                    ayuda="El sueldo fijo de las personas que estás viendo: el de su ficha en Finanzas, o el de su nómina guardada de ese mes. Un mes entero del período cuenta el sueldo completo; un mes a medias, la parte de sus días (sueldo × días del período en ese mes ÷ días del mes)." />
                <Cifron rotulo="Comisiones" valor={dinero(comisiones)} tono="warning" humo={HUMOS.gasto}
                    sub={`A pagar ${deQuien}`}
                    ayuda="La suma de las comisiones de las personas que estás viendo, con los porcentajes vigentes en cada mes." />
                <Cifron rotulo="Descuentos" valor={dinero(-descuentos)} tono={descuentos > 0.004 ? 'error' : undefined} humo={HUMOS.gasto}
                    sub={conDescuento.length ? nombres(conDescuento) : 'Nadie recibió plata de un cliente en el período'}
                    ayuda="Lo que las personas que estás viendo recibieron en su cuenta por transferencia de un cliente en el período (se marca en la ficha del cliente, sección Pagos). Ya lo tienen: se les descuenta del Total. Cuenta por la fecha del pago." />
                <Cifron rotulo="Total" valor={dinero(total)} humo={HUMOS.marca}
                    sub="Sueldo base + comisiones − descuentos"
                    ayuda="Lo que se paga en el período a las personas que estás viendo: su sueldo base más sus comisiones, menos lo que ya recibieron de un cliente por transferencia." />
                <Cifron rotulo="Peso sobre el cash" valor={peso == null ? '—' : `${peso.toFixed(1)}%`} humo={HUMOS.marca}
                    sub="Sueldo base + comisiones ÷ cash"
                    ayuda="Cuánto del cash cobrado se va en la nómina (sueldo base más comisiones, sin los descuentos) de las personas que estás viendo." />
            </div>}
            {!abierta && secciones.map(g => (
                <section key={g.id} className="fz-bloque">
                    {g.titulo && <p className="t-rotulo">{g.titulo}</p>}
                    <div className={`fz-grid ${g.columnas}`}>
                        {g.personas.filter(p => datos[p.id]).map(p => (
                            <Tile key={p.id} persona={p} datos={datos[p.id]} onVer={verVentas(p)} />
                        ))}
                    </div>
                </section>
            ))}
            {imprimiendo && <DetalleNomina personas={abierta ? [abierta] : secciones.flatMap(g => g.personas)} datos={datos} />}
            {modal}
            {excluir}
        </>
    );
};

export default Payroll;
