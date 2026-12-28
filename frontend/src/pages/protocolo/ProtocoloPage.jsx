import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, CircleDollarSign, PanelRightClose, PanelRightOpen, PhoneCall, Receipt, RefreshCw, Search } from 'lucide-react';
import { EmptyState, IconButton, InputGroup, PageHeader, Segmented, SkeletonPanel, Toaster, Tooltip } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { useEstadoGuardado } from '../../hooks/useEstadoGuardado';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import Bandeja from './Bandeja';
import Filtro from './Filtro';
import Stats from './Stats';
import Resumen from './Resumen';
import PanelPersona from './PanelPersona';
import { Links, VentanaPaso } from './Acciones';
import { conTransicion, useCasos } from './useCasos';
import { tramoDe } from './tramos';
import { conFiltro, enTramo, equipoDe, etapaDe, pasa } from './modelo';
import '../agendas_v2/thalamus.css';
import '../agendas_v2/secciones/stats/stats.css';
import '../agendas_v2/secciones/agendas/agendas.css';
import '../comercial/comercial.css';
import './protocolo.css';

const FichaLeadModal = lazy(() => import('../../components/ficha/FichaLeadModal'));
const APP = { resumen: false, statsDe: 'cash', statsPeriodo: { k: 'u30' }, periodo: { k: 'todo' } };
// `alcance`: null = «Mías» si tenés a alguien asignado; si no, «Todas». `filtros`: {dimensión: [las elegidas]}.
const LISTA = { alcance: null, cuales: 'toca', grupo: '', orden: { k: 'proxima', asc: true }, filtros: {} };
const SECCIONES = { calls: 'cash', installments: 'cuotas', stats: null };
const NADA = [];
const conAsignado = (casos, equipo) => { const de = Object.fromEntries(equipo.map((p) => [p.id, p.nombre])); return casos.map((c) => ({ ...c, asignado: de[c.asignado_id] || null })); };

/**
 * Cash Protocol (`/cash-protocol`, ADR-W669, W673, W675 y W677): una sola app con tres secciones en el dock. «Sales calls» son las
 * agendas que no cerraron e «Installments», quienes deben cuotas de los últimos 4 meses: dos listas que se van bajando
 * (bandeja → contactado → propuesta → en el grupo de WhatsApp; o seguimiento, o apagado), repartidas entre el equipo. «Stats» mide ese embudo. Usa el diseño de Thalamus.
 */
