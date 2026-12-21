import { useState } from 'react';
import { Check, Download } from 'lucide-react';
import { Button, Input, Select, toast } from '../../../../../components/standard';
import { actualizar } from '../datos/store';
import { archivoDe } from './publicar';
import Keyword from './Keyword';

const FORMATOS = [{ value: 'story', label: 'Story' }, { value: 'reel', label: 'Reel' }, { value: 'post', label: 'Post' }];
const hoy = () => new Date().toISOString().slice(0, 10);

/**
 * Orgánico: la API de Instagram no deja poner los stickers de una story, así que se sube a mano. Acá se baja el video,
 * se elige formato, día y keyword y se marca publicado. El creativo queda como orgánico con su keyword: Marketing ›
 * Stories lo cuenta con esa keyword (ya no la adivina del texto).
 */
export default function Organico({ ads, creativos }) {
    const [formato, setFormato] = useState('story');
    const [fecha, setFecha] = useState(hoy());
    const [kw, setKw] = useState('');
    const marcar = () => {
        ads.forEach((a) => actualizar('ads', a.id, { destino: 'organico', estado: 'publicado', fecha, kw, formato }));
        [...new Set(ads.map((a) => a.creativoId))].forEach((cid) => actualizar('creativos', cid, {
            app: 'organico', estado: 'publicado', fecha, kw, criterios: { formato },
        }));
        toast(`${ads.length} marcados como publicados`);
    };
    if (!ads.length) return <p className="prd-vacio">Elegí a la izquierda lo que vas a subir.</p>;
    return (
        <div className="prd-org">
            <div className="prd-cfg">
                <div className="prd-cfg__fila"><span>Formato</span><div><Select value={formato} options={FORMATOS} onChange={setFormato} /></div></div>
                <div className="prd-cfg__fila"><span>Día</span><div><Input variant="date" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></div></div>
                <div className="prd-cfg__fila"><span>Keyword</span><div><Keyword valor={kw} onElegir={setKw} /></div></div>
            </div>
            <div className="prd-org__videos">
                {ads.map((a) => {
                    const arch = archivoDe(a);
                    return (
                        <div key={a.id} className="prd-ad">
                            <span className="prd-ad__que"><b>{a.codigo}</b><small>{creativos[a.creativoId]?.nombre}</small></span>
                            {arch?.id && (
                                <Button variant="ghost" icon={<Download size={14} aria-hidden="true" />}
                                    onClick={() => window.open(`https://drive.google.com/uc?export=download&id=${arch.id}`, '_blank', 'noopener')}>Bajar</Button>
                            )}
                        </div>
                    );
                })}
            </div>
            <p className="prd-nota">Subilo a Instagram con el sticker y después marcalo acá.</p>
            <Button variant="primary" icon={<Check size={15} aria-hidden="true" />} disabled={!kw} onClick={marcar}>Marcar publicado</Button>
        </div>
    );
}
