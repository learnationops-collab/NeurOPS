import { useState } from 'react';
import { abrir } from '../../../components/dashboard/MetricaClicable';
import { destinoDeEstados } from './destinos';

/**
 * El destino de las agendas del período (ADR-W144; compacto y sin la vista Tabla desde ADR-W430): la dona y las
 * filas reparten el 100% entre los destinos que cuentan en el show up (se presentó, no show, canceló, reprogramó
 * y sin reportar), la MISMA base del tile Show up. Lo que no cuenta (aún no ocurre, descalificadas, descartadas,
 * lo que cortó el formulario) va en la tira de abajo.
 *
 * Qué estado va en qué grupo lo decide el backend (`GRUPO_DE_ESTADO` en `comercial_analitica.py`). Cada cifra abre
 * su lista en Revisar por la etiqueta de sus estados y su llamada. Los colores salen del `tone` de cada estado.
 */

// `base`: cuenta en el show up. `fijo`: se dibuja también en cero, para que lo que se viene a mirar
// no cambie de lugar de un período a otro.
export const GRUPOS = [
    { key: 'show_up', label: 'Se presentó', tone: 'success', base: true, fijo: true },
    { key: 'no_show', label: 'No show', tone: 'error', base: true, fijo: true },
    { key: 'canceladas', label: 'Canceló', tone: 'idle', base: true, fijo: true },
    { key: 'reprogramadas', label: 'Reprogramó', tone: 'info', base: true, fijo: true },
    { key: 'sin_reporte', label: 'Sin reportar', tone: 'warning', base: true },
    { key: 'por_ocurrir', label: 'Aún no ocurren', tone: 'idle' },
    // Las que el closer descalificó (23/10/2026): la dirección las mira siempre, también en cero.
    { key: 'descalificadas', label: 'Descalificadas', tone: 'cat-6', fijo: true },
    { key: 'descartadas', label: 'Descartadas', tone: 'idle' },
];

// Un estado que llegue sin grupo (un backend viejo) se cuenta como descartado, para que los grupos
// sigan sumando el total: perderlo de la suma rompería las cuentas en silencio.
const GRUPO_POR_DEFECTO = 'descartadas';

// La dona se pinta por grupo, como las filas: un «Venta» azul dentro de «Se presentó» verde confundía.
const TONO_DE_GRUPO = Object.fromEntries(GRUPOS.map(g => [g.key, g.tone]));
const ORDEN_DE_GRUPO = Object.fromEntries(GRUPOS.map((g, i) => [g.key, i]));
const BASE = new Set(GRUPOS.filter(g => g.base).map(g => g.key));
const grupoDe = (e) => (e.grupo in ORDEN_DE_GRUPO ? e.grupo : GRUPO_POR_DEFECTO);
const ordenDe = (e) => ORDEN_DE_GRUPO[grupoDe(e)];

const color = (tone) => `var(--${tone || 'idle'})`;

/**
 * Reparte el 100% entre `ns` con `decimales` fijos y por resto mayor: los porcentajes redondeados
 * por separado pueden sumar 99.9 o 100.1, y acá tienen que cerrar exacto con el total.
 */
export const repartir = (ns, decimales = 1) => {
    const total = ns.reduce((a, n) => a + n, 0);
    if (!total) return ns.map(() => 0);
    const escala = 100 * 10 ** decimales;
    const crudos = ns.map(n => (n / total) * escala);
    const pisos = crudos.map(Math.floor);
    const falta = escala - pisos.reduce((a, p) => a + p, 0);
    crudos
        .map((c, i) => [c - pisos[i], i])
        .sort((a, b) => b[0] - a[0] || a[1] - b[1])
        .slice(0, falta)
        .forEach(([, i]) => { pisos[i] += 1; });
    return pisos.map(p => p / 10 ** decimales);
};

/**
 * Los grupos con su cuenta y sus estados; los que no son `fijo` solo si tienen agendas. El 100% se
 * reparte entre los de la base del show up; los de afuera llevan `fuera` y `pct` null.
 */
export const agrupar = (estados) => {
    const grupos = GRUPOS.map(g => ({ ...g, n: 0, estados: [] }));
    const porKey = Object.fromEntries(grupos.map(g => [g.key, g]));
    estados.forEach((e) => {
        const g = porKey[grupoDe(e)];
        g.n += e.n;
        g.estados.push(e);
    });
    const deBase = grupos.filter(g => g.base);
    const pcts = repartir(deBase.map(g => g.n));
    return grupos
        .map(g => ({ ...g, fuera: !g.base, pct: g.base ? pcts[deBase.indexOf(g)] : null }))
        .filter(g => g.fijo || g.n);
};

