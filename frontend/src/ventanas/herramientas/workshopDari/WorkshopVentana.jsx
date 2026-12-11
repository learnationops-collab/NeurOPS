// El espacio de Workshop de Dari (ADR-W460, Estrategia del 07/12/2026): Taller (fecha, hora, Meet, los dos grupos,
// las landings y las agendas en tiempo real), En vivo (los conteos que solo se ven en la clase), Mensajes (el
// calendario del grupo y el broadcast) y Analizar (costo por lead real, por agenda, por venta y ROAS).
// New Workshop (ADR-W472) es la vista de Marketing › Workshop: crear y programar los talleres que leen las landings.
// Broadcasts (ADR-W526), también de Marketing › Workshop: leer lo que se mandó a cada taller.
import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Chip, EmptyState, IconButton, Segmented, Select } from '../../../components/standard';
import PestanaTaller from './PestanaTaller';
import PestanaVivo from './PestanaVivo';
import PestanaMensajes from './PestanaMensajes';
import PestanaAnalizar from './PestanaAnalizar';
import NuevoWorkshop from '../../../pages/admin/workshop/nuevo/NuevoWorkshop';
import BroadcastsWorkshop from '../../../pages/admin/workshop/broadcasts/BroadcastsWorkshop';
import '../../../pages/comercial/comercial.css';
import '../../../pages/admin/marketing/anuncios/anuncios.css';
import { diaCorto, fechaLarga, horaEn, useWorkshopDari, ZONA_TALLER } from './useWorkshopDari';
import './workshopDari.css';

const PESTANAS = [
    { value: 'taller', label: 'Taller' },
    { value: 'vivo', label: 'En vivo' },
    { value: 'mensajes', label: 'Mensajes' },
    { value: 'analizar', label: 'Analizar' },
    { value: 'nuevo', label: 'New Workshop' },
    { value: 'broadcasts', label: 'Broadcasts' },
];

function faltan(fecha) {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA_TALLER });
    const dias = Math.round((Date.parse(fecha) - Date.parse(hoy)) / 86400000);
    if (dias === 0) return 'Es hoy';
    if (dias === 1) return 'Es mañana';
    return dias > 0 ? `Faltan ${dias} días` : `Fue hace ${-dias} días`;
}

export default function WorkshopVentana() {
    const estado = useWorkshopDari();
    const [pestana, setPestana] = useState('taller');
    const { datos, error } = estado;
    if (error && !datos) return <EmptyState title={error} />;
    if (!datos) return <EmptyState title="Cargando el taller…" />;
    if (!datos.taller) return <EmptyState title="Todavía no hay talleres cargados" />;
    const t = datos.taller;
    const opciones = datos.talleres.map((x) => ({ value: x.id, label: diaCorto(x.date) }));
    return (
        <div className="wd">
            <div className="wd-cab">
                <span className="wd-cab-t">
                    <b>Workshop · {t.inicio_at ? `${fechaLarga(t.inicio_at)}, ${horaEn(t.inicio_at, ZONA_TALLER)} (ARG)` : diaCorto(t.date)}</b>
                    <small className="wd-s">{faltan(t.date)} · {t.whatsapp_leads || 0} en el grupo nuevo · {t.agendas_exitosas || 0} agendas</small>
                </span>
                <span className="wd-fila">
                    {datos.siguiente && <Chip subtle color="var(--ln-success, #1f9d6b)">Próximo taller creado ({diaCorto(datos.siguiente.fecha)})</Chip>}
                    <Select size="sm" label="Taller" value={t.id} options={opciones} onChange={(v) => estado.elegir(Number(v))} />
                    <IconButton size="sm" label="Volver a cargar" icon={<RefreshCw />} onClick={estado.recargar} />
                </span>
            </div>
            <Segmented size="sm" label="Sección" value={pestana} onChange={setPestana} options={PESTANAS} />
            {pestana === 'taller' && <PestanaTaller key={t.id} estado={estado} />}
            {pestana === 'vivo' && <PestanaVivo key={t.id} estado={estado} />}
            {pestana === 'mensajes' && <PestanaMensajes key={t.id} taller={t} />}
            {pestana === 'analizar' && <PestanaAnalizar talleres={datos.talleres} actual={t} />}
            {/* Sus estilos son los del dashboard: va en su `.dc-shell`. */}
            {pestana === 'nuevo' && <div className="dc-shell dc-shell--embebido wd-nuevo"><NuevoWorkshop onCambio={estado.recargar} /></div>}
            {pestana === 'broadcasts' && <div className="dc-shell dc-shell--embebido wd-nuevo"><BroadcastsWorkshop /></div>}
        </div>
    );
}
