import { motion, useReducedMotion } from 'framer-motion';
import { CalendarDays, CalendarRange, Minus, Plus } from 'lucide-react';
import RangoFechas, { esFecha, textoRango } from '../../../comercial/components/RangoFechas';
import { MAX_DIAS, diasDePeriodo } from '../anuncios/metricas';

const RAPIDOS = [3, 7, 14, 30, 90];
const ATAJOS = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['este_mes', 'Este mes'], ['mes_pasado', 'Mes pasado']];
const diasEntre = ({ desde, hasta }) => Math.round((new Date(`${hasta}T12:00`) - new Date(`${desde}T12:00`)) / 864e5) + 1;

/**
 * El período del Filtro de Marketing (ADR-W456, W498): «Últimos N días» con atajos (3 · 7 · 14 · 30 · 90) y un contador
 * para cualquier N; Hoy, Ayer, Este mes, Mes pasado y Personalizado. Arriba, las fechas que quedan elegidas.
 */
const PeriodoFiltro = ({ periodo, rango, elegir, cambiar }) => {
    const reducir = useReducedMotion();
    const n = periodo === 'hoy' ? 1 : diasDePeriodo(periodo);
    const total = diasEntre(rango);

    const fijarDias = (x) => {
        const d = Math.min(Math.max(Math.round(Number(x)) || 1, 1), MAX_DIAS);
        elegir(d === 1 ? 'hoy' : `ultimos_${d}`);
    };
    const pill = (activo, children, onClick, key, grupo) => (
        <button key={key} type="button" className={`mku-per-pill${activo ? ' mku-per-pill--on' : ''}`} aria-pressed={activo} onClick={onClick}>
            {activo && <motion.span layoutId={grupo} className="mku-per-marca" transition={reducir ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 38 }} />}
            <span className="mku-per-pill-t">{children}</span>
        </button>
    );

    return (
        <div className="mku-per">
            <div className="mku-per-rango" aria-live="polite">
                <CalendarDays size={16} aria-hidden="true" />
                <motion.b key={`${rango.desde}${rango.hasta}`} initial={reducir ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                    {textoRango(rango)}
                </motion.b>
                <small>{total === 1 ? '1 día' : `${total} días`}</small>
            </div>

            <div className="mku-per-fila">
                <span className="mku-per-rot">Últimos</span>
                <div className="mku-per-linea">
                <div className="mku-per-pills" role="group" aria-label="Últimos días">
                    {RAPIDOS.map((d) => pill(n === d && periodo !== 'hoy', d, () => fijarDias(d), d, 'mku-per-n'))}
                </div>
                <div className="mku-per-cont">
                    <button type="button" className="mku-per-paso" aria-label="Un día menos" disabled={(n || 0) <= 1} onClick={() => fijarDias((n || total) - 1)}>
                        <Minus size={14} aria-hidden="true" />
                    </button>
                    <input key={`${periodo}${total}`} type="number" inputMode="numeric" min={1} max={MAX_DIAS} defaultValue={n || total}
                        aria-label="Cuántos días" className={n ? 'mku-per-input--on' : undefined}
                        onBlur={(e) => { if (Number(e.target.value) !== n) fijarDias(e.target.value); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                    <button type="button" className="mku-per-paso" aria-label="Un día más" disabled={(n || 0) >= MAX_DIAS} onClick={() => fijarDias((n || total) + 1)}>
                        <Plus size={14} aria-hidden="true" />
                    </button>
                    <span className="mku-per-dias">días</span>
                </div>
                </div>
            </div>

            <div className="mku-per-fila">
                <span className="mku-per-rot">Atajos</span>
                <div className="mku-per-pills" role="group" aria-label="Atajos">
                    {ATAJOS.map(([k, rot]) => pill(periodo === k, rot, () => elegir(k), k, 'mku-per-atajo'))}
                    {pill(periodo === 'personalizado', <><CalendarRange size={13} aria-hidden="true" />Personalizado</>, () => elegir('personalizado'), 'personalizado', 'mku-per-atajo')}
                </div>
            </div>

            {periodo === 'personalizado' && (
                <motion.div className="mku-per-cal" initial={reducir ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>
                    <RangoFechas desde={rango.desde} hasta={rango.hasta} rotulo="Período"
                        onCambiar={({ desde, hasta }) => { if (esFecha(desde) && esFecha(hasta)) cambiar({ periodo: 'personalizado', desde, hasta }); }} />
                </motion.div>
            )}
        </div>
    );
};

export default PeriodoFiltro;
