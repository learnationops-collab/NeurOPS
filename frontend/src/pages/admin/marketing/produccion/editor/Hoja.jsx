import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppWindow, Clock, Link2, Maximize2, Minus, X } from 'lucide-react';
import { IconButton, Segmented, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { descartarSiVacio, ponerCampos, sacarFoto } from '../datos/acciones';
import { useGuardando } from '../datos/store';
import { combosDe, duracion, lista, palabrasPromedio } from '../datos/modelo';
import Versiones from '../edicion/Versiones';
import Teleprompter from '../grabacion/Teleprompter';
import Capas, { useCapas } from './Capas';
import Flujo from './Flujo';
import Historial from './Historial';
import Paso from './Paso';
import Propiedades from './Propiedades';

const ANTES_DE_EDICION = ['idea', 'redaccion', 'optimizacion', 'grabacion'];

/**
 * La hoja de un creativo, encima de la tabla: el guion (o las versiones, desde Edición) a la izquierda y todo lo demás
 * en el panel de la derecha. A pantalla completa o en ventana; se minimiza al dock y se cierra con Escape. Todo se guarda
 * solo.
 */
export default function Hoja({ cid, datos, onCerrar, onMinimizar }) {
    const c = { ...datos.creativos[cid], id: cid };
    const piezas = useMemo(() => lista(datos.piezas).filter((p) => p.creativoId === cid), [datos.piezas, cid]);
    const todas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const ref = useRef(null);
    const [ventana, setVentana] = useState(() => localStorage.getItem('prd-ventana') === '1');
    const [tele, setTele] = useState(false);
    const conVersiones = !ANTES_DE_EDICION.includes(c.estado);
    const [vista, setVista] = useState(c.estado === 'edicion' ? 'versiones' : 'guion');
    const { capas, alternar } = useCapas();
    const guardando = useGuardando();
    const nombre = useCampo(c.nombre, (v) => ponerCampos(cid, { nombre: v }));
    useEffect(() => { localStorage.setItem('prd-ventana', ventana ? '1' : '0'); }, [ventana]);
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
    const versiones = combosDe(c, piezas).length;
    const muestraVersiones = conVersiones && vista === 'versiones';

    return (
        <div className={`prd-velo${ventana ? ' prd-velo--ventana' : ''}`} onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
            <div className="prd-hoja" ref={ref} role="dialog" aria-modal="true" aria-label={c.nombre || 'Creativo sin nombre'} tabIndex={-1}>
                <div className="prd-hoja__main">
                    {muestraVersiones ? <Versiones c={c} piezas={piezas} /> : <Flujo key={ventana ? 'v' : 'c'} c={c} piezas={todas} capas={capas} datos={datos} />}
                </div>
                <aside className="prd-lado" aria-label="Datos del creativo">
                    <header className="prd-lado__cab">
                        <div>
                            <input className="prd-lado__nombre" placeholder="Nombre del creativo" aria-label="Nombre del creativo" autoFocus={!c.nombre} {...nombre} />
                            <small className={guardando ? 'is-guardando' : ''} role="status">{guardando ? 'Guardando…' : 'Guardado'}</small>
                        </div>
                        <Historial cid={cid} />
                        <IconButton size="sm" label="Copiar link" icon={<Link2 size={16} aria-hidden="true" />} onClick={copiarLink} />
                        <IconButton size="sm" label={ventana ? 'Pantalla completa' : 'Ver en ventana'} onClick={() => setVentana((v) => !v)}
                            icon={ventana ? <Maximize2 size={15} aria-hidden="true" /> : <AppWindow size={16} aria-hidden="true" />} />
                        <IconButton size="sm" label="Minimizar al dock" icon={<Minus size={16} aria-hidden="true" />} onClick={onMinimizar} />
                        <IconButton size="sm" label="Cerrar" icon={<X size={17} aria-hidden="true" />} onClick={cerrar} />
                    </header>
                    <div className="prd-lado__sec">
                        <Paso c={c} piezas={piezas} onTeleprompter={() => setTele(true)} onCerrar={cerrar} />
                        <p className="prd-lado__dur" data-tip="Duración promedio|A 150 palabras por minuto">
                            <Clock size={14} aria-hidden="true" />{duracion(palabrasPromedio(c, piezas))} promedio · {versiones} {versiones === 1 ? 'versión' : 'versiones'}
                        </p>
                        {conVersiones && (
                            <Segmented size="sm" label="Qué se ve" value={muestraVersiones ? 'versiones' : 'guion'} onChange={setVista}
                                options={[{ value: 'versiones', label: 'Versiones' }, { value: 'guion', label: 'Guion' }]} />
                        )}
                    </div>
                    <div className="prd-lado__sec"><Propiedades c={c} datos={datos} /></div>
                    {!muestraVersiones && <div className="prd-lado__sec prd-lado__sec--abajo"><Capas capas={capas} onAlternar={alternar} /></div>}
                </aside>
            </div>
            {tele && createPortal(<Teleprompter cid={cid} datos={datos} onClose={() => setTele(false)} />, document.body)}
        </div>
    );
}
