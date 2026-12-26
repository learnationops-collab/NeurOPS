// Sección Conversaciones, como bandeja de trabajo (estilo Kommo): la lista, el chat y la ficha del lead,
// o la vista Embudo (una columna por sub-etapa). En la cabecera (ADR-W247): el Filtro (vistas, a quién está asignada
// y todo lo demás), Ordenar y «Elegir» (etiquetar varias), Chats | Embudo; a la derecha, Activo, y Mis tareas, avisos
// y Stats en un solo grupo. Arriba de la lista solo el buscador (en el Embudo va en la cabecera). La lista y el chat abierto
// se vuelven a pedir solos cada 20 s. Con el teclado: ↑↓ cambian de conversación y Esc la cierra. Las sin leer
// van al título de la pestaña y, con permiso, como aviso del escritorio (`useAvisos`).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Bell, Kanban, Keyboard, ListChecks, MessageSquare, Search } from 'lucide-react';
import { EmptyState, HeaderActions, InputGroup, Panel, Segmented, Select } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { useAjustesInbox } from './ajustesInbox';
import { inboxApi } from './api';
import useAltoLibre from './conversaciones/useAltoLibre';
import { REFRESCO, filtrar, ordenDe } from './conversaciones/colas';
import Canales from './conversaciones/Canales';
import EtiquetarVarias from './conversaciones/EtiquetarVarias';
import AccionesVarias from './conversaciones/AccionesVarias';
import Ordenar from './conversaciones/Ordenar';
import Detalle from './conversaciones/Detalle';
import Embudo from './conversaciones/Embudo';
import Filas from './conversaciones/Filas';
import ListaCab from './conversaciones/ListaCab';
import MacroFiltro from './conversaciones/MacroFiltro';
import MisTareas from './conversaciones/MisTareas';
import Stats from './conversaciones/Stats';
import Actividad from './conversaciones/Actividad';
import { VACIO, activoGuardado, guardarActivo } from './conversaciones/filtros';
import { useBorradores } from './conversaciones/borradores';
import useOrdenEstable from './conversaciones/ordenEstable';
import useAvisos from './conversaciones/useAvisos';
import { recordado, recordar } from './recuerdo';
import './conversaciones/trabajo.css';
import './conversaciones/setting.css';
import './conversaciones/crono.css';
import './conversaciones/tarjeta.css';
import './conversaciones/barra.css';
import './conversaciones/composer.css';
import './conversaciones/sidebar.css';
import './conversaciones/lista.css';
import Tirador, { anchosGuardados } from './conversaciones/Tirador';
import TourSeguimientos from './tour/TourSeguimientos';
import TourFiltros from './tour/TourFiltros';
import { enPractica } from '../../guias/practica/adaptador';
import cadaVisible from '../../hooks/cadaVisible';

// De a cuántas se cargan (pedido de los setters, 24/11: con 300 se perdían los seguimientos de hace 4 días).
const LIMITE = 500;
// Los de un broadcast de taller van todos juntos (un taller son 300 a 400).
const BROADCAST_TOPE = 1000;
// Una etapa entera puede ser miles: se vuelve a pedir cada 2 min. Lo nuevo llega igual con la lista de siempre (`conLoNuevo`).
const REFRESCO_ETAPA = 120000;
const VISTAS = [
    { value: 'chats', label: 'Chats', icon: <MessageSquare size={14} /> },
    { value: 'embudo', label: 'Embudo', icon: <Kanban size={14} /> },
];

// Para buscar dentro de un mes: los últimos 12, del actual hacia atrás ('' = todos).
const MESES = [{ value: '', label: 'Todos los meses' }, ...Array.from({ length: 12 }, (_, k) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - k);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('es', { month: 'long', year: 'numeric' });
    return { value, label: label.charAt(0).toUpperCase() + label.slice(1) };
})];

// La espera se recalcula sola cada minuto.
function useAhora() {
    const [ahora, setAhora] = useState(() => new Date());
    useEffect(() => {
        const t = setInterval(() => setAhora(new Date()), 60000);
        return () => clearInterval(t);
    }, []);
    return ahora;
}

