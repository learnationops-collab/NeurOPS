import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Inbox, CheckCircle2, Trophy, BarChart3, FileText, Search, X, Filter, ArrowLeft, AlertTriangle,
    SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import api from '../../../services/api';
import { abrirSimulacion } from '../../../sesion/simulacion';
import { armarMenuSesion, rotuloDeSesion } from '../../../sesion/menuSesion';
import { useConfiguracion } from '../../../sesion/ConfiguracionContext';
import DockSecciones from '../../comercial/components/DockSecciones';
import MenuSesion from '../../comercial/components/MenuSesion';
import HiringCandidateModal from './components/HiringCandidateModal';
import TablaPostulaciones from './components/TablaPostulaciones';
import MenuVista from './components/MenuVista';
import ResumenInbox from './components/ResumenInbox';
import HiringStats from './components/HiringStats';
import ConfigTalent from './components/ConfigTalent';
import HiringForms from './components/forms/HiringForms';
import PanelesConservados from '../../../components/ui/PanelesConservados';
import { IsotipoTalent } from './components/Piezas';
import { Select } from '../../../components/standard';
import AlDia from './components/AlDia';
import InboxCloser, { PESTANAS_INBOX_CLOSER } from './components/closers/InboxCloser';
import AntiguosCloser from './components/closers/AntiguosCloser';
import ControlesAntiguos from './components/closers/ControlesAntiguos';
import MenuPuesto from './components/closers/MenuPuesto';
import { PESTANAS_CLOSER_SECCION, coincideCloser, guardarPuesto, leerPuesto, useClosers } from './lib/closers';
import { FILTRO_DEFAULT, cuantosActivos, guardarFiltro, leerFiltro, pasa, repostulados } from './lib/antiguos';
import PostulacionesStatsTab from '../postulaciones/components/PostulacionesStatsTab';
import {
    PERIODOS, PESTANAS, agrupar, colsVisibles, coincide, cuentas as contar, enPeriodo, enPestana, filtrosActivos, guardarVista, leerVista,
    normalizar, ordenar, pasaFiltros, vistaDefault,
} from './lib/vista';
import '../../comercial/comercial.css';
import './talent.css';
import './talentMovil.css';

// Learnation Talent: el panel del rol `hiring` (postulaciones al puesto de
// Asistente Administrativa y Personal). Corre sin MainLayout (ver App.jsx): es
// su propia sub-app, con su dock propio — Inbox, Analyze, Winners, Stats y
// Forms— y el orbe de Configuración (Clarity y la búsqueda) al final,
// junto a la sesión.
//
// El listado se pide entero una vez y todo lo demás —pestañas, búsqueda, filtros,
// orden, grupos— se resuelve en el navegador (ver `lib/vista.js`).
//
// Closers: la búsqueda de Closer de ventas se elige con el desplegable Asistentes / Closers de
// Inbox, Analyze, Winners y Stats. La sección «Closers» del dock (Postulaciones tal cual, desde el
// 10/10/2026) se sacó el 27/11/2026: lo mismo ya se ve en esas cuatro secciones.

const SECCIONES = [
    { id: 'pend', label: 'Postulaciones', Icono: Inbox },
    { id: 'anal', label: 'Evaluar', Icono: CheckCircle2 },
    { id: 'fin', label: 'Elegidos', Icono: Trophy },
    { id: 'stats', label: 'Stats', Icono: BarChart3 },
    { id: 'forms', label: 'Formularios', Icono: FileText },
];

const ES_TABLA = new Set(['pend', 'anal', 'fin']);

// Las secciones que siguen al desplegable Asistentes / Closers (al lado del título): con Closers
// elegido, Inbox, Analyze, Winners y Stats muestran closers (27/11/2026).
const SECCIONES_PUESTO = new Set(['pend', 'anal', 'fin', 'stats']);

// El rol `hiring_closers` (Marlon, dirección comercial; ADR-W193, ampliado el 27/11/2026) revisa y decide
// como Mario en Inbox (Asistentes y Closers), Analyze, Winners y Stats. No ve Forms ni la sección Closers,
// no toca los ajustes de Talent ni elimina postulaciones: eso lo arma Mario.
const SECCIONES_REVISOR = new Set(['pend', 'anal', 'fin', 'stats']);