export default function ProtocoloPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const apariencia = useApariencia();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const seccion = Object.hasOwn(SECCIONES, params.get('s')) ? params.get('s') : 'calls';
    const protocolo = SECCIONES[seccion];
    const [app, setApp] = useEstadoGuardado('protocolo4:app', APP);
    const [vCash, setVCash] = useEstadoGuardado('protocolo4:cash', LISTA);
    const [vCuotas, setVCuotas] = useEstadoGuardado('protocolo4:cuotas', LISTA);
    const [q, setQ] = useState('');
    const [abierto, setAbierto] = useState(null);     // { p, id }: la persona abierta al costado
    const [ficha, setFicha] = useState(null);
    const [ventana, setVentana] = useState(null);  // { p, cuales, paso, nota }: marcar con nota, o el motivo de apagar
    const espera = useRef(null);

    const tramo = useMemo(() => tramoDe(app.periodo), [app.periodo]);
    // Se trae todo de una vez: cambiar de período filtra acá, sin volver a pedir la lista ni cerrar el filtro.
    const cash = useCasos('cash', { meses: 0 });
    const cuotas = useCasos('cuotas', { meses: 12 });
    const fuentes = { cash, cuotas };
    const equipos = { cash: useMemo(() => equipoDe(cash.datos), [cash.datos]), cuotas: useMemo(() => equipoDe(cuotas.datos), [cuotas.datos]) };
    const enPeriodo = useMemo(() => conAsignado((cash.datos?.casos || NADA).filter((c) => enTramo(c, tramo)), equipos.cash), [cash.datos, tramo, equipos.cash]);
    const deCuotas = useMemo(() => conAsignado(cuotas.datos?.casos || NADA, equipos.cuotas), [cuotas.datos, equipos.cuotas]);
    const listas = { cash: enPeriodo, cuotas: deCuotas };
    useEffect(() => { document.title = 'Cash Protocol'; }, []);

    const fuente = protocolo ? fuentes[protocolo] : null, todos = protocolo ? listas[protocolo] : NADA;
    const guardada = protocolo === 'cuotas' ? vCuotas : vCash, setGuardada = protocolo === 'cuotas' ? setVCuotas : setVCash;
    const vista = useMemo(() => ({ ...guardada, q }), [guardada, q]);
    const yo = fuente?.datos?.yo;
    const { deMi, hayMias } = useMemo(() => { const l = todos.filter((c) => c.asignado_id === yo); return { deMi: l, hayMias: l.length > 0 }; }, [todos, yo]);
    const mias = (vista.alcance ?? (hayMias ? 'mias' : 'todas')) === 'mias';
    const casos = mias ? deMi : todos;
    // Lo que se filtra cuenta en todos lados: la lista, «Mías / Todas» y el resumen.
    const { filas, cuantasMias, cuantasTodas } = useMemo(() => {
        const m = deMi.filter((c) => pasa(c, vista)), t = todos.filter((c) => pasa(c, vista));
        return { filas: mias ? m : t, cuantasMias: m.length, cuantasTodas: t.length };
    }, [deMi, todos, vista, mias]);
    const irA = (id) => {
        setParams((prev) => { const p = new URLSearchParams(prev); if (id === 'calls') p.delete('s'); else p.set('s', id); return p; });
        setQ('');
        window.scrollTo({ top: 0 });
    };

    // Marcar con nota y apagar (que pide el motivo) abren una ventana. Devuelve si el paso quedó marcado.
    const marcar = fuente?.marcar;
    const onPaso = useCallback((cuales, etapa, { alHecho, nota, conNota } = {}) => {
        if (etapa !== 'apagado' && !conNota) return marcar(cuales, etapa, nota ? { nota } : {}, { alHecho });
        return new Promise((resolve) => { espera.current = { resolve, alHecho }; setVentana({ p: protocolo, cuales, paso: etapa, nota: nota || '' }); });
    }, [marcar, protocolo]);
    const cerrarVentana = () => { espera.current?.resolve(false); espera.current = null; setVentana(null); };
    // Al tocar la etapa la ventana se cierra y el cambio se ve en la fila.
    const marcarDeVentana = (etapa, extra) => {
        const { resolve, alHecho } = espera.current, { p, cuales } = ventana;
        espera.current = null;
        setVentana(null);
        fuentes[p].marcar(cuales, etapa, extra, { alHecho }).then(resolve);
    };

    const onAsignar = useCallback((cuales, id) => { const p = equipos[protocolo]?.find((x) => x.id === id); fuente.asignar(cuales, id, p?.yo ? 'vos' : p?.corto); }, [fuente, protocolo]); // eslint-disable-line react-hooks/exhaustive-deps
    const onObjecion = cash.objetar;
    const onPeriodo = protocolo === 'cash' ? (p) => setApp({ periodo: p }) : null;
    const limpiar = () => { setQ(''); setGuardada({ filtros: {}, cuales: 'toca' }); onPeriodo?.(APP.periodo); };
    const etapasPuestas = vista.filtros.etapa || NADA;
    const conEtapa = (id) => { const n = etapaDe(id).label; setGuardada(conFiltro(vista, 'etapa', etapasPuestas.includes(n) ? etapasPuestas.filter((x) => x !== n) : [...etapasPuestas, n])); };

    const persona = abierto && abierto.p === protocolo ? todos.find((c) => c.id === abierto.id) : null;
    const abrir = useCallback((id) => conTransicion(() => setAbierto((a) => (a && a.id === id && a.p === protocolo ? null : { p: protocolo, id }))), [protocolo]);
    const cerrar = useCallback(() => conTransicion(() => setAbierto(null)), []);
    const pendientes = (lista) => lista.filter((c) => c.toca).length;
    // En el dock, lo tuyo si tenés a alguien asignado; si no, todo.
    const tocan = (p) => { const suyas = listas[p].filter((c) => c.asignado_id === fuentes[p].datos?.yo); return pendientes(suyas.length ? suyas : listas[p]); };
    const marca = (p) => (fuentes[p].datos ? { marca: { tipo: 'cuenta', texto: String(tocan(p)), titulo: `${tocan(p)} pendientes` } } : {});
    const secciones = [
        { id: 'calls', label: 'Sales calls', Icono: PhoneCall, ...marca('cash') },
        { id: 'installments', label: 'Installments', Icono: Receipt, ...marca('cuotas') },
        { id: 'stats', label: 'Stats', Icono: BarChart3 },
    ];
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const recargar = () => { cash.recargar(); cuotas.recargar(); };
    const lado = !!persona || app.resumen;

    return (
        <>
            <div className="thalamus thalamus-app cprot" data-theme={dataThemeDe(apariencia)}>
                <div className="wrap">
                    <PageHeader title="Cash Protocol" logo={<span className="icono-m" aria-hidden="true"><CircleDollarSign size={19} /></span>}
                        actions={protocolo && (
                            <div className="barra pt-barra">
                                <InputGroup prefix={<Search size={16} aria-hidden="true" />} className="ag-q">
                                    <input type="search" placeholder="Buscar…" name="buscar" spellCheck={false} aria-label="Buscar por nombre, número o Instagram" enterKeyHint="search" autoComplete="off"
                                        value={q} onChange={(e) => setQ(e.target.value)} />
                                </InputGroup>
                                {fuente.datos && <Filtro protocolo={protocolo} casos={casos} vista={vista} setVista={setGuardada} periodo={app.periodo} onPeriodo={onPeriodo} mias={mias} cuantos={filas.length} onLimpiar={limpiar} />}
                                {fuente.datos && (
                                    <Segmented label="De quién" value={mias ? 'mias' : 'todas'} onChange={(v) => conTransicion(() => setGuardada({ alcance: v, filtros: { ...guardada.filtros, asignado: [] } }))}
                                        options={[{ value: 'mias', label: 'Mías', count: cuantasMias }, { value: 'todas', label: 'Todas', count: cuantasTodas }]} />
                                )}
                                <span className="pt-barra-ico">
                                    {protocolo === 'cash' && <span className="pt-barra-links"><Links link={cash.datos?.link} /></span>}
                                    <IconButton label="Actualizar" data-tip="Actualizar" icon={<RefreshCw size={16} aria-hidden="true" className={fuente.cargando ? 'pt-gira' : undefined} />} onClick={recargar} />
                                    <IconButton label="Resumen" data-tip={app.resumen ? 'Cerrar el resumen' : 'Abrir el resumen'} aria-pressed={app.resumen && !persona}
                                        icon={app.resumen && !persona ? <PanelRightClose size={16} aria-hidden="true" /> : <PanelRightOpen size={16} aria-hidden="true" />}
                                        onClick={() => conTransicion(() => { if (persona) { setAbierto(null); setApp({ resumen: true }); } else setApp({ resumen: !app.resumen }); })} />
                                </span>
                            </div>
                        )} />
                    <main className="vista">
                        {!protocolo ? (
                            <Stats fuentes={{ cash: cash.datos, cuotas: cuotas.datos }} cual={app.statsDe} onCual={(v) => setApp({ statsDe: v })}
                                periodo={app.statsPeriodo} onPeriodo={(p) => setApp({ statsPeriodo: p })} onIr={irA} />
                        ) : !fuente.datos && fuente.error ? (
                            <EmptyState title="No se pudo traer la lista" action={<IconButton label="Reintentar" icon={<RefreshCw size={16} aria-hidden="true" />} onClick={recargar} />}>Revisá la conexión y probá de nuevo.</EmptyState>
                        ) : !fuente.datos ? <SkeletonPanel title={false} rows={9} rowHeight={44} /> : (
                            <div className={'pt-cuerpo' + (lado ? ' pt-cuerpo--lado' : '') + (persona ? ' pt-cuerpo--persona' : '')}>
                                <div className="pt-centro">
                                    <Bandeja key={protocolo} protocolo={protocolo} casos={casos} filas={filas} vista={vista} setVista={setGuardada} onLimpiar={limpiar} mias={mias}
                                        periodo={app.periodo} onPeriodo={onPeriodo} equipo={equipos[protocolo]} onAsignar={onAsignar} onObjecion={onObjecion}
                                        abierto={persona?.id} onAbrir={abrir} onPaso={onPaso} tope={fuente.datos.max_seguimientos} />
                                </div>
                                {persona ? (
                                    <PanelPersona key={persona.id} protocolo={protocolo} caso={persona} tope={fuente.datos.max_seguimientos} link={cash.datos?.link} equipo={equipos[protocolo]} onAsignar={onAsignar} onObjecion={onObjecion} onCerrar={cerrar} onPaso={onPaso} onFicha={setFicha} />
                                ) : app.resumen && (
                                    <Resumen protocolo={protocolo} casos={casos} filas={filas} vista={vista} onEtapa={conEtapa}
                                        onStats={() => { setApp({ statsDe: protocolo }); irA('stats'); }} onCerrar={() => conTransicion(() => setApp({ resumen: false }))} />
                                )}
                            </div>
                        )}
                    </main>
                </div>
                <Toaster />
                <Tooltip />
            </div>
            {/* Fuera de `.thalamus`: el dock y la ventana de marcar con nota cuelgan de `.dc-shell`. */}
            <div className="dc-shell dc-shell--embebido">
                {ventana && <VentanaPaso casos={ventana.cuales} protocolo={ventana.p} paso={ventana.paso} notaInicial={ventana.nota} motivos={fuentes[ventana.p].datos?.motivos} onMarcar={marcarDeVentana} onCerrar={cerrarVentana} />}
                <DockSecciones secciones={secciones} activa={seccion} onElegir={irA} ariaLabel="Secciones de Cash Protocol"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Cash Protocol')} grupos={grupos} />} />
            </div>
            {ficha != null && createPortal(<Suspense fallback={null}><FichaLeadModal appointmentId={ficha} onCerrar={() => setFicha(null)} /></Suspense>, document.body)}
        </>
    );
}
