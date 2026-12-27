// La extensión del navegador (ADR-W595): si está conectada y cómo bajarla.
import { toast } from '../../../components/standard';
import api from '../../../services/api';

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
