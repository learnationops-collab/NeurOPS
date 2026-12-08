// «Enviar reporte» (ADR-W423): manda el día ya, sin esperar al cierre de las 10:00. Nada lo bloquea: lo
// que falta se lista debajo como aviso. Enviado, dice a qué hora y deja volver a enviarlo.
import { CheckCircle2, Send } from 'lucide-react';
import clsx from 'clsx';
import { Button } from '../../components/standard';

const hora = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : '';
};

export default function Enviar({ dia, faltan = [], onEnviar, mandando }) {
    const avisos = dia.pendientes?.avisos || [];
    const enviado = !!dia.enviado_en;
    const listo = faltan.length === 0;
    return (
        <section className={clsx('rp-card ui-panel rp-env', enviado && 'enviado', listo && 'listo')} aria-label="Enviar el reporte">
            <div className="rp-env__fila">
                <span className="rp-env__ico" aria-hidden="true">{enviado ? <CheckCircle2 size={22} /> : <Send size={20} />}</span>
                <div className="rp-env__t">
                    <b>{enviado ? `Enviado a las ${hora(dia.enviado_en)}` : 'Reporte del día'}</b>
                    <small>{enviado ? 'Si cambiás algo, se guarda solo. Podés volver a enviarlo.'
                        : listo ? 'Todo cargado. Listo para enviar.' : 'Podés enviarlo aunque falte algo.'}</small>
                </div>
                <Button variant={enviado ? 'secondary' : 'primary'} onClick={onEnviar} disabled={mandando}
                    icon={enviado ? undefined : <Send size={15} />}>
                    {mandando ? 'Enviando…' : enviado ? 'Volver a enviar' : 'Enviar reporte'}
                </Button>
            </div>
            {(faltan.length > 0 || avisos.length > 0) && (
                <ul className="rp-env__falta" aria-label="Lo que falta (no bloquea)">
                    {faltan.map((f, i) => <li key={f} style={{ animationDelay: `${i * 70}ms` }}>Falta {f}</li>)}
                    {avisos.map((a, i) => <li key={a.titulo} className="aviso" style={{ animationDelay: `${(faltan.length + i) * 70}ms` }}>{a.titulo} de días anteriores</li>)}
                    <li className="nota">Nada de esto bloquea el envío.</li>
                </ul>
            )}
        </section>
    );
}
