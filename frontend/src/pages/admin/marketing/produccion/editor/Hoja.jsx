import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link2, Minus, PanelRight, X } from 'lucide-react';
import { IconButton, Segmented, Select, toast } from '../../../../../components/standard';
import { MODOS_HOJA, useModoHoja } from '../comun/modoHoja';
import { useCampo } from '../comun/useCampo';
import { descartarSiVacio, ponerCampos, sacarFoto } from '../datos/acciones';
import { useGuardando } from '../datos/store';
import { lista } from '../datos/modelo';
import Versiones from '../edicion/Versiones';
import Teleprompter from '../grabacion/Teleprompter';
import Atajos from './Atajos';
import Capas, { useCapas } from './Capas';
import Duracion from './Duracion';
import Flujo from './Flujo';
import Historial from './Historial';
import Paso from './Paso';
import Propiedades from './Propiedades';

const ANTES_DE_EDICION = ['idea', 'redaccion', 'optimizacion', 'grabacion'];

/**
 * La hoja de un creativo, encima de la tabla: el guion (o las versiones, desde Edición) a la izquierda y todo lo demás
 * en el panel de la derecha. Flotante, de costado o a pantalla completa; se minimiza al dock y se cierra con Escape. Todo se guarda
 * solo.
 */
export default function Hoja({ cid, datos, onCerrar, onMinimizar }) {
    const c = { ...datos.creativos[cid], id: cid };
    const piezas = useMemo(() => lista(datos.piezas).filter((p) => p.creativoId === cid), [datos.piezas, cid]);
    const todas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const ref = useRef(null);
    const [modo, setModo] = useModoHoja();
    const [tele, setTele] = useState(false);
    const conVersiones = !ANTES_DE_EDICION.includes(c.estado);
    const [vista, setVista] = useState(c.estado === 'edicion' ? 'versiones' : 'guion');
    const { capas, alternar } = useCapas();
    const guardando = useGuardando();
    const nombre = useCampo(c.nombre, (v) => ponerCampos(cid, { nombre: v }));
    // Una foto al abrir y cada 90 s mientras se escribe: el historial del guion.
    useEffect(() => { sacarFoto(cid); }, [cid, c.body, c.nombre]);

    const cerrar = useCallback(() => {
        document.activeElement?.blur?.(); // lo que se estaba escribiendo se guarda antes de mirar si quedó vacío
        descartarSiVacio(cid);
        onCerrar();
    }, [cid, onCerrar]);
    const alCerrar = useRef(cerrar);
    useEffect(() => { alCerrar.current = cerrar; }, [cerrar]);
    useEffect(() => {
        const antes = document.body.style.overflow;
        const foco = document.activeElement;
        document.body.style.overflow = 'hidden';
        if (!ref.current?.contains(foco)) ref.current?.focus({ preventScroll: true });
        const tecla = (e) => {
            // Con algo abierto encima (un modal, el teleprompter), Escape es de eso.
            if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.ui-scrim, .prd-tele')) return;
            e.preventDefault();
            alCerrar.current();
        };
        document.addEventListener('keydown', tecla);
        return () => { document.body.style.overflow = antes; document.removeEventListener('keydown', tecla); foco?.focus?.({ preventScroll: true }); };
    }, []);

    const copiarLink = async () => {
        try { await navigator.clipboard.writeText(window.location.href); toast('Link copiado'); } catch { toast('No se pudo copiar el link', 'error'); }
    };
    const muestraVersiones = conVersiones && vista === 'versiones';

    return (
        <div className={`prd-velo prd-velo--${modo}`} onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
            <div className="prd-hoja" ref={ref} role="dialog" aria-modal="true" aria-label={c.nombre || 'Creativo sin nombre'} tabIndex={-1}>
                <div className="prd-hoja__main">
                    {muestraVersiones ? <Versiones c={c} piezas={piezas} /> : <Flujo key={modo} c={c} piezas={todas} capas={capas} datos={datos} />}
                </div>
                <aside className="prd-lado" aria-label="Datos del creativo">
                    <header className="prd-lado__cab">
                        <div>
                            <input className="prd-lado__nombre" placeholder="Nombre del creativo" aria-label="Nombre del creativo" autoFocus={!c.nombre} {...nombre} />
                            <small className={guardando ? 'is-guardando' : ''} role="status">{guardando ? 'Guardando…' : 'Guardado'}</small>
                        </div>
                        <Historial cid={cid} />
                        <IconButton size="sm" label="Copiar link" icon={<Link2 size={16} aria-hidden="true" />} onClick={copiarLink} />
                        <Select size="sm" className="prd-modo" label="Cómo se ve la hoja" value={modo} onChange={setModo}
                            options={MODOS_HOJA.map((m) => ({ value: m.id, label: m.label, icon: <PanelRight size={16} /> }))} />
                        <IconButton size="sm" label="Minimizar al dock" icon={<Minus size={16} aria-hidden="true" />} onClick={onMinimizar} />
                        <IconButton size="sm" label="Cerrar" icon={<X size={17} aria-hidden="true" />} onClick={cerrar} />
                    </header>
                    <div className="prd-lado__sec">
                        <Paso c={c} piezas={piezas} onTeleprompter={() => setTele(true)} onCerrar={cerrar}><Duracion c={c} piezas={piezas} /></Paso>
                        {conVersiones && (
                            <Segmented size="sm" label="Qué se ve" value={muestraVersiones ? 'versiones' : 'guion'} onChange={setVista}
                                options={[{ value: 'versiones', label: 'Versiones' }, { value: 'guion', label: 'Guion' }]} />
                        )}
                    </div>
                    <div className="prd-lado__sec"><Propiedades c={c} datos={datos} /></div>
                    <div className="prd-lado__sec prd-lado__sec--abajo">
                        {!muestraVersiones && <Capas capas={capas} onAlternar={alternar} />}
                        <Atajos c={c} piezas={piezas} />
                    </div>
                </aside>
            </div>
            {tele && createPortal(<Teleprompter cid={cid} datos={datos} onClose={() => setTele(false)} />, document.body)}
        </div>
    );
}
