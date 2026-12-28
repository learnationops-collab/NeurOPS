// El plan de pago de una persona (ADR-W693): cuánto era, cuánto entró, qué debe ahora y, en orden, lo que pagó y lo que
// falta. Lo que entró va neto; las cuotas, por el monto que hay que cobrar.
import { AlertTriangle, Check, Circle } from 'lucide-react';
import { PAGOS, cuandoToca, diaCorto, dinero, pagoDe } from './modelo';

export default function PlanDePago({ caso }) {
    const { plan } = caso, t = pagoDe(caso);
    if (!plan) return null;
    const cifras = [['Entró', plan.entro, 'ok'], ...(caso.vencido > 0 ? [['Vencido', caso.vencido, 'mal']] : []), ...(plan.falta > 0 ? [['Falta', plan.falta, '']] : [])];
    const filas = [
        ...plan.pagos.map(([tipo, monto, dia], i) => ({ k: 'p' + i, e: 'ok', n: PAGOS[tipo] || tipo || 'Pago', monto, dia })),
        ...plan.cuotas.map((c) => ({ k: 'c' + c.n, e: c.dias <= 0 ? 'mal' : 'falta', n: plan.de > 1 ? `${c.n}ª cuota` : 'Pago único', monto: c.monto, dia: c.vence, cuando: cuandoToca(c.vence) })),
    ];
    return (
        <section className="pt-plan" aria-label="Plan de pago">
            <h3><span className="pt-pago" style={{ '--c': t.c }}><t.Icono size={14} aria-hidden="true" />{t.label}</span>{plan.total > 0 && <b className="num">{dinero(plan.total)}</b>}</h3>
            <span className="pt-plan-b" role="img" aria-label={`Pagó el ${Math.round((plan.avance || 0) * 100)}% del plan`}><i style={{ width: (plan.avance || 0) * 100 + '%' }} /></span>
            <dl className="pt-plan-c">{cifras.map(([k, v, e]) => <div key={k} data-e={e}><dt>{k}</dt><dd className="num">{dinero(v)}</dd></div>)}</dl>
            <ol>
                {filas.map((f, i) => (
                    <li key={f.k} data-e={f.e} style={{ '--d': i * 35 + 'ms' }}>
                        <span className="pt-plan-i" aria-hidden="true">{f.e === 'ok' ? <Check size={12} /> : f.e === 'mal' ? <AlertTriangle size={11} /> : <Circle size={9} />}</span>
                        <span className="pt-plan-n">{f.n}</span>
                        <time className="num" dateTime={f.dia || undefined}>{diaCorto(f.dia)}{f.cuando && <em>{f.cuando}</em>}</time>
                        <b className="num">{dinero(f.monto)}</b>
                    </li>
                ))}
                {plan.falta > 0 && !plan.cuotas.length && <li data-e="falta"><span className="pt-plan-i" aria-hidden="true"><Circle size={9} /></span><span className="pt-plan-n">Resto</span><time>sin fechas</time><b className="num">{dinero(plan.falta)}</b></li>}
            </ol>
        </section>
    );
}
