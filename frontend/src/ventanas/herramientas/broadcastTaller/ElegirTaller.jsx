// Abierto desde el menú (ADR-W369, Dari manda el broadcast del lunes): primero, de qué taller. Los de las últimas
// 8 semanas y los próximos (/api/whatsapp/talleres/lista), el de hoy resaltado.
import { useEffect, useState } from 'react';
import { Button, Chip, EmptyState } from '../../../components/standard';
import api from '../../../services/api';
import { ZONA_TALLER } from '../../../pages/admin/workshop/agendaTaller';
import { mensajeDe } from './useBroadcastTaller';

const DIA = new Intl.DateTimeFormat('es', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
const hoyIso = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA_TALLER });

function estadoDe(t) {
    if (t.lanzados) return `${t.lanzados} de ${t.pasos} pasos enviados`;
    if (t.programados) return `${t.programados} de ${t.pasos} pasos programados`;
    return 'Todavía sin broadcast';
}

export default function ElegirTaller({ onElegir }) {
    const [talleres, setTalleres] = useState(null);
    const [error, setError] = useState(null);
    useEffect(() => {
        api.get('/whatsapp/talleres/lista').then((r) => setTalleres(r.data.talleres))
            .catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los talleres')));
    }, []);
    if (error) return <EmptyState title={error} />;
    if (!talleres) return <EmptyState title="Cargando los talleres…" />;
    if (!talleres.length) return <EmptyState title="No hay talleres en las últimas 8 semanas ni próximos" />;
    const hoy = hoyIso();
    return (
        <div className="bt-col">
            <span className="bt-rotulo">¿De qué taller?</span>
            {talleres.map((t) => (
                <div key={t.id} className={`bt-taller${t.fecha === hoy ? ' bt-taller--hoy' : ''}`}>
                    <span className="bt-cab-t">
                        <b>{t.nombre}</b>
                        <small className="bt-s">{DIA.format(new Date(t.fecha))} · {t.contactos || 0} en la audiencia · {estadoDe(t)}</small>
                    </span>
                    <span className="bt-fila">
                        {t.fecha === hoy && <Chip subtle color="var(--brand-secondary, #FF3FA4)">Hoy</Chip>}
                        {t.fecha > hoy && <Chip subtle color="var(--ln-info, #3b7dd8)">Próximo</Chip>}
                        <Button variant={t.fecha === hoy ? 'primary' : 'secondary'} onClick={() => onElegir(t.id)}>Abrir</Button>
                    </span>
                </div>
            ))}
        </div>
    );
}
