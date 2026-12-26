// «Workshop de la semana», el tablero de la clase de Dari (ADR-W650, sobre ADR-W595). Arriba, cuánto falta y cuánta gente
// hay en la sala. En «Mensajes», el guion en una línea de tiempo y, al lado, el que toca como se ve en WhatsApp. En «En
// vivo», quién está en la clase, el pitch, los turnos libres y quién agendó (ADR-W652). En
// «Números», lo que se cuenta en el vivo; en «Broadcasts», cómo le fue a cada uno.
import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { EmptyState, Modal, ModalHeader, Segmented } from '../../../components/standard';
import Avisos from './Avisos';
import Broadcasts from './Broadcasts';
import Cabecera from './Cabecera';
import EditarMensajes from './EditarMensajes';
import EnVivo from './EnVivo';
import Escenario from './Escenario';
import Guion from './Guion';
import LinksActivos from './LinksActivos';
import { Numeros } from './Lateral';
import { ModalAyuda, ModalEditar, ModalHistorial, ModalSiguiente } from './Modales';
import PestanaVivo from './PestanaVivo';
import { porCorregir, porMandar } from './tiempo';
import { hoyTaller, useMensajes } from './useMensajes';
import { useWorkshopDari } from './useWorkshopDari';
import '../../../pages/comercial/comercial.css';
import './workshopDari.css';
import './tablero.css';

const VISTAS = [{ value: 'mensajes', label: 'Mensajes' }, { value: 'vivo', label: 'En vivo' }, { value: 'numeros', label: 'Números' }, { value: 'broadcasts', label: 'Broadcasts' }];

function Mensajes({ taller, mensajes, problemas, elegido, setElegido, editando, setEditando }) {
    const [todos, setTodos] = useState(false);
    const lista = mensajes.datos?.mensajes;
    if (!lista) return <EmptyState title={mensajes.error || 'Cargando los mensajes…'} />;
    // Sin elegir ninguno, el que toca: al marcarlo pasa solo al siguiente.
    const m = lista.find((x) => x.id === elegido) || porMandar(lista, taller.date)[0] || null;
    const elegir = (id) => { setElegido(id); setEditando(false); };
    return (
        <div className="tb-dos">
            <Guion taller={taller} mensajes={lista} problemas={problemas} elegido={m?.id} onElegir={elegir} onEditarTodos={() => setTodos(true)} />
            <Escenario m={m} problema={problemas.find((p) => p.id === m?.id)} editando={editando} setEditando={setEditando}
                mensajes={{ ...mensajes, marcar: (...a) => mensajes.marcar(...a).then(() => setElegido(null)) }} />
            {todos && (
                <Modal onClose={() => setTodos(false)} labelledBy="ws-editar-t" className="ws-modal ws-modal--ancho">
                    <ModalHeader icon={<CalendarDays aria-hidden="true" />} title="Mensajes al grupo" titleId="ws-editar-t"
                        subtitle="Cuándo sale cada uno, a qué grupo y el texto" onClose={() => setTodos(false)} />
                    <EditarMensajes mensajes={lista} guardar={mensajes.guardar} estandar={mensajes.estandar} onListo={() => setTodos(false)} />
                </Modal>
            )}
        </div>
    );
}

function Pantalla({ estado, fija, abrirEn }) {
    const { datos } = estado;
    const t = datos.taller;
    const mensajes = useMensajes(t.id);
    const [vista, setVista] = useState(abrirEn?.vista || 'mensajes');
    const [elegido, setElegido] = useState(abrirEn?.mensaje || null);
    const [editando, setEditando] = useState(!!abrirEn?.editando);
    const [modal, setModal] = useState(abrirEn?.modal || null);
    // La hora puede haber cambiado: los mensajes se corren con ella.
    const cerrar = () => { setModal(null); estado.recargar(); mensajes.recargar(); };
    const problemas = porCorregir(mensajes.datos?.mensajes || [], t.date, t.inicio_at);
    const corregir = (id) => { setVista('mensajes'); setElegido(id); setEditando(true); };
    return (
        <div className="dc-shell dc-shell--embebido ws tb">
            <Cabecera taller={t} siguiente={datos.siguiente} onModal={setModal} />
            <LinksActivos datos={datos} onCambiar={() => setModal('editar')} />
            <Avisos datos={datos} problemas={problemas} onVer={corregir} onModal={setModal} />
            <Segmented label="Vista" value={vista} options={VISTAS} onChange={setVista} />
            {vista === 'mensajes' && <Mensajes taller={t} mensajes={mensajes} problemas={problemas} elegido={elegido} setElegido={setElegido}
                editando={editando} setEditando={setEditando} />}
            {vista === 'vivo' && <EnVivo taller={t} fija={fija} />}
            {vista === 'numeros' && (t.date === hoyTaller() ? <PestanaVivo estado={estado} /> : <Numeros taller={t} />)}
            {vista === 'broadcasts' && <Broadcasts broadcast={mensajes.datos?.broadcast} link={mensajes.datos?.link_clase} />}
            {modal === 'siguiente' && <ModalSiguiente estado={estado} onClose={cerrar} />}
            {modal === 'editar' && <ModalEditar estado={estado} onClose={cerrar} />}
            {modal === 'historial' && <ModalHistorial estado={estado} onClose={() => setModal(null)} />}
            {modal === 'ayuda' && <ModalAyuda onClose={() => setModal(null)} />}
        </div>
    );
}

/** `fija`: en una sección de la página y no en su ventana (ADR-W657). `abrirEn`: {vista, mensaje, editando, modal}, con
 * qué se entra desde la franja del inicio (ADR-W659). */
export default function WorkshopVentana({ fija = false, abrirEn = null }) {
    const estado = useWorkshopDari();
    const { datos, error } = estado;
    if (error && !datos) return <EmptyState title={error} />;
    if (!datos) return <EmptyState title="Cargando el taller…" />;
    if (!datos.taller) return <EmptyState title="Todavía no hay talleres cargados" />;
    return <Pantalla key={datos.taller.id} estado={estado} fija={fija} abrirEn={abrirEn} />;
}
