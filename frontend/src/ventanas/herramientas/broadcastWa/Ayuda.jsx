// «Cómo funciona» (ADR-W539): lo que antes se explicaba en cada pantalla vive acá. Cada «?» abre el modal en su tema.
import { useEffect, useRef } from 'react';
import { HelpCircle } from 'lucide-react';
import { Modal, ModalHeader } from '../../../components/standard';

const TEMAS = [
    ['talleres', 'Próximos talleres', <>
        <p>Siempre hay dos cargados. Cuando empieza uno se crea el siguiente, una semana después, a la misma hora y con el mismo Meet. Nace con los <b>recordatorios</b> del estándar y con los <b>mensajes del grupo</b> estándar.</p>
        <p>Se ven y se arreglan en <b>Workshop de la semana</b>: la fecha y la hora, el <b>link del grupo</b> (sin él la invitación no sale) y «No hay taller esa semana», que lo saca y no lo vuelve a crear.</p>
    </>],
    ['campana', 'La campaña del taller', <>
        <p>Se arma una vez. En la semana del taller, de lunes a sábado a las 9:00 (el sábado, si el taller es más tarde), sale la invitación a los que siguen en la lista, repartidos para cubrirla antes del taller: es el Opening, uno por persona y por semana, así nunca se pasa el tope del día. Con el taller siguiente la lista arranca de nuevo: el que no contestó se vuelve a invitar.</p>
        <p><b>Se suma</b> (toca «Darme acceso»): le llegan los recordatorios. <b>Pide la baja</b>: sale para siempre. <b>WhatsApp no le entrega</b>: 30 días, o para siempre si no tiene WhatsApp. <b>3 invitaciones sin leer</b>: descansa un mes, así Meta no frena el número.</p>
        <p><b>Orden:</b> primero los que alguna vez contestaron, después los más nuevos.</p>
    </>],
    ['afuera', 'Quiénes quedan afuera', <>
        <p>Alumnos y clientes (les escribe fulfillment). Los que agendaron en los últimos 30 días o tienen la cita por delante, porque los sigue su setter o closer; los que agendaron antes y no compraron vuelven a la lista. Los que escribieron en los últimos 7 días, para no cruzarse con una charla.</p>
        <p>Las bajas, los números del equipo y a los que WhatsApp no les entrega quedan afuera de todo envío.</p>
    </>],
    ['cupo', 'El cupo', <>
        <p>El número le escribe hasta a 2.000 personas distintas en 24 h, sumando todo. Es un tope nuestro: Meta deja 10.000. Si la tanda es de más de 250, salen unas 100, espera una hora y sigue si no hubo problemas. La campaña usa hasta lo que diga «Por día» y deja el resto para estudiantes y recordatorios. Sale de 9 a 21 h de Argentina; lo que no entra ese día vuelve a la lista y sale al día siguiente.</p>
    </>],
    ['estudiantes', 'Mensajes a estudiantes', <>
        <p>Contesta Dari (triage) y no se descartan alumnos. Los estudiantes se eligen por su suscripción (Work) y por su actividad y programa (la Academia, en el momento).</p>
        <p>Lo que pasa al tocar cada botón se configura en la plantilla y queda guardado con ella. Después de mandar, «Cómo va» muestra quién tocó qué: a los que tocaron un botón en las últimas 24 h se les puede mandar un mensaje común, sin plantilla (la grabación, un link).</p>
    </>],
];

export default function Ayuda({ tema, onClose }) {
    const ref = useRef(null);
    useEffect(() => { ref.current?.querySelector('[data-foco]')?.scrollIntoView({ block: 'nearest' }); }, [tema]);
    return (
        <Modal onClose={onClose} labelledBy="bwc-ayuda-t" className="bwc-ayuda">
            <ModalHeader icon={<HelpCircle aria-hidden="true" />} title="Cómo funciona" titleId="bwc-ayuda-t" onClose={onClose} />
            <div className="bwc-ay" ref={ref}>
                {TEMAS.map(([k, t, cuerpo]) => (
                    <section key={k} data-foco={k === tema || undefined}><h3>{t}</h3>{cuerpo}</section>
                ))}
            </div>
        </Modal>
    );
}

export function BotonAyuda({ tema, onAyuda, grande }) {
    return (
        <button type="button" className="bwc-q" data-grande={grande || undefined} aria-label="Ayuda" onClick={() => onAyuda(tema)}>?</button>
    );
}
