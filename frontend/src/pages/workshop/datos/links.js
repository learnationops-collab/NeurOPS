// Los links de la clase y las landings con anuncios (ADR-W664 y W678): cuál es cada uno, si está activo y qué le pasa.
import { toast } from '../../../components/standard';
import { LANDING_EVENTO } from '../../admin/workshop/nuevo/zonas';
import { diaCorto } from './useWorkshopDari';

export const corto = (url) => (url || '').replace(/^https?:\/\//, '').replace(/\/$/, '');

export const abrir = (url) => window.open(url, '_blank', 'noopener');

export const copiar = (texto, listo = 'Link copiado') => navigator.clipboard?.writeText(texto)
    .then(() => toast(listo, 'success')).catch(() => toast('No se pudo copiar', 'error'));

/** El grupo que reciben hoy las landings. `corto` es lo que entra en la tarjeta de General cuando está mal. */
function grupoNuevo(t, l) {
    const deEsta = l.taller?.id === t.id;
    if (!t.whatsapp_url) {
        return deEsta && l.link ? { url: l.link, mal: true, corto: 'Es el de la clase anterior', estado: `Es el de la clase del ${diaCorto(l.heredado_de)}. Falta cargar el de esta` }
            : { mal: true, estado: 'Falta cargarlo' };
    }
    if (!deEsta) {
        return { url: t.whatsapp_url, mal: true, corto: 'No está activo',
            estado: l.taller ? `No está activo: las landings mandan a la clase del ${diaCorto(l.taller.fecha)}` : 'No está activo: las landings no muestran ninguna clase' };
    }
    if (l.mismo_link) return { url: t.whatsapp_url, mal: true, corto: 'Igual al de antiguos', estado: 'Es el mismo link que el de antiguos' };
    const propios = (l.conjuntos || []).filter((c) => c.grupo).length;
    return { url: t.whatsapp_url, estado: `Lo reciben las landings${propios ? `, salvo ${propios} ${propios === 1 ? 'anuncio' : 'anuncios'} con grupo propio` : ''}` };
}

/** Los cuatro links de la clase y los de agenda: [{nombre, url, estado, corto?, mal?}]. */
export function linksDe({ taller: t, landings: l, links_agenda: agendas = [] }) {
    const uno = (nombre, url, estado) => ({ nombre, url, estado: url ? estado : 'Falta cargarlo', mal: !url });
    const muestra = l.taller?.id === t.id;
    return [
        { nombre: 'Grupo de nuevos', ...grupoNuevo(t, l) },
        uno('Grupo de antiguos', t.whatsapp_url_antiguos, 'Va en la invitación por WhatsApp'),
        { nombre: 'Crear evento', url: LANDING_EVENTO, mal: !muestra, corto: muestra ? '' : 'Muestra otra clase',
            estado: l.taller ? `Muestra la clase del ${diaCorto(l.taller.fecha)}` : 'No muestra ninguna clase' },
        uno('Meet', t.meet_url, 'La sala de esta clase'),
        // El link lleva el código del taller (ADR-W683): la agenda es de esta clase aunque reserven otro día.
        ...agendas.map((a) => ({ nombre: agendas.length > 1 ? `Agenda ${a.nombre}` : 'Agenda', url: a.url, estado: 'Quien reserve acá cuenta para esta clase' })),
    ];
}

const QUE_TIENE = {
    fijo: 'Tiene un link fijo, que no cambia desde Work', sin_boton: 'No tiene botón al grupo',
    caida: 'No abre', ajena: 'No es nuestra: no se puede revisar',
};

export const landingMal = (l) => l.estado !== 'ok' || !l.link;
export const landingsMal = (datos) => (datos?.landings || []).filter(landingMal);

/** Adónde manda la landing, o qué le pasa. */
export function destinoDe(l) {
    if (landingMal(l)) return `${QUE_TIENE[l.estado] || 'Sin grupo cargado'}${l.link ? `: ${corto(l.link)}` : ''}`;
    return `${corto(l.link)}${l.grupos_propios > 0 ? `, salvo ${l.grupos_propios} ${l.grupos_propios === 1 ? 'conjunto' : 'conjuntos'} con grupo propio` : ''}`;
}
