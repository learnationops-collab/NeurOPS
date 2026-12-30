// Learnation Thalamus: la herramienta del director comercial para armar formularios, equipo,
// prioridades y eventos de agenda. Dock en el orden real de configuración: 1 Forms · 2 Team ·
// 3 Eventos · Agendas · 4 Stats. Es el área «Agendamiento». Los funnels se crean y editan desde Eventos (ModalFunnel).
// El setter configura todo igual que la dirección (25/11/2026, ADR-W227). Si un rol vuelve a solo mirar,
// lo que se configura queda deshabilitado (ui/soloLectura.js). Lo decide el servidor.

import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart3, BookUser, CalendarDays, ClipboardList, Clock, Users } from 'lucide-react';
import './thalamus.css';
import { useAuth } from '../../contexts/AuthContext';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { roleLandingPath } from '../../utils/roleLanding';
import { SECCIONES } from './core/catalogos';
import { almacen, useDatos, useIniciarAlmacen, usePermisos, useUi } from './data/hooks';
import { Icono, LogoThalamus, Toasts, Tooltip } from './ui/base';
import { Button, Chip, EmptyState, PageHeader } from '../../components/standard';
import { ui } from './ui/estadoUi';
import { toast } from './ui/toast';
import { irA } from './ui/navegacion';
import { useSoloLectura } from './ui/soloLectura';
import { useAvisoDeAgendas } from './ui/avisoAgendas';
import Forms from './secciones/forms/Forms';
import Team from './secciones/team/Team';
import Horas from './secciones/team/Horas';
import Eventos from './secciones/eventos/Eventos';
import Agendas from './secciones/agendas/Agendas';
import Stats from './secciones/stats/Stats';
import ModalFunnel from './secciones/eventos/ModalFunnel';
import CrearRapido from './secciones/conf/CrearRapido';
import Configuracion, { TABS as TABS_CONF } from './secciones/conf/Configuracion';
import PruebaLead from './reserva/PruebaLead';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import { rotuloDeRol } from '../../utils/cuentasVinculadas';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import '../comercial/comercial.css';

// Tema: oscuro, claro o el del sistema. Se aplica a la raíz de Thalamus, no a toda la app.
function atributoTema(tema) { return tema === 'oscuro' ? 'dark' : tema === 'claro' ? 'light' : undefined; }

// El dock es el MISMO del área Dirección (DockSecciones + MenuSesion del dashboard comercial): son
// dos áreas de la dirección comercial y se pasa de una a otra con «Cambiar de área» (utils/areas.js).
// Va fuera de `.thalamus` (sus estilos cuelgan de `.dc-shell`, y los de Thalamus le pisarían el
// `.dock`).
const ICONO_DE_SECCION = { preguntas: ClipboardList, team: Users, horas: Clock, eventos: CalendarDays, agendas: BookUser, estadisticas: BarChart3 };

function Dock() {
    const { seccion } = useUi();
    const perm = usePermisos();
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const secciones = SECCIONES.filter(s => perm.secOk(s.id)).map(s => ({ id: s.id, label: s.label, Icono: ICONO_DE_SECCION[s.id] || CalendarDays }));
    // Configuración abre la de Agendamiento (con Equipo y su vista flotante o completa); el resto del
    // menú es el de todas las pantallas (sesion/menuSesion.js). En solo lectura, la de todos (la de
    // Agendamiento es de quien recibe agendas y suma al equipo) y la vuelta a su espacio.
    const grupos = armarMenuSesion({
        user, navigate, logout,
        // Simular a un closer para cargarle lo que le falta: Configuración › Equipo (TabEquipo).
        configuracion: { onClick: perm.lectura ? () => abrirConfiguracion() : () => ui.set({ conf: { tab: 'datos' } }) },
        ir: perm.lectura
            ? [{ id: 'mi-espacio', label: 'Volver a mi espacio', Icono: ArrowLeft, onClick: () => navigate(roleLandingPath(user?.role)) }]
            : [],
    });
    return (
        <div className="dc-shell dc-shell--embebido">
            <DockSecciones secciones={secciones} activa={seccion} ariaLabel="Secciones de Thalamus"
                onElegir={irA}
                despues={<MenuSesion nombre={user?.username || ''} rol={rotuloDeSesion(user, `${rotuloDeRol(user?.role)} · Thalamus`)} grupos={grupos} />} />
        </div>
    );
}

