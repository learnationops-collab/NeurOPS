import {
    BarChart3, Brain, Filter, Inbox, Megaphone, MessageCircle, PhoneCall, UserPlus, Wallet, Wrench,
} from 'lucide-react';
import { IsoThalamus } from '../components/logos/LogosSistemas';

// Áreas (10/10/2026): un ROL gestiona un tipo de acceso a una o más ÁREAS. La dirección comercial, por
// ejemplo, trabaja en Ventas (el dashboard comercial) y en Agendamiento; el closer, en Cierres. En el
// Portal (utils/portal.js) cada rol de la persona es un grupo y sus áreas son las tarjetas.
//
// Finances es un área de admin y de la dirección comercial, pero solo con el permiso «ver finanzas»
// (ver `rolDeFinanzas` en cuentasVinculadas.js). Cortex (Learnito y el Playbook) es de todos los roles.
//
// El admin ya no tiene un área propia (10/10/2026): «Administración» se retiró porque cada cosa ya tiene su
// rol, y lo que era solo suyo pasó a Operaciones. Sus áreas son las de los demás roles que puede abrir; en el
// Portal solo se ofrecen las que ningún otro rol de la cuenta ya ofrece (ver `gruposDelPortal`).

export const AREAS = {
    ventas: { id: 'ventas', label: 'Ventas', ruta: '/admin/comercial', Icono: BarChart3 },
    // Agendamiento se llama Thalamus y va con su isotipo (Mario, 10/12/2026): `logo` lo dibuja entero, sin el cuadrado de color.
    agendamiento: { id: 'agendamiento', label: 'Thalamus', ruta: '/agendas-v2', Icono: IsoThalamus, logo: true },
    cierres: { id: 'cierres', label: 'Cierres', ruta: '/closer/deck?step=calls', Icono: PhoneCall },
    inbox: { id: 'inbox', label: 'Inbox', ruta: '/inbox', Icono: Inbox },
    setting: { id: 'setting', label: 'Setting', ruta: '/setter/deck?step=agendas', Icono: MessageCircle },
    triage: { id: 'triage', label: 'Triage', ruta: '/triage/deck', Icono: Filter },
    operaciones: { id: 'operaciones', label: 'Operaciones', ruta: '/ops/dashboard', Icono: Wrench },
    marketing: { id: 'marketing', label: 'Marketing', ruta: '/marketing', Icono: Megaphone },
    talent: { id: 'talent', label: 'Talent', ruta: '/admin/hiring', Icono: UserPlus },
    finanzas: { id: 'finanzas', label: 'Finances', ruta: '/finanzas', Icono: Wallet },
    cortex: { id: 'cortex', label: 'Cortex', ruta: '/cortex', Icono: Brain },
};

// La primera es la de siempre del rol (ver roleLanding.js).
const AREAS_POR_ROL = {
    admin: ['operaciones', 'ventas', 'agendamiento', 'inbox', 'marketing', 'talent'],
    director_comercial: ['ventas', 'agendamiento', 'inbox'],
    closer: ['cierres'],
    setter: ['setting', 'agendamiento', 'inbox'],
    triage: ['triage', 'inbox'],
    // Marketing (ADR-W453): el operador ve Marketing unificado en el Portal.
    operator: ['operaciones', 'inbox', 'marketing'],
    director_marketing: ['marketing'],
    hiring: ['talent'],
};

export const areasDe = (rol) => (AREAS_POR_ROL[rol] || []).map((id) => AREAS[id]);
