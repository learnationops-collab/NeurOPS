// Escribirle a un lead por WhatsApp desde el número propio (ADR-W333; hoy, el +55 de Dari). La pantalla pregunta
// `linea` (null si el usuario no tiene número: sigue con su link de wa.me), llama `abrir(agendaId, nombre)` desde
// su botón y pone `modal` una vez en su JSX.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import EscribirWhatsapp from './EscribirWhatsapp';

let pedido = null; // una sola consulta por sesión: el número no cambia mientras se usa la app
/** La práctica de las guías tiene su propio número: al entrar y salir se vuelve a preguntar. */
export const olvidarLinea = () => { pedido = null; };

function lineaPropia() {
    if (!pedido) {
        pedido = api.get('/whatsapp/linea', { skipBugReport: true })
            .then((r) => r.data.linea || null)
            .catch(() => { pedido = null; return null; });
    }
    return pedido;
}

export default function useEscribirWhatsapp({ onEnviado } = {}) {
    const [linea, setLinea] = useState(null);
    const [abierto, setAbierto] = useState(null); // { agendaId, nombre }

    useEffect(() => {
        let vivo = true;
        lineaPropia().then((l) => { if (vivo) setLinea(l); });
        return () => { vivo = false; };
    }, []);

    // Al body: la ficha es una ventana con animaciones y un `transform` de un ancestro atraparía el modal.
    const modal = abierto && linea ? createPortal(
        <EscribirWhatsapp linea={linea} agendaId={abierto.agendaId} nombre={abierto.nombre}
            onClose={() => setAbierto(null)}
            onEnviado={(r) => { setAbierto(null); onEnviado?.(r); }} />,
        document.body,
    ) : null;

    return { linea, abrir: (agendaId, nombre) => setAbierto({ agendaId, nombre }), modal };
}
