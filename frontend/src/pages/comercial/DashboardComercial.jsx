import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CalendarRange, CheckCircle2, CircleDashed, Eye, EyeOff, Inbox, Search, Target, Users, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { RUTA_FINANZAS, TITULO_FINANZAS } from '../../utils/cuentasVinculadas';
import { useGuias } from '../../guias/GuiasContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import './comercial.css';
import '../../components/dashboard/pareja.css';
import '../../components/learnation-ds/learnation-ds.css';
import { EsqueletoPagina, FalloCarga, Humo, Isotipo, PillMenu, Segmented } from './components/Shared';
import usePedidos from './usePedidos';
import DockSecciones, { HUMO_DOCK } from './components/DockSecciones';
import MenuSesion from './components/MenuSesion';
import AvatarIniciales from '../../sesion/AvatarIniciales';
import Analizar from './components/Analizar';
import Comparativas from './components/Comparativas';
import PildoraQuienEntra from './components/comparativas/PildoraQuienEntra';
import { useRankingConfig } from './components/useRankingConfig';
import Variabilidad from './components/Variabilidad';
import Planificador from './components/planificador/Planificador';
import Revisar, { TABLAS_POR_ROL, duplicadasDe } from './components/Revisar';
import { AREA_CLOSING, puedeExportarRevisar } from './components/tablasDef';
import { operacionDe } from './components/operar/operacion';
import LeadModal from './components/LeadModal';
import FichaLeadModal from '../../components/ficha/FichaLeadModal';
import Reportar from './components/Reportar';
import RangoFechas, { mesEnCurso, rangoAnterior, rangoDe, textoRango } from './components/RangoFechas';
import SegmentosPanel from './components/SegmentosPanel';
import TriageDireccion from './components/TriageDireccion';
import SalesMaxEquipo from './components/salesMax/SalesMaxEquipo';
import { Icono as IconoSalesMax, TITULO as TITULO_SALES_MAX } from '../../salesMax/colas';
import BarraSegmento, { PildoraSegmento, segmentoDeLaVista } from './components/BarraSegmento';
import BarraPais, { PildoraPais, paisDeLaVista } from './components/BarraPais';
import PanelPaises from './components/PanelPaises';
import PildoraFiltro from './components/filtroAnalizar/PildoraFiltro';
import SeguimientosMotivos from './components/filtroAnalizar/SeguimientosMotivos';
import useFiltroAnalizar from './components/filtroAnalizar/useFiltroAnalizar';
import useEstadoGuardado from '../../hooks/useEstadoGuardado';
import useTaparDatos from './components/taparDatos';
import { leerCache } from '../../services/cacheDeVistas';
import { corregirAgenda, eliminarAgenda as eliminarAgendaApi, getComparativas, getContexto, getResumen, getTabla, getVariabilidad, marcarAgendaDuplicada } from './comercialApi';
import { getNoCerradas, sincronizarAcademia as sincronizarAcademiaApi } from './comercialApi';
import Finanzas, { TABS_FINANZAS } from './components/finanzas/Finanzas';
import { MenuPeriodoFinanzas, guardarPeriodo, leerPeriodoGuardado, periodoDe } from './components/finanzas/comun';
import './components/finanzas/finanzas.css';
import FinanzasApp, { FlujoFalta, IDS_FINANZAS, SECCIONES_FINANZAS, SECCION_REGISTROS, copiarFaltantes } from './components/finanzas/app/FinanzasApp';
import LearnitoIsotipo from './components/finanzas/app/LearnitoIsotipo';
import useFinanzasApp from './components/finanzas/app/useFinanzasApp';

/**
 * La ficha unificada se pide por agenda o por cliente, así que una fila la puede abrir solo si
 * trae uno de los dos.
 *
 * Una venta ahora sí: el backend le resuelve el `client_id` —el guardado, y si no lo tiene, el
 * que sale de cruzar su contacto (ver `clientes_de_ventas`)—, lo que cubre 867 de las 897 ventas
 * de la base local. Las 30 que no se cruzan con ningún cliente siguen con el modal viejo, porque
 * no hay ficha que abrir: no es una degradación, es que esa venta no tiene a quién pertenecer.
 *
 * Un lead de ManyChat sigue afuera por el mismo motivo, y ese sí es un pendiente: su fila no
 * trae ninguna de las dos claves.
 */
const esFichaUnificada = (fila) => (fila?.tipo === 'agenda' && !!fila.id)
    || (fila?.tipo === 'cliente' && !!fila.client_id)
    || (fila?.tipo === 'venta' && !!fila.client_id);

/**
 * Dashboard comercial.
 *
 * Un solo componente para tres audiencias: la dirección comercial (todo el equipo, con selector
 * de persona y de rol, y la sección Reportar) y "Mis datos" de closers y setters (los mismos
 * paneles acotados a esa persona). Quién ve qué lo decide el backend: acá solo se esconden los
 * controles que esa persona no puede usar, según lo que diga `/comercial/contexto`.
 *
 * El período y la sección viven en la query string, para poder compartir una vista tal como se
 * está mirando.
 *
 * Va montada SIN `MainLayout` (mismo patrón que el mazo del closer y el panel de contratación):
 * tiene su propio dock fijo abajo y el de la app quedaba encima, superpuesto pixel a pixel. A
 * cambio, la salida la ofrece esta pantalla: la vuelta al lugar de trabajo de cada rol y, si es
 * una simulación, además "Volver a mi sesión" (ver `revertImpersonation`, que existe justamente
 * para las sub-apps sin MainLayout). Al final del dock va la sesión (`MenuSesion`): cerrar
 * sesión, volver de una simulación y, para la dirección, "Simular a un closer" o "a un setter".
 *
 * ## Modo embebido
 *
 * Con `embebido` la pantalla renderiza UNA sección —la que diga `seccionFija`— sin su header ni
 * su dock, para vivir dentro del mazo del closer y del setter: ahí "Ver mis datos" y "Mi cartera"
 * son esta misma pantalla, no una copia. Se eligió reusar el componente en vez de extraer los
 * paneles a una tercera pieza porque la carga de datos, el drill-down, la corrección de estados y
 * el modal del lead son todos el mismo comportamiento; duplicarlos garantizaba que las dos
 * versiones se fueran separando.
 *
 * El drill-down de Analizar tiene que cambiar de sección, y embebido no hay dock que lo haga: lo
 * resuelve `onIrASeccion(seccion, queryString)`, con el que el host cambia su propia pestaña ("Mi
 * cartera" en el mazo del closer, Revisar en el espacio del setter). El segundo
 * argumento es la URL con el filtro ya escrito, para el host que también navega por la URL (el del
 * setter). Un host que no lo pasa no tiene lista, y entonces no hay drill-down.
 *
 * `onAbrirCliente` es la otra salida al host: en la tabla Clientes, una fila NO es una agenda que
 * corregir sino un cliente al que hay que cobrarle, y el modal de corrección de esta pantalla no
 * sirve para eso. Cuando el host sabe abrir la gestión del cliente (el mazo del closer, que tiene
 * el cockpit de cobro y el wizard de venta), le pasa el `client_id` y esta pantalla no abre nada.
 * Sin esa prop —la dirección comercial, que mira pero no cobra— se sigue abriendo el modal de
 * siempre, que es además lo único que sus permisos le permiten hacer.
 */

/**
 * A dónde vuelve cada rol cuando sale del dashboard. El setter no está: nunca lo ve suelto, lo ve
 * embebido en su espacio, donde la vuelta es el dock (ver `SetterEspacioPage`). La dirección
 * comercial tampoco, desde el 30/09/2026: su "Ir a Ventas" se sacó a pedido; su sesión (simular a
 * un closer, cerrar sesión) está en el menú del dock. El admin perdió el suyo el 10/10/2026: llevaba
 * al hub de «Administración», que se retiró; se va por el Portal, como la dirección.
 */
const SALIDA = {
    closer: { to: '/closer/deck?step=calls', label: 'Volver al mazo' },
};

