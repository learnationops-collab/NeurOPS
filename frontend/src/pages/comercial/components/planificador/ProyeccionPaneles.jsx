import { AlertTriangle, BadgeCheck, CalendarCheck, CheckCircle2, Hourglass, MessageCircle, Presentation, Target, Users, XCircle } from 'lucide-react';
import { Fichas } from '../MiniGraficos';
import { PanelCab } from '../Shared';
import { conversionDeSenas, perfilDe } from './modelo';
import { Columnas, Dato, FUENTES, Semanas, Tend, Tramo, cambio, dinero, dinero2, entero, mesesDe, porc } from './piezas';
import { div, historiaDe, porSemana, ventanaDe } from './series';

const ETAPAS = [
    { clave: 'leads', label: 'Leads', Icono: MessageCircle, antes: (a) => a.s.leads_set + a.s.leads_ws },
    { clave: 'agendas', label: 'Agendas', Icono: CalendarCheck, antes: (a) => a.s.agendas },
    { clave: 'asist', label: 'Se presentaron', Icono: Users, antes: (a) => a.p.asistieron },
    { clave: 'pres', label: 'Presentaciones', Icono: Presentation, antes: (a) => a.p.presentaciones },
    { clave: 'ventas', label: 'Ventas', Icono: BadgeCheck, antes: (a) => a.p.ventas },
];

const TASAS = [
    { clave: 'showUp', rot: 'Show up', Icono: Users, cadena: true },
    { clave: 'presRate', rot: 'Presentación', Icono: Presentation, cadena: true },
    { clave: 'cierre', rot: 'Cierre', Icono: BadgeCheck, cadena: true },
    { clave: 'closeRate', rot: 'Close rate', Icono: Target },
    { clave: 'closeSenas', rot: 'Con señas', Icono: Hourglass },
];

const NOMBRE_BASE = { mes: 'este mes', 30: 'los últimos 30 días', 90: 'los últimos 90 días', tendencia: 'los últimos 30 días' };

/** El embudo del mes: lo que va y lo que falta en cada paso, y las tasas con las que se proyecta. */
export const EmbudoMes = ({ proy, datos, dias, modo, mesPasado }) => {
    const habitual = modo === '90' ? null : perfilDe(ventanaDe(datos, '90'), datos);
    const antes = proy.anterior?.perfil;
    // El paso que más cayó contra lo habitual: de ahí sale el aviso.
    const cuello = habitual && TASAS.filter(t => t.cadena && habitual[t.clave] > 0)
        .map(t => ({ ...t, baja: cambio(proy.perfil[t.clave], habitual[t.clave]) }))
        .sort((a, b) => a.baja - b.baja)[0];
    return (
        <section className="panel">
            <PanelCab titulo={`Embudo de ${dias.etiqueta}`}
                tip={`Cada paso con lo que va y lo que falta. Las tasas son las de ${NOMBRE_BASE[modo]}, por persona, como en Analizar.`} />
            <div className="pl-embudo">
                {ETAPAS.map(({ clave, label, Icono, antes: de }) => {
                    const total = proy.esc[clave];
                    const previo = antes ? de(antes) : 0;
                    // Sin datos de Marketing no hay leads: el paso no se dibuja vacío.
                    if (total < 0.5 && !previo) return null;
                    return (
                        <div key={clave} className="pl-etapa">
                            <span className="pl-etapa-l"><Icono size={15} strokeWidth={2.1} aria-hidden="true" />{label}</span>
                            <Tramo hecho={proy.hecho[clave]} falta={total - proy.hecho[clave]} tope={Math.max(total, previo)} marca={previo}
                                titulo={`Van ${entero(proy.hecho[clave])}, faltan ${entero(total - proy.hecho[clave])}`} />
                            <span className="pl-etapa-n num"><b>{entero(total)}</b><span className="mut40">van {entero(proy.hecho[clave])}</span></span>
                            <span className="pl-etapa-t">{previo > 0 && <Tend pct={cambio(total, previo)} titulo={`${mesPasado}: ${entero(previo)}`} />}</span>
                        </div>
                    );
                })}
            </div>
            <Fichas className="pl-tasas" items={TASAS.map(({ clave, rot, Icono }) => ({
                clave, rot, Icono, pct: proy.perfil[clave] * 100, valor: porc(proy.perfil[clave]),
                color: 'var(--brand-secondary)',
                titulo: habitual ? `${rot}: ${porc(proy.perfil[clave])}. En 90 días: ${porc(habitual[clave])}` : rot,
                extra: habitual && <Tend pct={cambio(proy.perfil[clave], habitual[clave])} />,
            }))} />
            {cuello && cuello.baja < -3 && (
                <p className="pl-aviso t-sm">
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span><b>{cuello.rot}</b> es lo que más cayó: {porc(proy.perfil[cuello.clave])} contra {porc(habitual[cuello.clave])} en 90 días.</span>
                </p>
            )}
        </section>
    );
};