// La etapa entera con lo último de la bandeja encima (cada 20 s): lo que cambió se ve sin volver a pedirla (bug #57).
function conLoNuevo(deEtapa, lista) {
    const nuevas = new Map(lista.map((c) => [c.id, c]));
    const estan = new Set(deEtapa.map((c) => c.id));
    return [...deEtapa.map((c) => nuevas.get(c.id) || c), ...lista.filter((c) => !estan.has(c.id))];
}

// La lista: al buscar, a los 250 ms; después, cada REFRESCO sin vaciar lo que se ve. `vuelta` la pide ya.
// `broadcast` (ADR-W369): todos los de ese broadcast de taller; '' no pide nada. `fases`: todas las de esas etapas.
// `asignado`: con `fases`, solo las de ese setter. `cada`: cada cuánto se vuelve a pedir.
function useConversaciones(buscar, limite, { broadcast = null, fases = null, mes = '', asignado = null, cada = REFRESCO } = {}) {
    const conMes = buscar.trim() && mes ? mes : '';
    const clave = `conversaciones:${buscar.trim()}${broadcast ? `|${broadcast}` : ''}${fases ? `|fases:${fases}|de:${asignado || ''}` : ''}${conMes ? `|mes:${conMes}` : ''}`;
    // Lo guardado va con su clave: al cambiar de broadcast no se muestran los números del anterior.
    const [guardado, setGuardado] = useState(() => ({ clave, datos: recordado(clave) }));
    const datos = guardado.clave === clave ? guardado.datos : recordado(clave);
    const [error, setError] = useState(null);
    const [vuelta, setVuelta] = useState(0);
    useEffect(() => {
        if (broadcast === '') return undefined;
        let vivo = true;
        const pedir = () => inboxApi.conversaciones(buscar.trim(), limite, broadcast, fases, conMes, asignado)
            .then((d) => { recordar(clave, d); if (vivo) { setGuardado({ clave, datos: d }); setError(null); } })
            .catch(() => { if (vivo) setError('No se pudieron cargar las conversaciones'); });
        const primera = setTimeout(pedir, vuelta ? 0 : 250);
        const parar = cadaVisible(pedir, cada);
        return () => { vivo = false; clearTimeout(primera); parar(); };
    }, [buscar, vuelta, limite, broadcast, fases, conMes, asignado, cada, clave]);
    const recargar = useCallback(() => setVuelta((v) => v + 1), []);
    return [datos, error, recargar];
}

const escribiendo = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// ↑↓ pasan a la conversación de arriba o de abajo de la lista; Esc cierra la abierta. No mientras se escribe ni
// con un modal abierto.
function useTeclado(visibles, elegida, setElegida) {
    useEffect(() => {
        const alTeclear = (e) => {
            if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || escribiendo(e.target)) return;
            if (document.querySelector('[role="dialog"]')) return;
            if (e.key === 'Escape' && elegida) { setElegida(null); return; }
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            if (!visibles.length) return;
            e.preventDefault();
            const i = visibles.findIndex((c) => c.id === elegida);
            const j = i < 0 ? 0 : Math.min(visibles.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)));
            setElegida(visibles[j].id);
            document.querySelector(`.cv-lista [data-conversacion="${visibles[j].id}"]`)?.scrollIntoView({ block: 'nearest' });
        };
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [visibles, elegida, setElegida]);
}

