// Avisa a la Academia que la persona está usando Work (ADR-W171), una vez por minuto mientras la pestaña está a la
// vista, para que el chat la muestre conectada en Work. Aparte trae la señal del chat (lo no leído de todos sus canales
// y conversaciones, `senal` de la bandeja, ADR-W373), que muestran la sección Chats, el botón Mensajes y el título de la
// pestaña; esa se pide también con la pestaña escondida, para que el «(N)» avise como en las apps de mensajería.
import { useEffect } from 'react';
import api from '../../services/api';
import { publicarSinLeer } from './chats';
import { sonarSiHayNuevo } from './sonidoChat';

const CONECTADO_MS = 60000;
const BANDEJA_MS = 30000;
const BANDEJA_VISIBLE_MS = 5000; // a la vista, cada 5 s (ADR-W532, Mario: «más rápido»): el número y el tono no llegan tarde
const SILENCIOSO = { skipBugReport: true };

const totalDe = (data) => data.senal ?? ((data.canales || []).reduce((s, c) => s + (c.sin_leer || 0), 0)
    + (data.directos || []).reduce((s, d) => s + (d.sin_leer || 0), 0));

export default function usePresencia(user) {
    useEffect(() => {
        if (!user) return undefined;
        const bandeja = () => api.get('/chat/bandeja', SILENCIOSO).then(({ data }) => { publicarSinLeer(totalDe(data)); sonarSiHayNuevo(data.suena, data.tono); }).catch(() => {});
        const marcar = () => { if (!document.hidden) api.get('/chat/conectados', SILENCIOSO).catch(() => {}); };
        const alVolver = () => { if (!document.hidden) { marcar(); bandeja(); } };
        marcar();
        bandeja();
        const idConectado = setInterval(marcar, CONECTADO_MS);
        let ultima = 0;
        const idBandeja = setInterval(() => {
            if (!document.hidden || Date.now() - ultima >= BANDEJA_MS - 1000) { ultima = Date.now(); bandeja(); }
        }, BANDEJA_VISIBLE_MS);
        document.addEventListener('visibilitychange', alVolver);
        return () => {
            clearInterval(idConectado);
            clearInterval(idBandeja);
            document.removeEventListener('visibilitychange', alVolver);
        };
    }, [user]);
}
