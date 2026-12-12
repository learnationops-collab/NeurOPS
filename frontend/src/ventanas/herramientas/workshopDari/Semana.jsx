// «La semana»: del lunes al día del taller, lo que sale cada día. La campaña (sola), los mensajes del grupo (los manda
// Dari) y los recordatorios privados (solos). «Editar mensajes» abre el calendario del grupo.
import { useState } from 'react';
import { CalendarDays, Pencil } from 'lucide-react';
import { Button, Modal, ModalHeader } from '../../../components/standard';
import EditarMensajes from './EditarMensajes';
import { diaDe, hoyArg, sumarDias } from './useMensajes';
import { diaCorto, horaEn, ZONA_TALLER } from './useWorkshopDari';

const TIPOS = [
    ['campana', 'Campaña'], ['grupo', 'Grupo'], ['privado', 'Privados'], ['taller', 'Taller'],
];

function eventosDel(dia, datos, mensajes) {
    const t = datos.taller;
    const salida = [];
    const tanda = datos.campana.de_este ? datos.campana.calendario.find((d) => d.dia === dia && d.tipo === 'tanda') : null;
    if (tanda && (tanda.salio != null || tanda.plan)) {
        salida.push({ tipo: 'campana', hora: '9:00', texto: tanda.salio != null ? `${tanda.salio} invitaciones` : `${tanda.plan} invitaciones` });
    }
    if (mensajes.datos) {
        mensajes.datos.mensajes.filter((m) => sumarDias(t.date, m.dias) === dia)
            .forEach((m) => salida.push({ tipo: 'grupo', hora: m.hora, texto: m.titulo, hecho: !!m.enviado_at }));
        mensajes.datos.broadcast.pasos.filter((p) => diaDe(p.momento) === dia)
            .forEach((p) => salida.push({ tipo: 'privado', hora: horaEn(p.momento, ZONA_TALLER), texto: p.nombre, hecho: p.estado === 'lanzado' }));
    }
    if (dia === t.date && t.inicio_at) salida.push({ tipo: 'taller', hora: horaEn(t.inicio_at, ZONA_TALLER), texto: 'Taller · conteos del vivo' });
    return salida.sort((a, b) => a.hora.padStart(5, '0').localeCompare(b.hora.padStart(5, '0')));
}

export default function Semana({ datos, mensajes }) {
    const [editando, setEditando] = useState(false);
    const t = datos.taller;
    const hoy = hoyArg();
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(t.date, i - 6))
        .filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() !== 0);
    return (
        <section className="ws-card">
            <div className="ws-card-cab">
                <div><p className="ws-lbl">Lunes al taller</p><h2>La semana</h2></div>
                <span className="ws-sp" />
                <span className="ws-ley">{TIPOS.map(([k, n]) => <span key={k}><i className={`ws-c--${k}`} />{n}</span>)}</span>
                <Button variant="ghost" icon={<Pencil />} disabled={!mensajes.datos} onClick={() => setEditando(true)}>Editar mensajes</Button>
            </div>
            <div className="ws-semana">
                {dias.map((d) => (
                    <div key={d} className={`ws-dia${d === hoy ? ' hoy' : ''}${d === t.date ? ' taller' : ''}`}>
                        <span>{diaCorto(d)}{d === hoy ? ' · hoy' : ''}</span>
                        {eventosDel(d, datos, mensajes).map((e, i) => (
                            <div key={i} className={`ws-ev ws-c--${e.tipo}${e.hecho ? ' hecho' : ''}`}><b>{e.hora}</b><span>{e.texto}</span></div>
                        ))}
                    </div>
                ))}
            </div>
            {editando && (
                <Modal onClose={() => setEditando(false)} labelledBy="ws-editar-t" className="ws-modal ws-modal--ancho">
                    <ModalHeader icon={<CalendarDays aria-hidden="true" />} title="Mensajes al grupo" titleId="ws-editar-t"
                        subtitle="Cuándo sale cada uno, a qué grupo y el texto" onClose={() => setEditando(false)} />
                    <EditarMensajes mensajes={mensajes.datos.mensajes} guardar={mensajes.guardar} estandar={mensajes.estandar}
                        onListo={() => setEditando(false)} />
                </Modal>
            )}
        </section>
    );
}
