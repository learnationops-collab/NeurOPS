// Lo que está mal y hay que resolver (ADR-W650). Si no hay nada, no se muestra nada.
import { AlertTriangle } from 'lucide-react';
import { LinkButton } from '../../../components/standard';
import { landingsMal, queTiene } from './LandingsMeta';
import { bajarExtension, extensionConectada } from './Lateral';
import { useAhora } from './tiempo';
import { diaCorto } from './useWorkshopDari';

const abrirWhatsApp = () => window.open('https://web.whatsapp.com/', '_blank', 'noopener');

/** Qué falta hacer con un grupo desde la extensión (ADR-W653), con la clase de la que se habla. */
function textoGrupo({ rol, motivo, dias }, fecha) {
    const cual = `grupo de ${rol === 'antiguos' ? 'antiguos' : 'nuevos'} de la clase del ${diaCorto(fecha)}`;
    if (motivo === 'sin_vincular') return `El link del ${cual} ya está cargado. Falta que la extensión lo reconozca, para guardar los números de los que entran: abrí el grupo en WhatsApp Web y tocá «Vincular al taller».`;
    if (motivo === 'vieja') return `La lista del ${cual} es de hace ${dias} ${dias === 1 ? 'día' : 'días'}: los que entraron después no tienen su número guardado.`;
    return `Del ${cual} faltan los números: abrilo en WhatsApp Web y tocá «Leer la lista completa».`;
}

/** Lo que hay que resolver: [clave, texto, acción, qué hace]. */
export function avisosDe({ datos, landings, problemas, ahora, onVer, onModal }) {
    const t = datos.taller;
    const landing = datos.landings.taller;
    const avisos = [];
    if (t.inicio_at && Date.parse(t.inicio_at) > ahora && landing?.id !== t.id) {
        avisos.push(['landing', `La landing muestra ${landing ? `la clase del ${landing.fecha.slice(8)}/${landing.fecha.slice(5, 7)}` : 'que no hay clase'}.`, 'Revisar la hora', () => onModal('editar')]);
    }
    if (!t.whatsapp_url) avisos.push(['nuevos', 'Falta el link del grupo de nuevos: es el que reciben las landings.', 'Cargarlo', () => onModal('editar')]);
    if (!t.whatsapp_url_antiguos) avisos.push(['antiguos', 'Falta el link del grupo de antiguos.', 'Cargarlo', () => onModal('editar')]);
    const mal = landingsMal(landings);
    if (mal.length) {
        const [l] = mal;
        avisos.push(['landings-meta', mal.length === 1 ? `La landing ${l.ruta} tiene anuncios activos y ${queTiene(l)}.`
            : `${mal.length} landings con anuncios activos no mandan al grupo de nuevos. La primera, ${l.ruta}, ${queTiene(l)}.`,
        'Abrirla', () => window.open(l.url, '_blank', 'noopener')]);
    }
    if (problemas.length) {
        const [p] = problemas;
        avisos.push(['mensajes', problemas.length === 1 ? `«${p.titulo}» ${p.motivo}.` : `Hay ${problemas.length} mensajes para corregir. El primero, «${p.titulo}», ${p.motivo}.`, 'Corregir', () => onVer(p.id)]);
    }
    if (!extensionConectada(datos.extension)) avisos.push(['extension', 'La extensión no está conectada: no se cuentan los grupos.', 'Bajarla', bajarExtension]);
    else if (datos.extension_ultima && datos.extension.version !== datos.extension_ultima) {
        avisos.push(['extension', `Hay una versión nueva de la extensión (${datos.extension_ultima}): lee todos los números del grupo.`, 'Bajarla', bajarExtension]);
    } else (datos.grupos_revisar || []).forEach((g) => avisos.push([`grupo-${g.rol}`, textoGrupo(g, t.date), 'Abrir WhatsApp', abrirWhatsApp]));
    return avisos;
}

export default function Avisos(props) {
    const ahora = useAhora(60000);
    const avisos = avisosDe({ ...props, ahora });
    if (!avisos.length) return null;
    return (
        <ul className="tb-avisos">
            {avisos.map(([k, texto, accion, hacer]) => (
                <li key={k}><AlertTriangle aria-hidden="true" /><span>{texto}</span><LinkButton onClick={hacer}>{accion}</LinkButton></li>
            ))}
        </ul>
    );
}