// `?s=` elige la sección con la que se entra; `?s=closers` (el redirect de /admin/postulaciones) entra al Inbox en Closers.
const seccionDeEntrada = (s, esRevisor) => (
    SECCIONES.some((x) => x.id === s && (!esRevisor || SECCIONES_REVISOR.has(x.id))) ? s : 'pend'
);

const Pestanas = ({ lista, actual, onElegir, cuentaDe }) => (
    <div className="tabs" role="group">
        {lista.map((t) => (
            <button key={t.id} type="button" className="tab" aria-pressed={t.id === actual} onClick={() => onElegir(t.id)}>
                {t.c && <span className="punto" style={{ '--c': t.c }} />}
                {t.label}
                {cuentaDe && <span className="cuenta">{cuentaDe(t.id)}</span>}
            </button>
        ))}
    </div>
);

const HiringDashboardPage = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const esRevisor = user?.role === 'hiring_closers';

    const [seccion, setSeccion] = useState(() => seccionDeEntrada(params.get('s'), esRevisor));
    const [pestanas, setPestanas] = useState({ pend: 'online', anal: 'seleccionada', fin: 'testeo', closers: 'pendientes', pendCloser: 'revisar', analCloser: 'preseleccionada', finCloser: 'testeo' });
    // Analyze: «Actuales» (postularon este mes) o «Antiguas» (antes). Arranca siempre en Actuales.
    const [periodo, setPeriodo] = useState('actuales');
    // Closers en Analyze y Winners: «Antiguos» muestra los de búsquedas anteriores, con su filtro.
    const [antiguos, setAntiguos] = useState(false);
    const [filtroAntiguos, setFiltroAntiguosEstado] = useState(leerFiltro);
    const setFiltroAntiguos = (f) => { setFiltroAntiguosEstado(f); guardarFiltro(f); };
    const [statsTab, setStatsTab] = useState('panorama');
    const [statsSeg, setStatsSeg] = useState('gen');
    const [query, setQuery] = useState('');
    const [todas, setTodas] = useState([]);
    const [preguntasFiltro, setPreguntasFiltro] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [errorCarga, setErrorCarga] = useState('');
    const [errorBorrado, setErrorBorrado] = useState('');
    const [cfg, setCfg] = useState(leerVista);
    const [menuAbierto, setMenuAbierto] = useState(false);
    const [config, setConfig] = useState(null);
    const [pesos, setPesos] = useState({});
    const [busquedaCfg, setBusquedaCfg] = useState(null);
    const [abierta, setAbierta] = useState(null);
    const [entradas, setEntradas] = useState(0);
    // Qué búsqueda mira el Inbox: Asistentes o Closers (ADR-W192). Se recuerda por navegador.
    const [puestoElegido, setPuesto] = useState(() => (params.get('s') === 'closers' ? 'closer' : leerPuesto()));
    const puesto = puestoElegido;
    const closers = useClosers();
    const buscador = useRef(null);
    const botonVista = useRef(null);

    // --- Datos ---
    const pedido = useRef(0);
    const yaCargo = useRef(false);
    const cargar = useCallback(async ({ silencioso = false } = {}) => {
        const mio = ++pedido.current;
        if (!silencioso) setCargando(true);
        try {
            const res = await api.get('/assistant-applications?filtro=todas');
            if (mio !== pedido.current) return;
            const filas = (res.data.postulaciones || []).map(normalizar);
            setTodas(filas);
            setPreguntasFiltro(res.data.preguntas_filtro || []);
            setErrorCarga('');
            // La primera vez, el Inbox abre en la tanda que tiene algo (online primero).
            if (!yaCargo.current) {
                yaCargo.current = true;
                const hay = (m) => filas.some((p) => p.veredicto === 'sin_analizar' && p.modalidad === m);
                if (!hay('online') && hay('hibrido')) setPestanas((prev) => ({ ...prev, pend: 'hibrido' }));
            }
        } catch (err) {
            console.error('Error al cargar postulaciones de Asistente:', err);
            if (mio === pedido.current) setErrorCarga('No se pudieron cargar las postulaciones.');
        } finally {
            if (mio === pedido.current) setCargando(false);
        }
    }, []);

    const cargarPesos = useCallback(() => {
        api.get('/assistant-applications/clarity-weights')
            .then((res) => setPesos(Object.fromEntries((res.data || []).map((p) => [p.criterion, p.weight]))))
            .catch(() => {});
    }, []);

    useEffect(() => {
        cargar();
        cargarPesos();
        api.get('/hiring/config').then((res) => setBusquedaCfg(res.data)).catch(() => setBusquedaCfg(null));
    }, [cargar, cargarPesos]);

    // La `s` solo dice dónde se entra: ya leída, se saca de la URL (con `replace`, sin sumar un paso
    // al historial). La sección no vive en la URL, y si quedaba, recargar después de pasar a Inbox
    // volvía a abrir Closers.
    useEffect(() => {
        if (!params.has('s')) return;
        const resto = new URLSearchParams(params);
        resto.delete('s');
        setParams(resto, { replace: true });
    }, [params, setParams]);

    const cambiarVista = useCallback((nueva) => { setCfg(nueva); guardarVista(nueva); }, []);

    // --- Atajos: ⌘K / Ctrl+K (y Ctrl+P, el de antes) enfocan el buscador; Escape lo limpia; `w` abre Acceso Simulado ---
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && ['k', 'K', 'p', 'P'].includes(e.key)) {
                e.preventDefault();
                buscador.current?.focus();
                return;
            }
            const enCampo = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT' || e.target.isContentEditable;
            if (e.key === 'Escape' && query && (e.target === buscador.current || !enCampo) && !abierta && !config) {
                setQuery('');
                return;
            }
            if (!enCampo && !abierta && e.key.toLowerCase() === 'w' && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                abrirSimulacion();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [query, abierta, config]);

    const { abrir: abrirConfiguracion } = useConfiguracion();
    // El menú de sesión de todas las pantallas (sesion/menuSesion.js); lo propio de Hiring son los
    // ajustes de la herramienta (Clarity y búsqueda), que también abre el orbe del dock.
    const gruposDeSesion = armarMenuSesion({
        user, navigate, logout,
        acciones: esRevisor ? [] : [{ id: 'talent', label: 'Ajustes de Talent', Icono: SlidersHorizontal, onClick: () => setConfig('clarity') }],
        configuracion: { onClick: () => abrirConfiguracion() },
        // El admin aterriza en Operaciones desde que se retiró su panel (/admin/ventas, 10/10/2026).
        ir: user?.role === 'admin' ? [{ id: 'operaciones', label: 'Volver a Operaciones', Icono: ArrowLeft, onClick: () => navigate('/ops/dashboard') }] : [],
    });

    // --- Lo que se ve ---
    const modoCloser = puesto === 'closer' && ES_TABLA.has(seccion);
    const statsCloser = puesto === 'closer' && seccion === 'stats';
    // Las Stats de closers son de Postulaciones (Tailwind, paleta `dash-v6`): van fuera del `.dc-shell`,
    // cuyo reset de botones e inputs les cambiaría el look.
    const fuera = statsCloser;
    const pestanaCloser = seccion === 'pend' ? pestanas.pendCloser : pestanas[`${seccion}Closer`];
    const q = modoCloser ? '' : query.trim();
    const qCloser = modoCloser ? query.trim() : '';
    const enBusqueda = q.length > 0;
    const esTabla = !modoCloser && (enBusqueda || ES_TABLA.has(seccion));
    const c = useMemo(() => contar(todas), [todas]);
    const pestana = pestanas[seccion];

    const base = useMemo(() => {
        if (enBusqueda) return todas.filter((p) => coincide(p, q));
        if (!ES_TABLA.has(seccion)) return [];
        return todas.filter((p) => enPestana(p, seccion, pestana) && (seccion !== 'anal' || enPeriodo(p, periodo)));
    }, [todas, enBusqueda, q, seccion, pestana, periodo]);

    // Closers en Analyze y Winners: las de la búsqueda en curso, por veredicto. Las de búsquedas
    // anteriores (archivadas) van aparte, en «Antiguos».
    const verAntiguos = antiguos && puesto === 'closer' && (seccion === 'anal' || seccion === 'fin');
    useEffect(() => {
        if (verAntiguos && closers.archivadas === null) closers.cargarArchivadas();
    }, [verAntiguos, closers.archivadas, closers.cargarArchivadas]); // eslint-disable-line react-hooks/exhaustive-deps
    const ctxAntiguos = useMemo(() => ({
        repostulados: repostulados(closers.archivadas || [], [...closers.filas, ...closers.incompletas]),
    }), [closers.archivadas, closers.filas, closers.incompletas]);
    const listaAntiguos = useMemo(() => (closers.archivadas || [])
        .filter((p) => pasa(p, filtroAntiguos, ctxAntiguos) && (!qCloser || coincideCloser(p, qCloser))),
    [closers.archivadas, filtroAntiguos, ctxAntiguos, qCloser]);
    const filasCloserSeccion = useMemo(() => {
        if (!modoCloser || seccion === 'pend') return null;
        return closers.filas.filter((p) => p.veredicto === pestanaCloser);
    }, [modoCloser, seccion, closers.filas, pestanaCloser]);

    // Las cuentas de las pestañas de Analyze son las del período elegido.
    const cPeriodo = useMemo(() => contar(todas.filter((p) => enPeriodo(p, periodo))), [todas, periodo]);

    const filas = useMemo(() => ordenar(base.filter((p) => pasaFiltros(p, cfg.filtros)), cfg.orden), [base, cfg.filtros, cfg.orden]);
    const grupos = useMemo(() => agrupar(filas, cfg.agrupar), [filas, cfg.agrupar]);
    const ids = useMemo(() => grupos.flatMap((g) => g.filas.map((p) => p.id)), [grupos]);
    const cols = colsVisibles(cfg);

    // La próxima a revisar: la que pide menos entre las que nadie miró, y a igual pretensión la de
    // mejor score (de la tanda elegida si es Híbridos u Online; de todas si se mira Incompletas).
    const proxima = useMemo(() => {
        const candidatas = todas.filter((p) => p.veredicto === 'sin_analizar' && (pestanas.pend === 'incompletas' || p.modalidad === pestanas.pend));
        const lista = candidatas.length ? candidatas : todas.filter((p) => p.veredicto === 'sin_analizar');
        return ordenar(lista, { campo: 'pide', dir: 'asc' })[0] || null;
    }, [todas, pestanas.pend]);

    const modoDescarte = !enBusqueda && ((seccion === 'anal' && pestana === 'descartado') || (seccion === 'fin' && pestana === 'baja'));

    // Al cambiar de sección o de pestaña las barritas de la tabla vuelven a crecer.
    useEffect(() => { setEntradas((n) => n + 1); }, [seccion, pestana, enBusqueda, periodo]);
    useEffect(() => { if (!esTabla) setMenuAbierto(false); }, [esTabla]);

    const elegirSeccion = (id) => {
        setSeccion(id);
        setQuery('');
        setMenuAbierto(false);
    };

    const irA = (sec, pes) => {
        setSeccion(sec);
        if (pes) setPestanas((prev) => ({ ...prev, [sec]: pes }));
        setQuery('');
    };

    const eliminar = useCallback(async (id) => {
        try {
            await api.delete(`/assistant-applications/${id}`);
        } catch (err) {
            setErrorBorrado(err.response?.data?.message || 'No se pudo eliminar la postulación.');
            throw err;
        }
        setErrorBorrado('');
        setTodas((prev) => prev.filter((p) => p.id !== id));
        cargar({ silencioso: true });
    }, [cargar]);

    // La lista por la que se navega con las flechas del modal es la que se veía al abrirlo: al
    // decidir, la postulación sale de la pestaña y la lista viva se movería debajo del modal.
    const [listaModal, setListaModal] = useState([]);
    const abrir = useCallback((id) => {
        setListaModal(ids.includes(id) ? ids : [id]);
        setAbierta(id);
    }, [ids]);

    const titulo = enBusqueda ? `Resultados para «${q}»` : SECCIONES.find((s) => s.id === seccion)?.label;

    // --- Cabecera: las pestañas de cada sección y el botón Vista ---
    let controles = null;
    if (modoCloser && seccion === 'pend') {
        const cuentaCloser = { revisar: closers.porRevisar.length, incompletas: closers.incompletas.length };
        controles = qCloser ? null : (
            <Pestanas lista={PESTANAS_INBOX_CLOSER} actual={pestanas.pendCloser} cuentaDe={(id) => cuentaCloser[id]}
                onElegir={(id) => setPestanas((prev) => ({ ...prev, pendCloser: id }))} />
        );
    } else if (modoCloser) {
        // Antiguos (ADR-W193, W277): los de búsquedas anteriores, para volver a contactarlos. Es una
        // sola pestaña que entra y sale; adentro, el filtro y el CSV.
        const botonAntiguos = closers.cuentaArchivadas > 0 && (
            <ControlesAntiguos activo={verAntiguos} onAlternar={() => setAntiguos((v) => !v)} cuenta={closers.cuentaArchivadas}
                filas={closers.archivadas || []} lista={listaAntiguos} ctx={ctxAntiguos} filtro={filtroAntiguos} onFiltro={setFiltroAntiguos} />
        );
        controles = qCloser && !verAntiguos ? null : (
            <>
                {!verAntiguos && (
                    <Pestanas lista={PESTANAS_CLOSER_SECCION[seccion]} actual={pestanaCloser}
                        cuentaDe={(id) => closers.filas.filter((p) => p.veredicto === id).length}
                        onElegir={(id) => setPestanas((prev) => ({ ...prev, [`${seccion}Closer`]: id }))} />
                )}
                {botonAntiguos}
            </>
        );
    } else if (!enBusqueda && ES_TABLA.has(seccion)) {
        // Híbridos casi nunca tiene a nadie: la pestaña aparece solo si hay alguna (o si es la abierta).
        const lista = PESTANAS[seccion].filter((t) => t.id !== 'hibrido' || c.hibrido > 0 || pestana === 'hibrido');
        const cs = seccion === 'anal' ? cPeriodo : c;
        const pestanasSec = <Pestanas lista={lista} actual={pestana} onElegir={(id) => setPestanas((prev) => ({ ...prev, [seccion]: id }))} cuentaDe={(id) => cs[id === 'incompletas' ? 'incompletas' : id]} />;
        controles = pestanasSec;
    } else if (!enBusqueda && seccion === 'stats' && !statsCloser) {
        controles = (
            <>
                <Pestanas lista={[{ id: 'panorama', label: 'Panorama' }, { id: 'paises', label: 'Comparar países' }]} actual={statsTab} onElegir={setStatsTab} />
                <div className="seg" role="group" aria-label="Universo">
                    <button type="button" aria-pressed={statsSeg === 'gen'} onClick={() => setStatsSeg('gen')}>Generales · {c.total}</button>
                    <button type="button" aria-pressed={statsSeg === 'fin'} onClick={() => setStatsSeg('fin')}>
                        Finalistas · {todas.filter((p) => p.completo && p.video_ok).length}
                    </button>
                </div>
            </>
        );
    }
    const nf = filtrosActivos(cfg);

    const marcas = {
        pend: (() => {
            const n = puesto === 'closer' ? closers.porRevisar.length : c.pend;
            return n ? [{ tipo: 'cuenta', texto: String(n), titulo: `${n} sin ${puesto === 'closer' ? 'calificar' : 'analizar'}` }] : [];
        })(),
        anal: (() => {
            const n = puesto === 'closer' ? closers.filas.filter((p) => !['sin_calificar', 'testeo', 'baja'].includes(p.veredicto)).length : c.anal;
            return n ? [{ tipo: 'cuenta', texto: String(n), titulo: `${n} analizad${puesto === 'closer' ? 'os' : 'as'}` }] : [];
        })(),
        fin: (() => {
            const n = puesto === 'closer' ? closers.filas.filter((p) => ['testeo', 'baja'].includes(p.veredicto)).length : c.fin;
            return n ? [{ tipo: 'cuenta', texto: String(n), titulo: `${n} finalistas` }] : [];
        })(),
    };
    const secciones = SECCIONES
        .filter((s) => !esRevisor || SECCIONES_REVISOR.has(s.id))
        .map((s) => ({ ...s, marcas: marcas[s.id] || [] }));

    const vacio = (() => {
        if (cargando) return <p className="t-cap mut40">Cargando postulaciones…</p>;
        if (filtrosActivos(cfg) && base.length > 0) {
            return (
                <>
                    <span className="tl-vacio-ico tl-vacio-ico--idle"><Filter size={22} /></span>
                    <p className="t-h3">Nadie cumple los filtros de la vista</p>
                    <p className="mut t-cap">Hay {base.length} en esta lista. Aflojá un filtro o quitalos.</p>
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => cambiarVista({ ...cfg, filtros: vistaDefault().filtros })}><X /> Quitar filtros</button>
                </>
            );
        }
        if (enBusqueda) {
            return (
                <>
                    <span className="tl-vacio-ico tl-vacio-ico--idle"><Search size={22} /></span>
                    <p className="t-h3">Nadie coincide con «{q}»</p>
                    <p className="mut t-cap">Probá con el nombre, el país o la provincia.</p>
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => setQuery('')}><X /> Limpiar búsqueda</button>
                </>
            );
        }
        if (seccion === 'pend' && pestana !== 'incompletas') {
            const otra = pestana === 'hibrido' ? 'online' : 'hibrido';
            const nombre = (m) => (m === 'hibrido' ? 'híbridas' : 'online');
            return (
                <>
                    <AlDia />
                    <p className="t-h3">Revisaste todas las {nombre(pestana)}</p>
                    <p className="mut t-cap">{c[otra] ? `Quedan ${c[otra]} postulaciones ${nombre(otra)} sin analizar.` : 'No queda ninguna postulación sin analizar.'}</p>
                    {c[otra] > 0 && <button type="button" className="btn btn--linea btn--sm" onClick={() => irA('pend', otra)}>Ver las {nombre(otra)}</button>}
                </>
            );
        }
        return (
            <>
                <span className="tl-vacio-ico tl-vacio-ico--idle"><Inbox size={22} /></span>
                <p className="t-h3">Todavía nadie en este estado</p>
                <p className="mut t-cap">Las candidatas aparecen acá cuando les asignás este estado desde su postulación.</p>
            </>
        );
    })();

    const formActivoNombre = busquedaCfg?.puesto;

    return (
        <>
            {/* En Closers el `.dc-shell` se achica a la cabecera (y al dock, que es fijo) y
                Postulaciones va debajo, fuera de él; el fondo de la página lo pone una capa fija
                (`.tl-fondo`), así las dos partes se ven como una sola pantalla. */}
            {fuera && <div className="tl-fondo" aria-hidden="true" />}
            <div className={`dc-shell talent${fuera ? ' talent--hospeda' : ''}`}>
                <div className="wrap">
                    <header className="tl-tope">
                        <div className="tl-marca">
                            <IsotipoTalent />
                            <div className="tl-tit">
                                <h1 className="t-h1">{titulo}</h1>
                                {SECCIONES_PUESTO.has(seccion) && !enBusqueda && (
                                    <MenuPuesto valor={puesto} cuentas={{ asistente: c.pend, closer: closers.porRevisar.length }}
                                        onCambiar={(v) => { setPuesto(v); guardarPuesto(v); setQuery(''); }} />
                                )}
                                {seccion === 'anal' && puesto !== 'closer' && !enBusqueda && (
                                    <Select className="tl-periodo" size="sm" label="Período de postulación" value={periodo} onChange={setPeriodo}
                                        options={PERIODOS.map((o) => ({
                                            value: o.id,
                                            label: `${o.label} · ${todas.filter((p) => p.veredicto === pestana && enPeriodo(p, o.id)).length}`,
                                            icon: <i className="tl-periodo-punto" />,
                                            iconColor: o.c,
                                        }))} />
                                )}
                                {!enBusqueda && seccion === 'forms' && formActivoNombre && (
                                    <p className="tl-sub">Búsqueda: <b>{formActivoNombre}</b></p>
                                )}
                            </div>
                        </div>
                        <div className="tl-tope-der">
                            {!fuera && (
                                <label className={`busca tl-busca${query ? ' tl-busca--con' : ''}`} htmlFor="tl-q">
                                    <Search />
                                    <input
                                        id="tl-q"
                                        ref={buscador}
                                        type="text"
                                        autoComplete="off"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder={modoCloser ? 'Buscar closer' : 'Buscar candidata'}
                                        aria-label="Buscar postulante"
                                    />
                                    {enBusqueda ? (
                                        <button type="button" className="tl-busca-x" onClick={() => setQuery('')} aria-label="Limpiar búsqueda"><X size={16} /></button>
                                    ) : (
                                        <span className="flex gap-1" aria-hidden="true"><kbd>Ctrl</kbd><kbd>K</kbd></span>
                                    )}
                                </label>
                            )}
                            <div className="tl-controles">
                                {controles}
                                {esTabla && (
                                    <button
                                        ref={botonVista}
                                        type="button"
                                        className="tl-vista-btn"
                                        aria-haspopup="true"
                                        aria-expanded={menuAbierto}
                                        aria-label="Configurar la vista"
                                        title="Vista: filtrar, columnas, ordenar, agrupar"
                                        onClick={() => setMenuAbierto((v) => !v)}
                                    >
                                        <Filter size={19} />
                                        {nf > 0 && <span className="tl-badge">{nf}</span>}
                                    </button>
                                )}
                            </div>
                        </div>
                    </header>

                    {!fuera && (
                        <main className="tl-vista" key={`${seccion}|${modoCloser ? `closer|${verAntiguos ? 'ant' : pestanaCloser}` : ''}|${enBusqueda ? 'q' : ''}|${seccion === 'stats' ? statsTab : ''}`}>
                            {errorCarga && <div className="tl-aviso-error"><AlertTriangle size={16} />{errorCarga}</div>}
                            {errorBorrado && <div className="tl-aviso-error"><AlertTriangle size={16} />{errorBorrado}</div>}

                            {modoCloser && verAntiguos && <AntiguosCloser closers={closers} lista={listaAntiguos} filtrando={cuantosActivos(filtroAntiguos) > 0} onLimpiar={() => setFiltroAntiguos(FILTRO_DEFAULT)} />}
                            {modoCloser && !verAntiguos && <InboxCloser closers={closers} pestana={pestanaCloser} q={qCloser} filasSeccion={filasCloserSeccion} />}

                            {!modoCloser && !enBusqueda && seccion === 'pend' && !cargando && (
                                <ResumenInbox
                                    proxima={proxima}
                                    cuentas={c}
                                    pesos={pesos}
                                    onAbrir={abrir}
                                    onPesos={() => setConfig('clarity')}
                                    onIr={irA}
                                />
                            )}

                            {esTabla && (
                                <TablaPostulaciones
                                    grupos={grupos}
                                    cols={cols}
                                    cfg={cfg}
                                    totalBase={base.length}
                                    entra={entradas}
                                    ctx={{
                                        conEstado: enBusqueda,
                                        modoDescarte,
                                        etiquetaDescarte: seccion === 'fin' ? 'Motivo' : 'Descarte',
                                        presMax: busquedaCfg?.presupuesto_max || 400,
                                        ahora: Date.now(),
                                    }}
                                    onOrden={(campo) => cambiarVista({
                                        ...cfg,
                                        orden: cfg.orden.campo === campo
                                            ? { campo, dir: cfg.orden.dir === 'asc' ? 'desc' : 'asc' }
                                            : { campo, dir: campo === 'nombre' || campo === 'pide' ? 'asc' : 'desc' },
                                    })}
                                    // Mientras se arrastra el ancho cambia en pantalla; se guarda al soltar
                                    // (`px` null), con flechas o con el doble clic que lo restablece (`undefined`).
                                    onAncho={(id, px, persistir) => setCfg((prev) => {
                                        let nueva = prev;
                                        if (px !== null) {
                                            const anchos = { ...prev.anchos };
                                            if (px === undefined) delete anchos[id];
                                            else anchos[id] = px;
                                            nueva = { ...prev, anchos };
                                        }
                                        if (persistir) guardarVista(nueva);
                                        return nueva;
                                    })}
                                    onAbrir={abrir}
                                    onEliminar={esRevisor ? undefined : eliminar}
                                    onLimpiarFiltros={() => cambiarVista({ ...cfg, filtros: vistaDefault().filtros })}
                                    vacio={vacio}
                                />
                            )}

                            {!enBusqueda && seccion === 'stats' && <HiringStats todas={todas} pestana={statsTab} segmento={statsSeg} />}
                            {/* Los formularios ya abiertos se quedan montados: volver no los pide de nuevo. */}
                            <PanelesConservados activa={!enBusqueda && seccion === 'forms' ? 'forms' : null}
                                paneles={{ forms: () => <HiringForms /> }} />
                        </main>
                    )}
                </div>

                <DockSecciones
                    secciones={secciones}
                    activa={seccion}
                    onElegir={elegirSeccion}
                    ariaLabel="Secciones de Learnation Talent"
                    despues={(
                        <>
                            {esRevisor ? (
                                <span className="tl-orb" aria-hidden="true"><IsotipoTalent tam={50} id="tlGDock" className="" etiqueta="" /></span>
                            ) : (
                                <button
                                    type="button"
                                    className="tl-orb"
                                    aria-label="Configuración de Learnation Talent"
                                    aria-expanded={Boolean(config)}
                                    title="Configuración: Clarity y búsqueda"
                                    onClick={() => setConfig((v) => (v ? null : 'clarity'))}
                                >
                                    <IsotipoTalent tam={50} id="tlGDock" className="" etiqueta="" />
                                </button>
                            )}
                            <MenuSesion
                                nombre={user?.name || user?.username || ''}
                                rol={rotuloDeSesion(user, esRevisor ? 'Hiring · Revisión' : 'Hiring')}
                                grupos={gruposDeSesion}
                            />
                        </>
                    )}
                />
            </div>

            {statsCloser && (
                <main className="tl-hospedado dash-v6 text-base">
                    <PostulacionesStatsTab />
                </main>
            )}

            {menuAbierto && esTabla && (
                <MenuVista
                    ancla={botonVista}
                    cfg={cfg}
                    preguntas={preguntasFiltro}
                    onCambiar={cambiarVista}
                    onCerrar={() => setMenuAbierto(false)}
                    onCriterios={() => { setMenuAbierto(false); setConfig('clarity'); }}
                />
            )}

            {config && !esRevisor && (
                <ConfigTalent
                    tab={config}
                    onTab={setConfig}
                    onCerrar={() => setConfig(null)}
                    todas={todas}
                    onAbrir={abrir}
                    onPesosGuardados={() => { cargar({ silencioso: true }); cargarPesos(); }}
                    onConfigGuardada={setBusquedaCfg}
                />
            )}


            {abierta && (
                // El modal de la postulación es el de siempre (Tailwind, paleta `dash-v6`): va fuera
                // del `.dc-shell`, cuyas reglas de botón e input le pisarían el padding y los bordes.
                <div className="dash-v6 text-white">
                    <HiringCandidateModal
                        applicationId={abierta}
                        ids={listaModal.includes(abierta) ? listaModal : [abierta]}
                        onClose={() => setAbierta(null)}
                        onNavigate={setAbierta}
                        onDecidido={() => cargar({ silencioso: true })}
                    />
                </div>
            )}
        </>
    );
};

export default HiringDashboardPage;
