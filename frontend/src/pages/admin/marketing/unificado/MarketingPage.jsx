import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { IconButton, PageHeader, Segmented, Tooltip } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { armarMenuSesion, rotuloDeSesion } from '../../../../sesion/menuSesion';
import { useConfiguracion } from '../../../../sesion/ConfiguracionContext';
import DockSecciones from '../../../comercial/components/DockSecciones';
import MenuSesion from '../../../comercial/components/MenuSesion';
import { Isotipo, PillMenu } from '../../../comercial/components/Shared';
import RangoFechas, { esFecha, textoRango } from '../../../comercial/components/RangoFechas';
import UTMGenerator from '../../../../components/operations/UTMGenerator';
import { PERIODOS } from '../anuncios/metricas';
import { mensajeDeError, pedirTablero } from '../anuncios/marketingApi';
import { usePeriodoDeUrl } from '../anuncios/usePeriodoDeUrl';
import { SelectorBase, useBaseDeConteo } from '../anuncios/baseDeConteo';
import { useEstadoDeMeta } from '../anuncios/useEstadoDeMeta';
import FiltroSegmentoMarketing, { segmentoDeUrl } from '../todos/FiltroSegmentoMarketing';
import { SECCIONES, VISTAS, ubicacionDe, vistaDe } from './secciones';
import Resultados from './Resultados';
import Rendimiento from './Rendimiento';
import Leads from './Leads';
import LearnationMarketing from './LearnationMarketing';
import Ajustes from './Ajustes';
import '../../../comercial/comercial.css';
import '../../../../components/dashboard/pareja.css';
import '../anuncios/anuncios.css';
import '../todos/todos.css';
import './unificado.css';

const CONTENIDO = { resultados: Resultados, rendimiento: Rendimiento, leads: Leads, lm: LearnationMarketing, ajustes: Ajustes };

/**
 * Marketing unificado (ADR-W449; por embudo desde ADR-W454): el dock trae los embudos (Resumen, Setting, Workshop,
 * Otras), Learnation Marketing y Ajustes; dentro de un embudo se elige la vista (Resultados, Rendimiento, Leads). La
 * cabecera es común (período y, en Resultados, segmento) y se conserva al cambiar. Cada vista recibe la fuente del
 * embudo por props y muestra los componentes de las pantallas de hoy sin su cabecera. Todo vive en la URL (`s`, `v`,
 * `periodo`, `desde`, `hasta`, `segmento`) y se recuerda por usuario.
 */
const MarketingPage = () => {
    const reducir = useReducedMotion();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const { periodo, rango, cambiar, elegir, textoPeriodo, params } = usePeriodoDeUrl('mk_unificado_url', ['s', 'v', 'fuente', 'segmento']);
    const { seccion, vista } = ubicacionDe(params);
    const fuente = seccion.fuente || 'todas';
    const filtros = Boolean(vista);
    // El segmento acota el tablero: en el Resumen y en Otras, donde todo sale de él.
    const conSegmento = seccion.id === 'resumen' || seccion.id === 'otras';
    const { base, elegirBase } = useBaseDeConteo();
    const [version, setVersion] = useState(0);
    const recargar = useCallback(() => setVersion((v) => v + 1), []);

    // El tablero de anuncios lo comparten Resultados, Rendimiento y Ajustes: se pide una vez por período (y segmento).
    const segmentos = conSegmento ? segmentoDeUrl(params) : [];
    const segmento = segmentos.join(',');
    const { datos, error: fallo, cargando, setDatos } = useDatosCacheados(`mk:tablero:${base}:${rango.desde}:${rango.hasta}:${segmento}`,
        (signal) => pedirTablero(rango.desde, rango.hasta, { signal, base, segmento }),
        { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudo cargar Marketing.')) });
    const tablero = { datos, error: fallo ? mensajeDeError(fallo, 'No se pudo cargar Marketing.') : null, cargando, setDatos };
    const estadoMeta = useEstadoDeMeta({ meta: datos?.meta, onActualizado: recargar });

    // `ir('rendimiento', 'setting')`: una vista de un embudo (sin embudo, el de ahora); `ir('ajustes')`: una sección.
    const ir = (destino, embudo) => {
        const esVista = VISTAS.some((x) => x.value === destino);
        const s = esVista ? (embudo || seccion.id) : destino;
        cambiar({ s: s === 'resumen' ? null : s, v: esVista && destino !== 'rendimiento' ? destino : null, fuente: null });
        window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
    };

    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const Contenido = CONTENIDO[vista || seccion.id];

    return (
        <div className="mk-espacio mku">
            <Tooltip />
            <div className="dc-shell dc-shell--embebido mk-shell">
                <div className="mk-wrap">
                    <PageHeader title={seccion.label} logo={<Isotipo idGrad="lnGradMarketingUnificado" />}
                        badges={<span className="t-cap mut mku-pregunta">{seccion.pregunta || vistaDe(vista)?.pregunta}</span>}
                        actions={filtros && (
                            <>
                                <PillMenu icono={<CalendarDays />} texto={textoPeriodo} rotulo="Período"
                                    detalle={periodo === 'personalizado' ? null : textoRango(rango)}
                                    opciones={PERIODOS} valor={periodo} ancho={230} onChange={elegir}
                                    pie={periodo === 'personalizado' && (
                                        <RangoFechas desde={rango.desde} hasta={rango.hasta} rotulo="Período"
                                            onCambiar={({ desde, hasta }) => {
                                                if (esFecha(desde) && esFecha(hasta)) cambiar({ periodo: 'personalizado', desde, hasta });
                                            }} />
                                    )} />
                                {(vista === 'resultados' || (vista === 'rendimiento' && fuente !== 'workshop')) && <SelectorBase base={base} onChange={elegirBase} />}
                                <IconButton label="Volver a cargar" onClick={recargar} disabled={cargando}
                                    icon={<RefreshCw className={cargando ? 'mk-gira' : ''} aria-hidden="true" />} />
                            </>
                        )} />

                    {filtros && (seccion.vistas.length > 1 || conSegmento) && (
                        <div className="mku-filtros">
                            {seccion.vistas.length > 1 && (
                                <Segmented value={vista} label={`Vista de ${seccion.label}`} onChange={(v) => ir(v)}
                                    options={VISTAS.filter((x) => seccion.vistas.includes(x.value)).map(({ value, label }) => ({ value, label }))} />
                            )}
                            {conSegmento && <FiltroSegmentoMarketing params={params} cambiar={cambiar} />}
                        </div>
                    )}

                    <motion.div key={`${seccion.id}|${vista}`} className={cargando && datos ? 'mk-recargando' : undefined} aria-busy={cargando}
                        initial={reducir ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 0.7, 0.2, 1] }}>
                        <Contenido fuente={fuente} rango={rango} base={base} version={version} recargar={recargar} tablero={tablero}
                            estadoMeta={estadoMeta} segmento={segmento} segmentos={segmentos} params={params} cambiar={cambiar} ir={ir} />
                    </motion.div>
                </div>
            </div>

            {/* El generador es Tailwind y va FUERA del `.dc-shell` (su reset de botones le borraría los estilos). */}
            {seccion.id === 'ajustes' && (
                <div className="mk-wrap mk-wrap--legado mku-utm">
                    <h2 className="t-h3">Generar UTMs</h2>
                    <div className="mk-legado"><UTMGenerator /></div>
                </div>
            )}

            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={SECCIONES} activa={seccion.id} onElegir={(id) => ir(id)} ariaLabel="Secciones de Marketing"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Marketing')} grupos={grupos} />} />
            </div>
        </div>
    );
};

export default MarketingPage;
