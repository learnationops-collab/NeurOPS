import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Megaphone, RefreshCw } from 'lucide-react';
import { IconButton, PageHeader, Segmented, Tooltip } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { useDatosCacheados } from '../../../../services/cacheDeVistas';
import { armarMenuSesion, rotuloDeSesion } from '../../../../sesion/menuSesion';
import { useConfiguracion } from '../../../../sesion/ConfiguracionContext';
import DockSecciones from '../../../comercial/components/DockSecciones';
import MenuSesion from '../../../comercial/components/MenuSesion';
import { Isotipo } from '../../../comercial/components/Shared';
import { AVISO_CAMBIO } from '../../../../ventanas/herramientas/marketing/abrir';
import { mensajeDeError, pedirTablero } from '../anuncios/marketingApi';
import { usePeriodoDeUrl } from '../anuncios/usePeriodoDeUrl';
import { useBaseDeConteo } from '../anuncios/baseDeConteo';
import { useEstadoDeMeta } from '../anuncios/useEstadoDeMeta';
import { segmentoDeUrl } from '../todos/FiltroSegmentoMarketing';
import FiltroCabecera from './FiltroCabecera';
import { limpiarPagina, seccionesPagina } from './seccionesPagina';
import { VISTAS, esSoloWorkshop, seccionesDe, ubicacionDe } from './secciones';
import Resultados from './Resultados';
import Rendimiento from './Rendimiento';
import Leads from './Leads';
import AnalizarSetting from '../setting-analizar/AnalizarSetting';
import CambioSetting from '../setting-cambio/CambioSetting';
import LearnationMarketing from './LearnationMarketing';
import NuevoWorkshop from '../../workshop/nuevo/NuevoWorkshop';
import BroadcastsWorkshop from '../../workshop/broadcasts/BroadcastsWorkshop';
import CalendarioStories from '../stories/CalendarioStories';
import DiaStories from '../stories/DiaStories';
import DashboardStories from '../stories/DashboardStories';
import '../../../comercial/comercial.css';
import '../../../../components/dashboard/pareja.css';
import '../anuncios/anuncios.css';
import '../todos/todos.css';
import './unificado.css';

// Analysis y Change van a todo el ancho de la pantalla, sin el tope de 1440 px (Mario, 10/12/2026).
const ANCHAS = new Set(['analizar', 'cambio']);
const SIN_FILTRO = new Set(['nuevo', 'broadcasts', 'dia']);
const CONTENIDO = { resultados: Resultados, rendimiento: Rendimiento, analizar: AnalizarSetting, cambio: CambioSetting, leads: Leads, nuevo: NuevoWorkshop, broadcasts: BroadcastsWorkshop, calendario: CalendarioStories, dia: DiaStories, sdash: DashboardStories };

/**
 * Marketing unificado (ADR-W449; por embudo desde ADR-W454): el dock trae los embudos (Resumen, Setting, Workshop,
 * Otras) y Learnation Marketing; dentro de un embudo se elige la vista (Rendimiento, Leads). Todo lo que
 * cambia lo que se ve va en un solo Filtro en la cabecera (ADR-W456): período, «Contar por», segmento y, en la tabla de
 * Setting, sus controles. Se conserva al cambiar. Cada vista recibe la fuente del
 * embudo por props y muestra los componentes de las pantallas de hoy sin su cabecera. Todo vive en la URL (`s`, `v`,
 * `periodo`, `desde`, `hasta`, `segmento`) y se recuerda por usuario. Lo que era Ajustes (Meta y UTMs) son herramientas
 * de la sección (ADR-W462): Conexión con Meta, Etiquetar anuncios y Generar UTMs, en Herramientas › «De Marketing».
 * Workshop suma la vista «New Workshop» (ADR-W471): programar los talleres que leen las landings. El rol `workshop`
 * (ADR-W473) entra solo a esa vista. Stories (ADR-W608) no usa el tablero de anuncios: pide lo suyo. Learnation Marketing
 * (ADR-W612) es el iframe de Mario a pantalla completa con un solo dock: el de las secciones se esconde y la isla de
 * la izquierda trae «Marketing» para volver a la sección de antes.
 */
