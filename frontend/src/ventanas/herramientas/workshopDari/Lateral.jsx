// La columna derecha de «Workshop de la semana» (ADR-W595, mockup docs/mockups/workshop-semana/v2.html, variante A):
// si la extensión está conectada, la semana de Dari (solo lo que hace ella) y los números que mide. Lo que sale solo
// (campaña, recordatorios, landings, anuncios) no se muestra: no es de ella.
import { useState } from 'react';
import { CalendarDays, Pencil, Puzzle, Users } from 'lucide-react';
import { Button, Modal, ModalHeader, toast } from '../../../components/standard';
import api from '../../../services/api';
import EditarMensajes from './EditarMensajes';
import { hoyTaller, sumarDias } from './useMensajes';
import { diaCorto } from './useWorkshopDari';

// La extensión habla con Work cada vez que se abre WhatsApp Web o el Meet; dos días sin hablar es «sin conectar».
const CONECTADA_HORAS = 48;

// El zip se pide con el token de la sesión (Work no usa cookie): un link directo a /api/ext/descargar da 401.
export function bajarExtension() {
    return api.get('/ext/descargar', { responseType: 'blob' }).then((r) => {
        const url = URL.createObjectURL(r.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'work-extension.zip';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }).catch(() => toast('No se pudo bajar la extensión', 'error'));
}

export function extensionConectada(ext) {
    return !!ext?.visto && Date.now() - Date.parse(ext.visto) < CONECTADA_HORAS * 3600000;
}

function hace(iso) {
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    if (min < 60) return min <= 1 ? 'recién' : `hace ${min} min`;
    const h = Math.round(min / 60);
    return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} días`;
}

export function ExtensionCard({ ext }) {
    const ok = extensionConectada(ext);
    return (
        <section className={`ws-card ws-ext${ok ? '' : ' ws-ext--falta'}`}>
            <span className="ws-ic" style={{ '--c': ok ? 'var(--ws-ok)' : 'var(--ws-warn)' }}><Puzzle /></span>
            <span className="ws-tx">
                <b>{ok ? 'Extensión conectada' : 'La extensión no está conectada'}</b>
                <small>{ok
                    ? `Habló con Work ${hace(ext.visto)}${ext.version ? ` · versión ${ext.version}` : ''}.`
                    : 'Sin ella no se cuentan el grupo ni el vivo, y la lista de invitados no crece.'}</small>
            </span>
            {!ok && <Button variant="primary" onClick={bajarExtension}>Bajar</Button>}
        </section>
    );
}

export function TuSemana({ datos, mensajes }) {
    const [editando, setEditando] = useState(false);
    const t = datos.taller;
    const hoy = hoyTaller();
    const lista = mensajes.datos?.mensajes || [];
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(t.date, i - 6))
        .filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() !== 0);
    return (
        <section className="ws-card">
            <div className="ws-card-cab">
                <span className="ws-ic" style={{ '--c': 'var(--ws-mg)' }}><CalendarDays /></span>
                <div><p className="ws-lbl">Lunes al taller</p><h2>Tu semana</h2></div>
                <span className="ws-sp" />
                <Button variant="ghost" icon={<Pencil />} disabled={!mensajes.datos} onClick={() => setEditando(true)}>Editar mensajes</Button>
            </div>
            <div className="ws-dias">
                {dias.map((d) => {
                    const delDia = lista.filter((m) => sumarDias(t.date, m.dias) === d);
                    const esTaller = d === t.date;
                    const n = delDia.length + (esTaller ? 1 : 0);
                    return (
                        <div key={d} className={`ws-d${d === hoy ? ' hoy' : ''}${esTaller ? ' taller' : ''}`}>
                            <span className="ws-d-n">{diaCorto(d)}{esTaller ? ' · vivo' : ''}</span>
                            <span className="ws-d-q">{n ? `${n} ${n === 1 ? 'tarea' : 'tareas'}` : 'nada a mano'}</span>
                            <span className="ws-pts">
                                {delDia.map((m) => <i key={m.id} className={m.enviado_at ? 'ok' : d < hoy ? 'mal' : ''} title={m.titulo} />)}
                            </span>
                        </div>
                    );
                })}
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

export function Numeros({ datos }) {
    const t = datos.taller;
    const ext = extensionConectada(datos.extension);
    const num = (v) => (v ? v : '—');
    return (
        <section className="ws-card">
            <div className="ws-card-cab">
                <span className="ws-ic" style={{ '--c': 'var(--ws-az)' }}><Users /></span>
                <div><p className="ws-lbl">Lo que medís</p><h2>Números del taller</h2></div>
            </div>
            <div className="ws-nums">
                <div><small>En el grupo</small><b>{num(t.whatsapp_leads)}</b><em>{ext ? 'lo lee la extensión' : 'falta la extensión'}</em></div>
                <div><small>En vivo</small><b>{num(t.show_up)}</b><em>pico del Meet</em></div>
                <div><small>Pitch</small><b>{num(t.pitch_final_leads)}</b><em>al terminar</em></div>
                <div><small>Agendaron</small><b>{t.agendas_exitosas || 0}</b><em>sale solo</em></div>
            </div>
        </section>
    );
}
