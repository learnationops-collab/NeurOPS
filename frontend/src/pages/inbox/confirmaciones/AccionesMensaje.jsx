// Lo que Dari hace sobre un mensaje del lead en Inbox › Confirmaciones (ADR-W656): marcarlo como la confirmación de la
// llamada (confirma la agenda y avisa al closer), anotarlo para la llamada o usarlo como motivo de que canceló (ADR-W666). Se ven al pasar el mouse y, si todavía no
// confirmó, siempre en su último mensaje.
import { useState } from 'react';
import { CalendarX, CheckCircle2, Highlighter } from 'lucide-react';
import { LinkButton, toast } from '../../../components/standard';
import { inboxApi } from '../api';

const ANCHO_GLOBO = 330;
const ALTO_GLOBO = 220;

// `llamada`: {id, confirmada, pasada, onCancelo(texto)}. `onAnotar`: abre el mismo globo que al seleccionar texto, con el mensaje entero.
export default function AccionesMensaje({ m, llamada, ultimo, onCambio, onAnotar }) {
    const [enviando, setEnviando] = useState(false);
    if (m.direccion !== 'entrante' || !m.id) return null;
    const esLaConfirmacion = llamada.confirmada && m.confirma === llamada.id;
    const texto = (m.medio ? m.medio.leyenda : m.texto)?.trim();

    const confirmar = async (on) => {
        setEnviando(true);
        try {
            await inboxApi.confirmarConMensaje(llamada.id, m.id, on);
            toast(on ? 'Llamada confirmada' : 'Confirmación deshecha');
            await onCambio?.();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo guardar la confirmación', 'error');
        } finally {
            setEnviando(false);
        }
    };
    const anotar = (e) => {
        const caja = e.currentTarget.getBoundingClientRect();
        onAnotar({ texto: texto.slice(0, 1000), mensajeId: m.id, x: Math.min(caja.left, window.innerWidth - ANCHO_GLOBO),
            y: Math.max(8, Math.min(caja.bottom + 8, window.innerHeight - ALTO_GLOBO)) });
    };

    return (
        <span className={`cf-msj${esLaConfirmacion || (ultimo && !llamada.confirmada) ? ' cf-msj--fijo' : ''}`}>
            {esLaConfirmacion && (
                <span className="cf-msj-ok"><CheckCircle2 size={12} aria-hidden="true" />Confirmación
                    <LinkButton subtle disabled={enviando} onClick={() => confirmar(false)}>Deshacer</LinkButton>
                </span>
            )}
            {!esLaConfirmacion && !llamada.pasada && (
                <LinkButton icon={<CheckCircle2 size={12} />} disabled={enviando} onClick={() => confirmar(true)}>Marcar como confirmación</LinkButton>
            )}
            {texto && <LinkButton subtle icon={<Highlighter size={12} />} onClick={anotar}>Anotar para la llamada</LinkButton>}
            {texto && !llamada.pasada && llamada.onCancelo && !esLaConfirmacion && (
                <LinkButton subtle icon={<CalendarX size={12} />} onClick={() => llamada.onCancelo(texto)}>Canceló</LinkButton>
            )}
        </span>
    );
}
