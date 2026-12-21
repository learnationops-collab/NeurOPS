// Las herramientas que se abren como ventana, por rol: el catálogo, como `config/staff_tools.php` de la
// Academia y `DockTools` de Leadership. Cada una aparece en el menú de sesión (y se puede fijar en el dock)
// y se abre encima de cualquier pantalla. Sumar una es agregar un item acá y su componente en ./herramientas/.
// `seccion` (ADR-W462): es de esa sección. En ella va primero, en «De <sección>»; en las demás no se ve en la
// lista pero el buscador la encuentra, y se abre igual encima de cualquier pantalla.
import { lazy } from 'react';
import { CalendarCheck, CalendarClock, CalendarPlus, Compass, Link2, Megaphone, MessageSquarePlus, Plug, Presentation, Search, Settings, Tags, Wallet } from 'lucide-react';
import AccionesConfiguracion from '../sesion/AccionesConfiguracion';
import AccionesFunnel from './herramientas/workshop/AccionesFunnel';

export const HERRAMIENTAS = [
    {
        key: 'buscar',
        label: 'Buscar lead',
        hint: 'Cualquier lead y su ficha, desde cualquier pantalla',
        Icono: Search,
        roles: ['setter', 'closer', 'triage', 'admin', 'director_comercial', 'operator'],
        ancho: 520,
        Componente: lazy(() => import('./herramientas/BuscarLeadVentana.jsx')),
    },
    {
        key: 'turnos',
        label: 'Turnos',
        hint: 'Lo que ve el lead en cada link y segmento, y los días que se pueden agendar',
        Icono: CalendarClock,
        roles: ['setter', 'closer', 'triage', 'admin', 'director_comercial', 'operator'],
        ancho: 1040,
        Componente: lazy(() => import('./herramientas/TurnosVentana.jsx')),
    },
    // Mi sueldo (ADR-W223, pedido de Marlon): de qué se compone el sueldo del mes. El director ve a cualquiera del equipo.
    {
        key: 'mi-sueldo',
        label: 'Mi sueldo',
        hint: 'De qué se compone tu sueldo del mes: base, comisiones, bonos y los pagos que las suman',
        Icono: Wallet,
        roles: ['setter', 'closer', 'director_comercial', 'admin', 'operator'],
        ancho: 1040,
        Componente: lazy(() => import('./herramientas/miSueldo/MiSueldoVentana.jsx')),
    },
    // Broadcast de WhatsApp (ADR-W522, antes ADR-W229): sobre cualquier cosa, paso a paso con el patrón de Estudiar:
    // a quién (CSV, lista vieja, Academia), a quién no, el mensaje, quién contesta (setting o triage) y el flujo.
    {
        key: 'broadcast-wa',
        label: 'Broadcast de WhatsApp',
        hint: 'Mandar un mensaje a una lista, elegir quién contesta y qué flujo arranca',
        Icono: Megaphone,
        roles: ['admin', 'operator', 'director_marketing', 'triage', 'workshop'],   // Dari lo usa (mismo permiso que el del taller)
        ancho: 1180,
        completa: true,   // asistente paso a paso a toda la pantalla, dock incluido
        Componente: lazy(() => import('./herramientas/broadcastWa/BroadcastVentana.jsx')),
    },
    // El broadcast de un taller (ADR-W259): audiencia, flujo de recordatorios y plantillas. Fuera del menú desde
    // ADR-W555 (los recordatorios salen solos del estándar): se abre desde Broadcast de WhatsApp («Recordatorios de un
    // taller») y desde los links de cada taller con `{ tallerId }`.
    {
        key: 'broadcast-taller',
        enMenu: false,
        label: 'Broadcast del taller',
        hint: 'Mandar a la audiencia de un taller y programar sus recordatorios',
        Icono: Megaphone,
        roles: ['admin', 'operator', 'director_marketing', 'triage', 'workshop'],
        ancho: 1180,
        completa: true,   // asistente paso a paso a toda la pantalla, dock incluido (ADR-W475)
        Componente: lazy(() => import('./herramientas/broadcastTaller/BroadcastTallerVentana.jsx')),
    },
    // Marketing › Workshop (ADR-W620): el Funnel del taller y Nuevo taller dejaron de ser pestañas; se abren grandes y al
    // frente, como Configuración, desde los íconos de la barra de Workshop (y desde Herramientas).
    {
        key: 'funnel-taller',
        seccion: 'marketing',
        label: 'Funnel del taller',
        hint: 'La semana de mensajes del taller: lo que pega Dari, lo que sale solo y cómo le fue',
        Icono: CalendarClock,
        roles: ['admin', 'operator', 'director_marketing'],
        ancho: 1400,
        modal: true,
        Acciones: AccionesFunnel,
        Componente: lazy(() => import('./herramientas/workshop/FunnelVentana.jsx')),
    },
    {
        key: 'nuevo-taller',
        seccion: 'marketing',
        label: 'Nuevo taller',
        hint: 'Programar el próximo taller: día, hora, Meet y grupos',
        Icono: CalendarPlus,
        roles: ['admin', 'operator', 'director_marketing', 'triage', 'workshop'],
        ancho: 1240,
        modal: true,
        Componente: lazy(() => import('./herramientas/workshop/NuevoTallerVentana.jsx')),
    },
    // «Workshop de la semana» (súper plan de workshops, Fase 1): una sola pantalla con lo de hoy, cómo viene el taller y
    // la semana; Siguiente e Historial en modales.
    {
        key: 'workshop',
        label: 'Workshop de la semana',
        hint: 'Lo que te toca hoy, cómo viene el taller y la semana',
        Icono: Presentation,
        roles: ['admin', 'operator', 'director_marketing', 'triage'],
        ancho: 1240,
        Componente: lazy(() => import('./herramientas/workshopDari/WorkshopVentana.jsx')),
    },
    // Leadership rápido: lo tuyo de Leadership sin salir de Work (app/api/leadership_rapido.py → /api/v1/rapido).
    // Lo abre el botón Leadership de la tarjeta de sesión; también se fija en el dock.
    {
        key: 'leadership',
        label: 'Leadership',
        hint: 'Lo tuyo de Leadership: anotar, completar, entregar y pasarle algo a otro',
        Icono: Compass,
        roles: null,
        ancho: 520,
        Componente: lazy(() => import('./herramientas/leadership/LeadershipVentana.jsx')),
    },
    // Reuniones (ADR-W518): lo que salió de cada reunión del equipo y de cada Loom que leyó Learnito, para auditarlo.
    // Learnito ya mandó las tareas de las grupales al chat; el link «Ver en Work» de la tarjeta abre esta con `{ nota }`.
    {
        key: 'reuniones',
        label: 'Reuniones',
        hint: 'Lo que salió de cada reunión y cada Loom: tareas, preguntas y cómo van',
        Icono: CalendarCheck,
        roles: null,
        ancho: 1180,
        alAbrir: { nota: null },
        Componente: lazy(() => import('./herramientas/reuniones/ReunionesVentana.jsx')),
    },
    // Pedido a los devs (ADR-W181): un cambio, un error o una duda de la plataforma, al Inbox de Leadership de un dev.
    {
        key: 'pedido-devs',
        label: 'Pedido a los devs',
        hint: 'Un cambio, un error o una duda de la plataforma, directo al Inbox de los devs',
        // Al triage no le sirve (ADR-W257): lo suyo se reporta desde Pedidos.
        sinRoles: ['triage'],
        Icono: MessageSquarePlus,
        roles: null,
        ancho: 480,
        Componente: lazy(() => import('./herramientas/PedidoDevsVentana.jsx')),
    },
    // Marketing › Ajustes pasó a ser estas tres herramientas (ADR-W462): la sección se fue del dock.
    {
        key: 'meta-conexion',
        label: 'Conexión con Meta',
        hint: 'Si Meta está al día, actualizarlo y traer el gasto de días anteriores',
        seccion: 'marketing',
        Icono: Plug,
        roles: ['admin', 'operator', 'director_marketing'],
        ancho: 760,
        alAbrir: { desde: null, hasta: null },
        Componente: lazy(() => import('./herramientas/marketing/ConexionMetaVentana.jsx')),
    },
    {
        key: 'etiquetar-anuncios',
        label: 'Etiquetar anuncios',
        hint: 'La palabra clave, el embudo y el programa de cada anuncio de Meta',
        seccion: 'marketing',
        Icono: Tags,
        roles: ['admin', 'operator', 'director_marketing'],
        ancho: 1180,
        alAbrir: { desde: null, hasta: null, filtro: null },
        Componente: lazy(() => import('./herramientas/marketing/EtiquetarVentana.jsx')),
    },
    {
        key: 'utm',
        label: 'Generar UTMs',
        hint: 'El link con sus UTMs para un anuncio o una publicación',
        seccion: 'marketing',
        Icono: Link2,
        roles: ['admin', 'operator', 'director_marketing'],
        ancho: 900,
        Componente: lazy(() => import('./herramientas/marketing/UtmVentana.jsx')),
    },
    // Operaciones › Integraciones también pasó a ser una herramienta de su sección (ADR-W463).
    {
        key: 'integraciones',
        label: 'Integraciones',
        hint: 'Los Drives de donde salen las notas de Meet y sus categorías',
        seccion: 'operaciones',
        Icono: Plug,
        roles: ['operator', 'admin'],
        ancho: 880,
        Componente: lazy(() => import('../pages/operations/PanelIntegraciones.jsx')),
    },
    // Configuración también es una ventana (ADR-W169), para todos los roles (`roles: null`), pero no va en el
    // menú de Herramientas: se abre desde el avatar y la tarjeta de sesión. `Acciones` va en su cabecera.
    {
        key: 'configuracion',
        label: 'Configuración',
        Icono: Settings,
        roles: null,
        enMenu: false,
        ancho: 1240,
        // Grande y al frente (ADR-W488): vidrio, casi toda la pantalla y lo de atrás desenfocado.
        modal: true,
        Acciones: AccionesConfiguracion,
        Componente: lazy(() => import('../sesion/ConfiguracionVentana.jsx')),
    },
];

/** Si el rol de la sesión puede abrir la herramienta (`roles: null` = todos; `sinRoles`, los que no). */
export const permitida = (h, user) => Boolean(h && user && (!h.roles || h.roles.includes(user.role))
    && !(h.sinRoles || []).includes(user.role));

export const herramienta = (key) => HERRAMIENTAS.find(h => h.key === key) || null;

/** Las del rol activo de la sesión. */
export const herramientasDe = (user) => HERRAMIENTAS.filter(h => h.enMenu !== false && permitida(h, user));

/** El id con que una herramienta va al menú de sesión y a las fijadas del dock. */
export const idDeHerramienta = (key) => `tool:${key}`;
