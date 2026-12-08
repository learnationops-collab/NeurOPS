// «Quién suma en cada número»: cada lead del día una vez, con sus llamadas en orden y en qué terminó.
// Es la lista con la que se revisan el embudo, el show up y el cierre (ADR-W423).
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import Exp from '../Exp';
import { iniciales } from '../formato';

const ESTADO = { asistio: 'Se presentó', no_show: 'No show', reagendo: 'Reagendó', cancelo: 'Canceló',
    sin_resultado: 'Sin resultado', por_ocurrir: 'Todavía no pasó', otro: 'Otro' };

function Llamada({ c, k }) {
    const ok = c.estado === 'asistio';
    const mal = c.estado === 'no_show' || c.estado === 'cancelo';
    return (
        <span className={clsx('rp-pp__ll', ok && 'ok', mal && 'mal')} style={{ animationDelay: `${k * 90}ms` }}
            title={`${c.l} · ${c.hora} · ${ESTADO[c.estado] || ''}${c.presento ? ' · presentó la oferta' : ''}`}>
            {ok ? <Check size={12} strokeWidth={3} /> : mal ? <X size={12} strokeWidth={3} /> : <i />}
            {c.l}<small>{c.hora}</small>{c.presento && <em>oferta</em>}
        </span>
    );
}

export default function Personas({ personas = [], fecha }) {
    if (!personas.length) return null;
    return (
        <>
            <h4>Quién suma en cada número<small>{personas.length === 1 ? '1 persona' : `${personas.length} personas`}</small></h4>
            <ul className="rp-pp">
                {personas.map((p, i) => (
                    <li key={p.id} className="rp-pp__i" style={{ animationDelay: `${150 + i * 80}ms` }}>
                        <span className="rp-pp__av" aria-hidden="true">{iniciales(p.nombre)}</span>
                        <b className="rp-pp__n">{p.nombre}</b>
                        <span className="rp-pp__lls">{p.llamadas.map((c, k) => <Llamada key={`${c.l}-${c.hora}`} c={c} k={k} />)}</span>
                        <Exp as="span" className={`rp-pp__res ${p.resultado.tono}`}
                            dato={{ clave: { venta: 'ventas_p', sena: 'senas_p' }[p.resultado.clave] || (p.asistio ? 'no_cerradas' : null),
                                l: p.resultado.l, fecha }}>
                            {p.resultado.l}
                        </Exp>
                    </li>
                ))}
            </ul>
        </>
    );
}