/** Las cuotas mes a mes: cuánto se llevaba a esta altura, cuánto entró después y lo que falta de este. */
export const Cuotas = ({ proy, datos, dias }) => {
    const { historia, cuotas, hecho, restoEsc } = proy;
    const pc = datos.por_cobrar;
    return (
        <section className="panel">
            <PanelCab titulo="Cuotas"
                tip={`Lo cobrado de cuotas cada mes: hasta el día ${dias.pasados || 1} y después. Lo que falta de ${dias.etiqueta} es el promedio de los últimos tres meses en esos mismos días.`} />
            <Columnas rotulo="Cuotas por mes" color="var(--cat-6)" meses={mesesDe(historia, dias.etiqueta, hecho.cuotas, restoEsc.cuotas)} />
            <Leyenda dias={dias} color="var(--cat-6)" />
            <div className="pl-datos">
                <Dato label="Promedio de 3 meses" valor={dinero(cuotas.total)} />
                <Dato label="A esta altura" valor={dinero(hecho.cuotas)}
                    tend={<Tend pct={cambio(hecho.cuotas, cuotas.hastaDia)} titulo={`Promedio a esta altura: ${dinero(cuotas.hastaDia)}`} />} />
                {pc && <Dato label="Por cobrar a hoy" valor={dinero(pc.total)} tip="Saldo de todas las inscripciones vivas, sin fecha de corte." />}
                {pc && <Dato label="Vencido" valor={dinero(pc.vencido)} />}
            </div>
        </section>
    );
};

const Leyenda = ({ dias, color }) => (
    <ul className="pl-leyenda" style={{ '--c': color }}>
        <li><i className="pl-muestra" />Hasta el día {dias.pasados || 1}</li>
        <li><i className="pl-muestra pl-muestra--suave" />Resto del mes</li>
        <li><i className="pl-muestra pl-muestra--falta" />Por entrar</li>
    </ul>
);

/** Las señas: lo que entra por mes, en qué terminan y lo que valen las que esperan. */
export const Senas = ({ proy, datos, dias }) => {
    const s = datos.senas;
    const conv = conversionDeSenas(s);
    const convertidas = s ? s.completo + s.parcial : 0;
    const porVenir = s && conv !== null ? s.espera * conv : null;
    const saldo = datos.por_cobrar?.senas;
    return (
        <section className="panel">
            <PanelCab titulo="Señas"
                tip={`El cash que entra como seña cada mes y en qué terminaron las de los últimos seis meses. Una seña sin resolver se da por caída a los ${s?.dias_caida || 30} días.`} />
            <Columnas rotulo="Señas por mes" color="var(--cat-5)"
                meses={mesesDe(historiaDe(datos, 'cash_senas'), dias.etiqueta, proy.hecho.senas, proy.restoEsc.senas)} />
            {s && s.total > 0 && (
                <Fichas cols={3} items={[
                    { clave: 'ok', rot: 'Convertidas', Icono: CheckCircle2, pct: div(convertidas, s.total) * 100, valor: entero(convertidas), color: 'var(--success)',
                        titulo: `${entero(convertidas)} de ${entero(s.total)} señas terminaron en venta` },
                    { clave: 'espera', rot: 'En espera', Icono: Hourglass, pct: div(s.espera, s.total) * 100, valor: entero(s.espera), color: 'var(--warning)',
                        titulo: `${entero(s.espera)} señas todavía sin resolver` },
                    { clave: 'caida', rot: 'Caídas', Icono: XCircle, pct: div(s.caida, s.total) * 100, valor: entero(s.caida), color: 'var(--error)',
                        titulo: `${entero(s.caida)} señas se cayeron` },
                ]} />
            )}
            {s && s.total > 0 && (
                <div className="pl-datos">
                    <Dato label="Se convierten" valor={conv !== null ? porc(conv) : '—'} tip="De las señas ya resueltas, cuántas terminaron en venta." />
                    <Dato label="Seña promedio" valor={dinero(s.ticket)} />
                    {porVenir !== null && (
                        <Dato label="Ventas por venir" valor={`${entero(porVenir)} · ${dinero(porVenir * proy.perfil.cashPorVenta)}`}
                            tip="Las señas en espera, si se convierten como siempre y al ticket de la base. No está sumado al cierre." />
                    )}
                    {saldo > 0 && <Dato label="Saldo por cobrar" valor={dinero(saldo)} tip="Lo que les falta pagar a quienes dejaron seña." />}
                </div>
            )}
        </section>
    );
};

