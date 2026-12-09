import { useCallback, useState } from 'react';
import { Tooltip } from '../../../components/standard';
import { motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { Isotipo, PillMenu } from '../../comercial/components/Shared';
import RangoFechas, { esFecha, textoRango } from '../../comercial/components/RangoFechas';
import OtrasVista from './OtrasVista';
import { PERIODOS } from './anuncios/metricas';
import { mensajeDeError, pedirTablero } from './anuncios/marketingApi';
import { usePeriodoDeUrl } from './anuncios/usePeriodoDeUrl';
import FiltroSegmentoMarketing, { segmentoDeUrl } from './todos/FiltroSegmentoMarketing';
import { SelectorBase, useBaseDeConteo } from './anuncios/baseDeConteo';
import { useDatosCacheados } from '../../../services/cacheDeVistas';
import '../../comercial/comercial.css';
import '../../../components/dashboard/pareja.css';
import './anuncios/anuncios.css';

/**
 * Otras (Kerwin, 28/10/2026): las agendas que no son de Setting ni de Workshop (entrevistas, VSL, Momentum,
 * referidos, sin fuente), con su lista, para que Setting + Workshop + Otras sumen siempre el total de
 * Closing. Con «Contar por: fecha de reunión» ese total son las agendas de Closing, Analizar y Revisar.
 * Las cuentas salen del mismo tablero que las otras dos fuentes (`fuentes.otras`, `fuentes_service.py`).
 */
const OtrasPage = () => {
    const reducir = useReducedMotion();
    const { periodo, rango, cambiar, elegir, textoPeriodo, params } = usePeriodoDeUrl('mk_otras_url', ['segmento']);
    const { base, elegirBase } = useBaseDeConteo();
    const [version, setVersion] = useState(0);
    const recargar = useCallback(() => setVersion((v) => v + 1), []);

    const segmento = segmentoDeUrl(params).join(',');
    const { datos, error: fallo, cargando } = useDatosCacheados(`mk:tablero:${base}:${rango.desde}:${rango.hasta}:${segmento}`,
        (signal) => pedirTablero(rango.desde, rango.hasta, { signal, base, segmento }),
        { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudo cargar Otras.')) });
    const error = fallo ? mensajeDeError(fallo, 'No se pudo cargar Otras.') : null;
    return (
        <div className="mk-espacio">
            <Tooltip />
            <div className="dc-shell dc-shell--embebido mk-shell">
                <div className="mk-wrap">
                    <header className="tope">
                        <div className="tope-id">
                            <Isotipo idGrad="lnGradOtras" />
                            <div>
                                <p className="t-eyebrow">Otras</p>
                                <h1 className="t-h1 mk-h1">Agendas fuera de Setting y Workshop</h1>
                            </div>
                        </div>
                        <div className="tope-meta mk-tope-meta">
                            <PillMenu icono={<CalendarDays />} texto={textoPeriodo} rotulo="Período"
                                detalle={periodo === 'personalizado' ? null : textoRango(rango)}
                                opciones={PERIODOS} valor={periodo} ancho={230} onChange={elegir}
                                pie={periodo === 'personalizado' && (
                                    <RangoFechas desde={rango.desde} hasta={rango.hasta} rotulo="Período"
                                        onCambiar={({ desde, hasta }) => {
                                            if (esFecha(desde) && esFecha(hasta)) cambiar({ periodo: 'personalizado', desde, hasta });
                                        }} />
                                )} />
                            <SelectorBase base={base} onChange={elegirBase} />
                            <button type="button" className="ibtn" onClick={recargar} disabled={cargando}
                                title="Volver a cargar" aria-label="Volver a cargar">
                                <RefreshCw className={cargando ? 'mk-gira' : ''} aria-hidden="true" />
                            </button>
                        </div>
                    </header>

                    <FiltroSegmentoMarketing params={params} cambiar={cambiar} rotulo="Por fecha de alta, sin gasto: Otras no viene de anuncios." />
                    <motion.div className={cargando && datos ? 'mk-recargando' : undefined} aria-busy={cargando}
                        initial={reducir ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 0.7, 0.2, 1] }}>
                        <OtrasVista datos={datos} error={error} rango={rango} base={base} segmento={segmento}
                            segmentos={segmentoDeUrl(params)} recargar={recargar} />
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

export default OtrasPage;