function Vista() {
    const { cargando } = useDatos();
    const { seccion, sim } = useUi();
    const perm = usePermisos();

    let cuerpo;
    if (cargando) cuerpo = <EmptyState>Cargando…</EmptyState>;
    else if (seccion === 'horas' && !perm.secOk('horas') && !sim) {
        cuerpo = <EmptyState icon={<Icono n="clock" s={22} />}>Pedile a la dirección comercial que te sume en Equipo para ver tus horas.</EmptyState>;
    } else if (!perm.secOk(seccion)) {
        cuerpo = <EmptyState icon={<Icono n="prohibido" s={22} />}>Este rol no tiene acceso a esta sección.</EmptyState>;
    } else if (seccion === 'preguntas') cuerpo = <Forms />;
    else if (seccion === 'team') cuerpo = <Team />;
    else if (seccion === 'horas') cuerpo = <Horas />;
    else if (seccion === 'eventos') cuerpo = <Eventos />;
    else if (seccion === 'agendas') cuerpo = <Agendas />;
    else cuerpo = <Stats />;

    return <main className="vista"><ErrorDeVista seccion={seccion}>{cuerpo}</ErrorDeVista></main>;
}

// Una vista que falla nunca traba la app: se muestra un aviso y el resto sigue andando.
class ErrorDeVista extends React.Component {
    constructor(p) { super(p); this.state = { error: null }; }
    static getDerivedStateFromError(error) { return { error }; }
    componentDidCatch(e) { console.error(e); }
    componentDidUpdate(prev) { if (prev.seccion !== this.props.seccion && this.state.error) this.setState({ error: null }); }
    render() {
        if (!this.state.error) return this.props.children;
        return (
            <div className="panel vacio">
                <p className="t-sm">Esta vista tuvo un error.</p>
                <Button icon={<Icono n="rotar" />} data-nav="" onClick={() => { ui.set({ form: null, gracias: null, ev: null }); this.setState({ error: null }); }}>
                    Volver
                </Button>
            </div>
        );
    }
}

function useAtajos() {
    useEffect(() => {
        const fn = (e) => {
            // En solo lectura no hay nada que deshacer ni crear.
            if (almacen.getState().lectura) return;
            const e0 = ui.getState(), tg = e.target;
            const escribe = /INPUT|TEXTAREA|SELECT/.test(tg.tagName) || tg.isContentEditable;
            const enLead = tg.closest && tg.closest('.reserva');
            // Ctrl/Cmd+Z deshace la configuración; dentro de un campo de texto queda el deshacer del navegador.
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key && e.key.toLowerCase() === 'z' && !escribe && !e0.prueba) {
                e.preventDefault();
                almacen.flush();
                toast(almacen.deshacer() ? 'Cambio deshecho' : 'Nada para deshacer');
                return;
            }
            // Ctrl/Cmd+N donde el navegador lo deja; N sola como respaldo.
            if (!e0.prueba && !enLead && e.key && e.key.toLowerCase() === 'n' && !e.altKey && ((e.ctrlKey || e.metaKey) || (!escribe && !e.shiftKey && !e0.crear && !e0.funnel))) {
                e.preventDefault();
                ui.set({ crear: true });
            }
        };
        document.addEventListener('keydown', fn);
        return () => document.removeEventListener('keydown', fn);
    }, []);
}

// Degradados que usan el dial de Configuración y otros íconos (url(#sgG), url(#lnGrad)).
function Degradados() {
    return (
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <defs>
                <linearGradient id="lnGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--brand-secondary)" /><stop offset="100%" stopColor="var(--brand-secondary-light)" /></linearGradient>
                <linearGradient id="sgG" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100"><stop offset="0%" stopColor="#FF3FA4" /><stop offset="100%" stopColor="#FF6AD5" /></linearGradient>
            </defs>
        </svg>
    );
}