const MarketingPage = () => {
    const reducir = useReducedMotion();
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const { periodo, rango, cambiar, elegir, textoPeriodo, params } = usePeriodoDeUrl('mk_unificado_url', ['s', 'v', 'fuente', 'segmento', 'fecha']);
    // El rol `workshop` (ADR-W473) ve una sola sección con una sola vista y no pide el tablero de anuncios.
    const acotado = esSoloWorkshop(user);
    const propias = seccionesDe(user);
    const { seccion, vista } = ubicacionDe(params, propias);
    const enLm = seccion.id === 'lm';
    // Adónde vuelve «Marketing» desde Learnation Marketing: la última sección que no lo era.
    const anterior = useRef(null);
    useEffect(() => { if (!enLm) anterior.current = seccion.id; }, [enLm, seccion.id]);
    const otras = propias.filter((x) => x.id !== 'lm');
    const fuente = seccion.fuente || 'todas';
    const filtros = Boolean(vista);
    // El segmento acota el tablero: en el Resumen y en Otras, donde todo sale de él.
    const conSegmento = seccion.id === 'resumen' || seccion.id === 'otras';
    const { base, elegirBase } = useBaseDeConteo();
    const [version, setVersion] = useState(0);
    const [slot, setSlot] = useState(null);
    const recargar = useCallback(() => setVersion((v) => v + 1), []);
    // Lo cambiado en una herramienta de Marketing (una clave, un embudo, una sincronización) se ve acá.
    useEffect(() => {
        window.addEventListener(AVISO_CAMBIO, recargar);
        return () => window.removeEventListener(AVISO_CAMBIO, recargar);
    }, [recargar]);

    // El tablero de anuncios lo comparten Resultados y Rendimiento: se pide una vez por período (y segmento).
    const segmentos = conSegmento ? segmentoDeUrl(params) : [];
    const segmento = segmentos.join(',');
    const { datos, error: fallo, cargando, setDatos } = useDatosCacheados(acotado || enLm || seccion.id === 'stories' ? null : `mk:tablero:${base}:${rango.desde}:${rango.hasta}:${segmento}`,
        (signal) => pedirTablero(rango.desde, rango.hasta, { signal, base, segmento }),
        { version, onError: (e) => toast.error(mensajeDeError(e, 'No se pudo cargar Marketing.')) });
    const tablero = { datos, error: fallo ? mensajeDeError(fallo, 'No se pudo cargar Marketing.') : null, cargando, setDatos };
    const estadoMeta = useEstadoDeMeta({ meta: datos?.meta, onActualizado: recargar });

    // `ir('rendimiento', 'setting')`: una vista de un embudo (sin embudo, el de ahora); `ir('lm')`: una sección.
    const ir = (destino, embudo) => {
        const esVista = VISTAS.some((x) => x.value === destino);
        const s = esVista ? (embudo || seccion.id) : destino;
        // El rol `workshop` solo cambia de vista dentro de Workshop (New Workshop · Broadcasts).
        if (acotado && !esVista) return;
        cambiar({ s: s === 'resumen' ? null : s, v: esVista && destino !== 'rendimiento' ? destino : null, fuente: null });
        window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
    };

    // El Filtro de la cabecera (ADR-W456): período, «Contar por» y segmento, según la vista.
    // Setting › Dashboard no usa «Contar por» (sus cifras son las de Analizar, ADR-W499).
    const conBase = vista === 'resultados' || (vista === 'rendimiento' && fuente === 'otras');
    const secciones = seccionesPagina({ periodo, rango, textoPeriodo, elegir, cambiar, base, elegirBase, conBase, conSegmento, params });
    const limpiar = () => limpiarPagina({ cambiar, conBase });

    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const Contenido = CONTENIDO[vista || seccion.id];
    const volver = otras.length > 0 && (
        <button type="button" className="dock-fijada" aria-label="Volver a Marketing" data-dock-tip="Marketing|Volver a las cifras"
            onClick={() => ir(otras.some((x) => x.id === anterior.current) ? anterior.current : otras[0].id)}>
            <Megaphone size={19} aria-hidden="true" />
        </button>
    );

    return (
        <div className={`mk-espacio mku${ANCHAS.has(vista) ? ' mku--ancha' : ''}${enLm ? ' lm-dentro' : ''}`}>
            <Tooltip />
            {propias.some((x) => x.id === 'lm') && <LearnationMarketing visible={enLm} />}
            {!enLm && <div className="dc-shell dc-shell--embebido mk-shell">
                <div className="mk-wrap">
                    <PageHeader title={seccion.label} logo={<Isotipo idGrad="lnGradMarketingUnificado" />}
                        actions={filtros && (
                            <>
                                {/* Lo de la vista que se elige en la cabecera (en Analysis: columnas y Activas · Todas), al lado de las pestañas. */}
                                <span ref={setSlot} className="mku-slot" />
                                {seccion.vistas.length > 1 && (
                                    <Segmented value={vista} label={`Vista de ${seccion.label}`} onChange={(v) => ir(v)}
                                        options={VISTAS.filter((x) => seccion.vistas.includes(x.value)).map(({ value, label }) => ({ value, label }))} />
                                )}
                                {/* New Workshop y Broadcasts no miran un período: van sin Filtro. */}
                                {SIN_FILTRO.has(vista) ? null : (
                                    <FiltroCabecera secciones={secciones} texto={textoPeriodo} onLimpiar={limpiar} />
                                )}
                                <IconButton label="Volver a cargar" onClick={recargar} disabled={cargando}
                                    icon={<RefreshCw className={cargando ? 'mk-gira' : ''} aria-hidden="true" />} />
                            </>
                        )} />

                    <motion.div key={`${seccion.id}|${vista}`} className={cargando && datos ? 'mk-recargando' : undefined} aria-busy={cargando}
                        initial={reducir ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 0.7, 0.2, 1] }}>
                        <Contenido slot={slot} fuente={fuente} rango={rango} base={base} version={version} recargar={recargar} tablero={tablero}
                            estadoMeta={estadoMeta} segmento={segmento} segmentos={segmentos} params={params} cambiar={cambiar} ir={ir} />
                    </motion.div>
                </div>
            </div>}

            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={propias} activa={seccion.id} onElegir={(id) => ir(id)} ariaLabel="Secciones de Marketing" area="marketing"
                    izquierda={enLm ? volver : null}
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Marketing')} grupos={grupos} />} />
            </div>
        </div>
    );
};

export default MarketingPage;