const SECCIONES = [
    // `permiso` en una tab: la clave del contexto que la habilita. Comparativas es la única vista
    // que muestra los números de OTRAS personas con nombre y apellido: la ven la dirección, los
    // closers (desde el 02/10/2026) y los setters (desde el 10/10/2026, en su «Mis datos»), cada uno
    // la de su rol.
    { id: 'analizar', label: 'Analizar', Icono: Search, tabs: [{ key: 'dashboard', label: 'Dashboard' },
        { key: 'comparativas', label: 'Comparativas', permiso: 'puede_comparar' },
        // «Programas y segmentos» (ADR-W177) salió de acá (Mario, 09/12/2026, ADR-W470): sigue en Marketing › Resumen.
        { key: 'variabilidad', label: 'Variabilidad' }] },
    { id: 'revisar', label: 'Revisar', Icono: CheckCircle2, tabs: [] },
    // Lo que el equipo hace en sus horas sin llamadas: tiempo, productividad y tareas (ADR-W694).
    { id: 'salesmax', label: TITULO_SALES_MAX, Icono: IconoSalesMax, tabs: [], soloDireccion: true },
    // Planificador y Reportar van ocultas de fábrica (ADR-W686): se abren desde Herramientas y se pueden volver al dock.
    // El Planificador (11/12/2026, ADR-W547) reemplaza al Simulador: Proyección (cómo cierra el mes) y
    // Simulación (los meses que vienen). El id sigue siendo `simulador` para no romper links guardados.
    { id: 'simulador', label: 'Planificador', Icono: Target, soloDireccion: true, ocultaDeFabrica: true,
        tabs: [{ key: 'proyeccion', label: 'Proyección' }, { key: 'simulacion', label: 'Simulación' }] },
    { id: 'reportar', label: 'Reportar', Icono: Inbox, tabs: [{ key: 'reporte', label: 'Reporte del día' }, { key: 'historial', label: 'Historial' }], soloDireccion: true, ocultaDeFabrica: true },
    // Las de plata son de /finanzas, no del dock de Comercial (ver `ESPACIOS`). `permiso` en una
    // sección, como en una tab: solo para quien tiene «ver finanzas» (ver `puede_ver_finanzas` en
    // app/api/comercial.py). Desde el 07/11/2026 son la app de Finanzas (Dashboard, Conciliación,
    // Payroll con Fijos, Comisiones y A pagar, Profit) y Registros, con las pestañas que antes eran «Finanzas».
    ...SECCIONES_FINANZAS.map((s) => ({ ...s, tabs: [], permiso: 'puede_ver_finanzas' })),
    // Registros sale del dock (Mario, 04/12/2026: «no me hace falta en el proceso»); un link a ella
    // (`?s=registros`, «Registros › Nómina») sigue abriéndola.
    { ...SECCION_REGISTROS, tabs: TABS_FINANZAS, permiso: 'puede_ver_finanzas', fueraDelDock: true },
];

// Las secciones con su propio período: la píldora del tablero (Hoy, 7 días, Este mes…) no aplica.
// El Planificador tiene su horizonte y su base.
const CON_PERIODO_PROPIO = [...IDS_FINANZAS, 'registros', 'simulador'];

/**
 * Espacios: este mismo tablero con solo algunas secciones en el dock. «finanzas» (08/10/2026) es
 * /finanzas, la vista Finances: Finanzas y Payroll solas, sin el switch Closers/Setters.
 *
 * Las secciones de un espacio viven SOLO ahí: el dock de Comercial no las trae («que sean 2 vistas
 * separadas: director comercial y finanzas», pedido del 08/10/2026), y un link viejo a una de ellas
 * (`/admin/comercial?s=payroll`) lleva al espacio con el resto de la query.
 */
// `finanzas` es la sección vieja (hoy Registros): un link a ella sigue llevando al espacio.
const ESPACIOS = { finanzas: [...IDS_FINANZAS, 'registros', 'finanzas', 'comisiones'] };
const RUTA_DE_ESPACIO = { finanzas: RUTA_FINANZAS };
const espacioDe = (s) => Object.keys(ESPACIOS).find(e => ESPACIOS[e].includes(s)) || null;

/**
 * Con qué fecha arranca el toggle "Fecha meet / F. creación" de cada tabla: la MISMA con la que el
 * backend cuenta su número, para que la lista recién abierta cierre con el dato de Analizar. Las
 * agendas generadas se cuentan por cuándo se reservaron (ver `ComercialService.generadas`); las
 * del closer, por cuándo cae la reunión.
 */
const BASIS_INICIAL = { generadas: 'creacion' };

// `?s=triage` (el link de cuando era una sección) abre Analizar con el interruptor en Triage (ver `rolPedido`).
// Comisiones es una pestaña de Payroll desde el 04/12/2026: un link viejo a ella abre Payroll.
const SECCION_ALIAS = { proyectar: 'simulador', planificador: 'simulador', triage: 'analizar', finanzas: 'registros', comisiones: 'payroll' };

/** En lugar de los datos, mientras a un rango personalizado le falta una fecha: con los campos
 *  ahí mismo, para no tener que ir a buscarlos a la píldora. */
const FaltaFecha = ({ texto, children }) => (
    <section className="panel">
        <div className="vacio-grande vacio-grande--rango">
            <span className="vacio-icono"><CalendarRange size={24} /></span>
            <p className="t-sm mut">{texto}</p>
            {children}
        </div>
    </section>
);

/**
 * `tablaFija`: la tabla de Revisar la elige el host y no la `t` de la URL, y Revisar no muestra su
 * fila de pestañas. Es el Revisar del setter (10/10/2026), que elige Agendas · Ventas · Leads con las
 * pestañas de su espacio: su Ventas no es una tabla del rol setters para la dirección (ver
 * `TABLAS_POR_ROL`), así que por la URL sola no se podía abrir.
 */
/** Una huella corta de los ids del Filtro completo, para la clave del caché del resumen. */
const huellaIds = ({ agendas, agendas_previo: previo }) => {
    let h = 0;
    `${agendas.join(',')}|${previo.join(',')}`.split('').forEach((c) => { h = ((h << 5) - h + c.charCodeAt(0)) | 0; });
    return `${agendas.length}.${previo.length}.${h}`;
};

