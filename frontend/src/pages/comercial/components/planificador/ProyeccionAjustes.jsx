import { RotateCcw } from 'lucide-react';
import { useMontado } from '../Shared';
import Tip from '../Tip';
import Guardar from './Guardar';
import { fuentesProy, tocada } from './modelo';
import Cifra from '../Cifra';
import { AJUSTES, REFE, cuantasTocadas } from './palancas';
import { Celda, FUENTES, Tend, cambio, decimal, dinero } from './piezas';

/** Lo que valen sin tocarlas cuando un objetivo de agendas las fija: los mensajes o leads que hacen falta. */
const FLUYE = {
    mensajes_set: (f) => f.mensajesSet,
    leads_ws: (f) => f.leadsWs * 5,
    // Con un objetivo de ventas por semana, el close rate es el que da.
    close_rate: (f, r, aj) => (tocada(aj.ventas_sem) && r.asist > 0 ? (r.ventas / r.asist) * 100 : undefined),
};

const VENTANA = { mes: 'este mes', 30: 'los últimos 30 días', 90: 'los últimos 90 días', tendencia: 'los últimos 30 días' };

/** De dónde vienen las agendas hoy: la parte de cada fuente, por día hábil. */
const Mezcla = ({ f, ventana }) => {
    const montado = useMontado();
    const partes = [
        { clave: 'setting', v: f.agSet }, { clave: 'workshop', v: f.agWs }, { clave: 'otras', v: f.agOtras },
    ].filter(x => x.v > 0.01);
    const total = partes.reduce((a, x) => a + x.v, 0) || 1;
    return (
        <div className="pl-mezcla">
            <p className="pl-mezcla-t t-sm mut">Agendas de {ventana}</p>
            <span className="pl-llamadas-barra" role="img"
                aria-label={partes.map(x => `${FUENTES[x.clave].label} ${Math.round((x.v / total) * 100)}%`).join(', ')}>
                {partes.map(x => (
                    <i key={x.clave} title={`${FUENTES[x.clave].label}: ${decimal(x.v)} por día`}
                        style={{ flexGrow: montado ? x.v : 0.0001, background: FUENTES[x.clave].color }} />
                ))}
            </span>
            <ul className="pl-leyenda num">
                {partes.map(x => (
                    <li key={x.clave}><i className="pl-muestra" style={{ '--c': FUENTES[x.clave].color }} />
                        {FUENTES[x.clave].label} <b>{Math.round((x.v / total) * 100)}%</b>
                        <span className="mut">{decimal(x.v)}/día</span></li>
                ))}
            </ul>
        </div>
    );
};

/**
 * Los «¿Y si…?» de la Proyección (pedido de Mario, 11/12/2026, ADR-W550, ADR-W563): el embudo por paso.
 * Marketing (mensajes y % que califica), Setting (% de calificados que agenda), Workshop (leads y su %),
 * después Closing y cuotas. Cada celda deja escrito el número de hoy.
 */
const ProyeccionAjustes = ({ p }) => {
    const { proy } = p;
    const f = proy.restoEsc.fuentes;
    const f0 = fuentesProy(proy.perfil, {});
    const tocadas = cuantasTocadas(p.ajustes);
    const celda = (clave, color) => {
        const def = AJUSTES[clave];
        return (
            <Celda key={clave} id={`ysi-${clave}`} def={def} color={color} refe={REFE[p.modo]} base={def.base(proy)}
                valor={p.ajustes[clave]} fluye={FLUYE[clave]?.(f, proy.restoEsc, p.ajustes)} onCambiar={(v) => p.ajustar(clave, v)} />
        );
    };
    // Un paso del embudo: sus números y lo que da (agendas, o calificados en Marketing).
    const carril = (clave, claves, ag, agBase, que) => (
        <div className="pl-carril" style={{ '--c': FUENTES[clave].color }} data-n={claves.length}>
            <p className="pl-carril-t"><i aria-hidden="true" />{FUENTES[clave].label}</p>
            <div className="pl-carril-par">{claves.map(k => celda(k, FUENTES[clave].color))}</div>
            <p className="pl-flujo num"><span className="mut">=</span><Cifra tag="b" valor={decimal(ag)} desdeAnterior />{que}<Tend pct={cambio(ag, agBase)} /></p>
        </div>
    );
    return (
        <section className="panel caja pl-ysi" aria-label="¿Y si…?">
            <div className="pl-ysi-cab">
                <h2 className="t-h3">¿Y si…?</h2>
                <Tip titulo="¿Y si…?" texto="Cada número arranca en el promedio de la ventana elegida arriba (este mes, 30 o 90 días). Subilo o bajalo y mirá cómo cambia el cierre y los objetivos. Solo toca lo que falta del mes: lo ya cobrado no cambia." />
                <span className="pl-ysi-cierre num">
                    <span className="mut">Cierre</span><b>{dinero(proy.esc.cash)}</b>
                    {proy.movido && <Tend pct={cambio(proy.esc.cash, proy.base.cash)} titulo={`Sin cambios: ${dinero(proy.base.cash)}`} />}
                </span>
                <button type="button" className="btn btn--linea btn--sm" onClick={p.limpiarAjustes} disabled={!tocadas}>
                    <RotateCcw size={13} aria-hidden="true" />Volver al promedio{tocadas > 0 && <span className="cuenta num">{tocadas}</span>}
                </button>
                <Guardar p={p} clave="proyeccion" />
            </div>
            {f.hay ? (
                <>
                    <Mezcla f={f0} ventana={VENTANA[p.modo]} />
                    {/* Con calificados (ADR-W563): Marketing (mensajes, % que califica) → Setting (% de calificados que agenda). */}
                    <div className={`pl-carriles${f.usaCalif ? ' pl-carriles--3' : ''}`}>
                        {f.usaCalif && carril('marketing', ['mensajes_set', 'calif_set'], f.calificados, f0.calificados, 'calificados por día')}
                        {f.usaCalif
                            ? carril('setting', ['conv_calif'], f.agSet, f0.agSet, 'agendas por día')
                            : carril('setting', ['mensajes_set', 'conv_set'], f.agSet, f0.agSet, 'agendas por día')}
                        {carril('workshop', ['leads_ws', 'conv_ws'], f.agWs * 5, f0.agWs * 5, 'agendas por semana')}
                    </div>
                </>
            ) : <div className="pl-celdas pl-celdas--4">{celda('agendas')}</div>}
            <p className="pl-carril-t pl-ysi-sub"><i aria-hidden="true" style={{ background: 'var(--brand-primary)' }} />Closing y cuotas</p>
            <div className="pl-celdas pl-celdas--4">
                {['show_up', 'close_rate', 'ticket', 'cuotas'].map(k => celda(k))}
            </div>
        </section>
    );
};

export default ProyeccionAjustes;