/** Cuántas agendas entran en el show up: los cuatro destinos más las que ya pasaron sin reporte. */
export const baseDe = (grupos) => grupos.reduce((a, g) => a + (g.fuera ? 0 : g.n), 0);

/**
 * El show up del centro, con la misma definición que la tarjeta del tablero (ADR-W112): se presentaron
 * sobre los cuatro destinos más las pasadas sin reporte. Descalificadas, descartadas y las que todavía
 * no llegan no tienen destino y no entran.
 */
export const showUpDe = (grupos) => {
    const base = baseDe(grupos);
    return base ? ((grupos.find(g => g.key === 'show_up')?.n || 0) / base) * 100 : null;
};

const pct1 = (x) => x.toFixed(1);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que abre una cifra: la lista de Revisar (Mi cartera) con sus estados y su llamada (ADR-W430). */
const irDe = ({ irA, llamada }, label, filtros) => abrir(irA, destinoDeEstados(filtros, label, llamada));

// La dona en un viewBox de 100 de vuelta (`pathLength`): cada arco es su % y arranca donde termina el anterior.
const LADO = 148;
const C = LADO / 2;
const GRUESO = 18;
const R = C - GRUESO / 2 - 2;
// La rendija entre arcos, en % de la vuelta; a un arco muy chico se le come a lo sumo el 40%.
const RENDIJA = 0.9;

const Dona = ({ estados, base, presentes, showUp, activo, ver }) => {
    const arranques = estados.map((_, i) => estados.slice(0, i).reduce((a, e) => a + (e.n / base) * 100, 0));
    const pcts = repartir(estados.map(e => e.n));
    const resumen = estados.map((e, i) => `${e.label} ${e.n} (${pct1(pcts[i])}%)`).join(', ');
    const clicable = Boolean(ver.irA);
    return (
        <div className="tc-dona" role={clicable ? 'group' : 'img'}
            aria-label={`${plural(base, 'agenda', 'agendas')} con destino${resumen ? `: ${resumen}` : ''}`}>
            <svg viewBox={`0 0 ${LADO} ${LADO}`} aria-hidden={clicable ? undefined : 'true'}>
                <circle cx={C} cy={C} r={R} fill="none" stroke="var(--hueco)" strokeWidth={GRUESO} />
                {estados.map((e, i) => {
                    const p = (e.n / base) * 100;
                    const largo = Math.max(p - Math.min(RENDIJA, p * 0.4), 0);
                    const ir = irDe(ver, e.label, [e.filtro]);
                    const texto = `${e.label}: ${plural(e.n, 'agenda', 'agendas')}, ${pct1(pcts[i])}%`;
                    return (
                        <circle key={e.key} className="tc-seg" data-apagado={activo && activo !== e.grupo ? '1' : undefined}
                            cx={C} cy={C} r={R} fill="none" stroke={color(TONO_DE_GRUPO[grupoDe(e)] || e.tone)} strokeWidth={GRUESO}
                            pathLength="100" strokeDasharray={`${largo.toFixed(3)} ${(100 - largo).toFixed(3)}`}
                            strokeDashoffset={(-arranques[i]).toFixed(3)} transform={`rotate(-90 ${C} ${C})`}
                            {...(ir ? {
                                role: 'button', tabIndex: 0, 'aria-label': `${texto}. Ver la lista`, onClick: ir,
                                onKeyDown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ir(); } },
                            } : {})}>
                            <title>{e.ayuda ? `${texto}. ${e.ayuda}` : texto}</title>
                        </circle>
                    );
                })}
            </svg>
            <span className="tc-dona-centro">
                <b>{showUp === null ? '—' : `${Math.round(showUp)}%`}</b>
                <small>show up</small>
                {base > 0 && <small>{presentes} de {base}</small>}
            </span>
        </div>
    );
};

