// Los links de la clase, siempre a la vista (ADR-W664): cuál es, si está activo y adónde manda. Mario, 26/12/2026: Dari
// tiene que poder verificar el link en cualquier momento, también después de cargarlo.
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, ExternalLink } from 'lucide-react';
import { IconButton, LinkButton, toast } from '../../../components/standard';
import { LANDING_EVENTO } from '../../../pages/admin/workshop/nuevo/zonas';
import { diaCorto } from './useWorkshopDari';

export const corto = (url) => url.replace(/^https?:\/\//, '').replace(/\/$/, '');

/** El grupo que reciben hoy las landings: {url, estado, mal}. */
function grupoNuevo(t, l) {
    const deEsta = l.taller?.id === t.id;
    if (!t.whatsapp_url) {
        return deEsta && l.link
            ? { url: l.link, mal: true, estado: `Es el de la clase del ${diaCorto(l.heredado_de)}: falta cargar el de esta` }
            : { mal: true, estado: 'Falta cargarlo' };
    }
    if (!deEsta) return { url: t.whatsapp_url, mal: true, estado: l.taller ? `No está activo: las landings mandan a la clase del ${diaCorto(l.taller.fecha)}` : 'No está activo: las landings no muestran ninguna clase' };
    if (l.mismo_link) return { url: t.whatsapp_url, mal: true, estado: 'Es el mismo link que el de antiguos' };
    const propios = (l.conjuntos || []).filter((c) => c.grupo).length;
    return { url: t.whatsapp_url, estado: `Activo: es el que reciben las landings${propios ? `, salvo ${propios} ${propios === 1 ? 'anuncio' : 'anuncios'} con grupo propio` : ''}` };
}

export function linksDe({ taller: t, landings: l, links_agenda: agendas = [] }) {
    const muestra = l.taller ? `Muestra la clase del ${diaCorto(l.taller.fecha)}` : 'No muestra ninguna clase';
    return [
        { nombre: 'Grupo de nuevos', ...grupoNuevo(t, l) },
        { nombre: 'Crear evento', url: LANDING_EVENTO, estado: muestra, mal: l.taller?.id !== t.id },
        { nombre: 'Grupo de antiguos', url: t.whatsapp_url_antiguos, estado: t.whatsapp_url_antiguos ? 'Va en la invitación por WhatsApp' : 'Falta cargarlo', mal: !t.whatsapp_url_antiguos },
        { nombre: 'Meet', url: t.meet_url, estado: t.meet_url ? 'La sala de esta clase' : 'Falta cargarlo', mal: !t.meet_url },
        // El link lleva el código del taller (ADR-W683): la agenda es de esta clase aunque reserven otro día.
        ...agendas.map((a) => ({ nombre: agendas.length > 1 ? `Agenda: ${a.nombre}` : 'Agenda', url: a.url, estado: 'Quien reserve con este link cuenta para esta clase' })),
    ];
}

/** Copiar con la respuesta en el mismo botón: en pantalla completa no depende de que se vea el aviso. */
export function CopiarLink({ nombre, url }) {
    const [copiado, setCopiado] = useState(false);
    const reloj = useRef(null);
    useEffect(() => () => clearTimeout(reloj.current), []);
    const copiar = () => navigator.clipboard.writeText(url).then(() => {
        setCopiado(true);
        clearTimeout(reloj.current);
        reloj.current = setTimeout(() => setCopiado(false), 1800);
    }).catch(() => toast('No se pudo copiar', 'error'));
    return <IconButton size="sm" label={copiado ? 'Copiado' : `Copiar el link: ${nombre}`} icon={copiado ? <Check /> : <Copy />} onClick={copiar} />;
}

export function UrlLink({ url }) {
    return <a className="tb-url" href={url} target="_blank" rel="noopener noreferrer" title={url}>{corto(url)}</a>;
}

export default function LinksActivos({ datos, onCambiar }) {
    return (
        <section className="tb-la" aria-label="Links activos">
            <header><h2>Links activos</h2><LinkButton onClick={onCambiar}>Cambiar</LinkButton></header>
            <ul>
                {linksDe(datos).map(({ nombre, url, estado, mal }) => (
                    <li key={nombre} className={mal ? 'tb-la--mal' : undefined}>
                        {mal ? <AlertTriangle aria-hidden="true" /> : <Check aria-hidden="true" />}
                        <div><p><b>{nombre}</b>{url && <UrlLink url={url} />}</p><small>{estado}</small></div>
                        {url && <CopiarLink nombre={nombre} url={url} />}
                        {url && <IconButton size="sm" label={`Abrir: ${nombre}`} icon={<ExternalLink />} onClick={() => window.open(url, '_blank', 'noopener')} />}
                    </li>
                ))}
            </ul>
        </section>
    );
}
