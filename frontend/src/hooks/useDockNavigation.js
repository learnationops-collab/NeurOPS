import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
    LayoutDashboard,
    Users,
    BarChart3,
    Bell,
    ClipboardList,
    ClipboardCheck,
    TrendingUp,
    Settings,
    Zap,
    Ghost,
    Activity,
    CalendarDays,
    CalendarCheck,
    Link2Off,
    Layers,
    MoreHorizontal,
    DollarSign,
    UserCheck,
    CircleDashed
} from 'lucide-react';

/**
 * useDockNavigation - Hook personalizado para manejar la navegación del Dock
 * 
 * Maneja:
 * - Detección de página y sección actual desde la URL
 * - Navegación entre páginas y secciones
 * - Sincronización con eventos de teclado (ArrowUp/Down)
 * - Datos estructurados para WheelSelector
 */
const useDockNavigation = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [activeSection, setActiveSection] = useState(0);

    // Definir páginas según el rol del usuario
    const pages = useMemo(() => {
        const isCloser = user?.role === 'closer';
        const isSetter = user?.role === 'setter';
        const isTriage = user?.role === 'triage';

        if (isCloser) {
            return [
                { id: 'step-1', icon: Layers, label: '1. Agendas del Día', path: '/closer/deck?step=calls' },
                // La venta se declara en la ficha: el mazo abre con el buscador listo para
                // elegir al cliente (antes era una página aparte, /closer/sales/new).
                { id: 'step-2', icon: DollarSign, label: '2. Declarar Venta', path: '/closer/deck?venta=1' },
                // "Mis datos" es el dashboard comercial acotado a este closer: los mismos
                // paneles que ve la direccion, con sus agendas y sus ventas (ver
                // pages/comercial/DashboardComercial.jsx). El dashboard viejo
                // (/closer/dashboard) sigue existiendo por URL.
                { id: 'step-4', icon: BarChart3, label: '3. Mis Datos', path: '/closer/mis-datos' },
                { id: 'unattributed', icon: Link2Off, label: 'Sin Anuncio', path: '/unattributed-leads' }
            ];
        } else if (isSetter) {
            // El setter trabaja en SU espacio (/setter/deck), que trae su propio dock y no pasa
            // por MainLayout. Este dock solo lo ve en las pocas páginas que sí lo usan (Sin
            // anuncio), así que cada entrada lleva a la sección del espacio con el mismo nombre.
            // Cualificación ya no es una sección (10/10/2026): la primera es "Mis agendas".
            return [
                { id: 'step-1', icon: CalendarDays, label: '1. Mis agendas', path: '/setter/deck?step=agendas' },
                { id: 'step-2', icon: ClipboardList, label: '2. Reporte', path: '/setter/deck?step=reporte' },
                { id: 'step-3', icon: BarChart3, label: '3. Mis Datos', path: '/setter/deck?step=datos' }
            ];
        } else if (isTriage) {
            return [
                { id: 'deck', icon: Layers, label: 'Mis llamadas', path: '/triage/deck' },
                { id: 'confirmaciones', icon: CalendarCheck, label: 'Confirmaciones', path: '/triage/confirmaciones' },
                { id: 'agendas', icon: CalendarDays, label: 'Registro de Agendas', path: '/triage/agendas' },
                { id: 'formularios', icon: ClipboardCheck, label: 'Formularios', path: '/triage/formularios' }
            ];
        } else if (user?.role === 'operator' || user?.role === 'admin') {
            // Agendas y Ventas pasaron del panel de admin al de operaciones (20/ago/2026):
            // es el rol que hace la limpieza y corrección de esos registros. Cada entrada lleva
            // a su sección del espacio de Operaciones (ver OpsRuta). El admin usa el mismo dock
            // desde el 10/10/2026: «Administración» se retiró y lo suyo pasó a Operaciones.
            return [
                { id: 'settings', icon: Settings, label: 'Control Técnico', path: '/ops/dashboard' },
                { id: 'agendas', icon: CalendarDays, label: 'Registro Agendas', path: '/ops/agendas' },
                { id: 'ventas', icon: DollarSign, label: 'Registro Ventas', path: '/ops/ventas' },
                // Marketing unificado (ADR-W449), a prueba.
                { id: 'marketing-nuevo', icon: Zap, label: 'Marketing unificado', path: '/marketing' }
            ];
        } else if (user?.role === 'director_comercial') {
            // Rol enfocado en ventas: closing (Closers) y setting (Setters), sin
            // acceso al resto del panel de admin.
            return [
                { id: 'comercial', icon: BarChart3, label: 'Dashboard', path: '/admin/comercial' },
                { id: 'ventas', icon: TrendingUp, label: 'Ventas', path: '/admin/ventas' },
                // Solo Marketing › Stories: las respuestas de cada keyword (t6 de Ventas, 17/12/2026).
                { id: 'stories', icon: CircleDashed, label: 'Stories', path: '/marketing' }
            ];
        } else if (user?.role === 'director_marketing') {
            // Rol enfocado en marketing: talleres/workshops y anuncios (Instagram,
            // UTMs, tráfico de landings), sin acceso al resto del panel de admin.
            // «Todos» compara Setting con Workshop; cada uno de los otros dos mira solo lo suyo.
            return [
                { id: 'todos', icon: Layers, label: 'Todos', path: '/admin/todos' },
                { id: 'workshops', icon: BarChart3, label: 'Workshops', path: '/admin/workshops' },
                { id: 'marketing', icon: Activity, label: 'Setting', path: '/admin/marketing' },
                { id: 'otras', icon: MoreHorizontal, label: 'Otras', path: '/admin/otras' },
                // Marketing unificado (ADR-W449): las 5 secciones, a prueba junto a las de hoy.
                { id: 'marketing-nuevo', icon: Zap, label: 'Marketing unificado', path: '/marketing' }
            ];
        } else if (user?.role === 'hiring' || user?.role === 'hiring_closers') {
            // Rol de una sola pantalla: el panel de contratación para el puesto
            // de Asistente. No ve nada más del admin, así que el dock tiene un
            // único destino (la propia pantalla trae su menú interno).
            return [
                { id: 'hiring', icon: UserCheck, label: 'Contratación', path: '/admin/hiring' }
            ];
        }

        return [];
    }, [user?.role]);

    // Detectar página activa desde la URL considerando query string para pasos
    const activePageIndex = useMemo(() => {
        const currentFull = location.pathname + location.search;
        const index = pages.findIndex(page => {
            if (page.path.includes('?')) {
                return currentFull.startsWith(page.path);
            }
            return location.pathname.startsWith(page.path);
        });
        return index >= 0 ? index : 0;
    }, [location.pathname, location.search, pages]);

    const activePage = pages[activePageIndex];

    // Resetear sección al cambiar de página para evitar estados inconsistentes
    useEffect(() => {
        setActiveSection(0);
    }, [activePageIndex]);

    // Definir secciones según la página actual
    const sections = useMemo(() => {
        if (!activePage) return [];

        // Secciones para Closer Dashboard
        if (activePage.id === 'board' && user?.role === 'closer') {
            return [
                { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
                { id: 'summary', icon: ClipboardList, label: 'Resumen' }
            ];
        }

        // Secciones para Closer Leads
        if (activePage.id === 'leads' && user?.role === 'closer') {
            return [
                { id: 'kanban', icon: LayoutDashboard, label: 'Pipeline' },
                { id: 'table', icon: Users, label: 'Tabla' }
            ];
        }

        // Secciones para Setter Dashboard
        if (activePage.id === 'board' && user?.role === 'setter') {
            return [
                { id: 'notifications', icon: Bell, label: 'Notificaciones' },
                { id: 'report', icon: ClipboardList, label: 'Reporte' }
            ];
        }

        // Secciones para Admin Dashboard
        if (activePage.id === 'dashboard' && user?.role === 'admin') {
            return [
                { id: 'home', icon: LayoutDashboard, label: 'Inicio' },
                { id: 'summary', icon: ClipboardList, label: 'Resumen' }
            ];
        }



        // Secciones para Team Management
        if (activePage.id === 'team') {
            return [
                { id: 'management', icon: Users, label: 'Gestión' },
                { id: 'stats', icon: BarChart3, label: 'Estadísticas' }
            ];
        }

        // Secciones para Settings (Común para todos)
        if (activePage.id === 'settings') {
            return [
                { id: 'profile', icon: Users, label: 'Perfil' },
                { id: 'team', icon: Users, label: 'Equipo' },
                { id: 'appearance', icon: Settings, label: 'Apariencia' }
            ];
        }

        // Sin secciones para Stats
        return [];
    }, [activePage, user?.role]);

    // Escuchar eventos de teclado para navegación (Left/Right para Páginas, Up/Down para Secciones)
    useEffect(() => {
        const handleKeys = (e) => {
            // No interferir si el usuario está escribiendo
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

            if (e.key === 'ArrowLeft') {
                onPageChange((activePageIndex - 1 + pages.length) % pages.length);
            } else if (e.key === 'ArrowRight') {
                onPageChange((activePageIndex + 1) % pages.length);
            } else if (e.key === 'ArrowUp') {
                if (sections.length > 0) {
                    onSectionChange((activeSection - 1 + sections.length) % sections.length);
                }
            } else if (e.key === 'ArrowDown') {
                if (sections.length > 0) {
                    onSectionChange((activeSection + 1) % sections.length);
                }
            }
        };

        window.addEventListener('keydown', handleKeys);
        return () => window.removeEventListener('keydown', handleKeys);
    }, [activePageIndex, activeSection, pages, sections]);

    // Escuchar eventos de cambio de sección desde las páginas (sincronización inversa)
    useEffect(() => {
        const handleSectionChange = (e) => {
            const { activeSection: newSection } = e.detail;
            if (typeof newSection === 'number' && newSection !== activeSection) {
                setActiveSection(newSection);
            }
        };

        window.addEventListener('page-section-changed', handleSectionChange);
        return () => window.removeEventListener('page-section-changed', handleSectionChange);
    }, [activeSection]);

    // Handlers para cambiar página/sección
    const onPageChange = (index) => {
        if (index >= 0 && index < pages.length) {
            navigate(pages[index].path);
            setActiveSection(0); // Reset section al cambiar de página
        }
    };

    const onSectionChange = (index) => {
        if (index >= 0 && index < sections.length) {
            setActiveSection(index);
            // Dispatch evento para que la página cambie de sección
            window.dispatchEvent(new CustomEvent('request-section-change', {
                detail: { index }
            }));
        }
    };

    // Labels para mostrar en el Dock
    const currentPageLabel = activePage?.label || '';
    const currentSectionLabel = sections[activeSection]?.label || '';

    return {
        pages,
        activePageIndex,
        sections,
        activeSectionIndex: activeSection,
        onPageChange,
        onSectionChange,
        currentPageLabel,
        currentSectionLabel,
        activePage
    };
};

export default useDockNavigation;
