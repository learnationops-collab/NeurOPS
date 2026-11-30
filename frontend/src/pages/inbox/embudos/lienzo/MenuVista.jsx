// El desplegable de la barra del lienzo (ADR-W299): «Ver» elige qué macroetapa se muestra (o todo el embudo) y
// «Resaltar» apaga lo que no es del tipo elegido. Un solo control en lugar de etapas y filtros por separado.
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import useEnPantalla from '../../../../components/ui/useEnPantalla';
import { RESALTAR } from './modelo';

export default function MenuVista({ grupos, verGrupo, resaltar, onVer, onResaltar }) {
    const [abierto, setAbierto] = useState(false);
    const caja = useRef(null);
    const pop = useEnPantalla();
    useEffect(() => {
        if (!abierto) return undefined;
        const fuera = (e) => { if (caja.current && !caja.current.contains(e.target)) setAbierto(false); };
        const tecla = (e) => { if (e.key === 'Escape') setAbierto(false); };
        document.addEventListener('mousedown', fuera);
        document.addEventListener('keydown', tecla);
        return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
    }, [abierto]);
    const g = grupos.find((x) => x.id === verGrupo);
    const alternar = (k) => { const s = new Set(resaltar); if (s.has(k)) s.delete(k); else s.add(k); onResaltar(s); };
    return (
        <div className="lz-vista" ref={caja}>
            <button type="button" className="lz-vista-b" aria-haspopup="menu" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
                <Layers size={14} />{g ? g.nombre : 'Todo el embudo'}
                {resaltar.size > 0 && <span className="lz-vista-n">{resaltar.size}</span>}<ChevronDown size={14} />
            </button>
            {abierto && (
                <div className="lz-vista-pop" ref={pop} role="menu">
                    <span className="lz-vista-gr">Ver</span>
                    <button type="button" role="menuitemradio" aria-checked={!verGrupo} className={!verGrupo ? 'lz-on' : ''}
                        onClick={() => { onVer(null); setAbierto(false); }}>Todo el embudo</button>
                    {grupos.map((x) => (
                        <button key={x.id} type="button" role="menuitemradio" aria-checked={verGrupo === x.id} className={verGrupo === x.id ? 'lz-on' : ''}
                            onClick={() => { onVer(x.id); setAbierto(false); }}>
                            <span className="lz-vista-op"><b>{x.nombre}</b><small>{x.fases.map((f) => f.nombre).join(' · ')}</small></span>
                        </button>
                    ))}
                    <span className="lz-vista-gr">Resaltar</span>
                    {Object.entries(RESALTAR).map(([k, r]) => (
                        <button key={k} type="button" role="menuitemcheckbox" aria-checked={resaltar.has(k)} onClick={() => alternar(k)}>
                            <span className={`lz-ck${resaltar.has(k) ? ' lz-ck--on' : ''}`}>{resaltar.has(k) && <Check size={11} />}</span>{r.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
