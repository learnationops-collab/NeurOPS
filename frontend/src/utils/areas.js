import {
    BarChart3, Brain, Filter, Inbox, Megaphone, MessageCircle, PhoneCall, Presentation, Wallet, Wrench,
} from 'lucide-react';
import { IsoTalent, IsoThalamus } from '../components/logos/LogosSistemas';

// Áreas (10/10/2026): un ROL gestiona un tipo de acceso a una o más ÁREAS. La dirección comercial, por
// ejemplo, trabaja en Comercial (el dashboard comercial) y en Agendamiento; el closer, en Closing. En el
// Portal (utils/portal.js) cada rol de la persona es un grupo y sus áreas son las tarjetas.
//
// Finances es un área de admin y de la dirección comercial, pero solo con el permiso «ver finanzas»
// (ver `rolDeFinanzas` en cuentasVinculadas.js). Cortex (Learnito y el Playbook) es de todos los roles.
//
// El admin ya no tiene un área propia (10/10/2026): «Administración» se retiró porque cada cosa ya tiene su
// rol, y lo que era solo suyo pasó a Operaciones. Sus áreas son las de los demás roles que puede abrir; en el
// Portal solo se ofrecen las que ningún otro rol de la cuenta ya ofrece (ver `gruposDelPortal`).

// `acento` y `gesto`: el color de cada tarjeta del Portal y cómo se mueve su ícono (pages/auth/portal.css).
export const AREAS = {
    ventas: { id: 'ventas', label: 'Comercial', ruta: '/admin/comercial', Icono: BarChart3, acento: '#2fd4c0', gesto: 'crece' },
    // Agendamiento se llama Thalamus y va con su isotipo (Mario, 10/12/2026): `logo` lo dibuja entero, sin el cuadrado de color.
    agendamiento: { id: 'agendamiento', label: 'Thalamus', ruta: '/agendas-v2', Icono: IsoThalamus, logo: true, acento: '#ff3fa4' },
    cierres: { id: 'cierres', label: 'Closing', ruta: '/closer/deck?step=calls', Icono: PhoneCall, acento: '#22c3ee', gesto: 'suena' },
    inbox: { id: 'inbox', label: 'Inbox', ruta: '/inbox', Icono: Inbox, acento: '#4d9dff', gesto: 'cae' },
    setting: { id: 'setting', label: 'Setting', ruta: '/setter/deck?step=agendas', Icono: MessageCircle, acento: '#ff6fa8', gesto: 'salta' },
    triage: { id: 'triage', label: 'Triage', ruta: '/triage/deck', Icono: Filter, acento: '#22c3ee', gesto: 'cae' },
    // El tablero de la clase, en su propia pantalla (Mario, 28/12/2026, ADR-W680): antes era una sección del dock del triage.
    workshop: { id: 'workshop', label: 'Workshop', ruta: '/workshop', Icono: Presentation, acento: '#ffae34', gesto: 'balancea' },
    operaciones: { id: 'operaciones', label: 'Operaciones', ruta: '/ops/dashboard', Icono: Wrench, acento: '#9fb0dc', gesto: 'ajusta' },
    marketing: { id: 'marketing', label: 'Anuncios', ruta: '/marketing', Icono: Megaphone, acento: '#ff8a3d', gesto: 'anuncia' },
    talent: { id: 'talent', label: 'Talent', ruta: '/admin/hiring', Icono: IsoTalent, logo: true, acento: '#d65cff' },
    finanzas: { id: 'finanzas', label: 'Finanzas', ruta: '/finanzas', Icono: Wallet, acento: '#e8d04a', gesto: 'salta' },
    cortex: { id: 'cortex', label: 'Cortex', ruta: '/cortex', Icono: Brain, acento: '#a078ff', gesto: 'late' },
};

// La primera es la de siempre del rol (ver roleLanding.js).
const AREAS_POR_ROL = {
    admin: ['operaciones', 'ventas', 'agendamiento', 'inbox', 'marketing', 'workshop', 'talent'],
    director_comercial: ['ventas', 'agendamiento', 'inbox'],
    closer: ['cierres'],
    setter: ['setting', 'agendamiento', 'inbox'],
    triage: ['triage', 'inbox', 'workshop'],
    // Marketing (ADR-W453): el operador ve Marketing unificado en el Portal.
    operator: ['operaciones', 'inbox', 'marketing', 'workshop'],
    director_marketing: ['marketing'],
    hiring: ['talent'],
};

export const areasDe = (rol) => (AREAS_POR_ROL[rol] || []).map((id) => AREAS[id]);
