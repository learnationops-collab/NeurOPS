// Por país, desde la agenda: el país sale del WhatsApp del lead (`paises_lectura`). La barra son las agendas; en
// verde, las que se presentaron. Los puntos, las ventas. Un país abre sus agendas.
import Bandera from '../../../components/ficha/tabs/confirmacion/Bandera';
import { Tarjeta, fmt } from './Piezas';
import { pct } from './calculos';

const SIN = 'XX';

export default function PorPais({ agendas, canal, onAbrir }) {
    const por = new Map();
    agendas.filter((a) => !canal || a.canal === canal).forEach((a) => {
        const k = a.pais || SIN;
        const f = por.get(k) || { pais: k, label: a.pais_label || 'Sin país', agendas: 0, show: 0, conResultado: 0, ventas: 0 };
        f.agendas += 1;
        if (a.grupo === 'asistio' || a.grupo === 'venta') f.show += 1;
        if (['asistio', 'venta', 'no_show', 'sin_reporte'].includes(a.grupo)) f.conResultado += 1;
        if (a.grupo === 'venta') f.ventas += 1;
        por.set(k, f);
    });
    const filas = [...por.values()].sort((a, b) => (a.label === 'Sin país') - (b.label === 'Sin país') || b.agendas - a.agendas);
    const tope = Math.max(1, ...filas.map((f) => f.agendas));
    return (
        <Tarjeta titulo="Por país" ayuda="Desde la agenda: el país sale del WhatsApp del lead. La barra son las agendas; en verde, las que se presentaron. Los puntos, las ventas.">
            {filas.length ? (
                <>
                    <div className="md-pais-cab" aria-hidden="true"><span>País</span><span>Agendas</span><span>Show up</span><span>Ventas</span></div>
                    <div className="md-paises">
                        {filas.map((f, i) => (
                            <button key={f.pais} type="button" className="md-pais" onClick={() => onAbrir('agendas', { pais: f.pais })}
                                aria-label={`${f.label}: ${f.agendas} agendas, ${f.show} se presentaron, ${f.ventas} ventas`}>
                                <span className="md-pais-nom">{f.label !== 'Sin país' && <Bandera c={f.pais} />}<span>{f.label}</span></span>
                                <span className="md-pais-track">
                                    <span style={{ width: `${(f.agendas / tope) * 100}%`, animationDelay: `${i * 70}ms` }}>
                                        <i style={{ width: `${(f.show / f.agendas) * 100}%` }} />
                                    </span>
                                    <small className="num" style={{ left: `${(f.agendas / tope) * 100}%` }}>{fmt(f.agendas)}</small>
                                </span>
                                <span className="md-pais-su num">{pct(f.show, f.conResultado) == null ? '—' : `${pct(f.show, f.conResultado)}%`}</span>
                                <span className="md-pais-vtas">
                                    {f.ventas ? Array.from({ length: Math.min(f.ventas, 12) }, (_, k) => <i key={k} />) : <span className="md-vs">—</span>}
                                </span>
                            </button>
                        ))}
                    </div>
                </>
            ) : <p className="md-vacio">Sin agendas en el período.</p>}
        </Tarjeta>
    );
}
