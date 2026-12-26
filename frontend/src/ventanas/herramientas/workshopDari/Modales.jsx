// Los modales de «Workshop de la semana»: el siguiente taller (o editar el de ahora), el historial con el análisis de
// cada taller y la ayuda.
import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, HelpCircle, History } from 'lucide-react';
import { Button, Chip, EmptyState, IconButton, Input, LinkButton, Modal, ModalHeader, toast } from '../../../components/standard';
import { aInicioUtc } from '../../../pages/admin/workshop/agendaTaller';
import AnalisisTaller from './AnalisisTaller';
import HoraTaller from './HoraTaller';
import { bajarExtension } from './Lateral';
import { diaCorto, horaEn, inicioLocal, mensajeDe, NOMBRE_ZONA, ZONA_TALLER, ZONAS } from './useWorkshopDari';

const VERDE = 'var(--ln-success, #1f9d6b)';
const AMBAR = 'var(--ln-warning, #c98a14)';
const ROJO = 'var(--ln-error, #c8433a)';
const usd = (n) => `US$ ${Math.round(n || 0).toLocaleString('es')}`;
const veces = (n) => (n == null ? '—' : `${n.toLocaleString('es', { maximumFractionDigits: 1 })}×`);

/** Fecha y hora y el grupo (lo mínimo); Meet y antiguos, aparte. Sirve para el siguiente y para el de ahora. */
function FormTaller({ taller, completo, onGuardar, onListo }) {
    const inicial = {
        inicio: inicioLocal(taller.inicio_at), nuevos: taller.whatsapp_url || '',
        antiguos: taller.whatsapp_url_antiguos || '', meet: taller.meet_url || '',
    };
    const [f, setF] = useState(inicial);
    const [ocupado, setOcupado] = useState(false);
    const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
    const cambio = Object.keys(f).some((k) => f[k] !== inicial[k]);
    const inicio = aInicioUtc(...f.inicio.split('T'));   // lo que se está editando, no lo guardado
    const guardar = () => {
        const cambios = { inicio_at: f.inicio || null, whatsapp_url: f.nuevos, whatsapp_url_antiguos: f.antiguos };
        if (completo) cambios.meet_url = f.meet;
        setOcupado(true);
        onGuardar(cambios)
            .then(() => { toast('Taller guardado', 'success'); onListo(); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo guardar el taller'), 'error'))
            .finally(() => setOcupado(false));
    };
    return (
        <div className="ws-form">
            <label className="ws-campo"><span className="ws-lbl">Fecha y hora de {NOMBRE_ZONA}</span><Input type="datetime-local" {...campo('inicio')} /></label>
            <HoraTaller inicio={inicio} />
            {inicio && (
                <span className="ws-paises">{ZONAS.map((z) => <Chip key={z.zona} subtle>{horaEn(inicio, z.zona)} {z.rotulo}</Chip>)}</span>
            )}
            <label className="ws-campo"><span className="ws-lbl">Grupo de WhatsApp</span><Input placeholder="https://chat.whatsapp.com/…" {...campo('nuevos')} /></label>
            <label className="ws-campo"><span className="ws-lbl">Grupo de antiguos (el de la invitación)</span><Input placeholder="https://chat.whatsapp.com/…" {...campo('antiguos')} /></label>
            {completo && <label className="ws-campo"><span className="ws-lbl">Google Meet</span><Input placeholder="https://meet.google.com/…" {...campo('meet')} /></label>}
            <div className="ws-pie">
                <Button variant="ghost" onClick={onListo}>Después</Button>
                <Button variant="primary" disabled={!cambio || ocupado} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>
            </div>
        </div>
    );
}

function Resumen({ sig, onEditar, onSaltear }) {
    const [confirmar, setConfirmar] = useState(false);
    return (
        <div className="ws-form">
            <div className="ws-es ws-es--ok"><span className="ws-es-ic">✓</span><span className="ws-tx"><b>Grupo de WhatsApp</b><small>{sig.whatsapp_url.replace(/^https?:\/\//, '')}</small></span></div>
            <div className={`ws-es ws-es--${sig.whatsapp_url_antiguos ? 'ok' : 'falta'}`}><span className="ws-es-ic">{sig.whatsapp_url_antiguos ? '✓' : '!'}</span>
                <span className="ws-tx"><b>Grupo de antiguos</b><small>{sig.whatsapp_url_antiguos ? sig.whatsapp_url_antiguos.replace(/^https?:\/\//, '') : 'Falta: la invitación de la campaña lo necesita'}</small></span></div>
            <div className="ws-es ws-es--luego"><span className="ws-es-ic" /><span className="ws-tx"><b>Meet, mensajes y recordatorios</b><small>Se arman solos.</small></span></div>
            <div className="ws-pie">
                {confirmar
                    ? <><span className="ws-s">¿Sacar el taller de esa semana?</span><Button variant="ghost" onClick={() => setConfirmar(false)}>No</Button><Button variant="dangerSolid" onClick={onSaltear}>Sí, sacarlo</Button></>
                    : <><Button variant="ghost" onClick={() => setConfirmar(true)}>No hay taller esa semana</Button><Button onClick={onEditar}>Editar</Button></>}
            </div>
        </div>
    );
}

export function ModalSiguiente({ estado, onClose }) {
    const sig = estado.datos.siguiente;
    const [editando, setEditando] = useState(!sig?.listo);
    const saltear = () => estado.saltear(sig.id)
        .then(() => { toast('Listo: esa semana no hay taller', 'success'); onClose(); })
        .catch((e) => toast(mensajeDe(e, 'No se pudo sacar el taller'), 'error'));
    const subtitulo = !sig ? 'Se crea solo una semana después del de ahora.'
        : sig.listo && !editando ? `${diaCorto(sig.fecha)} · ${horaEn(sig.inicio_at, ZONA_TALLER)} de ${NOMBRE_ZONA} · listo` : 'Con la fecha y el grupo alcanza.';
    return (
        <Modal onClose={onClose} labelledBy="ws-sig-t" className="ws-modal">
            <ModalHeader icon={<CalendarDays aria-hidden="true" />} title="Siguiente taller" titleId="ws-sig-t" subtitle={subtitulo} onClose={onClose} />
            {!sig && <EmptyState title="Todavía no está creado" />}
            {sig && (editando
                ? <FormTaller taller={{ ...sig, inicio_at: sig.inicio_at }} onGuardar={(c) => estado.guardarTaller(sig.id, c)} onListo={() => (sig.listo ? setEditando(false) : onClose())} />
                : <Resumen sig={sig} onEditar={() => setEditando(true)} onSaltear={saltear} />)}
        </Modal>
    );
}

export function ModalEditar({ estado, onClose }) {
    const t = estado.datos.taller;
    return (
        <Modal onClose={onClose} labelledBy="ws-edt-t" className="ws-modal">
            <ModalHeader icon={<CalendarDays aria-hidden="true" />} title="Este taller" titleId="ws-edt-t" subtitle={diaCorto(t.date)} onClose={onClose} />
            <FormTaller taller={t} completo onGuardar={(c) => estado.guardarTaller(t.id, c)} onListo={onClose} />
        </Modal>
    );
}

function Fila({ t, onAbrir }) {
    const color = t.roas == null || !t.inversion ? undefined : t.roas >= 2 ? VERDE : t.roas >= 1 ? AMBAR : ROJO;
    return (
        <button type="button" className="ws-hrow" onClick={onAbrir}>
            <b>{diaCorto(t.date)}</b><span>{t.whatsapp_leads || 0}</span><span>{t.show_up || 0}</span>
            <span>{t.agendas_exitosas || 0}</span><span>{t.sales || 0}</span><span>{usd(t.inversion)}</span>
            <span>{t.inversion ? <Chip subtle color={color}>{veces(t.roas)}</Chip> : '—'}</span>
        </button>
    );
}

export function ModalHistorial({ estado, onClose }) {
    const [talleres, setTalleres] = useState(null);
    const [i, setI] = useState(null);
    useEffect(() => {
        estado.historial().then(setTalleres).catch((e) => { toast(mensajeDe(e, 'No se pudo cargar el historial'), 'error'); setTalleres([]); });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const t = i != null && talleres ? talleres[i] : null;
    return (
        <Modal onClose={onClose} labelledBy="ws-his-t" className="ws-modal ws-modal--ancho">
            {t ? (
                <ModalHeader icon={<History aria-hidden="true" />}
                    title={`Taller del ${diaCorto(t.date)}`} titleId="ws-his-t" subtitle={t.name} onClose={onClose}
                    actions={<>
                        <Button variant="ghost" icon={<ChevronLeft />} onClick={() => setI(null)}>Historial</Button>
                        <IconButton size="sm" label="Taller más nuevo" icon={<ChevronLeft />} disabled={i === 0} onClick={() => setI(i - 1)} />
                        <IconButton size="sm" label="Taller anterior" icon={<ChevronRight />} disabled={i === talleres.length - 1} onClick={() => setI(i + 1)} />
                    </>} />
            ) : (
                <ModalHeader icon={<History aria-hidden="true" />} title="Historial" titleId="ws-his-t" subtitle="Tocá un taller para ver su análisis" onClose={onClose} />
            )}
            {!talleres && <EmptyState title="Cargando los talleres…" />}
            {talleres && !talleres.length && <EmptyState title="Todavía no hay talleres anteriores" />}
            {talleres && talleres.length > 0 && !t && (
                <div className="ws-hist">
                    <div className="ws-hrow ws-hrow--cab"><span>Taller</span><span>Grupo</span><span>Show up</span><span>Agendas</span><span>Ventas</span><span>Gasto</span><span>ROAS</span></div>
                    {talleres.map((x, j) => <Fila key={x.id} t={x} onAbrir={() => setI(j)} />)}
                </div>
            )}
            {t && <AnalisisTaller taller={t} />}
        </Modal>
    );
}

export function ModalAyuda({ onClose }) {
    return (
        <Modal onClose={onClose} labelledBy="ws-ay-t" className="ws-modal">
            <ModalHeader icon={<HelpCircle aria-hidden="true" />} title="Cómo funciona" titleId="ws-ay-t" onClose={onClose} />
            <div className="ws-ayuda">
                <p>Siempre hay dos talleres por delante. Cada uno se arma solo con su plan de recordatorios, la campaña a antiguos de lunes a sábado y los mensajes del grupo.</p>
                <p>Lo que WhatsApp no deja hacer por API queda para vos: crear los grupos, pegar sus links y mandar los mensajes del grupo a su hora. Eso aparece en «Mensajes», en orden y con la marca de la hora actual.</p>
                <p>En «Clase del…», arriba a la derecha, dejás listo el taller de la semana que viene: con la fecha y el grupo alcanza. En el reloj de al lado ves cómo le fue a cada taller.</p>
                <p>Con la extensión «Work» de Chrome no tipeás los números: en WhatsApp Web reconoce los grupos del taller, cuenta los miembros, guarda el link de un grupo nuevo, lee los números de todos con «Leer la lista completa» y te deja el mensaje escrito en la caja. En el Meet cuenta el vivo y vos marcás cuándo empieza y termina el pitch. <LinkButton onClick={bajarExtension}>Bajar la extensión (zip)</LinkButton>: descomprimila, abrí chrome://extensions, prendé «Modo de desarrollador» y «Cargar descomprimida». Después abrí Work una vez y se conecta sola.</p>
            </div>
        </Modal>
    );
}
