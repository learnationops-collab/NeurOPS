import { Image, Layers, Megaphone } from 'lucide-react';
import { enMeta } from './cuentas';

/** Campañas, conjuntos y anuncios activos de la palabra: ícono y número; el detalle, al pasar el mouse. */
const EnMeta = ({ c }) => {
    const m = enMeta(c);
    if (!m.activos) return <small className="sa-kw-pausa">Pausada</small>;
    const chip = (Icono, n, titulo) => <span className="sa-kw-chip" title={titulo}><Icono size={12} aria-hidden="true" />{n}</span>;
    return (
        <span className="sa-kw-meta">
            {chip(Megaphone, m.campanas.length, `${m.campanas.length === 1 ? 'Campaña' : 'Campañas'}:\n${m.campanas.join('\n')}`)}
            {chip(Layers, m.conjuntos.length, `${m.conjuntos.length === 1 ? 'Conjunto' : 'Conjuntos'}:\n${m.conjuntos.join('\n')}`)}
            {chip(Image, `${m.activos}/${m.anuncios}`, `${m.activos} de ${m.anuncios} anuncios activos`)}
        </span>
    );
};

export default EnMeta;
