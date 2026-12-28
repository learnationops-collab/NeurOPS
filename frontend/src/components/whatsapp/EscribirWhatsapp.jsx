// Modal «Escribirle por WhatsApp» (ADR-W333, mockup docs/mockups/numero-dari): elegir una plantilla aprobada del
// número propio, verla completa con los datos de la llamada y mandarla. La conversación queda en el Inbox.
// Con la ventana de 24 h abierta (el lead escribió hace menos de un día), arriba se le escribe texto libre, sin plantilla.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, Send } from 'lucide-react';
import { Button, EmptyState, Modal, ModalHeader, Skeleton, SkeletonBlock, TextArea, toast } from '../standard';
import api from '../../services/api';
import { parseUtcIso } from '../../utils/datetime';
import './escribirWhatsapp.css';

const DATO = { nombre: 'Nombre', dia: 'Día', hora: 'Hora', closer: 'Closer', link: 'Link de la llamada' };
const telefono = (t) => (t ? `+${t}` : '');
const hora = (iso) => parseUtcIso(iso).toLocaleString('es', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

function Opcion({ p, elegida, onElegir }) {
    return (
        <button type="button" className="ew-op" aria-pressed={elegida} onClick={onElegir}>
            <span className="ew-op__cab"><code>{p.nombre}</code>{p.faltan.length > 0 && <span className="ew-op__falta">Faltan datos</span>}</span>
            <span className="ew-op__txt">{p.vista}</span>
        </button>
    );
}

function Vista({ p, quien }) {
    return (
        <div className="ew-prev">
            <div className="ew-prev__quien"><MessageCircle size={14} aria-hidden="true" />{quien}</div>
            <div className="ew-prev__burbuja">{p.vista}</div>
            {p.botones.map((b) => <div key={b} className="ew-prev__boton">{b}</div>)}
        </div>
    );
}

export default function EscribirWhatsapp({ linea, agendaId, nombre, onClose, onEnviado }) {
    const navigate = useNavigate();
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [elegida, setElegida] = useState(null);
    const [mandando, setMandando] = useState(false);
    const [texto, setTexto] = useState('');

    useEffect(() => {
        let vivo = true;
        api.get('/whatsapp/linea/plantillas', { params: { agenda: agendaId } })
            .then((r) => {
                if (!vivo) return;
                setDatos(r.data);
                const primera = r.data.plantillas.find((p) => !p.faltan.length) || r.data.plantillas[0];
                setElegida(primera ? `${primera.nombre}|${primera.idioma}` : null);
            })
            .catch((e) => vivo && setError(e.response?.data?.message || 'No se pudieron traer las plantillas'));
        return () => { vivo = false; };
    }, [agendaId]);

    const plantilla = datos?.plantillas.find((p) => `${p.nombre}|${p.idioma}` === elegida);
    const libre = Boolean(datos?.ventana_hasta && texto.trim());

    const mandar = async () => {
        setMandando(true);
        try {
            const r = await api.post('/whatsapp/linea/escribir', libre
                ? { agenda: agendaId, texto }
                : { agenda: agendaId, nombre: plantilla.nombre, idioma: plantilla.idioma });
            toast(`Le escribiste a ${nombre || 'el lead'} por WhatsApp`, 'success',
                { label: 'Ver en el Inbox', onClick: () => navigate(`/inbox?c=${r.data.contacto_id}`) });
            onEnviado?.(r.data);
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo mandar', 'error');
            setMandando(false);
        }
    };

    const cuerpo = () => {
        if (error) return <EmptyState title="No se pudo abrir">{error}</EmptyState>;
        if (!datos) {
            return (
                <Skeleton label="Trayendo las plantillas…" className="ew-dos">
                    <SkeletonBlock height={220} /><SkeletonBlock height={220} step={1} />
                </Skeleton>
            );
        }
        const escribir = datos.ventana_hasta && (
            <div className="ew-col">
                <span className="ew-rotulo">Escribirle sin plantilla · ventana abierta hasta {hora(datos.ventana_hasta)}</span>
                <TextArea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4096}
                    placeholder="Te escribió hace menos de 24 h: podés seguir la conversación con tu mensaje" aria-label="Mensaje" />
            </div>
        );
        if (!datos.plantillas.length) {
            return escribir || <EmptyState title="No hay plantillas para mandar">Este número no tiene plantillas aprobadas que Work sepa completar.</EmptyState>;
        }
        return (
            <>
            {escribir}
            {!libre && (
            <div className="ew-dos">
                <div className="ew-col">
                    <span className="ew-rotulo">Plantillas aprobadas</span>
                    <div className="ew-lista">
                        {datos.plantillas.map((p) => {
                            const clave = `${p.nombre}|${p.idioma}`;
                            return <Opcion key={clave} p={p} elegida={clave === elegida} onElegir={() => setElegida(clave)} />;
                        })}
                    </div>
                    {plantilla && plantilla.variables.length > 0 && (
                        <>
                            <span className="ew-rotulo">Se completa solo</span>
                            <dl className="ew-vars">
                                {[...new Set(plantilla.variables)].map((k) => (
                                    <div key={k}><dt>{DATO[k] || k}</dt><dd className={datos.valores[k] ? '' : 'ew-vacio'}>{datos.valores[k] || 'Sin dato'}</dd></div>
                                ))}
                            </dl>
                        </>
                    )}
                </div>
                <div className="ew-col">
                    <span className="ew-rotulo">Así le llega</span>
                    {plantilla && <Vista p={plantilla} quien={nombre || 'Lead'} />}
                </div>
            </div>
            )}
            </>
        );
    };

    return (
        <Modal onClose={onClose} className="ew-modal" labelledBy="ew-titulo">
            <ModalHeader titleId="ew-titulo" icon={<MessageCircle size={20} />} onClose={onClose}
                title={`Escribirle a ${nombre || 'el lead'}`}
                subtitle={`Sale desde el número de ${linea.nombre} (${telefono(linea.telefono)}) y la conversación queda en tu Inbox`} />
            {cuerpo()}
            <div className="ew-pie">
                <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button variant="primary" icon={<Send size={14} />} onClick={mandar}
                    disabled={mandando || (!libre && (!plantilla || plantilla.faltan.length > 0))}>
                    {mandando ? 'Mandando…' : 'Mandar'}
                </Button>
            </div>
        </Modal>
    );
}
