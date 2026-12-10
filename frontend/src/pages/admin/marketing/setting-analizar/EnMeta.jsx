import { HelpCircle, Image, Layers, Magnet, Megaphone, Target } from 'lucide-react';
import { enMeta, FUNNEL, rotuloFunnel } from './cuentas';

const ICONO = { lead_magnet: Magnet, direct: Target };

/** El funnel de la palabra (ADR-W501): «Lead magnet · Gral», «Lead magnet · US», «Direct sale»… Sale del nombre de sus
 *  campañas; al pasar el mouse, de cuál. Sin ninguna campaña que lo diga: «Sin funnel». */
export const FunnelDe = ({ c }) => {
    const lista = c.funnels || [];
    if (!lista.length) {
        return <span className="sa-funnel sa-funnel--sin" style={{ '--c': 'var(--text-muted)' }} title="Ninguna campaña de esta palabra dice Lead Magnet o Direct Sales en el nombre.">
            <HelpCircle size={12} aria-hidden="true" />Sin funnel</span>;
    }
    return lista.map((f) => {
        const Icono = ICONO[f.funnel];
        return (
            <span key={`${f.funnel}${f.variante}`} className="sa-funnel" style={{ '--c': FUNNEL[f.funnel].color }} title={`Del nombre de la campaña: ${f.campana}`}>
                <Icono size={12} aria-hidden="true" />{rotuloFunnel(f)}
            </span>
        );
    });
};

/** Cuántas campañas y conjuntos corren y cuántos anuncios están activos: ícono y número; el detalle, al pasar el mouse.
 *  `conFunnel`: suma el funnel adelante (donde no va al lado del nombre). */
const EnMeta = ({ c, conFunnel = false }) => {
    const m = enMeta(c);
    const chip = (Icono, n, titulo) => <span className="sa-kw-chip" title={titulo}><Icono size={13} aria-hidden="true" />{n}</span>;
    return (
        <span className="sa-kw-meta">
            {conFunnel && <FunnelDe c={c} />}
            {m.activos
                ? <>
                    {chip(Megaphone, m.campanas.length, `${m.campanas.length === 1 ? 'Campaña activa' : 'Campañas activas'}:\n${m.campanas.join('\n')}`)}
                    {chip(Layers, m.conjuntos.length, `${m.conjuntos.length === 1 ? 'Conjunto activo' : 'Conjuntos activos'}:\n${m.conjuntos.join('\n')}`)}
                    {chip(Image, `${m.activos}/${m.anuncios}`, `${m.activos} de ${m.anuncios} anuncios activos`)}
                </>
                : <small className="sa-kw-pausa">Pausada</small>}
        </span>
    );
};

export default EnMeta;
