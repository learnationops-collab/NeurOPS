// Lo que está mal y hay que resolver (ADR-W650). Si no hay nada, no se muestra nada.
import { AlertTriangle } from 'lucide-react';
import { LinkButton } from '../../../components/standard';
import { bajarExtension, extensionConectada } from './Lateral';
import { useAhora } from './tiempo';

export default function Avisos({ datos, problemas, onVer, onModal }) {
    const ahora = useAhora(60000);
    const t = datos.taller;
    const landing = datos.landings.taller;
    const avisos = [];
    if (t.inicio_at && Date.parse(t.inicio_at) > ahora && landing?.id !== t.id) {
        avisos.push(['landing', `La landing muestra ${landing ? `la clase del ${landing.fecha.slice(8)}/${landing.fecha.slice(5, 7)}` : 'que no hay clase'}.`, 'Revisar la hora', () => onModal('editar')]);
    }
    if (!t.whatsapp_url) avisos.push(['nuevos', 'Falta el link del grupo de nuevos: es el que reciben las landings.', 'Cargarlo', () => onModal('editar')]);
    if (!t.whatsapp_url_antiguos) avisos.push(['antiguos', 'Falta el link del grupo de antiguos.', 'Cargarlo', () => onModal('editar')]);
    if (problemas.length) {
        const [p] = problemas;
        avisos.push(['mensajes', problemas.length === 1 ? `«${p.titulo}» ${p.motivo}.` : `Hay ${problemas.length} mensajes para corregir. El primero, «${p.titulo}», ${p.motivo}.`, 'Corregir', () => onVer(p.id)]);
    }
    if (!extensionConectada(datos.extension)) avisos.push(['extension', 'La extensión no está conectada: no se cuentan los grupos.', 'Bajarla', bajarExtension]);
    if (!avisos.length) return null;
    return (
        <ul className="tb-avisos">
            {avisos.map(([k, texto, accion, hacer]) => (
                <li key={k}><AlertTriangle aria-hidden="true" /><span>{texto}</span><LinkButton onClick={hacer}>{accion}</LinkButton></li>
            ))}
        </ul>
    );
}
