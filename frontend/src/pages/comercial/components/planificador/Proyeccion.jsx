import { BadgeCheck, Banknote, Hourglass, Repeat, RotateCcw } from 'lucide-react';
import Cifra from '../Cifra';
import { Humo, Segmented, useMontado } from '../Shared';
import Tip from '../Tip';
import { Dato, PARTES, Palanca, Tend, Tramo, cambio, dinero, entero } from './piezas';
import { Cuotas, EmbudoMes, Senas, UltimaSemana } from './ProyeccionPaneles';
import { MESES } from './series';

const MODOS = [
    { key: 'mes', label: 'Este mes' }, { key: '30', label: '30 días' },
    { key: '90', label: '90 días' }, { key: 'tendencia', label: 'Tendencia' },
];

/** Los cinco «¿Y si…?»: lo único que se puede mover sobre lo que falta del mes. */
const AJUSTES = [
    { clave: 'agendas', label: 'Agendas que faltan', unidad: 'vol', base: (p) => p.resto.agendas,
        tip: 'Llamadas de Closing de hoy a fin de mes. La base ya cuenta las que están en el calendario.' },
    { clave: 'show_up', label: 'Show up', unidad: 'pct', base: (p) => p.perfil.showUp * 100,
        tip: 'Se presentaron, sobre las llamadas que ya pasaron.' },
    { clave: 'close_rate', label: 'Close rate', unidad: 'pct', base: (p) => p.perfil.closeRate * 100,
        tip: 'Ventas sobre las personas que se presentaron.' },
    { clave: 'ticket', label: 'Ticket promedio', unidad: 'money', base: (p) => p.perfil.ticket,
        tip: 'Lo cobrado por cada venta nueva, sin señas.' },
    { clave: 'cuotas', label: 'Cuotas por cobrar', unidad: 'money', base: (p) => p.resto.cuotas,
        tip: 'Cuotas que faltan cobrar este mes. La base es el promedio de los últimos tres meses en estos mismos días.' },
];

/**
 * La pista de cierre: lo cobrado (lleno) y lo que falta por parte (rayado), sobre una misma escala
 * con el mes pasado (línea punteada) y el rango probable (corchete). Se mueve con los ajustes.
 */
const Pista = ({ proy, mesPasado }) => {
    const montado = useMontado();
    const { hecho, restoEsc, esc, rango, anterior } = proy;
    const tope = Math.max(rango.alto, anterior?.cash || 0, esc.cash, 1) * 1.03;
    const w = (v) => `${montado ? Math.max(0, (v / tope) * 100) : 0}%`;
    const partes = PARTES.filter(p => restoEsc[p.clave] > 0.5);
    return (
        <div className="pl-pista">
            <div className="pl-pista-caja" role="img"
                aria-label={`Cobrado ${dinero(hecho.cash)}, cierre proyectado ${dinero(esc.cash)}, entre ${dinero(rango.bajo)} y ${dinero(rango.alto)}`}>
                <span className="pl-pista-rango" style={{ left: w(rango.bajo), width: w(rango.alto - rango.bajo) }}
                    title={`Rango probable: ${dinero(rango.bajo)} a ${dinero(rango.alto)}`} />
                <div className="pl-pista-barra">
                    <i className="pl-seg pl-seg--hecho" style={{ width: w(hecho.cash) }} title={`Cobrado hasta ayer: ${dinero(hecho.cash)}`} />
                    {partes.map(p => (
                        <i key={p.clave} className="pl-seg pl-seg--falta" style={{ width: w(restoEsc[p.clave]), '--c': p.color }}
                            title={`${p.label} por entrar: ${dinero(restoEsc[p.clave])}`} />
                    ))}
                </div>
                {anterior && (
                    <span className="pl-pista-ref" style={{ left: w(anterior.cash) }} title={`${mesPasado}: ${dinero(anterior.cash)}`} />
                )}
            </div>
            <ul className="pl-leyenda">
                <li><i className="pl-muestra pl-muestra--hecho" />Cobrado <b className="num">{dinero(hecho.cash)}</b></li>
                {partes.map(p => (
                    <li key={p.clave}><i className="pl-muestra pl-muestra--falta" style={{ '--c': p.color }} />
                        {p.label} <b className="num">+{dinero(restoEsc[p.clave])}</b></li>
                ))}
                {anterior && <li><i className="pl-muestra pl-muestra--ref" />{mesPasado} <b className="num">{dinero(anterior.cash)}</b></li>}
            </ul>
        </div>
    );
};

