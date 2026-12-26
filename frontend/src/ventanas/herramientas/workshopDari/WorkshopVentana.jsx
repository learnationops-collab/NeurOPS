// «Workshop de la semana» (súper plan de workshops, Fase 1; mockup docs/mockups/workshop-semana/): la herramienta de
// Dari es una sola pantalla, el taller de esta semana. Título y botones en una fila: Siguiente (con un punto: amarillo
// si le falta el grupo), Historial, editar este taller y la ayuda. Abajo, «Hoy te toca» a la izquierda y, a la
// derecha, la extensión, su semana y los números (ADR-W595, mockup v2 variante A). Lo que sale solo no se muestra.
import { useState } from 'react';
import { CalendarDays, HelpCircle, History, Pencil } from 'lucide-react';
import { Button, Chip, EmptyState, IconButton } from '../../../components/standard';
import HoraTaller from './HoraTaller';
import Hoy from './Hoy';
import { ExtensionCard, extensionConectada, Numeros, TuSemana } from './Lateral';
import { ModalAyuda, ModalEditar, ModalHistorial, ModalSiguiente } from './Modales';
import { useMensajes } from './useMensajes';
import { fechaLarga, useWorkshopDari, ZONA_TALLER } from './useWorkshopDari';
import '../../../pages/comercial/comercial.css';
import './workshopDari.css';

function faltan(fecha) {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA_TALLER });
    const dias = Math.round((Date.parse(fecha) - Date.parse(hoy)) / 86400000);
    if (dias === 0) return 'Es hoy';
    if (dias === 1) return 'Es mañana';
    return dias > 0 ? `Faltan ${dias} días` : `Fue hace ${-dias} días`;
}

function Pantalla({ estado }) {
    const { datos } = estado;
    const t = datos.taller;
    const mensajes = useMensajes(t.id);
    const [modal, setModal] = useState(null);
    const cerrar = () => { setModal(null); estado.recargar(); };
    const sig = datos.siguiente;
    return (
        <div className="ws">
            <header className="ws-cab">
                <div>
                    <p className="ws-lbl">Workshop de la semana</p>
                    <h1>{t.inicio_at ? fechaLarga(t.inicio_at) : t.date}</h1>
                    <HoraTaller inicio={t.inicio_at} />
                    <span className="ws-chips">
                        <Chip subtle color="var(--brand-secondary, #FF3FA4)">{faltan(t.date)}</Chip>
                        {!extensionConectada(datos.extension) && <Chip subtle color="var(--ln-warning, #c98a14)">Extensión sin conectar</Chip>}
                    </span>
                </div>
                <span className="ws-sp" />
                <Button icon={<CalendarDays />} onClick={() => setModal('siguiente')}>
                    Siguiente <span className="ws-punto" style={{ '--c': sig?.listo ? 'var(--ln-success, #1f9d6b)' : 'var(--ln-warning, #c98a14)' }} />
                </Button>
                <Button icon={<History />} onClick={() => setModal('historial')}>Historial</Button>
                <IconButton label="Editar este taller" icon={<Pencil />} onClick={() => setModal('editar')} />
                <IconButton label="Cómo funciona" icon={<HelpCircle />} onClick={() => setModal('ayuda')} />
            </header>
            <div className="ws-grilla">
                <Hoy estado={estado} mensajes={mensajes} />
                <div className="ws-lado">
                    <ExtensionCard ext={datos.extension} />
                    <TuSemana datos={datos} mensajes={mensajes} />
                    <Numeros datos={datos} />
                </div>
            </div>
            {modal === 'siguiente' && <ModalSiguiente estado={estado} onClose={cerrar} />}
            {modal === 'editar' && <ModalEditar estado={estado} onClose={cerrar} />}
            {modal === 'historial' && <ModalHistorial estado={estado} onClose={() => setModal(null)} />}
            {modal === 'ayuda' && <ModalAyuda onClose={() => setModal(null)} />}
        </div>
    );
}

export default function WorkshopVentana() {
    const estado = useWorkshopDari();
    const { datos, error } = estado;
    if (error && !datos) return <EmptyState title={error} />;
    if (!datos) return <EmptyState title="Cargando el taller…" />;
    if (!datos.taller) return <EmptyState title="Todavía no hay talleres cargados" />;
    return <Pantalla key={datos.taller.id} estado={estado} />;
}
