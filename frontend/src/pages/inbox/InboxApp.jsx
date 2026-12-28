// Área Inbox: las automatizaciones de Instagram (el motor propio que reemplaza a ManyChat) y las
// conversaciones. Admin y dirección comercial arman y publican flujos; el setter entra a mirar (lo
// decide el servidor: app/automatizaciones/api.py). Usa el sistema visual de Thalamus (thalamus.css),
// los componentes estándar y el dock de las áreas de la dirección comercial. Cada sección manda sus
// filtros y botones a la cabecera con <HeaderActions>.
import { useEffect, useState } from 'react';
import { Filter, Lock, Megaphone, MessagesSquare, PhoneCall } from 'lucide-react';
import '../agendas_v2/thalamus.css';
import '../comercial/comercial.css';
import './inbox.css';
import { useAuth } from '../../contexts/AuthContext';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import { rotuloDeRol } from '../../utils/cuentasVinculadas';
import { Chip, EmptyState, PageHeader, Status, Toaster, Tooltip } from '../../components/standard';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import Conversaciones from './Conversaciones';
import Confirmaciones from './confirmaciones/Confirmaciones';
import Embudos from './embudos/Embudos';
import Campanas from './Campanas';
import ConexionInstagram from './ConexionInstagram';
import { inboxApi } from './api';
import { recordado, recordar } from './recuerdo';
import { enPractica } from '../../guias/practica/adaptador';
import { fijarFasesConversion } from './conversaciones/fasesSetting';

export const SECCIONES = [
    // Embudos junta lo que antes eran Flujos y Guía, más los seguimientos por fase (ADR-W204).
    { id: 'embudos', label: 'Embudos', Icono: Filter },
    { id: 'campanas', label: 'Campañas', Icono: Megaphone },
    { id: 'conversaciones', label: 'Conversaciones', Icono: MessagesSquare },
    // Las llamadas que confirma Dari con su conversación de WhatsApp al lado (ADR-W623). La lista sale del tablero de
    // Confirmar (`/closer/deck`), que es de triage y admin.
    { id: 'confirmaciones', label: 'Confirmaciones', Icono: PhoneCall },
];
const ROLES_CONFIRMACIONES = ['triage', 'admin'];
const CLAVE_SECCION = 'inbox-seccion';
const MODO = {
    apagado: { label: 'Motor apagado', color: 'var(--idle)', tip: 'Motor apagado|No lee ni contesta mensajes.' },
    simulado: { label: 'Motor en simulación', color: 'var(--warning)', tip: 'Motor en simulación|Recorre los flujos pero no manda nada a Instagram.' },
    real: { label: 'Motor encendido', color: 'var(--success)', tip: 'Motor encendido|Contesta en Instagram con los flujos activos.' },
};

function seccionGuardada() {
    // Los links de los recorridos (`/inbox?tour=1` seguimientos, `?tour=filtros`; ADR-W255 y W258) abren Conversaciones.
    if (new URLSearchParams(window.location.search).has('tour')) return 'conversaciones';
    try {
        const s = window.localStorage.getItem(CLAVE_SECCION);
        return SECCIONES.some((x) => x.id === s) ? s : 'embudos';
    } catch {
        return 'embudos';
    }
}

// Mismo cuadrado que el logo de Thalamus (tl-fondo cambia de color con el tema), con un globo de chat.
function LogoInbox() {
    return (
        <svg className="tope-logo tl-logo" viewBox="0 0 100 100" role="img" aria-label="Learnation Inbox">
            <defs><linearGradient id="tlG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#FF3FA4" /><stop offset="100%" stopColor="#FF6AD5" /></linearGradient></defs>
            <rect className="tl-fondo" width="100" height="100" rx="26" />
            <path d="M74 58a6 6 0 0 1-6 6H40L28 76V32a6 6 0 0 1 6-6h34a6 6 0 0 1 6 6z" fill="none" stroke="#FFFFFF" strokeWidth="7" strokeLinejoin="round" />
            <circle cx="41" cy="45" r="4.5" fill="#FFFFFF" /><circle cx="51" cy="45" r="4.5" fill="#FFFFFF" /><circle cx="61" cy="45" r="4.5" fill="#FFFFFF" />
        </svg>
    );
}

export default function InboxApp() {
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const apariencia = useApariencia();
    const [seccion, setSeccion] = useState(seccionGuardada);
    const [estado, setEstado] = useState(() => {
        const e = recordado('estado');
        fijarFasesConversion(e?.fases_conversion);
        return e;
    });

    useEffect(() => { document.title = 'Inbox · Learnation'; }, []);
    useEffect(() => { inboxApi.estado().then((e) => { fijarFasesConversion(e.fases_conversion); setEstado(recordar('estado', e)); }).catch(() => setEstado({ puede_editar: false, modo: null })); }, []);

    const elegir = (id) => {
        setSeccion(id);
        try { window.localStorage.setItem(CLAVE_SECCION, id); } catch { /* sin almacenamiento: no pasa nada */ }
        window.scrollTo({ top: 0 });
    };

    const grupos = armarMenuSesion({ user, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const lectura = estado ? !estado.puede_editar : false;
    // El setter no ve Campañas ni el estado del motor (Santi, 27/10/2026).
    const secciones = SECCIONES.filter((s) => !(lectura && s.id === 'campanas')
        && (s.id !== 'confirmaciones' || ROLES_CONFIRMACIONES.includes(user?.role) || enPractica())); // con leads de ejemplo la practica cualquiera
    const actual = secciones.find((s) => s.id === seccion) || secciones[0];
    const modo = !lectura && estado?.modo && (MODO[estado.modo] || { label: estado.modo });

    return (
        <>
            <div className="thalamus thalamus-app inbox" data-theme={dataThemeDe(apariencia, undefined)}>
                <div className="wrap">
                    {/* Confirmaciones arranca directo en la lista y el chat: el motor y la cuenta de Instagram no le sirven (Santi, 26/12). */}
                    {actual.id !== 'confirmaciones' && <PageHeader size="sm" title={actual.label} logo={<LogoInbox />}
                        badges={(
                            <>
                                {/* Habla de los flujos: en Conversaciones el setter sí escribe. */}
                                {lectura && actual.id !== 'conversaciones' && (
                                    <Chip color="var(--info)" icon={<Lock size={13} />} className="chip-lectura" data-tip="Solo lectura|Los flujos los arma y publica la dirección comercial.">
                                        Solo lectura
                                    </Chip>
                                )}
                                {modo && <Status color={modo.color} className="inbox-modo" data-tip={modo.tip}>{modo.label}</Status>}
                                {estado?.conecta_instagram && <ConexionInstagram />}
                            </>
                        )} />}
                    <main className="vista">
                        {!estado && <EmptyState>Cargando…</EmptyState>}
                        {estado && actual.id === 'embudos' && <Embudos />}
                        {estado && actual.id === 'campanas' && <Campanas puedeEditar={!lectura} />}
                        {estado && actual.id === 'conversaciones' && <Conversaciones />}
                        {estado && actual.id === 'confirmaciones' && <Confirmaciones />}
                    </main>
                </div>
                <Toaster />
                <Tooltip />
            </div>
            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={secciones} activa={actual.id} onElegir={elegir} ariaLabel="Secciones del Inbox"
                    despues={<MenuSesion nombre={user?.username || ''} rol={rotuloDeSesion(user, `${rotuloDeRol(user?.role)} · Inbox`)} grupos={grupos} />} />
            </div>
        </>
    );
}