const Cierre = ({ p }) => {
    const { proy, dias, datos } = p;
    const mesPasado = MESES[(dias.mes + 11) % 12];
    const modos = datos.pronostico ? MODOS : MODOS.filter(m => m.key !== 'tendencia');
    return (
        <div className="pl-cierre">
            <div className="panel-cab">
                <h2 className="t-h3">Cierre de {dias.etiqueta}</h2>
                <Tip titulo="Cierre del mes" texto="Lo cobrado hasta ayer más lo que falta entrar, en neto. Lo que falta sale del ritmo que elijas: el de este mes, el de los últimos 30 o 90 días, o la tendencia (sigue si las agendas y las ventas vienen subiendo o bajando)." />
                <div className="panel-cab-der">
                    <Segmented opciones={modos} valor={p.modo} onChange={p.setModo} ariaLabel="Ritmo con el que se proyecta" chico />
                </div>
            </div>
            <div className="pl-cierre-cifra">
                <Cifra tag="p" className="pl-cierre-n num" valor={dinero(proy.esc.cash)} desdeAnterior />
                <div className="pl-cierre-sub">
                    <span className="t-sm mut num">entre {dinero(proy.rango.bajo)} y {dinero(proy.rango.alto)}</span>
                    {proy.anterior && <Tend pct={cambio(proy.esc.cash, proy.anterior.cash)} titulo={`${mesPasado}: ${dinero(proy.anterior.cash)}`} />}
                    {proy.anterior && <span className="t-cap mut">contra {mesPasado}</span>}
                    {proy.movido && <span className="pl-sin t-cap mut num">sin cambios {dinero(proy.base.cash)}</span>}
                </div>
            </div>
            <Pista proy={proy} mesPasado={mesPasado} />
            <div className="pl-datos">
                <Dato label="Falta entrar" valor={dinero(proy.esc.cash - proy.hecho.cash)} />
                <Dato label="Días hábiles que faltan" valor={`${dias.habRestantes} de ${dias.habTotal}`} tip="Días de lunes a viernes que quedan del mes, con hoy." />
                {datos.en_calendario && <Dato label="Llamadas en calendario" valor={entero(datos.en_calendario.agendas)} tip="Llamadas de Closing ya agendadas de hoy a fin de mes." />}
                <Dato label="Ventas" valor={entero(proy.esc.ventas)} />
            </div>
            {proy.respaldo && <p className="t-cap mut">El mes recién empieza: se usa el ritmo de los últimos 14 días.</p>}
        </div>
    );
};

const Ajustes = ({ p }) => {
    const { proy } = p;
    const suma = proy.esc.cash - proy.base.cash;
    return (
        <aside className="pl-ysi" aria-label="¿Y si…?">
            <div className="pl-ysi-cab">
                <h3 className="t-h3">¿Y si…?</h3>
                <Tip titulo="¿Y si…?" texto="Mové una cifra y mirá cómo cambia el cierre. Solo toca lo que falta del mes: lo ya cobrado no cambia." />
                <button type="button" className="btn btn--linea btn--sm pl-ysi-limpiar" onClick={p.limpiarAjustes} disabled={!proy.movido}>
                    <RotateCcw size={13} aria-hidden="true" />Limpiar
                </button>
            </div>
            <div className="pl-ysi-lista">
                {AJUSTES.map(a => (
                    <Palanca key={a.clave} id={`ysi-${a.clave}`} def={a} base={a.base(proy)} valor={p.ajustes[a.clave]}
                        onCambiar={(v) => p.ajustar(a.clave, v)} />
                ))}
            </div>
            <p className="pl-ysi-pie t-sm" aria-live="polite">
                {proy.movido
                    ? <><span className="mut">Con estos cambios</span><b className="num" style={{ color: `var(--${suma >= 0 ? 'success' : 'error'})` }}>{suma >= 0 ? '+' : '-'}{dinero(Math.abs(suma))}</b></>
                    : <span className="mut">Todo igual que hasta ahora.</span>}
            </p>
        </aside>
    );
};

