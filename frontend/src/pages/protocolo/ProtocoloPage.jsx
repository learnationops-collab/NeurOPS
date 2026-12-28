import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarClock, CircleDollarSign, PanelRightClose, PanelRightOpen, RefreshCw, Search } from 'lucide-react';
import { EmptyState, IconButton, InputGroup, PageHeader, Segmented, SkeletonPanel, Toaster, Tooltip, toast } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { useEstadoGuardado } from '../../hooks/useEstadoGuardado';
import useEscribirWhatsapp from '../../components/whatsapp/useEscribirWhatsapp';
import { localToday } from '../../utils/datetime';
import { DE_CASH, colaDe, colaDeFuente } from '../../salesMax/colas';
import { empezar as contar, seguirEn } from '../../salesMax/foco';
import { Pastilla } from '../../salesMax/PastillaFoco';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import Bandeja from './Bandeja';
import Filtro from './Filtro';
import Stats from './Stats';
import Resumen from './Resumen';
import PanelPersona from './PanelPersona';
import Tabs from './Tabs';
import Hoy from './Hoy';
import OtroDia from './OtroDia';
import SalidaSeguimiento from './SalidaSeguimiento';
import { BarraAvance, useAvance } from './Avance';
import { LISTAS, SECCIONES, seccionDe } from './listas';
import { Links, VentanaPaso } from './Acciones';
import { conTransicion, useCasos } from './useCasos';
import { useSeguimientos } from './useSeguimientos';
import { useHoy } from './useHoy';
import { tramoDe } from './tramos';
import { conFiltro, enTramo, equipoDe, etapaDe, ordenar, pasa } from './modelo';
import { TITULO_CASH } from '../../utils/cuentasVinculadas';
import '../agendas_v2/thalamus.css';
import '../agendas_v2/secciones/stats/stats.css';
import '../agendas_v2/secciones/agendas/agendas.css';
import '../comercial/comercial.css';
import './protocolo.css';

const FichaLeadModal = lazy(() => import('../../components/ficha/FichaLeadModal'));
// `tabs`: el último tab abierto de cada sección. `alcance`: por fuente; sin elegir, «Mías» si tenés a alguien asignado.
const APP = { resumen: false, statsDe: 'cuotas', statsPeriodo: { k: 'u30' }, tabs: {}, alcance: {} };
const PERIODO = { k: 'todo' };
// Lo que cada lista recuerda. `filtros`: {dimensión: [las elegidas]}.
const VISTA = { cuales: 'toca', grupo: '', filtros: {}, periodo: PERIODO };
const NADA = [];
const REPARTIDAS = Object.values(LISTAS);
// Lo que resuelve un contacto en la ficha: con eso, «de a uno» pasa a la persona que sigue.
const RESUELVEN = ['reportar_resultado', 'registrar_venta', 'reportar_triage', 'eliminar_lead', 'eliminar_agenda'];
const CON_MAZO = ['closer', 'triage'];
const conAsignado = (casos, equipo) => { const de = Object.fromEntries(equipo.map((p) => [p.id, p.nombre])); return casos.map((c) => ({ ...c, asignado: de[c.asignado_id] || null })); };

/**
 * Sales Maximization (`/sales-maximization`; hasta el 28/12/2026, Cash Protocol; ADR-W669 a W694): una sola app para cobrar y
 * recuperar ventas en los huecos sin llamadas. «Hoy» es el checklist con el Flowmodoro. Después, las listas (listas.js; las
 * de cada sección son tabs): «Cash» (cuotas, señas, adelantos y upsells), «Calls» (no shows y no cierres de los últimos 90
 * días), «Viejos» (los de antes, calificados o no) y «Sales calls» (todas las agendas sin cerrar), que se trabajan igual:
 * bandeja → contactado → propuesta → aceptó o entró al grupo; o seguimiento, o apagado. «Seguimientos» son las llamadas
 * propias tomadas y sin tomar (lo que era «Seguir» en el mazo). «Stats» mide el embudo. Usa el diseño de Thalamus.
 */
