// Lo que está mal y hay que resolver (ADR-W650): [{id, Icono, titulo, detalle, boton, hacer}]. Si no hay nada, vacío.
import { AlertTriangle, Download, LayoutTemplate, Link, Users } from 'lucide-react';
import { bajarExtension, extensionConectada } from './extension';
import { abrir, destinoDe, landingsMal } from './links';
import { diaCorto } from './useWorkshopDari';

const abrirWhatsApp = () => abrir('https://web.whatsapp.com/');

/** Qué falta hacer con un grupo desde la extensión (ADR-W653). */
function delGrupo({ rol, motivo, dias }) {
    const cual = rol === 'antiguos' ? 'antiguos' : 'nuevos';
    if (motivo === 'sin_vincular') return { titulo: `Vinculá el grupo de ${cual}`, detalle: 'Abrilo en WhatsApp Web y tocá «Vincular al taller»' };
    if (motivo === 'vieja') return { titulo: `La lista de ${cual} tiene ${dias} ${dias === 1 ? 'día' : 'días'}`, detalle: 'Los que entraron después no tienen su número guardado' };
    return { titulo: `Faltan los números del grupo de ${cual}`, detalle: 'Abrilo en WhatsApp Web y tocá «Leer la lista completa»' };
}

export function avisosDe({ datos, landings, mensajes, ahora, verMensaje, abrirCajon }) {
    const { taller: t, extension: ext, extension_ultima: ultima } = datos;
    const muestra = datos.landings.taller;
    const avisos = [];
    const editar = () => abrirCajon('clase');
    if (!t.inicio_at) avisos.push({ id: 'hora', Icono: AlertTriangle, titulo: 'La clase no tiene hora', detalle: 'Sin hora no salen los mensajes', boton: 'Cargar', hacer: editar });
    else if (Date.parse(t.inicio_at) > ahora && muestra?.id !== t.id) {
        avisos.push({ id: 'landing', Icono: LayoutTemplate, titulo: 'Las landings no muestran esta clase', detalle: muestra ? `Muestran la del ${diaCorto(muestra.fecha)}` : 'No muestran ninguna', boton: 'Revisar', hacer: editar });
    }
    const falta = [[t.whatsapp_url, 'grupo de nuevos'], [t.whatsapp_url_antiguos, 'grupo de antiguos'], [t.meet_url, 'Meet']].filter(([url]) => !url).map(([, n]) => n);
    if (falta.length) avisos.push({ id: 'links', Icono: Link, titulo: `Falta ${falta.length === 1 ? 'un link' : `${falta.length} links`}`, detalle: falta.join(', ').replace(/^g/, 'G'), boton: 'Cargar', hacer: editar });
    landingsMal(landings).forEach((l) => avisos.push({ id: `l${l.url}`, Icono: LayoutTemplate, titulo: l.ruta, detalle: destinoDe(l), boton: 'Abrir', hacer: () => abrir(l.url) }));
    mensajes.filter((m) => m.motivo && !m.pasado).forEach((m) => avisos.push({ id: `m${m.id}`, Icono: AlertTriangle, titulo: m.titulo, detalle: m.motivo, boton: 'Revisar', hacer: () => verMensaje(m.id) }));
    if (!extensionConectada(ext)) avisos.push({ id: 'ext', Icono: Download, titulo: 'La extensión no está conectada', detalle: 'Sin ella no se cuentan los grupos', boton: 'Bajar', hacer: bajarExtension });
    else if (ultima && ext.version !== ultima) avisos.push({ id: 'ext', Icono: Download, titulo: `Extensión ${ultima}`, detalle: 'Hay una versión nueva', boton: 'Bajar', hacer: bajarExtension });
    else (datos.grupos_revisar || []).forEach((g) => avisos.push({ id: `g${g.rol}`, Icono: Users, ...delGrupo(g), boton: 'Abrir', hacer: abrirWhatsApp }));
    return avisos;
}
