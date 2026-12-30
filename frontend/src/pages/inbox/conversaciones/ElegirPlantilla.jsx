// La parte «Plantilla» de programar un mensaje (ADR-W712): cuál y para qué día y hora. Con la llamada abierta (Confirmar)
// son las de esa llamada, ya completas; en el resto de los chats, las de seguimiento con el nombre del lead.
import { useEffect, useState } from 'react';
import { EmptyState, Input, toast } from '../../../components/standard';
import api from '../../../services/api';
import { inboxApi } from '../api';

const p2 = (n) => String(n).padStart(2, '0');
// El formato de <input type="datetime-local">, en la hora de quien programa.
export const paraInput = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
export function mananaALas10() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(10, 0, 0, 0);
    return paraInput(d);
}

const pedir = (contacto, agendaId) => (agendaId
    ? api.get('/whatsapp/linea/plantillas', { params: { agenda: agendaId } }).then((r) => r.data.plantillas.filter((p) => !p.faltan.length))
    : inboxApi.plantillasWhatsapp(contacto.id).then((l) => l.map((p) => (
        { ...p, vista: p.texto.replaceAll('{{1}}', (contacto.nombre || '').trim().split(' ')[0] || 'Hola') }))));

export default function ElegirPlantilla({ contacto, agendaId, elegida, onElegir, en, onEn }) {
    const [plantillas, setPlantillas] = useState(null);
    useEffect(() => {
        let vivo = true;
        pedir(contacto, agendaId).then((l) => { if (vivo) setPlantillas(l); }).catch((e) => {
            if (!vivo) return;
            toast(e.response?.data?.message || 'No se pudieron leer las plantillas', 'error');
            setPlantillas([]);
        });
        return () => { vivo = false; };
    }, [contacto.id, agendaId]); // eslint-disable-line react-hooks/exhaustive-deps
    const es = (p) => elegida?.nombre === p.nombre && elegida?.idioma === p.idioma;
    return (
        <>
            {plantillas === null ? <EmptyState>Cargando…</EmptyState> : !plantillas.length ? <EmptyState>No hay plantillas aprobadas para este chat.</EmptyState> : (
                <ul className="cv-audio-lista">
                    {plantillas.map((p) => (
                        <li key={`${p.nombre}:${p.idioma}`} className={es(p) ? 'cv-audio--elegido' : ''}>
                            <button type="button" className="cv-audio-info" aria-pressed={es(p)} onClick={() => onElegir(p)}>
                                <span className="cv-plantilla-texto">{p.vista}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <label className="cv-prog-cuando">
                <span>Sale el (tu hora)</span>
                <Input type="datetime-local" value={en} min={paraInput(new Date())} onChange={(e) => onEn(e.target.value)} aria-label="Día y hora" />
            </label>
        </>
    );
}