const DashboardComercial = ({ embebido = false, seccionFija = null, onIrASeccion = null, onAbrirCliente = null, espacio = null, tablaFija = null, triage = false }) => {
    const [params, setParams] = useSearchParams();
    const [contexto, setContexto] = useState(null);
    const { user, logout } = useAuth();
    const { pendingCount, abrirGuias } = useGuias();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const navigate = useNavigate();

    // En un espacio, una `s` que no es de sus secciones abre la primera. Fuera de uno, una `s` que
    // es de un espacio (un link viejo a Finanzas o Payroll) lleva a ese espacio (ver `ESPACIOS`).
    const delEspacio = espacio ? ESPACIOS[espacio] : null;
    const mudadaA = !embebido && !delEspacio ? espacioDe(params.get('s')) : null;
    const seccionPedida = seccionFija
        || (delEspacio && !delEspacio.includes(params.get('s')) ? delEspacio[0] : params.get('s'))
        || 'analizar';
    const seccion = SECCION_ALIAS[seccionPedida] || seccionPedida;
    // Una sección con permiso que esta persona no tiene (/finanzas sin «ver finanzas») avisa en vez
    // de quedar vacía (ver `sinPermiso`).
    const permisoPedido = SECCIONES.find(s => s.id === seccion)?.permiso;
    const period = params.get('p') || 'mes';
    const compare = params.get('vs') || 'prev';
    /**
     * Las fechas de "Personalizado" van en la URL (`d`/`h`), como el resto del filtro: así las
     * ven los dos montajes del mazo del closer, sobreviven al drill-down a Revisar y a "atrás", y
     * un link las comparte. Sin las dos no se pide nada (ver `faltaPeriodo`): el backend, sin
     * fechas, cae al mes en curso, y eso es lo que se veía bajo la etiqueta "Personalizado".
     */
    const rango = period === 'custom' ? rangoDe(params.get('d'), params.get('h')) : null;
    const faltaPeriodo = period === 'custom' && !rango;
    // La comparación personalizada tiene sus propias fechas (`vd`/`vh`), independientes del
    // período: un mes contra una semana es una lectura válida y el backend no la recorta.
    const rangoVs = compare === 'custom' ? rangoDe(params.get('vd'), params.get('vh')) : null;
    const faltaVs = compare === 'custom' && !rangoVs;
    const rolPedido = params.get('rol') || (params.get('s') === 'triage' ? 'triage' : null);
    const miembroPedido = params.get('m');
    const tabla = params.get('t') || null;
    // La pestaña General · Anuncios · Inbound del tablero de setters (10/10/2026). Solo elige qué
    // vista del resumen se dibuja —el backend manda las tres juntas—, así que no dispara pedidos.
    const canal = ['anuncios', 'inbound'].includes(params.get('canal')) ? params.get('canal') : null;
    // El filtro de segmento A/B/C/D (`seg=A,B`, 28/10/2026): acota los KPIs del closer, las listas de Revisar y el
    // panel Segmentos. El panel pide todos los grupos y lo aplica él (ver `SegmentosPanel`).
    const segmentoUrl = params.get('seg') || '';
    const elegidosSeg = useMemo(() => segmentoUrl.split(',').filter(s => ['A', 'B', 'C', 'D', 'sin'].includes(s)), [segmentoUrl]);
    const segmentoDeUrl = elegidosSeg.join(',');
    // El filtro de país (`pa=CL,MX`, 04/11/2026): el país del lead sale de su WhatsApp (`paises_lectura`).
    const paisUrl = params.get('pa') || '';
    const elegidosPais = useMemo(() => paisUrl.split(',').filter(Boolean), [paisUrl]);
    const paisDeUrl = elegidosPais.join(',');

    const [tab, setTab] = useState('dashboard');
    // Finanzas se mira por mes o por un rango personalizado (queda el último elegido; las vistas
    // reciben {desde, hasta, mes}, ver `periodoDe`) y Payroll por un rango libre.
    const [eleccionFinanzas, setEleccionFinanzas] = useState(leerPeriodoGuardado);
    const periodoFinanzas = useMemo(() => periodoDe(eleccionFinanzas), [eleccionFinanzas]);
    // La app de Finanzas: sus datos viven acá y no en la vista, así cambiar de sección no los vuelve
    // a pedir y el dock puede mostrar lo que falta pagar.
    const enFinanzas = espacio === 'finanzas';
    const appFinanzas = useFinanzasApp(periodoFinanzas, enFinanzas);
    const menuPeriodo = (
        <MenuPeriodoFinanzas eleccion={eleccionFinanzas}
            onCambiar={(e) => { setEleccionFinanzas(e); guardarPeriodo(e); }} />
    );
    // La fecha que alguien eligió A MANO en el toggle, por tabla. Sin elección manda `BASIS_INICIAL`.
    const [basisElegida, setBasisElegida] = useState({});
    const [resumen, setResumen] = useState(null);
    const [comparativas, setComparativas] = useState(null);
    // Qué compara y quién entra en Comparativas: lo leen la tabla y la píldora de personas (ADR-W447).
    const ajustesComparativas = useRankingConfig(comparativas?.rol);
    const [variabilidad, setVariabilidad] = useState(null);
    const [datosTabla, setDatosTabla] = useState(null);
    const [cargandoTabla, setCargandoTabla] = useState(false);
    const [filaAbierta, setFilaAbierta] = useState(null);

    /**
     * El filtro del drill-down viaja en la QUERY STRING, no en estado local.
     *
     * Embebido en el mazo del closer hay DOS montajes distintos de esta pantalla —uno con
     * `seccionFija="analizar"` y otro con `seccionFija="revisar"`— y el host cambia de uno al
     * otro. Con el filtro en `useState` se perdía en el camino: se clickeaba un dato en "Ver mis
     * datos", aterrizaba en "Mi cartera" con la tabla correcta y sin ninguna condición puesta.
     * Solo `t` sobrevivía, porque era lo único que iba por la URL.
     *
     * En la URL además la vista filtrada se puede compartir y volver con el botón "atrás", y
     * cualquier otra pantalla puede linkear a un corte concreto de la lista (es así como los
     * datos del dashboard de performance del closer llegan acá).
     */
    const filtroInicial = useMemo(() => {
        const t = Number(params.get('ft'));
        if (!t) return null;
        const crudo = params.get('f');
        let filtro = {};
        if (crudo) {
            try {
                filtro = JSON.parse(crudo);
            } catch {
                // Una URL escrita a mano o cortada por un cliente de mail: se ignora el filtro y
                // se muestra la tabla entera, que es un destino válido, en vez de romper.
                filtro = {};
            }
        }
        return { ...filtro, __t: t };
    }, [params]);

    // Una fila de la tabla Clientes no es una agenda que corregir: es alguien a quien hay que
    // cobrarle. Si el host sabe abrir la gestión del cliente (ver el docstring de arriba), se la
    // pasa; si no, cae en el modal de corrección de siempre.
    //
    // `alCerrar` es a dónde se vuelve al cerrar la ficha: el modal de «No cerradas» del panel Cierre
    // se cierra para abrirla (los dos son modales y no se apilan) y se vuelve a abrir después.
    const volverDeLaFicha = useRef(null);
    const abrirFila = useCallback((fila, { alCerrar = null } = {}) => {
        if (fila?.tipo === 'cliente' && fila.client_id && onAbrirCliente) {
            onAbrirCliente(fila.client_id, fila);
            return;
        }
        volverDeLaFicha.current = alCerrar;
        setFilaAbierta(fila);
    }, [onAbrirCliente]);
    const cerrarFila = useCallback(() => {
        const volver = volverDeLaFicha.current;
        volverDeLaFicha.current = null;
        setFilaAbierta(null);
        volver?.();
    }, []);
    const drillDown = useRef(0);
    const [stepper, setStepper] = useState(null);

    // Devuelve la query string que dejó escrita: el drill-down embebido se la pasa al host (ver
    // `irA`), que también escribe en la URL en el mismo clic y tiene que partir de esta.
    const set = useCallback((cambios) => {
        const siguiente = new URLSearchParams(params);
        Object.entries(cambios).forEach(([k, v]) => {
            if (v === null || v === undefined || v === '') siguiente.delete(k);
            else siguiente.set(k, v);
        });
        setParams(siguiente, { replace: true });
        return siguiente;
    }, [params, setParams]);

    // El filtro de segmento se recuerda por usuario: sin `seg` en el link, en Analizar y Revisar se vuelve al de la última vez.
    const [segGuardado, guardarSeg] = useEstadoGuardado('cm_segmento', { seg: '', pa: '' });
    const segRestaurado = useRef(false);
    useEffect(() => {
        if (!segRestaurado.current) {
            segRestaurado.current = true;
            if (!segmentoDeUrl && segGuardado.seg && ['analizar', 'revisar'].includes(seccion)) {
                set({ seg: segGuardado.seg });
                return;
            }
        }
        guardarSeg({ seg: segmentoDeUrl, pa: paisDeUrl });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [segmentoDeUrl]);

    // El de país se recuerda igual: sin `pa` en el link, se vuelve al de la última vez.
    const paisRestaurado = useRef(false);
    useEffect(() => {
        if (!paisRestaurado.current) {
            paisRestaurado.current = true;
            if (!paisDeUrl && segGuardado.pa && ['analizar', 'revisar'].includes(seccion)) {
                set({ pa: segGuardado.pa });
                return;
            }
        }
        guardarSeg({ seg: segmentoDeUrl, pa: paisDeUrl });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paisDeUrl]);

    // Cada bloque espera solo SU pedido y, si falla, ofrece reintentar (ver `usePedidos`).
    const { pedir, pedirCacheado, fallas } = usePedidos();
    const cargarContexto = useCallback((forzar = true) => pedirCacheado('contexto', 'comercial:contexto',
        () => getContexto(), setContexto, 'No se pudo abrir el dashboard comercial', { forzar }), [pedirCacheado]);
    useEffect(() => { cargarContexto(false); }, [cargarContexto]);

    // El rol y la persona efectivos: para un closer o un setter los manda el backend y la query
    // string no puede cambiarlos (ver `alcance_de` en app/api/comercial.py).
    // «Triage» es el tercero del interruptor (30/10/2026) pero no un rol de datos: su tablero tiene su propio pedido
    // (`TriageDireccion`) y todo lo demás sigue con los closers.
    // `triage`: la triage mira lo suyo con el mismo tablero (sus Métricas, pedido de Marlon del 09/11/2026).
    const vistaTriage = seccion === 'analizar' && (triage || (!!contexto?.puede_elegir_equipo && rolPedido === 'triage'));
    const rol = contexto?.puede_elegir_equipo ? (rolPedido === 'triage' ? 'closers' : (rolPedido || 'closers')) : contexto?.rol;
    // Las personas del selector son las del rol elegido: con Setters, los setters. Un `m` de la
    // URL que no es de ese rol (un link viejo, o el closer que quedó elegido al cambiar el switch)
    // se ignora y se ve el equipo: acotar las agendas de setters por el id de un closer daba 0.
    // En Triage el selector son las personas de triage (`miembros_por_rol.triage`) y la elegida no se manda a los closers.
    const miembrosDelRol = contexto?.miembros_por_rol?.[vistaTriage ? 'triage' : rol] || contexto?.miembros || [];
    // El closer que también dirige (ADR-W470): sin `m` se ve a sí mismo; con `m=all`, al equipo; con un id, a esa persona.
    const verEquipo = !contexto?.puede_elegir_equipo && !!contexto?.puede_ver_equipo && !vistaTriage;
    const miembroElegido = (contexto?.puede_elegir_equipo || verEquipo)
        && miembrosDelRol.some(m => String(m.id) === String(miembroPedido)) ? miembroPedido : null;
    const equipoEntero = verEquipo && miembroPedido === 'all';
    const miembroId = vistaTriage ? null : (equipoEntero ? 'all' : miembroElegido);
    // Quien opera los registros (admin y operador) pide las tablas para operarlas: en Ventas llegan
    // también las no completadas, con su estado y su agenda (10/10/2026, ver `getTabla`).
    const operar = !!contexto?.puede_operar;

    /**
     * El Filtro completo compartido entre Analizar y Revisar › Agendas (ADR-W190), para la dirección mirando
     * closers. Segmento y País son dos facetas más: de ahí salen el `segmento` y el `pais` que usan el resto de
     * las vistas (Segmentos, Por país, Ventas…), en vez de las barras y de `seg`/`pa` de la URL.
     */
    // Desde ADR-W470 también en el espacio del closer: el filtro es uno solo, con segmento y país adentro.
    const compartir = !espacio && !tablaFija && (embebido || !!contexto?.puede_elegir_equipo) && rol === 'closers' && !vistaTriage;
    const [filtroAgendas, guardarFiltroAgendas] = useEstadoGuardado('cm_filtro_agendas', { facetas: {}, modo: 'todas' });
    // «Tapar los datos» (ADR-W468): se recuerda por persona, así una recarga a mitad de una reunión no los destapa.
    const [privado, guardarPrivado] = useEstadoGuardado('cm_tapar_datos', { on: false });
    const [vista, setVista] = useState(null);
    useTaparDatos(vista, privado.on && seccion === 'analizar');
    const facetasCompartidas = filtroAgendas.facetas || {};
    const segCompartido = useMemo(() => (facetasCompartidas.segmento || [])
        .map(s => (s === 'Sin segmento' ? 'sin' : s)).filter(s => ['A', 'B', 'C', 'D', 'sin'].includes(s)),
    [facetasCompartidas.segmento]);
    const paisCompartido = useMemo(() => (facetasCompartidas.pais || [])
        .map(n => (contexto?.paises || []).find(p => p.label === n)?.key).filter(Boolean),
    [facetasCompartidas.pais, contexto?.paises]);
    const segmento = compartir ? segCompartido.join(',') : segmentoDeUrl;
    const pais = compartir ? paisCompartido.join(',') : paisDeUrl;
    const elegirSeg = (lista) => (compartir
        ? guardarFiltroAgendas({ facetas: { ...facetasCompartidas, segmento: lista.map(s => (s === 'sin' ? 'Sin segmento' : s)) } })
        : set({ seg: lista.join(',') }));
    const elegirPais = (lista) => (compartir
        ? guardarFiltroAgendas({ facetas: { ...facetasCompartidas,
            pais: lista.map(k => (contexto?.paises || []).find(p => p.key === k)?.label).filter(Boolean) } })
        : set({ pa: lista.join(',') }));

    const filtros = useMemo(
        () => ({ period, compare, rol, miembroId, desde: rango?.desde, hasta: rango?.hasta,
            vsDesde: rangoVs?.desde, vsHasta: rangoVs?.hasta, segmento, pais }),
        [period, compare, rol, miembroId, rango?.desde, rango?.hasta, rangoVs?.desde, rangoVs?.hasta, segmento, pais]);

    // Con el filtro compartido, Analizar y la tabla Agendas filtran segmento y país del lado del cliente (son
    // facetas): se piden sin ellos, y el resumen va con los ids de lo que pasó el filtro (`useFiltroAnalizar`).
    const filtrosSinAmplias = useMemo(() => ({ ...filtros, segmento: null, pais: null }), [filtros]);
    const filtroAnalizar = useFiltroAnalizar({
        activo: compartir && seccion === 'analizar',
        // Un closer mirando lo suyo es «una persona»: sus agendas de triage también son suyas.
        filtros, filtro: filtroAgendas, conPersona: equipoEntero ? false : (!!miembroId || !contexto?.puede_elegir_equipo),
    });
    const filtrosResumen = compartir ? filtrosSinAmplias : filtros;
    const idsResumen = compartir ? filtroAnalizar.ids : null;
    // Lo que reciben los paneles de Analizar (Segmentos, Por país, Por qué compran y las listas de cada cifra): con el
    // Filtro completo puesto llevan sus ids y cuentan solo esas agendas (ADR-W190).
    const filtrosPaneles = useMemo(() => (idsResumen ? { ...filtrosResumen, ids: idsResumen } : filtros),
        [idsResumen, filtrosResumen, filtros]);
    // Con condiciones, el resumen espera a tener los ids: si no, se vería un instante el tablero sin filtrar.
    const esperaIds = compartir && filtroAnalizar.conCondiciones && !idsResumen;

    const seccionActual = SECCIONES.find(s => s.id === seccion) || SECCIONES[0];

    /**
     * Las pestañas que esta persona puede ver. Se filtra acá y no al pintarlas porque el efecto
     * que elige la pestaña activa tiene que mirar la MISMA lista: si no, para un closer el
     * `tab` podría quedar en una pestaña que no está en pantalla y la sección se vería vacía.
     */
    const tabsVisibles = useMemo(
        () => seccionActual.tabs.filter(t => !t.permiso || contexto?.[t.permiso]),
        [seccionActual, contexto]);
    const tablaActual = tablaFija
        || (tabla && TABLAS_POR_ROL[rol]?.includes(tabla) ? tabla : TABLAS_POR_ROL[rol]?.[0]);

    // Una fecha por tabla y no una sola: con una sola, la fecha por creación de "Agendas generadas"
    // se arrastraba a "Agendas" del closer, cuyo número se cuenta por la reunión.
    const basis = basisElegida[tablaActual] || BASIS_INICIAL[tablaActual] || 'meet';
    const setBasis = useCallback(
        (valor) => setBasisElegida(prev => ({ ...prev, [tablaActual]: valor })), [tablaActual]);
    // Un drill-down abre la lista con la fecha con la que se contó el dato clickeado: una elección
    // manual anterior del toggle dejaría una lista que no cierra con ese número.
    const olvidarBasis = useCallback((cual) => setBasisElegida((prev) => {
        if (!cual || !(cual in prev)) return prev;
        const resto = { ...prev };
        delete resto[cual];
        return resto;
    }), []);

    /**
     * Las filas cargadas solo se le pasan a Revisar si son DE ESA tabla.
     *
     * Al cambiar de tabla (Ventas → Agendas) o de rol (Closers → Setters), `tablaActual` cambia
     * en el mismo render y las filas viejas siguen en memoria hasta que vuelve el fetch. Revisar
     * armaba entonces las columnas y las facetas de la tabla NUEVA contra las filas VIEJAS: una
     * fila de venta no tiene `pre_call`, una de agenda no tiene `estado`, y leer `.label` sobre
     * eso tira una excepción que se lleva puesto todo el árbol de React — la pantalla quedaba en
     * el fondo de la página y había que recargar (reportado por el usuario).
     *
     * La respuesta del backend ya viene rotulada con su `tabla` y su `rol`, así que alcanza con
     * compararlos. Mientras no coincidan, Revisar recibe `null` y muestra su estado de carga, que
     * es la verdad: esas filas todavía no llegaron.
     */
    const datosVigentes = datosTabla && datosTabla.tabla === tablaActual && datosTabla.rol === rol
        ? datosTabla
        : null;

    // Al cambiar de sección o de rol, la tab vuelve a la primera válida.
    useEffect(() => {
        const primera = tabsVisibles[0]?.key;
        if (primera && !tabsVisibles.some(t => t.key === tab)) setTab(primera);
    }, [tabsVisibles, tab]);

    /**
     * ¿Hay que esperar una fecha antes de pedir esta vista? Revisar no compara (su VS ni se
     * muestra), así que solo espera al período; y la cartera (tabla Clientes) es un saldo a hoy que
     * no se acota al período, así que se pide igual.
     */
    const esperaFechas = seccion === 'analizar' ? faltaPeriodo || faltaVs
        : faltaPeriodo && ((seccion === 'revisar' && tablaActual !== 'clientes') || seccion === 'salesmax');

    // Lo ya cargado se recuerda (ver `pedirCacheado`): cambiar de sección o de pestaña y volver no
    // lo vuelve a pedir. Reintentar y lo que sigue a un guardado piden de nuevo (`forzar`).
    const traerAnalizar = useCallback((forzar) => {
        if (!rol || faltaPeriodo || faltaVs) return;
        const k = JSON.stringify(filtros);
        if (!esperaIds) {
            const kr = `${JSON.stringify(filtrosResumen)}:${idsResumen ? huellaIds(idsResumen) : ''}`;
            pedirCacheado('resumen', `comercial:resumen:${kr}`, () => getResumen(filtrosResumen, idsResumen), setResumen,
                'No se pudieron cargar los KPIs', { forzar });
        }
        if (tab === 'comparativas' && contexto?.puede_comparar) {
            pedirCacheado('comparativas', `comercial:comparativas:${k}`, () => getComparativas(filtros), setComparativas,
                'No se pudieron cargar las comparativas', { forzar });
        }
        // Las series por dia se piden solo al abrir su pestania: son seis y no hacen falta para
        // ver el dashboard. Las de otro rol no se muestran (ver `Variabilidad`).
        if (tab === 'variabilidad') {
            pedirCacheado('variabilidad', `comercial:variabilidad:${k}`, () => getVariabilidad(filtros),
                (d) => setVariabilidad({ ...d, rol }), 'No se pudieron cargar las series por dia', { forzar });
        }
    }, [filtros, filtrosResumen, idsResumen, esperaIds, rol, tab, contexto, pedirCacheado, faltaPeriodo, faltaVs]);
    const cargarAnalizar = useCallback(() => traerAnalizar(true), [traerAnalizar]);

    const filtrosTabla = compartir && tablaActual === 'agendas' ? filtrosSinAmplias : filtros;
    const traerTabla = useCallback((forzar) => {
        if (!rol || !tablaActual || (faltaPeriodo && tablaActual !== 'clientes')) return;
        const claveCache = `comercial:tabla:${tablaActual}:${basis}:${operar}:${JSON.stringify(filtrosTabla)}`;
        // Una tabla recordada se muestra al instante: no hay esqueleto que esperar.
        if (forzar || !leerCache(claveCache)) setCargandoTabla(true);
        pedirCacheado('tabla', claveCache, () => getTabla(filtrosTabla, tablaActual, basis, { operar }), setDatosTabla,
            'No se pudo cargar la tabla', { forzar })
            .finally(() => setCargandoTabla(false));
    }, [filtrosTabla, rol, tablaActual, basis, operar, pedirCacheado, faltaPeriodo]);
    const cargarTabla = useCallback(() => traerTabla(true), [traerTabla]);

    useEffect(() => { if (seccion === 'analizar') traerAnalizar(false); }, [seccion, traerAnalizar]);

    // La lista de «No cerradas» del panel Cierre, del mismo período y alcance que el resumen. Se pide
    // al abrir su modal, no con el resumen (ver `GET /comercial/cierres/no-cerradas`).
    const cargarNoCerradas = useCallback(() => getNoCerradas(filtrosPaneles), [filtrosPaneles]);
    useEffect(() => { if (seccion === 'revisar') traerTabla(false); }, [seccion, traerTabla]);

    /**
     * Drill-down desde Analizar: abre Revisar en la tabla pedida, ya filtrada.
     *
     * `ft` es un contador y no `Date.now()`: dos clics dentro del mismo milisegundo daban el
     * mismo token y Revisar tomaba el segundo por un filtro ya consumido, así que ignoraba el
     * drill-down y mostraba el período entero. También distingue dos clics idénticos seguidos,
     * que como objeto serían iguales.
     *
     * El contador arranca del token que ya está en la URL y no de cero, porque los dos montajes
     * embebidos tienen cada uno su propio `ref`: sin el `max` el segundo montaje volvía a emitir
     * el token 1 y Revisar lo tomaba por el mismo filtro de antes.
     */
    const proximoToken = useCallback(() => {
        drillDown.current = Math.max(drillDown.current, Number(params.get('ft')) || 0) + 1;
        return drillDown.current;
    }, [params]);

    const irA = useCallback((cual, filtro) => {
        const limpio = Object.fromEntries(
            Object.entries(filtro || {}).filter(([, v]) => v !== null && v !== undefined));
        // Las cifras de Closing no cuentan el low ticket ni lo del triage (ADR-W188): su lista tampoco.
        if (cual === 'ventas' && rol === 'closers' && !('area' in limpio)) limpio.area = AREA_CLOSING;
        olvidarBasis(cual);
        const siguiente = set({
            ...(embebido ? {} : { s: 'revisar' }),
            t: cual,
            f: Object.keys(limpio).length ? JSON.stringify(limpio) : null,
            ft: proximoToken(),
        });
        // Embebido la sección no está en la query string, la elige el host: sin este aviso el
        // filtro se aplicaba a una tabla que seguía fuera de pantalla. Va con la query string
        // recién escrita porque un host que guarda su sección en la URL navega en este mismo
        // clic: `setSearchParams` arma la suya desde la URL del render, que todavía no tiene
        // `t`/`f`/`ft`, y pisaba el filtro — la lista abría sin ninguna condición.
        if (embebido) onIrASeccion?.('revisar', siguiente);
    }, [set, embebido, onIrASeccion, proximoToken, olvidarBasis, rol]);

    /**
     * El drill-down solo existe si hay una lista a la que llegar. Embebido, esa lista es del host:
     * sin `onIrASeccion` no hay a dónde ir, y cada flecha y cada número cliqueable llevarían a
     * ninguna parte. Sin `irA`, Analizar y Variabilidad muestran los números como números.
     */
    const irADetalle = embebido && !onIrASeccion ? null : irA;

    // El espacio del closer ofrece su barra de arriba (`#ws-barra`): ahí va la de Analizar, como la de Revisar (ADR-W430).
    const [arriba, setArriba] = useState(null);
    useEffect(() => { setArriba(embebido && seccionFija === 'analizar' ? document.getElementById('ws-barra') : null); }, [embebido, seccionFija]);
    const enBarra = (nodo) => (arriba
        ? createPortal(<div className="dc-shell dc-shell--embebido rev-arriba an-arriba">{nodo}</div>, arriba) : nodo);

    /**
     * Ir a la lista de UNA persona, opcionalmente con el corte de una métrica.
     *
     * La persona se acota con `m` (el backend rearma el alcance) y no con la faceta Closer: así
     * la tira de totales y los contadores de faceta también quedan acotados, que es lo que hace
     * que el número de la celda cierre con lo que se ve abajo.
     */
    const irAPersona = useCallback((id, destino = null) => {
        if (!contexto?.puede_elegir_equipo) return;
        const filtro = destino?.filtro || {};
        if (destino) olvidarBasis(destino.tabla);
        set({
            s: 'revisar',
            m: id && id !== 'equipo' ? id : null,
            ...(destino ? {
                t: destino.tabla,
                f: Object.keys(filtro).length ? JSON.stringify(filtro) : null,
                ft: proximoToken(),
            } : {}),
        });
    }, [contexto, set, proximoToken, olvidarBasis]);

    /**
     * Corrige un estado y vuelve a pedir TODO lo que depende de él. Es el requisito del diseño:
     * la tabla, los chips rápidos, los totales y los KPIs se recalculan sin recargar la página.
     */
    /**
     * Agendas que parecen una copia de otra, sobre las filas cargadas. Se calcula acá y no en
     * Revisar porque el modal del lead — que es donde vive la acción — lo monta este componente.
     */
    const duplicadas = useMemo(() => duplicadasDe(datosVigentes?.filas), [datosVigentes]);

    /** Cancela una agenda duplicada y vuelve a pedir la tabla y los KPIs, como una corrección. */
    const marcarDuplicada = useCallback(async (fila) => {
        try {
            await marcarAgendaDuplicada(fila.id);
            const datos = await getTabla(filtrosTabla, tablaActual, basis, { operar });
            setDatosTabla(datos);
            setFilaAbierta(null);
            toast.success('Agenda marcada como duplicada y cancelada');
            getResumen(filtrosResumen, idsResumen).then(setResumen).catch(() => { /* el KPI viejo no rompe la acción */ });
        } catch (error) {
            toast.error(error?.response?.data?.message || 'No se pudo marcar la agenda como duplicada');
            throw error;
        }
    }, [filtrosTabla, filtrosResumen, idsResumen, tablaActual, basis, operar]);

    // `puede_reportar` es exactamente "es dirección" en el backend (ver /comercial/contexto), que
    // es el mismo permiso con el que la ruta DELETE responde 403 al resto. Un solo criterio.
    const eliminarAgenda = useCallback(async (fila) => {
        try {
            await eliminarAgendaApi(fila.id);
            const datos = await getTabla(filtrosTabla, tablaActual, basis, { operar });
            setDatosTabla(datos);
            setFilaAbierta(null);
            toast.success('Agenda eliminada');
            getResumen(filtrosResumen, idsResumen).then(setResumen).catch(() => { /* el KPI viejo no rompe la acción */ });
        } catch (error) {
            toast.error(error?.response?.data?.message || 'No se pudo eliminar la agenda');
            throw error;
        }
    }, [filtrosTabla, filtrosResumen, idsResumen, tablaActual, basis, operar]);

    /**
     * "Actualizar datos de la Academia" (solo la dirección): corre un lote de fotos y vuelve a pedir
     * la tabla. El mensaje lo arma el backend, que es el que sabe si el lote se cortó por el límite
     * de la Academia, por un token inválido o porque alcanzó su presupuesto.
     */
    const sincronizarAcademia = useCallback(async () => {
        try {
            const resultado = await sincronizarAcademiaApi();
            const aviso = ['401', 'red', 'sin_token'].includes(resultado.corte) ? toast.error
                : resultado.corte === '429' ? toast : toast.success;
            aviso(resultado.mensaje);
            cargarTabla();
        } catch (error) {
            toast.error(error?.response?.data?.message || 'No se pudieron actualizar los datos de la Academia');
        }
    }, [cargarTabla]);

    const corregir = useCallback(async (fila, campo, valor, motivo) => {
        try {
            await corregirAgenda(fila.id, campo, valor, motivo);
            const datos = await getTabla(filtrosTabla, tablaActual, basis, { operar });
            setDatosTabla(datos);
            setFilaAbierta(datos.filas.find(f => f.id === fila.id && f.tipo === fila.tipo) || null);
            getResumen(filtrosResumen, idsResumen).then(setResumen).catch(() => { /* el KPI viejo no rompe la corrección */ });
        } catch (error) {
            toast.error(error?.response?.status === 403
                ? 'Solo puede corregirla quien la atiende o la dirección comercial'
                : error?.response?.data?.campo === 'motivo' ? error.response.data.message
                    : 'No se pudo guardar la corrección');
            throw error;
        }
    }, [filtrosTabla, filtrosResumen, idsResumen, tablaActual, basis, operar]);

    if (mudadaA) {
        return <Navigate to={`${RUTA_DE_ESPACIO[mudadaA]}?${params.toString()}`} replace />;
    }

    if (!contexto) {
        return (
            <div className={embebido ? 'dc-shell dc-shell--embebido' : 'dc-shell'}>
                <div className="wrap">
                    {fallas.contexto ? <FalloCarga texto="No se pudo abrir el dashboard" onReintentar={cargarContexto} />
                        : <EsqueletoPagina />}
                </div>
            </div>
        );
    }

    const secciones = SECCIONES.filter(s => (!s.soloDireccion || contexto.puede_reportar)
        && (!s.permiso || contexto[s.permiso])
        && (delEspacio ? delEspacio.includes(s.id) : !espacioDe(s.id)));
    const sinPermiso = !!permisoPedido && !contexto[permisoPedido];
    // En la app de Finanzas cada vista trae su título grande: arriba va el nombre del espacio.
    const titulo = IDS_FINANZAS.includes(seccion) ? 'Finances' : vistaTriage ? 'Triage'
        : contexto.puede_elegir_equipo || delEspacio ? seccionActual.label : `${seccionActual.label} · mis datos`;
    // En un espacio la vuelta a otro lado es el menú del dock (ver `gruposDeSesion`).
    const salida = delEspacio ? null : SALIDA[contexto.yo.rol];

    const miembroNombre = miembroElegido
        ? miembrosDelRol.find(m => String(m.id) === String(miembroElegido))?.nombre
        : null;
    const etiquetaPeriodo = contexto.periodos.find(p => p.key === period)?.label;
    // La cartera no se acota al periodo (es un saldo a hoy, ver `ComercialService.clientes`), asi
    // que su linea de alcance no puede decir "este mes": diria algo que no es. Un rango elegido a
    // mano se dice con sus fechas: "personalizado" no dice de cuándo son las filas.
    const alcance = [miembroNombre || (contexto.puede_elegir_equipo || equipoEntero ? 'Todo el equipo' : contexto.yo.nombre),
        tablaActual === 'clientes'
            ? 'toda la cartera'
            : (rango ? textoRango(rango) : etiquetaPeriodo?.toLowerCase()),
    ].filter(Boolean).join(' · ');

    /**
     * Elegir "Personalizado" arranca del rango que se está viendo —el de los datos en pantalla—, y
     * si todavía no hay datos, del mes en curso: los campos nunca abren vacíos. Cualquier otro
     * período suelta las fechas, para que la URL no arrastre un rango que ya no se usa.
     */
    const fechasEnPantalla = seccion === 'revisar' ? datosVigentes?.dates : resumen?.dates;
    const elegirPeriodo = (k) => {
        if (k !== 'custom') {
            set({ p: k, d: null, h: null });
            return;
        }
        if (period === 'custom') return;
        const inicial = (fechasEnPantalla && rangoDe(fechasEnPantalla.start, fechasEnPantalla.end)) || mesEnCurso();
        set({ p: 'custom', d: inicial.desde, h: inicial.hasta });
    };
    const camposDelPeriodo = (
        <RangoFechas rotulo="Período"
            desde={rango?.desde ?? (params.get('d') || '')} hasta={rango?.hasta ?? (params.get('h') || '')}
            onCambiar={({ desde, hasta }) => set({ p: 'custom', d: desde || null, h: hasta || null })} />
    );

    /**
     * La comparación personalizada arranca de la comparación que se está viendo; sin una (con
     * "Sin comparar", o antes de los datos), de los mismos días justo antes del período.
     */
    const elegirComparacion = (k) => {
        if (k !== 'custom') {
            set({ vs: k, vd: null, vh: null });
            return;
        }
        if (compare === 'custom') return;
        const periodoEnPantalla = (fechasEnPantalla && rangoDe(fechasEnPantalla.start, fechasEnPantalla.end))
            || rango || mesEnCurso();
        const inicial = (resumen?.dates && rangoDe(resumen.dates.compare_start, resumen.dates.compare_end))
            || rangoAnterior(periodoEnPantalla);
        set({ vs: 'custom', vd: inicial.desde, vh: inicial.hasta });
    };
    const camposDeLaComparacion = (
        <RangoFechas rotulo="Comparación"
            desde={rangoVs?.desde ?? (params.get('vd') || '')} hasta={rangoVs?.hasta ?? (params.get('vh') || '')}
            onCambiar={({ desde, hasta }) => set({ vs: 'custom', vd: desde || null, vh: hasta || null })} />
    );

    // Comercial y Finances son dos vistas separadas: se pasa de una a la otra con «Cambiar de vista»
    // (el Portal, utils/portal.js).
    // En /finanzas: Learnito con su isotipo animado y, fijable al dock, copiar lo que falta pagar.
    const accionesFinanzas = enFinanzas ? [{
        id: 'fz-faltan', label: 'Copiar lo que falta pagar', Icono: Zap,
        onClick: async () => {
            const r = await copiarFaltantes(appFinanzas.personas);
            if (r === 'ok') toast.success('Pagos que faltan copiados');
            else if (r === 'nada') toast.success('No falta pagar a nadie');
            else toast.error('No se pudo copiar');
        },
    }] : [];
    const gruposDeSesion = armarMenuSesion({
        user, navigate, logout,
        acciones: accionesFinanzas,
        iconoLearnito: enFinanzas ? LearnitoIsotipo : undefined,
        // Marketing › Stories (las keywords de la dirección): su única entrada era el dock viejo (ADR-W686).
        ir: user?.role === 'director_comercial' && !delEspacio
            ? [{ id: 'stories', label: 'Stories', Icono: CircleDashed, onClick: () => navigate('/marketing') }] : [],
        configuracion: { onClick: () => abrirConfiguracion() },
        guias: { onClick: abrirGuias, pendientes: pendingCount },
    });
    // En /finanzas el menú dice Finances, como la tarjeta con la que se entra ahí.
    const rotuloDeRol = rotuloDeSesion(user, delEspacio ? TITULO_FINANZAS : null);

    const puedeCorregirFila = (fila) => {
        if (!fila || fila.tipo !== 'agenda') return false;
        if (contexto.puede_reportar) return true;
        // El triage atiende sus llamadas como un closer: corrige las suyas.
        if (contexto.yo.rol === 'closer' || contexto.yo.rol === 'triage') return fila.closer_id === contexto.yo.id;
        if (contexto.yo.rol === 'setter') return fila.setter_id === contexto.yo.id;
        return false;
    };

    // El período, el segmento y el país: en Revisar van arriba de la lista, junto a sus pestañas (ADR-W424).
    // Quién se mira. La dirección elige entre el equipo y cada persona; el closer que también dirige, además,
    // parte de «Mis datos» (ADR-W470). En Comparativas no va: ahí ya están todos.
    const otros = miembrosDelRol.filter(m => !verEquipo || String(m.id) !== String(contexto?.yo?.id));
    const valorPersona = equipoEntero ? 'all'
        : miembroElegido && otros.some(m => String(m.id) === String(miembroElegido)) ? miembroElegido : (verEquipo ? 'yo' : 'all');
    // Todo el equipo arriba; después cada persona con su foto, uno mismo con su nombre y no «Mis datos», que es
    // como se busca (Mario, 17/12/2026).
    const yoNombre = contexto?.yo?.nombre || 'Mis datos';
    const avatarDe = (id, nombre, size = 22) => <AvatarIniciales nombre={nombre} userId={id} size={size} />;
    const elegido = valorPersona === 'yo' ? { id: contexto?.yo?.id, nombre: yoNombre }
        : valorPersona === 'all' ? null : otros.find(m => String(m.id) === String(valorPersona));
    const pildoraPersona = (contexto?.puede_elegir_equipo || verEquipo) && (
        <PillMenu icono={elegido ? avatarDe(elegido.id, elegido.nombre, 18) : <Users size={14} />}
            texto={valorPersona === 'yo' ? yoNombre : valorPersona === 'all' ? 'Todo el equipo' : miembroNombre}
            valor={valorPersona}
            opciones={[{ key: 'all', label: 'Todo el equipo', icono: <span className="menu-item__equipo"><Users size={13} /></span> },
                ...(verEquipo ? [{ key: 'yo', label: yoNombre, icono: avatarDe(contexto?.yo?.id, yoNombre) }] : []),
                ...otros.map(m => ({ key: String(m.id), label: m.nombre, icono: avatarDe(m.id, m.nombre) }))]}
            onChange={(k) => set({ m: k === 'yo' || (k === 'all' && !verEquipo) ? null : k })} />
    );
    const pildorasAlcance = (
        <>
            {/* En Mi cartera, quien mira al equipo desde su espacio tiene cómo volver a lo suyo. */}
            {verEquipo && seccion === 'revisar' && miembroId && pildoraPersona}
            {compartir && seccion === 'analizar' && !esperaFechas && (
                <PildoraFiltro filas={filtroAnalizar.filas} filtradas={filtroAnalizar.filtradas} listo={filtroAnalizar.listo}
                    alcance={alcance} filtro={filtroAgendas} onCambiar={guardarFiltroAgendas} />
            )}
            {/* El país va con el período y la comparación (Mario, 07/12/2026). */}
            {/* En Revisar el segmento y el país se eligen en «Filtros» (Mario, 08/12/2026): acá solo quedan si
                vienen puestos de Analizar, para poder sacarlos. */}
            {!esperaFechas && !(compartir && (seccion === 'analizar' || tablaActual === 'agendas'))
                && (seccion !== 'revisar' || segmentoDeUrl || paisDeUrl) && (
                <>
                    <PildoraSegmento vista={segmentoDeLaVista({ seccion, tab, rol, tabla: tablaActual, triage: vistaTriage })}
                        elegidos={compartir ? segCompartido : elegidosSeg} onElegir={elegirSeg} />
                    <PildoraPais vista={paisDeLaVista({ seccion, tab, rol, tabla: tablaActual, triage: vistaTriage })}
                        paises={contexto?.paises || []} elegidos={compartir ? paisCompartido : elegidosPais}
                        onElegir={elegirPais} />
                </>
            )}

            {seccion !== 'reportar' && !CON_PERIODO_PROPIO.includes(seccion) && (
                <PillMenu icono={<Calendar size={14} />} rotulo="período"
                    texto={rango ? textoRango(rango) : etiquetaPeriodo}
                    detalle={period !== 'custom' && !vistaTriage && fechasEnPantalla
                        ? `${fechasEnPantalla.start.slice(8)}–${fechasEnPantalla.end.slice(8)}` : null}
                    valor={period}
                    opciones={contexto.periodos.map(p => (p.key === 'custom' ? { ...p, quedaAbierto: true } : p))}
                    ancho={period === 'custom' ? 324 : undefined}
                    pie={period === 'custom' ? camposDelPeriodo : null}
                    onChange={elegirPeriodo} />
            )}
        </>
    );
    const enRevisar = seccion === 'revisar' && !esperaFechas && !sinPermiso;

    return (
        <div className={embebido ? 'dc-shell dc-shell--embebido' : 'dc-shell'}>
            <div className="wrap">
                {/* En las vistas de la app de Finanzas el título es el de la vista («Conciliación», con el mes
                    al lado): sin «Finances» arriba (Mario, 04/12/2026). Simulando, la salida es el fantasma del dock (ADR-W439). */}
                {!embebido && !(IDS_FINANZAS.includes(seccion) && !salida) && (
                <header className="tope">
                    <div className="tope-id">
                        <Isotipo />
                        <h1 className="t-h1">{titulo}</h1>
                    </div>
                    <div className="tope-meta" style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
                        {/* La vuelta al lugar de trabajo va SIEMPRE, también simulando. Antes era
                            una u otra: simulando a un closer, la única salida de esta pantalla era
                            terminar la simulación, y no había cómo volver a su mazo. */}
                        {salida && (
                            <Link to={salida.to} className="btn btn--linea btn--sm">
                                <ArrowLeft size={15} />
                                {salida.label}
                            </Link>
                        )}
                    </div>
                </header>
                )}

                {enBarra(
                <div className="barra">
                    {tabsVisibles.length > 0 && !sinPermiso && !vistaTriage && (
                        <Segmented opciones={tabsVisibles} valor={tab} onChange={setTab}
                            ariaLabel={`Vistas de ${seccionActual.label}`} />
                    )}

                    {seccion === 'reportar' && stepper}
                    {/* Los filtros de grupos y personas son de los tiles: con las ventas de una
                        persona abiertas no cambiarían nada de lo que se ve. */}

                    <div className="barra-der">
                        {/* En Comparativas la misma píldora elige a varias: quién entra en la tabla (ADR-W447). */}
                        {contexto.puede_elegir_equipo && seccion === 'analizar' && tab === 'comparativas' && comparativas?.filas && (
                            <PildoraQuienEntra filas={comparativas.filas} config={ajustesComparativas[0]}
                                onCambiar={ajustesComparativas[1]} />
                        )}
                        {seccion === 'analizar' && !(tab === 'comparativas' && (verEquipo || comparativas?.filas)) && pildoraPersona}

                        {/* Con "Personalizado" la píldora dice el rango, y su menú queda abierto
                            con las dos fechas debajo de los períodos. */}
                        {/* En las vistas de la app de Finanzas la píldora va junto al título (`menuPeriodo`). */}
                        {delEspacio && !sinPermiso && !IDS_FINANZAS.includes(seccion) && menuPeriodo}

                        {!enRevisar && pildorasAlcance}

                        {seccion === 'analizar' && !vistaTriage && (
                            <PillMenu icono={<span className="ln-muted" style={{ fontSize: 10, fontWeight: 900, letterSpacing: '.14em' }}>VS</span>}
                                rotulo="comparación"
                                texto={rangoVs ? textoRango(rangoVs) : contexto.comparaciones.find(c => c.key === compare)?.label}
                                valor={compare}
                                opciones={contexto.comparaciones.map(c => (c.key === 'custom' ? { ...c, quedaAbierto: true } : c))}
                                ancho={compare === 'custom' ? 324 : 250}
                                pie={compare === 'custom' ? camposDeLaComparacion : null}
                                onChange={elegirComparacion} />
                        )}

                        {seccion === 'analizar' && !sinPermiso && (
                            <button type="button" className="ibtn ibtn--tapar" aria-pressed={privado.on}
                                aria-label="Tapar los datos" title={privado.on ? 'Mostrar los datos' : 'Tapar los datos'}
                                onClick={() => guardarPrivado({ on: !privado.on })}>
                                {privado.on ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                            </button>
                        )}
                    </div>
                </div>
                )}

                {/* `.vista` es lo que separa las filas de paneles: sin el, cada seccion
                    renderiza sus filas como hermanas sueltas y quedan pegadas (medido: 0px
                    entre todas). Ademas trae la animacion de entrada de la referencia. */}
                {/* Con el filtro compartido, segmento y país se eligen en el Filtro completo de Analizar y de
                    Revisar › Agendas (ADR-W190): ahí las barras no van; en el resto de las tablas, eligen lo mismo. */}
                {/* En Revisar el segmento y el país se eligen en «Filtros» (Mario, 08/12/2026): acá solo quedan si
                vienen puestos de Analizar, para poder sacarlos. */}
            {!esperaFechas && !(compartir && (seccion === 'analizar' || tablaActual === 'agendas'))
                && (seccion !== 'revisar' || segmentoDeUrl || paisDeUrl) && (
                    <BarraSegmento vista={segmentoDeLaVista({ seccion, tab, rol, tabla: tablaActual, triage: vistaTriage })} />
                )}
                {/* En Revisar el segmento y el país se eligen en «Filtros» (Mario, 08/12/2026): acá solo quedan si
                vienen puestos de Analizar, para poder sacarlos. */}
            {!esperaFechas && !(compartir && (seccion === 'analizar' || tablaActual === 'agendas'))
                && (seccion !== 'revisar' || segmentoDeUrl || paisDeUrl) && (
                    <BarraPais vista={paisDeLaVista({ seccion, tab, rol, tabla: tablaActual, triage: vistaTriage })} />
                )}
                <div className="vista" ref={setVista}>
                    {/* Sin las dos fechas no se pide nada: se piden acá, en vez de mostrar los
                        datos de otro rango bajo la etiqueta "Personalizado". */}
                    {esperaFechas && faltaPeriodo && (
                        <FaltaFecha texto="Elegí las dos fechas del período.">{camposDelPeriodo}</FaltaFecha>
                    )}
                    {esperaFechas && !faltaPeriodo && (
                        <FaltaFecha texto="Elegí las dos fechas de la comparación.">{camposDeLaComparacion}</FaltaFecha>
                    )}
                    {vistaTriage && !esperaFechas && (
                        <TriageDireccion key={`${period}|${rango?.desde}|${rango?.hasta}|${segmento}|${miembroElegido}`} onAbrirFila={abrirFila}
                            period={period} rango={rango} triageId={miembroElegido} segmento={segmento}
                            onElegirPersona={contexto.puede_elegir_equipo ? (id) => set({ m: id }) : null}
                            onVerCobros={irADetalle ? () => irADetalle('ventas', { area: 'Triage' }) : null} />
                    )}
                    {/* Ya no hay segunda fila con guardados, cuenta y «Ver en Revisar»: todo está en «Filtros» (ADR-W516). */}
                    {!esperaFechas && !vistaTriage && seccion === 'analizar' && tab === 'dashboard' && (
                        <Analizar datos={esperaIds ? null : resumen} rol={rol} irA={irADetalle}
                            fallo={fallas.resumen} onReintentar={cargarAnalizar}
                            cargarNoCerradas={cargarNoCerradas} onAbrirFila={abrirFila} filtros={filtrosPaneles}
                            filtrado={!!idsResumen}
                            canal={canal} onCanal={(c) => set({ canal: c })}
                            vsLabel={rangoVs ? textoRango(rangoVs) : contexto?.comparaciones?.find(c => c.key === compare)?.label} />
                    )}
                    {!esperaFechas && !vistaTriage && seccion === 'analizar' && tab === 'dashboard' && ['closers', 'setters'].includes(rol) && (() => {
                        // Segmentos va simple y comparte la fila con Por país (ADR-W432); desde ADR-W470 también en la dirección.
                        const deACuatro = rol === 'closers';
                        const paneles = (
                            <>
                                <SegmentosPanel filtros={filtrosPaneles} filtrado={!!idsResumen} rol={rol} elegidos={compartir ? segCompartido : elegidosSeg}
                                    onElegir={elegirSeg} irA={irADetalle} simple={deACuatro} className={deACuatro ? 'tc-c5' : undefined} />
                                <PanelPaises filtros={filtrosPaneles} rol={rol} elegidos={compartir ? paisCompartido : elegidosPais}
                                    onElegir={elegirPais} irA={irADetalle} className={deACuatro ? 'tc-c7' : undefined} />
                            </>
                        );
                        return deACuatro ? <div className="tc">{paneles}</div> : paneles;
                    })()}
                    {/* Seguimientos y motivos van al final: son de consulta, no lo primero que se mira (Kerwin, 20/11/2026). */}
                    {!esperaFechas && compartir && !embebido && seccion === 'analizar' && tab === 'dashboard' && filtroAnalizar.listo && (
                        <SeguimientosMotivos filtradas={filtroAnalizar.filtradas} irA={irADetalle} />
                    )}
                    {!esperaFechas && !vistaTriage && seccion === 'analizar' && tab === 'comparativas' && contexto.puede_comparar && (
                        // Un closer ve a sus compañeros pero no puede abrir sus listas (el backend
                        // lo acota a él): sin `irAPersona` las filas no son clickeables.
                        <Comparativas datos={comparativas} filtros={filtros} fallo={fallas.comparativas} onReintentar={cargarAnalizar}
                            irAPersona={contexto.puede_elegir_equipo ? irAPersona : null} ajustes={ajustesComparativas} />
                    )}
                    {!esperaFechas && !vistaTriage && seccion === 'analizar' && tab === 'variabilidad' && (
                        <Variabilidad datos={variabilidad} rol={rol} irA={irADetalle}
                            fallo={fallas.variabilidad} onReintentar={cargarAnalizar} />
                    )}
                    {/* Cambiar de tabla o quitar el filtro a mano también lo saca de la URL: si
                        no, salir de Revisar y volver lo resucitaba, porque la URL es la que manda
                        y el estado interno de Revisar se pierde al desmontarse. */}
                    {!esperaFechas && seccion === 'revisar' && (
                        <Revisar tabla={tablaActual} setTabla={(t) => set({ t, f: null, ft: null })}
                            datos={datosVigentes} fallo={fallas.tabla && !datosVigentes}
                            onReintentar={cargarTabla} cargando={cargandoTabla || !datosVigentes} rol={rol} basis={basis} setBasis={setBasis}
                            alcance={alcance} filtroInicial={filtroInicial}
                            controles={pildorasAlcance} sinBusqueda={embebido && !espacio && !tablaFija}
                            compartido={compartir && tablaActual === 'agendas'
                                ? { ...filtroAgendas, onCambiar: guardarFiltroAgendas } : null}
                            puedeElegirEquipo={!!contexto.puede_elegir_equipo}
                            tablas={tablaFija ? [tablaFija] : null}
                            onOlvidarFiltro={() => set({ f: null, ft: null })}
                            onAbrirFila={abrirFila}
                            onSincronizarAcademia={contexto.puede_reportar ? sincronizarAcademia : null}
                            // Con el rol de quien mira, no con `rol` (el de la tabla): ver
                            // `ROLES_QUE_EXPORTAN` (10/10/2026).
                            puedeExportar={puedeExportarRevisar(contexto.yo?.rol)}
                            // Operaciones (admin y operador) opera los registros desde acá desde el
                            // 10/10/2026: edición masiva, duplicados y acciones por venta.
                            operacion={contexto.puede_operar ? operacionDe(tablaActual) : null}
                            onRecargar={cargarTabla} />
                    )}
                    {sinPermiso && (
                        <section className="panel">
                            <div className="vacio-grande">
                                <span className="vacio-icono"><seccionActual.Icono size={24} /></span>
                                <h2 className="t-h2">Sin acceso a {seccionActual.label}</h2>
                                <p className="t-sm mut">Finanzas es de admin o dirección comercial con el permiso «ver finanzas».</p>
                            </div>
                        </section>
                    )}
                    {seccion === 'registros' && !sinPermiso && <Finanzas tab={tab} periodo={periodoFinanzas} />}
                    {IDS_FINANZAS.includes(seccion) && !sinPermiso && (
                        <FinanzasApp seccion={seccion} periodo={periodoFinanzas} app={appFinanzas}
                            onIr={(s) => set({ s })} menuPeriodo={menuPeriodo} />
                    )}
                    {seccion === 'simulador' && (
                        <Planificador permitido={!!contexto.puede_reportar} tab={tab} />
                    )}
                    {seccion === 'salesmax' && contexto.puede_reportar && !esperaFechas && (
                        <SalesMaxEquipo key={params.get('quien') || ''} period={period} rango={rango} quien={params.get('quien')} onAbrirFila={abrirFila} />
                    )}
                    {seccion === 'reportar' && contexto.puede_reportar && (
                        <Reportar tab={tab} setTab={setTab} miembros={contexto.miembros}
                            equipo={[...(contexto.miembros_por_rol?.closers || []), ...(contexto.miembros_por_rol?.setters || [])]}
                            onStepper={setStepper}
                            irAPersona={(persona) => set({ s: 'revisar', m: persona.id, p: 'hoy', d: null, h: null })} />
                    )}
                </div>

                {/* Una agenda, un cliente y una venta abren la ficha unificada: el recorrido
                    entero del lead en un solo modal, con la pestaña que corresponde al estado en
                    el que está. Antes eran dos modales distintos y ninguno mostraba todo.

                    Un lead de ManyChat sigue con el modal viejo: su fila no trae ni agenda ni
                    cliente con los que pedir la ficha.

                    El setter mira sus listas: en su Revisar la ficha es de solo lectura (pedido
                    del 10/10/2026), aunque en otra pantalla confirme sus propias agendas. */}
                {filaAbierta && (esFichaUnificada(filaAbierta) ? (
                    <FichaLeadModal
                        appointmentId={filaAbierta.tipo === 'agenda' ? filaAbierta.id : null}
                        clientId={filaAbierta.tipo === 'agenda' ? null : filaAbierta.client_id}
                        personUuid={filaAbierta.tipo === 'agenda' ? null : (filaAbierta.person_uuid || null)}
                        soloLectura={contexto.yo.rol === 'setter'}
                        onCerrar={cerrarFila}
                        onCambio={() => { cargarTabla(); cargarAnalizar(); }} />
                ) : (
                    <LeadModal fila={filaAbierta} estados={contexto.estados}
                        puedeCorregir={puedeCorregirFila(filaAbierta)}
                        duplicadaDe={duplicadas[filaAbierta.id]}
                        onCorregir={corregir} onMarcarDuplicada={marcarDuplicada}
                        onEliminar={contexto.puede_reportar ? eliminarAgenda : null}
                        onCerrar={cerrarFila} />
                ))}

                {!embebido && (
                    <DockSecciones secciones={secciones.filter(s => !s.fueraDelDock)} activa={seccion}
                        onElegir={(id) => set({ s: id, ver: null })}
                        ariaLabel="Secciones del dashboard comercial" siempreNombres
                        despues={(
                            <>
                                {enFinanzas && !sinPermiso && <FlujoFalta personas={appFinanzas.personas} onIr={(s) => set({ s })} />}
                                <MenuSesion nombre={contexto.yo.nombre} rol={rotuloDeRol} grupos={gruposDeSesion} />
                            </>
                        )}
                        antes={contexto.puede_elegir_equipo && !delEspacio && (
                            <div className="dock-rol caja">
                                <Humo colores={HUMO_DOCK} />
                                {[['closers', 'Closers'], ['setters', 'Setters'], ['triage', 'Triage']].map(([k, label]) => (
                                    <button key={k} type="button" aria-pressed={(vistaTriage ? 'triage' : rol) === k}
                                        onClick={() => set(k === 'triage' ? { rol: k, s: 'analizar', t: null, m: null } : { rol: k, t: null, m: null })}>
                                        <span className="punto" />
                                        <span>{label}</span>
                                    </button>
                                ))}
                            </div>
                        )} />
                )}
            </div>
        </div>
    );
};

export default DashboardComercial;