export default function Conversaciones() {
    const { user } = useAuth() || {};
    const yo = user?.id ?? null;
    const ajustes = useAjustesInbox(yo);
    const [buscar, setBuscar] = useState('');
    // La bandeja termina arriba del dock, nunca debajo (`useAltoLibre`).
    const [bandeja, alto] = useAltoLibre();
    // Los anchos que la persona dejó con las manijas (se leen una vez; la manija los cambia directo en `.cv`).
    const [anchos] = useState(anchosGuardados);
    // Vuelve al filtro y la vista que tenía; si no hay, el setter arranca en lo suyo sin respuesta y el resto, en todo lo que espera.
    const [filtro, setFiltro] = useState(() => activoGuardado(yo)?.filtro
        || { ...VACIO, cola: 'esperan', asignado: ['setter', 'triage'].includes(user?.role) ? yo : null });
    const [vista, setVista] = useState(() => activoGuardado(yo)?.vista || 'chats');
    useEffect(() => { guardarActivo(yo, filtro, vista); }, [yo, filtro, vista]);
    // `?c=<id>` abre esa conversación (el link «Abrir chat» de la lista del reporte del setter).
    const [elegida, setElegida] = useState(() => Number(new URLSearchParams(window.location.search).get('c')) || null);
    const [leidas, setLeidas] = useState({});
    const [stats, setStats] = useState(false);
    // Etiquetar varias (1426): con «Elegir», tocar una fila la marca.
    const [eligiendo, setEligiendo] = useState(false);
    const [marcadas, setMarcadas] = useState([]);
    const [etiquetando, setEtiquetando] = useState(false);
    const borradores = useBorradores();
    const [limite, setLimite] = useState(LIMITE);
    // Buscar dentro de un mes (Sales Team, 19/12/2026): Pau y Eli corroboran los links que mandaron.
    const [mes, setMes] = useState('');
    const [datos, error, recargarLista] = useConversaciones(buscar, limite, { mes });
    const ahora = useAhora();

    // Lo que acabo de leer deja de contar como «sin leer» sin esperar a la próxima vuelta (hasta que llegue otro).
    const leida = useCallback((c) => (c.sin_leer && leidas[c.id] && new Date(c.ultimo_en) <= leidas[c.id] ? { ...c, sin_leer: 0 } : c), [leidas]);
    const lista = useMemo(() => (datos?.conversaciones || []).map(leida), [datos, leida]);
    const marcarLeida = useCallback((id) => setLeidas((l) => ({ ...l, [id]: new Date() })), []);
    // Buscando, se ve todo lo que encontró: el filtro de la bandeja escondía los resultados (ADR-W294).
    const buscando = Boolean(buscar.trim());
    // Un broadcast de taller elegido (ADR-W369): la lista son todos los que lo recibieron, contestaran o no, sin los
    // demás filtros (a los que no contestaron todavía no los tiene nadie).
    const recientes = datos?.broadcasts || [];
    const bcTaller = filtro.canal === 'wa' && filtro.broadcast && recientes.some((b) => b.nombre === filtro.broadcast) ? filtro.broadcast : '';
    const [datosBc] = useConversaciones(buscar, BROADCAST_TOPE, { broadcast: bcTaller });
    const delBroadcast = bcTaller ? (datosBc?.conversaciones || []) : null;
    const enBroadcast = delBroadcast && delBroadcast.filter((c) => !filtro.respuesta || (c.broadcast_contesto !== false) === (filtro.respuesta === 'si'));
    // Con etapas elegidas (Ops y Ventas, 14/12/2026): el servidor trae todas las de esas etapas, no solo las cargadas.
    const fasesPedidas = !buscando && !bcTaller && filtro.fases?.length ? [...filtro.fases].sort().join(',') : '';
    const [datosFases, , recargarFases] = useConversaciones('', null, { broadcast: fasesPedidas ? null : '', fases: fasesPedidas || null,
        asignado: typeof filtro.asignado === 'number' ? filtro.asignado : null, cada: REFRESCO_ETAPA });
    const deFases = useMemo(() => (fasesPedidas ? conLoNuevo((datosFases?.conversaciones || []).map(leida), lista) : null),
        [fasesPedidas, datosFases, leida, lista]);
    const recargar = useCallback(() => { recargarLista(); recargarFases(); }, [recargarLista, recargarFases]);
    // Con «#texto», del último mensaje encontrado al primero (bug #54).
    const porTexto = buscando && buscar.trim().startsWith('#');
    const filtradas = useMemo(() => {
        const f = filtrar(deFases || lista, buscando ? { ...VACIO, conCerradas: true, ahora } : { ...filtro, ahora });
        return porTexto ? f.sort((a, b) => (b.coincide?.en || '').localeCompare(a.coincide?.en || '')) : f;
    }, [deFases, lista, buscando, porTexto, filtro, ahora]);
    const claveLista = `${JSON.stringify(filtro)}|${buscar.trim()}|${mes}`;
    const estables = useOrdenEstable(enBroadcast || filtradas, claveLista);
    const visibles = porTexto && !enBroadcast ? filtradas : estables;
    // El Embudo tampoco reacomoda la tarjeta a la que se acaba de escribir.
    const enEmbudo = useOrdenEstable(filtrar(lista, { ...filtro, ahora, conCerradas: true }), `embudo|${JSON.stringify(filtro)}`);
    const orden = ordenDe(filtro);
    const marcar = useCallback((id) => setMarcadas((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id])), []);
    const dejarDeElegir = () => { setEligiendo(false); setMarcadas([]); };
    const abrir = useCallback((id) => { setVista('chats'); setElegida(id); }, []);
    useTeclado(vista === 'chats' && !eligiendo ? visibles : [], elegida, setElegida);
    // «Siguiente» del seguimiento por Instagram (ADR-W286): la conversación de abajo en la lista.
    useEffect(() => {
        const siguiente = () => {
            const i = visibles.findIndex((c) => c.id === elegida);
            const s = visibles[i + 1];
            if (!s) return;
            setElegida(s.id);
            document.querySelector(`.cv-lista [data-conversacion="${s.id}"]`)?.scrollIntoView({ block: 'nearest' });
        };
        window.addEventListener('cv:siguiente', siguiente);
        return () => window.removeEventListener('cv:siguiente', siguiente);
    }, [visibles, elegida]);
    const avisos = useAvisos(lista, { yo, soloMias: ['setter', 'triage'].includes(user?.role), elegida, onAbrir: abrir });
    // En lo propio no hace falta decir de quién es; en el resto, sí.
    const conAsignado = filtro.asignado !== yo;

    const buscador = (
        <InputGroup className="cv-buscar" prefix={<Search size={16} />}>
            <label className="sr" htmlFor="cv-buscar">Buscar por usuario</label>
            <input id="cv-buscar" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Usuario, nombre o #palabra" autoComplete="off" />
        </InputGroup>
    );
    const macro = <MacroFiltro lista={lista} filtro={filtro} onCambiar={setFiltro} ahora={ahora} yo={yo} />;
    // Con un broadcast o una etapa elegida ya llegan todas: no hay más para cargar.
    const cargarMas = !delBroadcast && !deFases && lista.length >= limite && (
        <button type="button" className="cv-mas" data-tip="Cargar más|Los filtros miran solo las conversaciones cargadas"
            onClick={() => setLimite((n) => n + LIMITE)}>Cargar {LIMITE} más</button>
    );
    let listado;
    if (error && !datos) listado = <EmptyState>{error}</EmptyState>;
    else if (!datos || (bcTaller && !datosBc) || (fasesPedidas && !datosFases)) listado = <EmptyState>Cargando…</EmptyState>;
    else if (!lista.length) {
        listado = (
            <EmptyState icon={<MessageSquare size={22} />}>
                {buscar.trim() ? 'Nadie coincide con la búsqueda.' : 'Todavía no hay conversaciones. Aparecen cuando el motor empieza a procesar los mensajes de Instagram.'}
            </EmptyState>
        );
    } else if (!visibles.length) {
        listado = (
            <>
                <EmptyState>{filtro.cola === 'esperan' ? 'Nadie espera respuesta con este filtro. 🎉' : 'No hay conversaciones con este filtro.'}</EmptyState>
                {cargarMas}
            </>
        );
    } else {
        listado = (
            <>
                {buscando
                    ? (
                        <div className="cv-buscando-cab">
                            <p className="t-cap mut40 cv-buscando">{visibles.length} {visibles.length === 1 ? 'resultado' : 'resultados'}, sin los filtros de la bandeja{buscar.trim().startsWith('#') ? ' · en lo que le escribió el equipo, del último enviado al primero' : ''}</p>
                            <Select size="sm" label="Mes" value={mes} options={MESES} onChange={setMes} />
                        </div>
                    )
                    : <ListaCab visibles={visibles} orden={orden} ahora={ahora} />}
                <Filas key={claveLista} visibles={visibles} ahora={ahora} yo={yo} conAsignado={conAsignado} elegida={elegida} borradores={borradores} onElegir={setElegida}
                    eligiendo={eligiendo} marcadas={marcadas} onMarcar={marcar} fases={filtro.fases} ver={ajustes.ver} />
                {cargarMas}
                {eligiendo ? (
                    <AccionesVarias visibles={visibles} marcadas={marcadas} onMarcarTodas={setMarcadas} onEtiquetar={() => setEtiquetando(true)}
                        onHecho={() => { marcadas.forEach(marcarLeida); dejarDeElegir(); recargar(); }} />
                ) : (
                    <p className="cv-lista-pie">
                        <span className="cv-atajos" tabIndex={0} aria-label="Atajos: flechas para cambiar de chat, Esc cierra, Enter envía"
                            data-tip="Atajos|↑ ↓ cambiar de chat · Esc cerrar · Enter envía"><Keyboard size={14} aria-hidden="true" /></span>
                    </p>
                )}
            </>
        );
    }

    return (
        <>
            <HeaderActions>
                <div className="barra cv-barra">
                    <div className="cv-filtro-grupo">
                        {macro}
                        <Ordenar filtro={filtro} onCambiar={setFiltro} />
                        {vista === 'chats' && (
                            <button type="button" className={`cv-barra-btn cv-elegir${eligiendo ? ' cv-barra-btn--on' : ''}`} aria-pressed={eligiendo}
                                data-tip={eligiendo ? 'Listo|Terminar de elegir' : 'Elegir|Marcar varias para cerrarlas o etiquetarlas juntas'}
                                onClick={() => (eligiendo ? dejarDeElegir() : setEligiendo(true))}>
                                <ListChecks size={15} aria-hidden="true" />{eligiendo ? 'Listo' : ''}
                            </button>
                        )}
                    </div>
                    <Segmented size="sm" label="Vista" value={vista} onChange={setVista} options={VISTAS} />
                    {vista === 'embudo' && buscador}
                    <div className="barra-der">
                        <Actividad />
                        <div className="cv-barra-grupo">
                        {/* El recordatorio del recorrido sin terminar (ADR-W263) se dibuja acá. */}
                        <span data-nv-recuerda="" style={{ display: 'contents' }} />
                        <MisTareas onAbrir={abrir} marca={datos} />
                        {avisos.soportado && avisos.permiso === 'default' && (
                            <button type="button" className="cv-barra-btn" data-tip="Activar avisos|Te avisa cuando te escribe un lead, aunque estés en otra pestaña" onClick={avisos.pedirPermiso}>
                                <Bell size={15} aria-hidden="true" />Avisos
                            </button>
                        )}
                        <button type="button" className="cv-barra-btn" data-tip="Stats|Cómo vienen tus conversaciones" onClick={() => setStats(true)}>
                            <BarChart3 size={15} aria-hidden="true" />Stats
                        </button>
                        </div>
                    </div>
                </div>
            </HeaderActions>
            {vista === 'embudo' ? <Embudo lista={enEmbudo} ahora={ahora} onAbrir={abrir} onMovida={recargar} /> : (
                <div className={`cv${elegida ? ' cv--abierta' : ''}`} ref={bandeja} style={{ ...anchos, ...(alto ? { height: alto, minHeight: 0 } : null) }}>
                    <Panel as="section" size="sm" className={`cv-lista${ajustes.letra === 'grande' ? ' cv-lista--grande' : ''}`} aria-label="Conversaciones">
                        <Tirador lado="izq" />
                        <div className="cv-lista-buscar">{buscador}</div>
                        <Canales lista={lista} filtro={filtro} onCambiar={setFiltro} recientes={recientes} delBroadcast={delBroadcast} />
                        {listado}
                    </Panel>
                    {elegida
                        ? <Detalle key={elegida} id={elegida} yo={yo} onCambio={recargar} resaltar={lista.find((c) => c.id === elegida)?.coincide?.id} />
                        : <Panel size="sm" className="cv-detalle cv-detalle--vacio"><EmptyState icon={<MessageSquare size={22} />}>Elegí una conversación.</EmptyState></Panel>}
                </div>
            )}
            {etiquetando && (
                <EtiquetarVarias conversaciones={visibles.filter((c) => marcadas.includes(c.id))} onCerrar={() => setEtiquetando(false)}
                    onHecho={() => { setEtiquetando(false); dejarDeElegir(); recargar(); }} />
            )}
            {/* El recorrido de seguimientos (ADR-W255): portada y pasos sobre el Inbox de verdad. */}
            {!enPractica() && <><TourSeguimientos user={user} /><TourFiltros user={user} /></>}
            {stats && (
                <Stats lista={lista} mediana={datos?.mediana_respuesta} setters={datos?.medianas_setters || []} yo={yo} ahora={ahora}
                    onCerrar={() => setStats(false)} />
            )}
        </>
    );
}