export default function ProtocoloPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const apariencia = useApariencia();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const [app, setApp] = useEstadoGuardado('sales5:app', APP);
    const [vistas, setVistas] = useEstadoGuardado('sales5:vistas', {});
    const seccion = seccionDe(params.get('s'));
    const tab = [params.get('t'), app.tabs[seccion.id]].find((t) => seccion.listas.includes(t)) || seccion.listas[0];
    const lista = LISTAS[tab] || null, protocolo = lista?.protocolo;
    const [q, setQ] = useState('');
    const [abierto, setAbierto] = useState(null);     // { p, id }: la persona abierta al costado
    // { id, venta, caso, seguir }: `venta` = 'pago' o true la abre para registrarla; `seguir`, en «¿Qué pasó con este contacto?»
    const [ficha, setFicha] = useState(null);
    const [salida, setSalida] = useState(null);       // { caso, cerrar }: «Contestó» de un seguimiento de triage
    const [ventana, setVentana] = useState(null);  // { p, cuales, paso, nota }: marcar con nota, o el motivo de apagar
    const espera = useRef(null), tocada = useRef(false), pausa = useRef(null);

    // Se trae todo de una vez: cambiar de lista o de período filtra acá, sin volver a pedir.
    const cash = useCasos('cash', { meses: 0 });
    const cuotas = useCasos('cuotas', { meses: 12 });
    const adelantos = useCasos('adelantos', { meses: 12 });
    const segs = useSeguimientos();
    // Un hueco del calendario que no es de hoy abre su día (`&dia=`).
    const enHoy = seccion.id === 'hoy', dia = params.get('dia');
    const otroDia = enHoy && /^\d{4}-\d\d-\d\d$/.test(dia) && dia !== localToday() ? dia : null;
    const hoy = useHoy(enHoy, otroDia);
    const wa = useEscribirWhatsapp();  // con número propio (Dari), escribe desde ahí
    const fuentes = { cash, cuotas, adelantos, seguimientos: segs };
    const equipos = {
        cash: useMemo(() => equipoDe(cash.datos), [cash.datos]), cuotas: useMemo(() => equipoDe(cuotas.datos), [cuotas.datos]),
        adelantos: useMemo(() => equipoDe(adelantos.datos), [adelantos.datos]), seguimientos: useMemo(() => equipoDe(segs.datos), [segs.datos]),
    };
    const casosDe = {
        cash: useMemo(() => conAsignado(cash.datos?.casos || NADA, equipos.cash), [cash.datos, equipos.cash]),
        cuotas: useMemo(() => conAsignado(cuotas.datos?.casos || NADA, equipos.cuotas), [cuotas.datos, equipos.cuotas]),
        adelantos: useMemo(() => conAsignado(adelantos.datos?.casos || NADA, equipos.adelantos), [adelantos.datos, equipos.adelantos]),
        seguimientos: useMemo(() => conAsignado(segs.datos?.casos || NADA, equipos.seguimientos), [segs.datos, equipos.seguimientos]),
    };
    // Cada lista con su gente, y lo de quien mira: con alguien asignado en esa fuente se entra en «Mías».
    const { porLista, miasDe } = useMemo(() => {
        const suyas = Object.fromEntries(Object.entries({ cash, cuotas, adelantos, seguimientos: segs }).map(([p, f]) => [p, casosDe[p].some((c) => c.asignado_id === f.datos?.yo)]));
        return { porLista: Object.fromEntries(REPARTIDAS.map((l) => [l.id, casosDe[l.protocolo].filter(l.de)])), miasDe: suyas };
    }, [casosDe.cash, casosDe.cuotas, casosDe.adelantos, casosDe.seguimientos]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { document.title = TITULO_CASH; }, []);

    const fuente = lista ? fuentes[protocolo] : null, yo = fuente?.datos?.yo;
    // En Seguimientos cada uno ve los suyos; la dirección puede ver los de todos.
    const siguiendo = protocolo === 'seguimientos', conAlcance = !siguiendo || !!segs.datos?.todas;
    const mias = !conAlcance || !lista ? !!lista : (app.alcance[protocolo] ?? (miasDe[protocolo] ? 'mias' : 'todas')) === 'mias';
    const guardada = useMemo(() => ({ ...VISTA, orden: lista?.orden, ...vistas[tab] }), [vistas, tab, lista]);
    const setGuardada = useCallback((cambio) => setVistas((v) => ({ [tab]: { ...VISTA, orden: LISTAS[tab].orden, ...v[tab], ...cambio } })), [setVistas, tab]);
    const vista = useMemo(() => ({ ...guardada, q }), [guardada, q]);
    const tramo = useMemo(() => tramoDe(guardada.periodo), [guardada.periodo]);
    const todos = useMemo(() => { const l = porLista[tab] || NADA; return lista?.periodo ? l.filter((c) => enTramo(c, tramo, lista.estricto)) : l; }, [porLista, tab, lista, tramo]);
    const deMi = useMemo(() => todos.filter((c) => c.asignado_id === yo), [todos, yo]);
    const casos = mias ? deMi : todos;
    // Lo que se filtra cuenta en todos lados: la lista, «Mías / Todas» y el resumen.
    const { filas, cuantasMias, cuantasTodas } = useMemo(() => {
        const m = deMi.filter((c) => pasa(c, vista)), t = todos.filter((c) => pasa(c, vista));
        return { filas: mias ? m : t, cuantasMias: m.length, cuantasTodas: t.length };
    }, [deMi, todos, vista, mias]);
    // Los tabs cuentan a toda la gente de cada lista (o la tuya, en «Mías»), sin mirar los filtros.
    const deQuien = (l) => (mias ? porLista[l].filter((c) => c.asignado_id === yo) : porLista[l]);
    const cuentas = Object.fromEntries(seccion.listas.filter((l) => fuentes[LISTAS[l].protocolo].datos).map((l) => { const g = deQuien(l), { monto } = LISTAS[l]; return [l, { n: g.length, monto: monto ? g.reduce((s, c) => s + (monto(c) || 0), 0) : 0 }]; }));
    // `abre`: la persona que queda abierta al llegar.
    const irA = (id, t, abre = null) => {
        const cambio = () => {
            setParams((prev) => { const p = new URLSearchParams(prev); p.set('s', id); p.delete('dia'); if (t) p.set('t', t); else p.delete('t'); return p; });
            if (t) setApp((a) => ({ tabs: { ...a.tabs, [id]: t } }));
            setAbierto(abre);
            setQ('');
        };
        if (id === seccion.id) conTransicion(cambio); else { cambio(); window.scrollTo({ top: 0 }); }
    };

    // Con el Flowmodoro contando, pasar de una lista a otra lleva el tiempo a esa cola.
    useEffect(() => { if (protocolo) seguirEn(colaDeFuente(protocolo).id); }, [protocolo]);

    // Lo que toca de una lista: lo tuyo si tenés a alguien asignado; si no, todo. Los seguimientos, siempre los tuyos.
    const tocan = (l) => { const p = LISTAS[l].protocolo, suyo = fuentes[p].datos?.yo; return porLista[l].filter((c) => c.toca && ((p !== 'seguimientos' && !miasDe[p]) || c.asignado_id === suyo)); };
    const listasDe = (cola) => SECCIONES.find((s) => s.id === cola.seccion).listas;
    const cuantosTocan = (listas) => (listas.every((l) => fuentes[LISTAS[l].protocolo].datos) ? listas.reduce((n, l) => n + tocan(l).length, 0) : null);

    // De a uno: «Empezar» toma los pendientes de la cola, lista por lista, abre al primero y pone a contar el tiempo.
    const abrirDe = (cola, { id, t }) => {
        const esSeguir = cola === 'seguimientos', abre = esSeguir ? null : { p: LISTAS[t].protocolo, id };
        if (seccion.id !== colaDe(cola).seccion || tab !== t) irA(colaDe(cola).seccion, t, abre); else if (!esSeguir) conTransicion(() => setAbierto(abre));
        setFicha(esSeguir ? { id, seguir: true } : null);
    };
    const avance = useAvance({ abrir: abrirDe, alTerminar: (cola, hechas) => {
        setFicha(null); irA('hoy');
        toast(`${colaDe(cola).label}: llegaste al final${hechas ? ` · ${hechas} ${hechas === 1 ? 'hecha' : 'hechas'}` : ''}`);
    } });
    const empezar = (cola) => {
        const gente = listasDe(cola).flatMap((l) => ordenar(tocan(l), LISTAS[l].orden).map((c) => ({ id: c.id, nombre: c.nombre, t: l })));
        if (!gente.length) return;
        contar(cola.id);
        avance.empezar(cola.id, gente);
    };
    const seguirSolo = (ms) => { clearTimeout(pausa.current); pausa.current = setTimeout(() => avance.siguiente(true), ms); };
    const salirDeAvance = () => { clearTimeout(pausa.current); avance.salir(); setAbierto(null); setFicha(null); };
    useEffect(() => () => clearTimeout(pausa.current), []);

    // La venta se registra en la ficha, con el mismo proceso de siempre; al volver, las listas ya la tienen en cuenta. «De a
    // uno», lo que resuelve el contacto pasa a la persona que sigue.
    const alCambiarFicha = async (accion) => {
        tocada.current = true;
        const va = avance.va.current?.cola;
        if (va && (va === 'seguimientos' ? RESUELVEN.includes(accion) : accion === 'registrar_venta')) seguirSolo(1300);
        if (accion !== 'registrar_venta') return;
        if (ficha.caso) await fuentes[ficha.p].trasVenta(ficha.caso);
        recargar();
    };
    const cerrarFicha = () => { setFicha(null); if (tocada.current) { tocada.current = false; segs.recargar(); } };
    const resolver = async (caso, cuerpo) => {
        const ok = await segs.accion(caso, cuerpo);
        if (ok) { setSalida(null); if (avance.va.current && avance.id === caso.id) seguirSolo(350); }
        return ok;
    };
    const tope = fuente?.datos?.max_seguimientos;
    const seguir = siguiendo ? {
        // El último contacto cierra: el triage lo confirma acá; el closer lo decide en la ficha (lead perdido, con su motivo).
        noRespondio: (c) => (c.intentos < tope ? resolver(c, { accion: 'no_respondio' }) : c.triage ? setSalida({ caso: c, cerrar: true }) : setFicha({ id: c.id, seguir: true })),
        noRespondieron: async (cuales) => {
            const ultimas = cuales.filter((c) => c.intentos >= tope);
            for (const c of cuales) if (c.intentos < tope) await segs.accion(c, { accion: 'no_respondio' }); // eslint-disable-line no-await-in-loop
            if (ultimas.length) toast(`${ultimas.length === 1 ? 'Una está' : `${ultimas.length} están`} en su último contacto: resolvelas de a una`, 'error');
        },
        contesto: (c) => (c.triage ? setSalida({ caso: c }) : setFicha({ id: c.id, seguir: true })),
        whatsapp: wa.linea ? (c) => wa.abrir(c.id, c.nombre) : null,
    } : null;

    // Marcar con nota y apagar (que pide el motivo) abren una ventana. Devuelve si el paso quedó marcado.
    const marcar = fuente?.marcar;
    const onPaso = useCallback((cuales, etapa, { alHecho, nota, conNota } = {}) => {
        const hecho = etapa !== 'apagado' && !conNota ? marcar(cuales, etapa, nota ? { nota } : {}, { alHecho })
            : new Promise((resolve) => { espera.current = { resolve, alHecho }; setVentana({ p: protocolo, cuales, paso: etapa, nota: nota || '' }); });
        hecho.then((ok) => { const v = avance.va.current; if (ok && v && cuales.length === 1 && cuales[0].id === v.gente[v.i].id) seguirSolo(550); });
        return hecho;
    }, [marcar, protocolo]); // eslint-disable-line react-hooks/exhaustive-deps
    const cerrarVentana = () => { espera.current?.resolve(false); espera.current = null; setVentana(null); };
    // Al tocar la etapa la ventana se cierra y el cambio se ve en la fila.
    const marcarDeVentana = (etapa, extra) => {
        const { resolve, alHecho } = espera.current, { p, cuales } = ventana;
        espera.current = null;
        setVentana(null);
        fuentes[p].marcar(cuales, etapa, extra, { alHecho }).then(resolve);
    };

    const onAsignar = useCallback((cuales, id) => { const p = equipos[protocolo]?.find((x) => x.id === id); fuente.asignar(cuales, id, p?.yo ? 'vos' : p?.corto); }, [fuente, protocolo]); // eslint-disable-line react-hooks/exhaustive-deps
    const onObjecion = siguiendo ? segs.objetar : cash.objetar;
    const onPeriodo = lista?.periodo ? (p) => setGuardada({ periodo: p }) : null;
    const limpiar = () => { setQ(''); setGuardada({ filtros: {}, cuales: 'toca', periodo: PERIODO }); };
    const etapasPuestas = vista.filtros.etapa || NADA;
    const conEtapa = (id) => { const n = etapaDe(id).label; setGuardada(conFiltro(vista, 'etapa', etapasPuestas.includes(n) ? etapasPuestas.filter((x) => x !== n) : [...etapasPuestas, n])); };

    const persona = abierto && abierto.p === protocolo && !siguiendo ? casosDe[protocolo].find((c) => c.id === abierto.id) : null;
    const abrir = useCallback((id) => (protocolo === 'seguimientos' ? setFicha({ id, seguir: true })
        : conTransicion(() => setAbierto((a) => (a && a.id === id && a.p === protocolo ? null : { p: protocolo, id })))), [protocolo]);
    const cerrar = useCallback(() => conTransicion(() => setAbierto(null)), []);
    const marca = ({ listas }) => { const n = listas.length ? cuantosTocan(listas) : null; return n == null ? {} : { marca: { tipo: 'cuenta', texto: String(n), titulo: `${n} pendientes` } }; };
    const secciones = SECCIONES.map((s) => ({ id: s.id, label: s.label, Icono: s.Icono, ...marca(s) }));
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const recargar = () => Object.values(fuentes).forEach((f) => f.recargar());
    const conMazo = CON_MAZO.some((x) => [user?.role, ...(user?.roles || [])].includes(x)), delMazo = CON_MAZO.includes(user?.role);
    const lado = !!persona || app.resumen;

    return (
        <>
            <div className="thalamus thalamus-app cprot" data-theme={dataThemeDe(apariencia)}>
                <div className="wrap">
                    <PageHeader title={TITULO_CASH} logo={delMazo
                        ? <IconButton className="sm-volver" label="Volver a tus llamadas" data-tip="Volver a tus llamadas" icon={<ArrowLeft size={18} aria-hidden="true" />} onClick={() => navigate('/closer/deck?step=calls')} />
                        : <span className="icono-m" aria-hidden="true"><CircleDollarSign size={19} /></span>}
                        actions={lista && (
                            <div className="barra pt-barra">
                                <InputGroup prefix={<Search size={16} aria-hidden="true" />} className="ag-q">
                                    <input type="search" placeholder="Buscar…" name="buscar" spellCheck={false} aria-label="Buscar por nombre, número o Instagram" enterKeyHint="search" autoComplete="off"
                                        value={q} onChange={(e) => setQ(e.target.value)} />
                                </InputGroup>
                                {fuente.datos && <Filtro key={tab} lista={lista} casos={casos} vista={vista} setVista={setGuardada} periodo={vista.periodo} onPeriodo={onPeriodo} mias={mias} cuantos={filas.length} onLimpiar={limpiar} />}
                                {fuente.datos && conAlcance && (
                                    <Segmented label="De quién" value={mias ? 'mias' : 'todas'} onChange={(v) => conTransicion(() => { setApp((a) => ({ alcance: { ...a.alcance, [protocolo]: v } })); setGuardada({ filtros: { ...guardada.filtros, asignado: [] } }); })}
                                        options={[{ value: 'mias', label: 'Mías', count: cuantasMias }, { value: 'todas', label: 'Todas', count: cuantasTodas }]} />
                                )}
                                <span className="pt-barra-ico">
                                    {!avance.cola && <Pastilla foco={colaDeFuente(protocolo).id} onAbrir={() => irA('hoy')} />}
                                    {protocolo === 'cuotas' && user?.role === 'closer' && <IconButton label="Cuotas por vencer" data-tip="Cuotas por vencer|El calendario de cobros: hoy, esta semana y lo que marcás como cobrable." icon={<CalendarClock size={16} aria-hidden="true" />} onClick={() => navigate('/closer/deck?step=seguimientos&cobros=1')} />}
                                    {protocolo === 'cash' && <span className="pt-barra-links"><Links link={cash.datos?.link} /></span>}
                                    <IconButton label="Actualizar" data-tip="Actualizar" icon={<RefreshCw size={16} aria-hidden="true" className={fuente.cargando ? 'pt-gira' : undefined} />} onClick={recargar} />
                                    <IconButton label="Resumen" data-tip={app.resumen ? 'Cerrar el resumen' : 'Abrir el resumen'} aria-pressed={app.resumen && !persona}
                                        icon={app.resumen && !persona ? <PanelRightClose size={16} aria-hidden="true" /> : <PanelRightOpen size={16} aria-hidden="true" />}
                                        onClick={() => conTransicion(() => { if (persona) { setAbierto(null); setApp({ resumen: true }); } else setApp({ resumen: !app.resumen }); })} />
                                </span>
                            </div>
                        )} />
                    <main className="vista">
                        {avance.cola && !ficha && <BarraAvance avance={avance} onReabrir={() => abrirDe(avance.cola, avance.quien)} onSalir={salirDeAvance} />}
                        {seccion.listas.length > 1 && <Tabs listas={seccion.listas.map((l) => LISTAS[l])} activa={tab} onElegir={(t) => irA(seccion.id, t)} cuentas={cuentas} label={seccion.label} />}
                        {otroDia ? <OtroDia key={otroDia} dia={hoy} onHoy={() => irA('hoy')} /> : enHoy ? (
                            <Hoy hoy={hoy} conMazo={conMazo} pendientes={Object.fromEntries(DE_CASH.map((c) => [c.id, cuantosTocan(listasDe(c))]))} onEmpezar={empezar} onVer={(c) => irA(c.seccion)} />
                        ) : !lista ? (
                            <Stats fuentes={{ cash: cash.datos, cuotas: cuotas.datos, adelantos: adelantos.datos }} cual={app.statsDe} onCual={(v) => setApp({ statsDe: v })}
                                periodo={app.statsPeriodo} onPeriodo={(p) => setApp({ statsPeriodo: p })} onIr={irA} />
                        ) : !fuente.datos && fuente.error ? (
                            <EmptyState title="No se pudo traer la lista" action={<IconButton label="Reintentar" icon={<RefreshCw size={16} aria-hidden="true" />} onClick={recargar} />}>Revisá la conexión y probá de nuevo.</EmptyState>
                        ) : !fuente.datos ? <SkeletonPanel title={false} rows={9} rowHeight={44} /> : (
                            <div className={'pt-cuerpo' + (lado ? ' pt-cuerpo--lado' : '') + (persona ? ' pt-cuerpo--persona' : '')}>
                                <div className="pt-centro" id="pt-lista" role={seccion.listas.length > 1 ? 'tabpanel' : undefined} aria-label={lista.label}>
                                    <Bandeja key={tab} lista={lista} casos={casos} filas={filas} vista={vista} setVista={setGuardada} onLimpiar={limpiar} mias={mias}
                                        periodo={vista.periodo} onPeriodo={onPeriodo} equipo={equipos[protocolo]} onAsignar={onAsignar} onObjecion={onObjecion}
                                        abierto={siguiendo ? ficha?.id || (avance.cola ? avance.id : null) : persona?.id} onAbrir={abrir} onPaso={onPaso} tope={tope} seguir={seguir} />
                                </div>
                                {persona ? (
                                    <PanelPersona key={persona.id} protocolo={protocolo} caso={persona} tope={tope} link={cash.datos?.link} equipo={equipos[protocolo]} onAsignar={onAsignar} onObjecion={onObjecion} onCerrar={cerrar} onPaso={onPaso} onFicha={(id) => setFicha({ id })} onVender={(id, caso, venta) => setFicha({ id, caso, venta, p: protocolo })} />
                                ) : app.resumen && (
                                    <Resumen lista={lista} casos={casos} filas={filas} vista={vista} onEtapa={conEtapa}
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
                {salida && <SalidaSeguimiento caso={salida.caso} cerrar={salida.cerrar} tope={tope} motivos={segs.datos?.motivos} onGuardar={(cuerpo) => resolver(salida.caso, cuerpo)}
                    onFicha={() => { setFicha({ id: salida.caso.id, seguir: false }); setSalida(null); }} onCerrar={() => setSalida(null)} />}
                {wa.modal}
                <DockSecciones secciones={secciones} activa={seccion.id} onElegir={(id) => irA(id)} ariaLabel="Secciones de Sales Maximization"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, TITULO_CASH)} grupos={grupos} />} />
            </div>
            {ficha && createPortal(
                <Suspense fallback={null}>
                    <FichaLeadModal key={`${ficha.id}|${ficha.venta || ''}`} appointmentId={ficha.id} abrirEnVenta={ficha.venta || false} onCambio={alCambiarFicha} onCerrar={cerrarFicha}
                        {...(ficha.seguir ? { pestanaInicial: 'resultado', seguimiento: 'contacto' } : { pestanaInicial: ficha.venta || siguiendo ? 'resultado' : null })} />
                </Suspense>, document.body)}
            {ficha && avance.cola && <BarraAvance encima avance={avance} onReabrir={() => {}} onSalir={salirDeAvance} />}
        </>
    );
}
