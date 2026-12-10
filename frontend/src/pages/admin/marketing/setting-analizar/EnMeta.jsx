import { Image, Layers, Magnet, Megaphone, Target } from 'lucide-react';
import { enMeta, FUNNEL } from './cuentas';

const ICONO = { lead_magnet: Magnet, direct: Target };

/** De qué funnel es la palabra (Lead magnet / Direct sale, con sus campañas al pasar el mouse), cuántos conjuntos corren y
 *  cuántos anuncios están activos. Las campañas sin funnel en el nombre van como megáfono y cantidad. */
const EnMeta = ({ c }) => {
    const m = enMeta(c);
    const chip = (Icono, n, titulo) => <span className="sa-kw-chip" title={titulo}><Icono size={13} aria-hidden="true" />{n}</span>;
    return (
        <span className="sa-kw-meta">
            {m.funnels.map(({ funnel, campanas }) => {
                const titulo = `${campanas.length === 1 ? 'Campaña' : 'Campañas'}:\n${campanas.join('\n')}`;
                const f = FUNNEL[funnel];
                if (!f) return <span key="otra" className="sa-kw-otra">{chip(Megaphone, campanas.length, `Sin funnel en el nombre. ${titulo}`)}</span>;
                const Icono = ICONO[funnel];
                return (
                    <span key={funnel} className="sa-funnel" style={{ '--c': f.color }} title={titulo}>
                        <Icono size={12} aria-hidden="true" />{f.rot}
                    </span>
                );
            })}
            {m.activos
                ? <>
                    {chip(Layers, m.conjuntos.length, `${m.conjuntos.length === 1 ? 'Conjunto activo' : 'Conjuntos activos'}:\n${m.conjuntos.join('\n')}`)}
                    {chip(Image, `${m.activos}/${m.anuncios}`, `${m.activos} de ${m.anuncios} anuncios activos`)}
                </>
                : <small className="sa-kw-pausa">Pausada</small>}
        </span>
    );
};

export default EnMeta;
