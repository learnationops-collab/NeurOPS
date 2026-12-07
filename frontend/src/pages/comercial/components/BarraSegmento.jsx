import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { SEGMENTOS } from '../../admin/marketing/todos/segmentos';
import './barraPais.css';

/**
 * El filtro de segmento (A, B, C, D, sin; varios a la vez) del dashboard comercial (Kerwin, 28/10/2026): decide qué grupos
 * entran en las cifras. Vive en la URL (`seg`) y se recuerda por usuario (ver `DashboardComercial`). Cada pantalla dice en una línea
 * qué filtra y qué no: los KPIs del closer, las listas de Revisar y el panel Segmentos sí (cuentas en
 * `app/services/segmentos_comercial.py`); el reporte diario del setter (ManyChat), las comparativas y la variabilidad no traen
 * segmento.
 */
const TABLAS_CON_SEGMENTO = ['agendas', 'generadas', 'ventas'];

/** { chips, texto } de lo que se ve, o null si el filtro no tiene nada que decir acá. */
export const segmentoDeLaVista = ({ seccion, tab, rol, tabla, triage = false }) => {
    if (triage) return { chips: true, texto: 'Acota las llamadas del triage y lo que pasó al closing.' };
    if (seccion === 'analizar' && tab === 'dashboard') {
        return rol === 'closers'
            ? { chips: true, texto: 'Acota los KPIs, las listas y Segmentos; la deuda por cobrar y las fuentes no se parten.' }
            : { chips: false, texto: 'El reporte diario del setter no trae segmento: se corta en Segmentos.' };
    }
    if (seccion === 'analizar') return { chips: false, texto: 'Esta pestaña no se filtra por segmento.' };
    if (seccion === 'revisar') {
        return TABLAS_CON_SEGMENTO.includes(tabla)
            ? { chips: true, texto: 'Acota esta lista y sus totales.' }
            : { chips: false, texto: 'Esta lista no se filtra por segmento.' };
    }
    return null;
};

const COLOR = { A: '#2EE6A8', B: '#5B8CFF', C: '#F2B347', D: '#FF3FA4', sin: '#8C93A8' };

/**
 * El segmento en la barra, al lado del país (Mario, 07/12/2026): cinco puntos con su color (A, B, C, D y sin segmento).
 * Sin filtro se ven todos a media luz; tocar uno lo enciende y apaga el resto, tocar otro lo suma. La X lo quita.
 */
export const PildoraSegmento = ({ vista, elegidos, onElegir }) => {
    const reducido = useReducedMotion();
    if (!vista?.chips) return null;
    const filtrando = elegidos.length > 0;
    const alternar = (k) => onElegir(elegidos.includes(k) ? elegidos.filter((x) => x !== k) : [...elegidos, k]);
    return (
        <div className={`seg-pildora${filtrando ? ' seg-pildora--on' : ''}`} role="group" aria-label="Filtrar por segmento"
            title={filtrando ? vista.texto : 'Segmento'} data-testid="barra-segmento">
            {SEGMENTOS.map((sg) => {
                const on = elegidos.includes(sg.key);
                return (
                    <motion.button key={sg.key} type="button" className={`seg-punto${on ? ' seg-punto--on' : ''}`}
                        style={{ '--c': COLOR[sg.key] }} aria-pressed={on}
                        aria-label={sg.key === 'sin' ? 'Sin segmento' : `Segmento ${sg.key}`}
                        title={sg.key === 'sin' ? 'Sin segmento' : `Segmento ${sg.key}`}
                        onClick={() => alternar(sg.key)}
                        animate={reducido ? undefined : { scale: on ? 1.12 : filtrando ? 0.9 : 1 }}
                        whileHover={reducido ? undefined : { y: -2 }}
                        whileTap={reducido ? undefined : { scale: 0.85 }}
                        transition={{ type: 'spring', stiffness: 520, damping: 22 }}>
                        {sg.key === 'sin' ? '–' : sg.key}
                        {on && !reducido && <motion.i className="seg-onda" initial={{ scale: 0.6, opacity: 0.7 }}
                            animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />}
                    </motion.button>
                );
            })}
            <AnimatePresence initial={false}>
                {filtrando && (
                    <motion.button key="x" type="button" className="seg-quitar" aria-label="Quitar el filtro de segmento"
                        title="Quitar el filtro" onClick={() => onElegir([])}
                        initial={reducido ? false : { width: 0, opacity: 0 }} animate={{ width: 24, opacity: 1 }}
                        exit={reducido ? undefined : { width: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                        <X size={13} />
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
};

/** Lo que se dice abajo de la barra cuando la vista no filtra por segmento. */
const BarraSegmento = ({ vista }) => {
    if (!vista || vista.chips) return null;
    return <div className="sg-barra"><span className="t-cap mut">{vista.texto}</span></div>;
};

export default BarraSegmento;
