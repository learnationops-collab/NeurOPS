import { Suspense, lazy, useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BarChart3, CircleDollarSign, Inbox, Receipt, RefreshCw } from 'lucide-react';
import { EmptyState, IconButton, PageHeader, Segmented, Select, SkeletonPanel, Toaster, Tooltip } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { useEstadoGuardado } from '../../hooks/useEstadoGuardado';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import Bandeja from './Bandeja';
import Stats from './Stats';
import PanelPersona from './PanelPersona';
import Agendar from './Agendar';
import { ElegirMotivo } from './Acciones';
import { useCasos } from './useCasos';
import { PROTOCOLOS } from './modelo';
import '../comercial/comercial.css';
import './protocolo.css';

const FichaLeadModal = lazy(() => import('../../components/ficha/FichaLeadModal'));
const INICIAL = { etapa: 'toca', grupo: '', orden: { k: 'proxima', asc: true }, filtros: {}, meses: 12, alcance: 'todas', periodo: 30 };
const MESES = [{ value: 3, label: '3 meses' }, { value: 6, label: '6 meses' }, { value: 12, label: '12 meses' }, { value: 0, label: 'Todo' }];
const ICONO = { cash: CircleDollarSign, cuotas: Receipt };

/**
 * Cash Protocol (`/cash-protocol`: las agendas que no cerraron) e Installments Protocol (`/installments-protocol`: quienes
 * deben cuotas de los últimos 4 meses), ADR-W669. La misma pantalla para los dos: una bandeja que se va bajando
 * (contactar → seguir → propuesta → agendar con Thalamus, o apagar) y las estadísticas de ese embudo.
 */
export default function ProtocoloPage({ protocolo }) {
    const def = PROTOCOLOS[protocolo];
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const [guardada, setGuardada] = useEstadoGuardado(`protocolo:${protocolo}`, INICIAL);
    const [q, setQ] = useState('');
    const [abierto, setAbierto] = useState(null);
    const [ficha, setFicha] = useState(null);
    const [apagando, setApagando] = useState(null);
    const [agendando, setAgendando] = useState(null);
    const resolver = useRef(null);
    const seccion = params.get('s') === 'stats' ? 'stats' : 'bandeja';
    const { datos, error, cargando, marcando, marcar, agendar, recargar } = useCasos(protocolo, { meses: guardada.meses, alcance: guardada.alcance });

    const vista = { ...guardada, q };
    const setVista = useCallback((cambio) => {
        const { q: nueva, ...resto } = cambio;
        if (nueva !== undefined) setQ(nueva);
        if (Object.keys(resto).length) setGuardada(resto);
    }, [setGuardada]);
    const irA = (id) => { setParams((prev) => { const p = new URLSearchParams(prev); if (id === 'stats') p.set('s', 'stats'); else p.delete('s'); return p; }); window.scrollTo({ top: 0 }); };

    // Apagar pide el motivo y agendar abre Thalamus: los dos devuelven si el paso quedó marcado.
    const onPaso = useCallback((cuales, clave) => {
        if (clave === 'agendar') { setAgendando(cuales[0]); return Promise.resolve(false); }
        if (clave !== 'apago') return marcar(cuales, clave);
        return new Promise((resolve) => { resolver.current = resolve; setApagando(cuales); });
    }, [marcar]);
    const cerrarMotivo = (hecho = false) => { resolver.current?.(hecho); resolver.current = null; setApagando(null); };
    const apagar = async (motivo) => cerrarMotivo(await marcar(apagando, 'apago', { motivo }));

    const casos = datos?.casos || [];
    const persona = abierto != null ? casos.find((c) => c.id === abierto) : null;
    const paraHoy = casos.filter((c) => c.toca).length;
    const secciones = [
        { id: 'bandeja', label: 'Bandeja', Icono: Inbox, ...(datos ? { marca: { tipo: 'cuenta', texto: String(paraHoy), titulo: `${paraHoy} para hoy` } } : {}) },
        { id: 'stats', label: 'Stats', Icono: BarChart3 },
    ];
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const Icono = ICONO[protocolo];

    return (
        <div className={'dc-shell pt' + (persona ? ' pt--con-panel' : '')}>
            <Tooltip />
            <Toaster />
            <div className="wrap pt-wrap">
                <PageHeader title={def.titulo} logo={<span className="pt-logo" aria-hidden="true"><Icono size={19} /></span>}
                    badges={(
                        <Segmented size="sm" label="Protocolo" value={protocolo} onChange={(p) => { if (p !== protocolo) navigate(PROTOCOLOS[p].ruta); }}
                            options={Object.values(PROTOCOLOS).map((p) => ({ value: p.id, label: p.corto }))} />
                    )}
                    actions={(
                        <div className="pt-cab-acc">
                            {protocolo === 'cash' && <Select size="sm" label="Agendas de los últimos" value={guardada.meses} onChange={(m) => setGuardada({ meses: m })} options={MESES} />}
                            {datos?.puede_todas && (
                                <Segmented size="sm" radio label="De quién" value={guardada.alcance} onChange={(a) => setGuardada({ alcance: a })}
                                    options={[{ value: 'mias', label: 'Mías' }, { value: 'todas', label: 'Todas' }]} />
                            )}
                            <IconButton size="sm" label="Actualizar" data-tip="Actualizar" icon={<RefreshCw size={15} className={cargando ? 'pt-gira' : undefined} />} onClick={recargar} />
                        </div>
                    )} />
                {!datos && error ? <EmptyState title="No se pudo traer la lista" action={<IconButton label="Reintentar" icon={<RefreshCw size={16} />} onClick={recargar} />}>Revisá la conexión y probá de nuevo.</EmptyState>
                    : !datos ? <SkeletonPanel title={false} rows={9} rowHeight={38} />
                        : seccion === 'stats' ? <Stats protocolo={protocolo} datos={datos} periodo={guardada.periodo} onPeriodo={(p) => setGuardada({ periodo: p })} />
                            : (
                                <Bandeja protocolo={protocolo} casos={casos} vista={vista} setVista={setVista} abierto={abierto} onAbrir={setAbierto}
                                    onPaso={onPaso} tope={datos.max_seguimientos} ocupado={marcando} />
                            )}
            </div>
            {persona && (
                <PanelPersona key={persona.id} protocolo={protocolo} caso={persona} tope={datos.max_seguimientos} onCerrar={() => setAbierto(null)}
                    onPaso={onPaso} onFicha={setFicha} ocupado={marcando} />
            )}
            {apagando && (
                <ElegirMotivo motivos={datos?.motivos} cuantos={apagando.length} nombre={apagando[0]?.nombre} ocupado={marcando}
                    onElegir={apagar} onCerrar={() => cerrarMotivo(false)} />
            )}
            {agendando && <Agendar caso={agendando} onAgendar={agendar} onCerrar={() => setAgendando(null)} />}
            <DockSecciones secciones={secciones} activa={seccion} onElegir={irA} ariaLabel={`Secciones de ${def.titulo}`}
                despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, def.titulo)} grupos={grupos} />} />
            {ficha != null && createPortal(<Suspense fallback={null}><FichaLeadModal appointmentId={ficha} onCerrar={() => setFicha(null)} /></Suspense>, document.body)}
        </div>
    );
}
