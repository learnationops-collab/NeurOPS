// Pasadas 24 h del último mensaje del lead, WhatsApp solo deja escribirle con una plantilla aprobada (ADR-W295).
// «Mandar plantilla» abre las que se pueden mandar desde el chat; {{1}} sale con su primer nombre. Lo que sale
// lleva la casilla Seguimiento del chat, como cualquier mensaje. `onAbrir`: en Confirmaciones abre las de la llamada
// (día, hora y closer completos) en lugar de las de seguimiento.
import { useEffect, useState } from 'react';
import { FileText, Send } from 'lucide-react';
import { Button, EmptyState, Modal, ModalHeader, toast } from '../../../components/standard';
import { inboxApi } from '../api';

const primerNombre = (nombre) => (nombre || '').trim().split(' ')[0] || 'Hola';

function Elegir({ contacto, onCerrar, onMandar }) {
    const [plantillas, setPlantillas] = useState(null);
    const [elegida, setElegida] = useState(null);
    const [mandando, setMandando] = useState(false);
    useEffect(() => {
        inboxApi.plantillasWhatsapp(contacto.id).then(setPlantillas).catch((e) => {
            toast(e.response?.data?.message || 'No se pudieron leer las plantillas', 'error');
            setPlantillas([]);
        });
    }, [contacto.id]);
    const clave = (p) => `${p.nombre}:${p.idioma}`;
    const mandar = async () => {
        setMandando(true);
        const ok = await onMandar(plantillas.find((p) => clave(p) === elegida));
        setMandando(false);
        if (ok) onCerrar();
    };
    return (
        <Modal onClose={onCerrar} className="cv-audios" labelledBy="cv-plantillas-t">
            <ModalHeader icon={<FileText size={18} />} title="Mandar plantilla" titleId="cv-plantillas-t"
                subtitle="Pasaron 24 h: WhatsApp solo deja escribirle con una aprobada" onClose={onCerrar} />
            {plantillas === null ? <EmptyState>Cargando…</EmptyState> : !plantillas.length ? (
                <EmptyState>No hay plantillas aprobadas para mandar desde el chat.</EmptyState>
            ) : (
                <ul className="cv-audio-lista">
                    {plantillas.map((p) => (
                        <li key={clave(p)} className={elegida === clave(p) ? 'cv-audio--elegido' : ''}>
                            <button type="button" className="cv-audio-info" aria-pressed={elegida === clave(p)} onClick={() => setElegida(clave(p))}>
                                <b>{p.nombre}</b>
                                <span className="cv-plantilla-texto">{p.texto.replaceAll('{{1}}', primerNombre(contacto.nombre))}</span>
                                {p.botones.length > 0 && <span>{p.botones.map((b) => `[${b}]`).join('  ')}</span>}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="cv-modal-pie">
                <span className="t-cap mut cv-bloqueado">Cuando responda, se vuelve a abrir el chat por 24 h.</span>
                <Button onClick={onCerrar}>Cerrar</Button>
                <Button variant="primary" icon={<Send />} disabled={!elegida || mandando} onClick={mandar}>Mandar</Button>
            </div>
        </Modal>
    );
}

export default function PorPlantilla({ contacto, onMandar, onAbrir = null }) {
    const [abierto, setAbierto] = useState(false);
    return (
        <>
            <Button size="xs" variant="primary" icon={<FileText />} onClick={onAbrir || (() => setAbierto(true))}
                data-tip={onAbrir ? 'Confirmar por plantilla|Con el día, la hora y el closer de la llamada' : 'Seguimiento por plantilla|Una plantilla aprobada, con su nombre'}>
                Mandar plantilla
            </Button>
            {abierto && <Elegir contacto={contacto} onCerrar={() => setAbierto(false)} onMandar={onMandar} />}
        </>
    );
}
