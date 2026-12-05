// Avisa a la Academia que la persona está usando Work (ADR-W171), una vez por minuto mientras la pestaña está a la
// vista, para que el chat la muestre conectada en Work. De paso trae la señal del chat (lo no leído de todos sus canales
// y conversaciones, `senal` de la bandeja, ADR-W373), que muestran la sección Chats y el botón Mensajes.
import { useEffect } from 'react';
import api from '../../services/api';
import { publicarSinLeer } from './chats';

const CADA_MS = 60000;
const SILENCIOSO = { skipBugReport: true };

const totalDe = (data) => data.senal ?? ((data.canales || []).reduce((s, c) => s + (c.sin_leer || 0), 0)
    + (data.directos || []).reduce((s, d) => s + (d.sin_leer || 0), 0));

export default function usePresencia(user) {
    useEffect(() => {
        if (!user) return undefined;
        const marcar = () => {
            if (document.hidden) return;
            api.get('/chat/conectados', SILENCIOSO).catch(() => {});
            api.get('/chat/bandeja', SILENCIOSO).then(({ data }) => publicarSinLeer(totalDe(data))).catch(() => {});
        };
        marcar();
        const id = setInterval(marcar, CADA_MS);
        document.addEventListener('visibilitychange', marcar);
        return () => { clearInterval(id); document.removeEventListener('visibilitychange', marcar); };
    }, [user]);
}