const FilaGrupo = ({ g, base, ver, onActivo }) => {
    const ir = g.n ? irDe(ver, g.label, g.estados.map(e => e.filtro)) : undefined;
    const Tag = ir ? 'button' : 'div';
    const detalle = g.estados.map(e => `${e.label} ${e.n}`).join(' · ');
    // Los no show que el closer descartó (no respondieron) siguen dentro del no show (ADR-W110).
    const descartados = g.estados.reduce((a, e) => a + (e.descartados || 0), 0);
    const titulo = [detalle, descartados ? `${descartados} ${descartados === 1 ? 'descartado' : 'descartados'} por no responder` : null]
        .filter(Boolean).join(' · ');
    return (
        <Tag className={`tc-fila${ir ? ' tc-ir' : ''}`} style={{ '--c': color(g.tone) }} data-cero={g.n ? undefined : '1'}
            {...(ir ? {
                type: 'button', onClick: ir,
                'aria-label': `${g.label}: ${g.n} de ${plural(base, 'agenda', 'agendas')}, ${pct1(g.pct)}%. Ver la lista`,
            } : {})}
            title={titulo || undefined}
            onMouseEnter={() => onActivo(g.key)} onMouseLeave={() => onActivo(null)}
            onFocus={() => onActivo(g.key)} onBlur={() => onActivo(null)}>
            <i aria-hidden="true" />
            <span className="tc-fila-nom">{g.label}</span>
            <span className="tc-pista" aria-hidden="true"><i style={{ width: `${g.pct}%` }} /></span>
            <span className="tc-fila-n">{g.n}</span>
            <span className="tc-fila-p">{pct1(g.pct)}%</span>
        </Tag>
    );
};

/** Lo que no cuenta en el show up, en una tira: una pastilla por grupo (y por estado en «Descartadas»). */
const Fuera = ({ grupos, ver, total, formulario }) => {
    const celdas = grupos.flatMap(g => (g.key === 'descartadas'
        ? g.estados.map(e => ({ key: e.key, label: e.label, n: e.n, ayuda: e.ayuda, filtros: [e.filtro] }))
        : [{ key: g.key, label: g.label, n: g.n, ayuda: g.estados.find(e => e.ayuda)?.ayuda, filtros: g.estados.map(e => e.filtro) }]));
    return (
        <div className="tc-fuera" role="group" aria-label="No cuentan en el show up">
            {celdas.map((c) => {
                const ir = c.n ? irDe(ver, c.label, c.filtros) : undefined;
                const Tag = ir ? 'button' : 'span';
                return (
                    <Tag key={c.key} className="tc-fuera-celda" title={c.ayuda || 'No cuenta en el show up'}
                        {...(ir ? { type: 'button', onClick: ir,
                            'aria-label': `${c.label}: ${plural(c.n, 'agenda', 'agendas')}, fuera del show up. Ver la lista` } : {})}>
                        {c.label}<b>{c.n}</b>
                    </Tag>
                );
            })}
            {formulario !== null && formulario !== undefined && (
                <span className="tc-fuera-celda" title="Leads que el formulario no dejó agendar: no calificaban y no llegaron a un closer. No son agendas.">
                    Cortó el formulario<b>{formulario}</b>
                </span>
            )}
            <span className="tc-fuera-total">{plural(total, 'agenda', 'agendas')}</span>
        </div>
    );
};

/**
 * `estados`: `[{key, label, tone, n, filtro, grupo}]` tal como los manda `estados_de`, más `ayuda` en los que hay
 * que explicar. `llamada`: 'primera' · 'segunda' · null (todas), para que la lista corte igual que la cifra.
 * `formulario`: los leads que cortó el formulario (no son agendas; null si no aplica). Sin `irA` nada es cliqueable.
 */
const RepartoEstados = ({ estados, irA, llamada = null, formulario = null }) => {
    const [activo, setActivo] = useState(null);
    const total = estados.reduce((a, e) => a + e.n, 0);
    const ver = { irA, llamada };
    const grupos = agrupar(estados);
    const deBase = grupos.filter(g => !g.fuera);
    const base = baseDe(grupos);
    // Los arcos van en el orden de los grupos, así cada grupo queda en un tramo seguido de la dona.
    const enOrden = estados.filter(e => BASE.has(grupoDe(e)) && e.n > 0).sort((a, b) => ordenDe(a) - ordenDe(b));
    return (
        <>
            {total > 0 && (
                <div className="tc-dest">
                    <Dona estados={base ? enOrden : []} base={base || 1} presentes={deBase.find(g => g.key === 'show_up')?.n || 0}
                        showUp={showUpDe(grupos)} activo={activo} ver={ver} />
                    <div className="tc-filas">
                        {deBase.map(g => <FilaGrupo key={g.key} g={g} base={base} ver={ver} onActivo={setActivo} />)}
                    </div>
                </div>
            )}
            <Fuera grupos={grupos.filter(g => g.fuera)} ver={ver} total={total} formulario={formulario} />
        </>
    );
};

export default RepartoEstados;
