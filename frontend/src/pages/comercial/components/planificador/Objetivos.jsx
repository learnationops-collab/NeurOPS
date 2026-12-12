import {
    BadgeCheck, Banknote, CalendarCheck, Filter, Hourglass, Megaphone, MessageCircle, Minus, Percent, PhoneCall, Plus,
    Repeat, RotateCcw, Target, Ticket, UserCheck, Users, Wallet, X,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import Cifra from '../Cifra';
import Tip from '../Tip';
import { tocada } from './modelo';
import { SEMANA, esObjetivo } from './objetivosModelo';
import { FUENTES, Tend, cambio, decimal, dinero, entero } from './piezas';

/** Una cantidad: entera desde 10, con un decimal por debajo (2.4 ventas por día). */
const cuenta = (v) => (v >= 10 ? entero(v) : decimal(v));
/** El número de un campo sin tocar: redondeado para leerlo, no para guardarlo. */
const mostrar = (v, plata) => (!(v > 0) ? 0 : plata || v >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
/** lucia.ferreyra → Lucia Ferreyra. */
const nombreDe = (u) => String(u || '').split(/[._\s]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');

/**
 * Un objetivo en tarjeta: ícono (o la inicial del setter), rótulo, el número y su unidad, y abajo lo mismo
 * en la otra escala (por semana o por día). Todos los números del mismo tamaño. Con `campo` se escribe:
 * −/+ para moverlo y, escrito, el color del equipo y una X para soltarlo.
 */
const Tarjeta = ({ Icono, inicial, label, valor, unidad, sec, campo, paso = 1, plata, f = cuenta, ctx }) => {
    const escrito = campo && tocada(ctx.valores[campo]);
    const actual = escrito ? Number(ctx.valores[campo]) : mostrar(valor, plata);
    const poner = (v) => ctx.onCambiar(campo, v);
    // Con foco se edita un borrador crudo (deja escribir «5.»); sin foco se lee con separador de miles.
    const [borrador, setBorrador] = useState(null);
    const caja = useRef(null);
    const enFoco = borrador !== null;
    // Al entrar se selecciona todo, después de pintar el borrador (si no, el primer dígito se pierde).
    useLayoutEffect(() => { if (enFoco) caja.current?.select(); }, [enFoco]);
    const texto = borrador ?? actual.toLocaleString('en-US', { maximumFractionDigits: 1 });
    return (
        <div className="pl-ob" data-movida={escrito ? '1' : '0'} data-campo={campo ? '1' : '0'}>
            <div className="pl-ob-cab">
                <span className="pl-ob-ico" aria-hidden="true">{Icono ? <Icono size={14} strokeWidth={2.2} /> : inicial}</span>
                <span className="pl-ob-l">{label}</span>
                {escrito && (
                    <button type="button" className="pl-pal-x" onClick={() => poner(null)} aria-label={`Soltar ${label}`} title="Soltar">
                        <X size={12} aria-hidden="true" />
                    </button>
                )}
            </div>
            <div className="pl-ob-n num">
                {campo ? (
                    <label className="pl-ob-campo">
                        {plata && <span aria-hidden="true">$</span>}
                        {/* El span invisible mide el texto: el input crece con el número, sin cortarlo. */}
                        <span className="pl-ob-medida" data-v={texto || '0'}>
                            <input ref={caja} type="text" inputMode="decimal" autoComplete="off" name={`obj-${campo}`} size={1}
                                aria-label={`${label} ${unidad}`} value={texto}
                                onFocus={() => setBorrador(String(actual))}
                                onBlur={() => setBorrador(null)}
                                onChange={(e) => {
                                    const t = e.target.value.replace(/[^\d.]/g, '');
                                    setBorrador(t);
                                    if (t === '') poner(null);
                                    else if (Number.isFinite(Number(t))) poner(Number(t));
                                }} />
                        </span>
                    </label>
                ) : <Cifra tag="b" valor={valor > 0 ? f(valor) : '—'} desdeAnterior />}
                <span className="pl-ob-u">{unidad}</span>
                {campo && (
                    <span className="pl-pasos">
                        <button type="button" onClick={() => poner(Math.max(0, Math.round((actual - paso) / paso) * paso))} aria-label={`Bajar ${label}`}>
                            <Minus size={13} aria-hidden="true" />
                        </button>
                        <button type="button" onClick={() => poner(Math.round((actual + paso) / paso) * paso)} aria-label={`Subir ${label}`}>
                            <Plus size={13} aria-hidden="true" />
                        </button>
                    </span>
                )}
            </div>
            {(Array.isArray(sec) ? sec : [sec]).map((x, i) => <p key={i} className="pl-ob-sec num">{x || ' '}</p>)}
        </div>
    );
};

/**
 * Un equipo: su título con el color (y a la derecha su total, si tiene) y sus tarjetas. `reparto`: las
 * tarjetas de cada persona con su %, debajo de una línea (ADR-W563).
 */
const Equipo = ({ label, color, extra, reparto, children }) => (
    <article className="pl-obj-eq" style={{ '--c': color }}>
        <h4 className="pl-carril-t"><i aria-hidden="true" />{label}{extra && <span className="pl-obj-eq-x num">{extra}</span>}</h4>
        <div className="pl-ob-grid">{children}</div>
        {reparto?.length > 0 && (
            <>
                <p className="pl-ob-rep"><Percent size={12} aria-hidden="true" />Reparto</p>
                <div className="pl-ob-grid">{reparto}</div>
            </>
        )}
    </article>
);

/** Un bloque de equipos: Adquisición o Cierre. */
const Bloque = ({ Icono, titulo, children }) => (
    <div className="pl-obj-bloque">
        <h3 className="pl-obj-bloque-t"><span className="pl-paso-ico" aria-hidden="true"><Icono size={15} strokeWidth={2.1} /></span>{titulo}</h3>
        {children}
    </div>
);

/** «2.4 agendas», «1 agenda». */
const nDe = (v, uno, varios) => `${cuenta(v)} ${cuenta(v) === '1' ? uno : varios}`;
const porSemana = (v, f = cuenta) => (v > 0 ? `${f(v * SEMANA)} por semana` : '');
const porDia = (v, f = cuenta) => (v > 0 ? `${f(v)} por día` : '');

/** La tarjeta de una persona: su % (se escribe; los demás se reparten lo que sobra) y lo que le toca. */
const Persona = ({ x, sec, ctx }) => (
    <Tarjeta inicial={nombreDe(x.nombre).slice(0, 1)} label={nombreDe(x.nombre)} valor={Math.round(x.pct * 100)}
        unidad="%" sec={sec} campo={x.clave} paso={5} ctx={ctx} />
);

/**
 * Objetivos por equipo (ADR-W550 a ADR-W552, ADR-W563), el último paso. Adquisición (Marketing, Setting,
 * Workshop) y Cierre (Closing, Cobranza), en tarjetas del mismo tamaño. Se escriben las agendas de Setting
 * por día, las de Workshop por semana, los leads de Workshop por día (si `leadsEditables`), las ventas por
 * semana, el ticket y las cuotas por semana: mueven el escenario y el cash de `cab`. Las agendas de Setting
 * y las llamadas de Closing se reparten en % por persona. `valores`: lo escrito; `onCambiar(campo, v)`.
 */
const Objetivos = ({ o, sub, tip, cab, valores, onCambiar, leadsEditables }) => {
    // Los leads de Workshop se escriben por día pero la palanca es por semana (`leads_ws`).
    const vals = leadsEditables && tocada(valores.leads_ws) ? { ...valores, leads_dia: Number(valores.leads_ws) / SEMANA } : valores;
    const ctx = {
        valores: vals,
        onCambiar: (campo, v) => (campo === 'leads_dia' ? onCambiar('leads_ws', v === null ? null : v * SEMANA) : onCambiar(campo, v)),
    };
    const puestos = Object.keys(valores).filter(k => (esObjetivo(k) || (leadsEditables && k === 'leads_ws')) && tocada(valores[k]));
    const convCalif = o.calificados > 0 ? (o.agSet / o.calificados) * 100 : 0;
    return (
        <section id="pl-objetivos" className="panel caja pl-obj" aria-label="Objetivos por equipo">
            <div className="pl-obj-cab">
                <span className="pl-paso-ico" aria-hidden="true"><Target size={16} strokeWidth={2.1} /></span>
                <h2 className="t-h3">Objetivos</h2>
                <Tip titulo="Objetivos" texto={tip} />
                <span className="pl-obj-sub num">{sub}</span>
                <span className="pl-ysi-cierre num">
                    <span className="mut">{cab.label}</span><Cifra tag="b" valor={dinero(cab.valor)} desdeAnterior />
                    <Tend pct={cambio(cab.valor, cab.base)} titulo={`Sin objetivos: ${dinero(cab.base)}`} />
                </span>
                {puestos.length > 0 && (
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => puestos.forEach(k => onCambiar(k, null))}>
                        <RotateCcw size={13} aria-hidden="true" />Soltar objetivos<span className="cuenta num">{puestos.length}</span>
                    </button>
                )}
            </div>
            <div className="pl-obj-bloques">
                {o.fuentes && (
                    <Bloque Icono={Megaphone} titulo="Adquisición">
                        <Equipo {...FUENTES.marketing}>
                            <Tarjeta Icono={MessageCircle} label="Mensajes" valor={o.mensajesSet} unidad="/día" sec={porSemana(o.mensajesSet)} ctx={ctx} />
                            {o.calificados > 0 && (
                                <Tarjeta Icono={Filter} label="Calificados" valor={o.calificados} unidad="/día" sec={porSemana(o.calificados)} ctx={ctx} />
                            )}
                            <Tarjeta Icono={Wallet} label="Inversión" valor={(o.gastoSet + o.gastoWs) * SEMANA} unidad="/sem" f={dinero}
                                sec={porDia(o.gastoSet + o.gastoWs, dinero)} ctx={ctx} />
                        </Equipo>
                        <Equipo {...FUENTES.setting} reparto={o.setters.map(x => (
                            <Persona key={x.clave} x={x} ctx={ctx} sec={[`${nDe(x.valor, 'agenda', 'agendas')}/día`, `${cuenta(x.valor * SEMANA)}/sem`]} />
                        ))}>
                            <Tarjeta Icono={CalendarCheck} label="Agendas" valor={o.agSet} unidad="/día" sec={porSemana(o.agSet)}
                                campo="ag_set" paso={0.5} ctx={ctx} />
                            {convCalif > 0 && (
                                <Tarjeta Icono={Percent} label="Agendan" valor={convCalif} unidad="%" f={decimal} sec="de los calificados" ctx={ctx} />
                            )}
                        </Equipo>
                        <Equipo {...FUENTES.workshop}>
                            <Tarjeta Icono={CalendarCheck} label="Agendas" valor={o.agWs * SEMANA} unidad="/sem" campo="ag_ws" ctx={ctx} />
                            <Tarjeta Icono={Users} label="Leads" valor={o.leadsWs} unidad="/día" sec={porSemana(o.leadsWs)}
                                campo={leadsEditables ? 'leads_dia' : undefined} ctx={ctx} />
                        </Equipo>
                    </Bloque>
                )}
                <Bloque Icono={BadgeCheck} titulo="Cierre">
                    <Equipo label="Closing" color="var(--brand-primary)" reparto={o.closers.map(x => (
                        <Persona key={x.clave} x={x} ctx={ctx}
                            sec={[`${nDe(o.llamadas * x.pct, 'llamada', 'llamadas')}/día`, `${nDe(o.ventas * SEMANA * x.pct, 'venta', 'ventas')}/sem`]} />
                    ))}>
                        <Tarjeta Icono={PhoneCall} label="Llamadas" valor={o.llamadas} unidad="/día" sec={porSemana(o.llamadas)} ctx={ctx} />
                        <Tarjeta Icono={UserCheck} label="Se presentan" valor={o.asist} unidad="/día" sec={porSemana(o.asist)} ctx={ctx} />
                        <Tarjeta Icono={BadgeCheck} label="Ventas" valor={o.ventas * SEMANA} unidad="/sem" sec={porDia(o.ventas)} campo="ventas_sem" ctx={ctx} />
                        <Tarjeta Icono={Ticket} label="Ticket" valor={o.ticket} unidad="" sec="por venta" campo="ticket" paso={10} plata ctx={ctx} />
                        <Tarjeta Icono={Banknote} label="New cash" valor={o.nuevas * SEMANA} unidad="/sem" f={dinero} sec={porDia(o.nuevas, dinero)} ctx={ctx} />
                    </Equipo>
                    <Equipo label="Cobranza" color="var(--cat-6)">
                        <Tarjeta Icono={Repeat} label="Cuotas" valor={o.cuotas * SEMANA} unidad="/sem" sec={porDia(o.cuotas, dinero)} campo="cuotas_sem" paso={100} plata ctx={ctx} />
                        <Tarjeta Icono={Hourglass} label="Señas" valor={o.senasN * SEMANA} unidad="/sem" sec={porDia(o.senasN)} ctx={ctx} />
                    </Equipo>
                </Bloque>
            </div>
        </section>
    );
};

export default Objetivos;
