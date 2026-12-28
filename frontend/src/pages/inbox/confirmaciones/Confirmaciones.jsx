// Confirmar (ADR-W689, mockup docs/mockups/confirmar-unida): las llamadas que confirma Dari en una sola pantalla. Al centro,
// los chats del día; «Embudo» es la alternativa, como en Conversaciones: las mismas llamadas en columnas, tabla o
// calendario. Filtro y Ordenar son los de la vista elegida del Embudo y valen para los dos.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Filter, MessagesSquare, SquareKanban } from 'lucide-react';
import { HeaderActions, Segmented } from '../../../components/standard';
import { useAuth } from '../../../contexts/AuthContext';
import { enPractica } from '../../../guias/practica/adaptador';
import { aplicarVista, catalogoDePropiedades, cuandoEs, tipoDe } from '../../closer/confirmar/propiedades';
import useMenuDeVista from '../../closer/confirmar/useMenuDeVista';
import { useVistasConfirmar } from '../../closer/confirmar/vistasConfirmar';
import Chats from './Chats';
import Embudo from './Embudo';
import useConfirmaciones, { diaLocal } from './useConfirmaciones';
import '../../closer/confirmar/confirmar.css';
import './confirmaciones.css';
import './embudo.css';

const VISTAS = [
    { value: 'chats', label: 'Chats', icon: <MessagesSquare size={14} />, props: { 'data-guia': 'Ver en chats' } },
    { value: 'embudo', label: 'Embudo', icon: <SquareKanban size={14} />, props: { 'data-guia': 'Ver en embudo' } },
];
const SIN_FILTROS = { closers: [], etapas: [], segmentos: [] };

// Los closers y los segmentos que hay en la lista, con cuántas llamadas tiene cada uno (para el Filtro).
function contar(agendas, clave, armar) {
    const m = new Map();
    agendas.forEach((a) => {
        const k = clave(a);
        if (k) m.set(k, { valor: k, ...armar(a), cuenta: (m.get(k)?.cuenta || 0) + 1 });
    });
    return [...m.values()].sort((x, y) => x.titulo.localeCompare(y.titulo));
}