const TILES = [
    { clave: 'nuevas', antes: 'cash_nuevas', label: 'New cash', Icono: Banknote, color: 'var(--brand-secondary)',
        help: 'Cash de ventas nuevas (pago completo, primer pago y splits), sin señas ni cuotas.' },
    { clave: 'cuotas', antes: 'cash_cuotas', label: 'Cuotas', Icono: Repeat, color: 'var(--cat-6)',
        help: 'Cuotas cobradas. Lo que falta es el promedio de los últimos tres meses en estos mismos días.' },
    { clave: 'senas', antes: 'cash_senas', label: 'Señas', Icono: Hourglass, color: 'var(--cat-5)',
        help: 'Cash que entra como seña.' },
    { clave: 'ventas', label: 'Ventas', Icono: BadgeCheck, color: 'var(--text-on-surface)', cuenta: true,
        help: 'Personas que compran (pago completo o split), como en Analizar.' },
];

const Tiles = ({ proy, mesPasado }) => (
    <div className="pl-tiles">
        {TILES.map(({ clave, antes, label, Icono, color, cuenta, help }) => {
            const f = cuenta ? entero : dinero;
            const total = proy.esc[clave];
            const hecho = proy.hecho[clave];
            const previo = proy.anterior ? (cuenta ? proy.anterior.ventas : proy.anterior.perfil?.s[antes]) : null;
            return (
                <section key={clave} className="kpi caja pl-tile" style={{ '--c': color }}>
                    <Humo colores={[color, 'var(--brand-primary)']} />
                    <div className="kpi-cab">
                        <span className="pl-tile-ico" aria-hidden="true"><Icono size={15} strokeWidth={2.1} /></span>
                        <p className="t-eyebrow">{label}</p>
                        <Tip texto={help} titulo={label} />
                        {previo > 0 && <span className="kpi-cab-der"><Tend pct={cambio(total, previo)} titulo={`${mesPasado}: ${f(previo)}`} /></span>}
                    </div>
                    <Cifra tag="p" className="kpi-n" valor={f(total)} desdeAnterior />
                    <Tramo hecho={hecho} falta={total - hecho} tope={Math.max(total, previo || 0)} marca={previo} color={color}
                        titulo={`Van ${f(hecho)}, faltan ${f(total - hecho)}`} />
                    <p className="kpi-sub num">van {f(hecho)}{previo > 0 && <span> · {mesPasado} {f(previo)}</span>}</p>
                </section>
            );
        })}
    </div>
);

/** Proyección: cómo cierra el mes si todo sigue igual, y qué pasa si algo mejora. */
const Proyeccion = ({ p }) => {
    const mesPasado = MESES[(p.dias.mes + 11) % 12];
    return (
        <div className="pl">
            <section className="panel caja pl-hero">
                <Humo colores={['var(--brand-secondary)', 'var(--brand-primary)', 'var(--cat-6)']} tarjeta />
                <Cierre p={p} />
                <Ajustes p={p} />
            </section>
            <Tiles proy={p.proy} mesPasado={mesPasado} />
            <EmbudoMes proy={p.proy} datos={p.datos} dias={p.dias} modo={p.modo} mesPasado={mesPasado} />
            <div className="grid-2">
                <Cuotas proy={p.proy} datos={p.datos} dias={p.dias} />
                <Senas proy={p.proy} datos={p.datos} dias={p.dias} />
            </div>
            <UltimaSemana datos={p.datos} />
        </div>
    );
};

export default Proyeccion;