// Con la API, el perfil es del usuario de la sesión. Si está vacío, arranca con su nombre (una sola vez).
function usePerfilDeLaSesion() {
    const { user } = useAuth();
    const { cargado, perfil, lectura } = useDatos();
    const hecho = useRef(false);
    useEffect(() => {
        if (hecho.current || !cargado || lectura || !user || almacen.adaptador.tipo !== 'api') return;
        hecho.current = true;
        if (perfil.nombre || perfil.apellido) return;
        const partes = String(user.name || user.username || '').trim().split(/\s+/).filter(Boolean);
        if (partes.length) almacen.guardarPerfil({ nombre: partes[0], apellido: partes.slice(1).join(' ') });
    }, [cargado, perfil, user, lectura]);
}

// ?config=<pestaña> abre Configuración (es a donde vuelve Google después de conectar el calendario).
function useConfigDeLaUrl() {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const t = params.get('config');
        if (!t) return;
        params.delete('config');
        const resto = params.toString();
        window.history.replaceState({}, document.title, window.location.pathname + (resto ? '?' + resto : ''));
        ui.set({ conf: { tab: TABS_CONF.some(x => x[0] === t) ? t : 'datos' } });
    }, []);
}

// ?probar=<evento>(&seg=<segmento>) abre la prueba por segmento: se saltea el formulario y se ve lo que
// vería un lead de esa segmentación (reserva/PruebaSegmento).
function useProbarDeLaUrl() {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const evento = params.get('probar');
        if (!evento) return;
        const segmento = params.get('seg') || '';
        params.delete('probar');
        params.delete('seg');
        const resto = params.toString();
        window.history.replaceState({}, document.title, window.location.pathname + (resto ? '?' + resto : ''));
        ui.set({ prueba: { evento, segmento, porSegmento: true } });
    }, []);
}

// ?ver=available abre Team › Available: los turnos libres del equipo. Es a donde entra el setter desde su
// espacio, para ver cuándo hay lugar y cuándo hay que abrir días (Resultad-OS, 14/11/2026).
function useVistaDeLaUrl() {
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('ver') !== 'available') return;
        params.delete('ver');
        const resto = params.toString();
        window.history.replaceState({}, document.title, window.location.pathname + (resto ? '?' + resto : ''));
        ui.set(e => ({ seccion: 'team', team: { ...e.team, tab: 'available' } }));
    }, []);
}

export default function ThalamusApp() {
    useIniciarAlmacen();
    useConfigDeLaUrl();
    useProbarDeLaUrl();
    useVistaDeLaUrl();
    usePerfilDeLaSesion();
    useAtajos();
    useAvisoDeAgendas();
    const estado = useUi();
    const { lectura } = useDatos();
    const apariencia = useApariencia();
    const raiz = useRef(null);
    useSoloLectura(raiz, lectura);
    const sec = SECCIONES.find(s => s.id === estado.seccion) || SECCIONES[0];
    useEffect(() => { document.title = 'Learnation Thalamus'; }, []);
    return (
        <>
        <div ref={raiz} className={'thalamus thalamus-app' + (lectura ? ' thalamus-app--lectura' : '')} data-theme={dataThemeDe(apariencia, atributoTema(estado.tema))}>
            <Degradados />
            <div className="wrap">
                {/* Los botones y filtros de cada sección llegan a la derecha del título con <HeaderActions>. */}
                <PageHeader title={sec.label} logo={<LogoThalamus />}
                    badges={lectura && (
                        <Chip color="var(--info)" icon={<Icono n="candado" s={13} />} className="chip-lectura" data-tip="Solo lectura|Lo que se configura lo cambia la dirección comercial.">
                            Solo lectura
                        </Chip>
                    )} />
                <Vista />
            </div>
            {/* Funnel, Configuración y Crear rápido son para configurar: en solo lectura no se abren. */}
            {estado.funnel && !lectura && <ModalFunnel estado={estado.funnel} />}
            {estado.conf && !lectura && <Configuracion />}
            {estado.crear && !lectura && <CrearRapido />}
            {estado.prueba && <PruebaLead />}
            <Toasts />
            <Tooltip />
        </div>
        <Dock />
        </>
    );
}