/** aviso: lo que va arriba de todo (las canceladas en Google). version: al cambiar, se vuelve a pedir. onCambio: algo se guardó. */
export default function Confirmaciones({ aviso = null, version = 0, onCambio }) {
    const { user } = useAuth() || {};
    // En la práctica de una guía las vistas son de prueba: lo que se toque no queda en las suyas.
    const yo = enPractica() ? { ...user, id: 'practica', dock_prefs: null } : user;
    const { llamadas, pasadas, extra, activos, error, recargar: pedir, actualizar, mover: moverEtapa, quitar } = useConfirmaciones();
    const [vista, setVista] = useState('chats');
    const [tab, setTab] = useState('hoy');
    const [dia, setDia] = useState('todas');
    const [elegidaId, setElegidaId] = useState(null);

    const { vistas, actualizar: cambiarVista, crear, borrar, restablecer, puedeCrear } = useVistasConfirmar(yo, true);
    const [activaId, setActivaId] = useState(null);
    const activa = vistas.find((v) => v.id === activaId) || vistas[0];

    const avisar = useRef(onCambio);
    avisar.current = onCambio;
    const recargar = useCallback(async () => { await pedir(); avisar.current?.(); }, [pedir]);
    const mover = useCallback(async (lead, destino) => { await moverEtapa(lead, destino); avisar.current?.(); }, [moverEtapa]);
    const pedidaEn = useRef(version);
    useEffect(() => { if (version !== pedidaEn.current) { pedidaEn.current = version; pedir(); } }, [version, pedir]);

    // Cada llamada con su conversación (`wa`): la tarjeta y la tabla muestran el último mensaje.
    const proximas = useMemo(() => (llamadas || []).filter((l) => l.start_time).map((l) => ({ ...l, wa: extra[l.id] })), [llamadas, extra]);
    const viejas = useMemo(() => (pasadas || []).map((l) => ({ ...l, wa: extra[l.id] })), [pasadas, extra]);
    const todas = useMemo(() => [...proximas, ...viejas], [proximas, viejas]);

    const hoy = diaLocal(new Date());
    const manana = diaLocal(new Date(Date.now() + 86400000));
    const diaDe = useCallback((l) => {
        const d = cuandoEs(l).dia;
        return d <= hoy ? 'hoy' : d === manana ? 'manana' : 'despues';
    }, [hoy, manana]);
    const porDia = useMemo(() => {
        const visibles = aplicarVista(proximas, activa);
        const de = (k) => visibles.filter((l) => diaDe(l) === k);
        return { todas: visibles, hoy: de('hoy'), manana: de('manana'), despues: de('despues'), pasaron: aplicarVista(viejas, activa) };
    }, [proximas, viejas, activa, diaDe]);

    const nombreCloser = (a) => (a.closer_id && a.closer_id === user?.id ? `${a.closer_name || 'Vos'} (vos)` : a.closer_name || 'Sin closer');
    const f = activa.filtro;
    const filtrando = f.closers.length + f.etapas.length + f.segmentos.length;
    const opciones = {
        esTriage: true,
        catalogo: useMemo(() => catalogoDePropiedades(todas, true), [todas]),
        closers: useMemo(() => contar(todas, (a) => a.closer_id && String(a.closer_id), (a) => ({
            titulo: nombreCloser(a), rol: tipoDe(a, { userId: user?.id, esTriage: true }).clave === 'triage' ? 'triage' : 'closer',
        })), [todas]), // eslint-disable-line react-hooks/exhaustive-deps
        segmentos: useMemo(() => contar(todas, (a) => a.segmento || 'sin', (a) => ({ titulo: a.segmento ? `Segmento ${a.segmento}` : 'Sin segmento' })), [todas]),
        onRestablecer: () => { restablecer(); setActivaId(null); },
    };
    const arriba = useMenuDeVista({ ...opciones, vista: activa, onCambio: cambiarVista });

    // Tocar una llamada en cualquier vista del Embudo abre su chat, en el día de esa llamada.
    const abrir = (a) => {
        setTab(viejas.some((l) => l.id === a.id) ? 'pasaron' : diaDe(a));
        setElegidaId(a.id);
        setVista('chats');
    };

    return (
        <>
            <HeaderActions>
                <div className="barra cv-barra">
                    <div className="vc-suelta cfe-tokens">
                        {arriba.control('filtro', <Filter aria-hidden="true" />, 'Filtro', filtrando > 0 && <span className="cv-n">{filtrando}</span>, filtrando ? 'cv-ctl--act' : '')}
                        {arriba.control('orden', <ArrowUpDown aria-hidden="true" />, 'Ordenar')}
                        {arriba.menu}
                    </div>
                    <Segmented size="sm" label="Vista" value={vista} onChange={setVista} options={VISTAS} />
                </div>
            </HeaderActions>
            {aviso}
            {vista === 'chats' ? (
                <Chats cargando={!llamadas} error={error} porTab={porDia} tab={tab} onTab={(v) => { setTab(v); setElegidaId(null); }}
                    elegidaId={elegidaId} onElegir={setElegidaId} extra={extra} activos={activos}
                    filtrando={filtrando} onSinFiltros={() => cambiarVista(activa.id, { filtro: SIN_FILTROS })}
                    recargar={recargar} actualizar={actualizar} />
            ) : (
                <Embudo cargando={!llamadas} error={error} porDia={porDia} dia={dia} onDia={setDia} hoy={hoy} manana={manana}
                    vistas={vistas} vista={activa} onElegirVista={setActivaId} onCambioVista={cambiarVista} puedeCrear={puedeCrear}
                    onCrear={(tipo) => { const id = crear(tipo); if (id) setActivaId(id); }}
                    onBorrar={(id) => { borrar(id); if (id === activa.id) setActivaId(null); }}
                    opciones={opciones} nombreCloser={nombreCloser} userId={user?.id} seleccionada={elegidaId}
                    onAbrir={abrir} onMover={mover} onEliminado={(id) => { quitar(id); recargar(); }} />
            )}
        </>
    );
}