const Fuente = ({ fuente, titulo, valor, pct, semanas, sin, children }) => (
    <section className="pl-fuente" style={{ '--c': fuente.color }}>
        <div className="pl-fuente-cab">
            <span className="pl-fuente-t"><i aria-hidden="true" />{titulo}</span>
            <Semanas valores={semanas} color={fuente.color} rotulo={`Agendas de ${titulo}`} />
        </div>
        <p className="pl-fuente-n num"><b>{entero(valor)}</b><span className="mut">agendas</span><Tend pct={pct} titulo="Contra el ritmo de los últimos 30 días" /></p>
        {sin ? <p className="t-cap mut">No se pudieron leer los datos de Marketing.</p> : <div className="pl-datos pl-datos--2">{children}</div>}
    </section>
);

/** La última semana por fuente y en Closing, contra el ritmo de los últimos 30 días. */
export const UltimaSemana = ({ datos }) => {
    const a = perfilDe(ventanaDe(datos, '7'), datos);
    const b = perfilDe(ventanaDe(datos, '30'), datos);
    if (!a || !b) return null;
    // Volúmenes: ritmo por día hábil de la semana contra el de 30 días. Tasas y costos: valor contra valor.
    const vol = (clave) => cambio(a.ritmo[clave], b.ritmo[clave]);
    const tasa = (clave, mejor = true) => <Tend pct={cambio(a[clave], b[clave])} mejor={mejor} titulo={`30 días: ${mejor ? porc(b[clave]) : dinero2(b[clave])}`} />;
    const costoSet = [div(a.s.gasto_set, a.s.ag_set), div(b.s.gasto_set, b.s.ag_set)];
    const sin = (datos.sin || []).length > 0;
    return (
        <section className="panel">
            <PanelCab titulo="Última semana"
                tip="Los últimos 7 días de cada fuente y de Closing. La flecha compara contra el ritmo de los últimos 30 días; las columnas son las últimas 10 semanas de agendas." />
            <div className="pl-fuentes">
                <Fuente fuente={FUENTES.setting} titulo="Setting" valor={a.s.ag_set} pct={vol('ag_set')} semanas={porSemana(datos, 'ag_set')} sin={sin}>
                    <Dato label="Mensajes entrantes" valor={entero(a.s.leads_set)} tend={<Tend pct={vol('leads_set')} />} />
                    <Dato label="Inversión" valor={dinero(a.s.gasto_set)} tend={<Tend pct={vol('gasto_set')} />} />
                    <Dato label="Costo por lead" valor={dinero2(a.cplSet)} tend={tasa('cplSet', false)} />
                    <Dato label="Costo por calificado" valor={a.usaCalif ? dinero2(a.cplCalif) : '—'} tend={a.usaCalif && tasa('cplCalif', false)} />
                    <Dato label="Califican" valor={porc(a.califRate)} tend={tasa('califRate')} />
                    <Dato label="Costo por agenda" valor={costoSet[0] ? dinero2(costoSet[0]) : '—'}
                        tend={<Tend pct={cambio(costoSet[0], costoSet[1])} mejor={false} titulo={`30 días: ${dinero2(costoSet[1])}`} />} />
                </Fuente>
                <Fuente fuente={FUENTES.workshop} titulo="Workshop" valor={a.s.ag_ws} pct={vol('ag_ws')} semanas={porSemana(datos, 'ag_ws')} sin={sin}>
                    <Dato label="Leads" valor={entero(a.s.leads_ws)} tend={<Tend pct={vol('leads_ws')} />} />
                    <Dato label="Inversión" valor={dinero(a.s.gasto_ws)} tend={<Tend pct={vol('gasto_ws')} />} />
                    <Dato label="Costo por lead" valor={dinero2(a.cplWs)} tend={tasa('cplWs', false)} />
                    <Dato label="Agendan" valor={porc(a.convWs)} tend={tasa('convWs')} />
                </Fuente>
                <Fuente fuente={FUENTES.closing} titulo="Closing" valor={a.s.agendas} pct={vol('agendas')} semanas={porSemana(datos, 'agendas')}>
                    <Dato label="Show up" valor={porc(a.showUp)} tend={tasa('showUp')} />
                    <Dato label="Presentación" valor={porc(a.presRate)} tend={tasa('presRate')} />
                    <Dato label="Cierre" valor={porc(a.cierre)} tend={tasa('cierre')} />
                    <Dato label="Con señas" valor={porc(a.closeSenas)} tend={tasa('closeSenas')} />
                    <Dato label="Ticket promedio" valor={dinero(a.ticket)} tend={<Tend pct={cambio(a.ticket, b.ticket)} titulo={`30 días: ${dinero(b.ticket)}`} />} />
                    <Dato label="Agendas de otras fuentes" valor={entero(a.s.ag_otras)} tend={<Tend pct={vol('ag_otras')} />} />
                </Fuente>
            </div>
        </section>
    );
};
