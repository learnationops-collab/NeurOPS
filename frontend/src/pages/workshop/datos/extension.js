// La extensión de Chrome que lee los grupos de WhatsApp: si se conectó hace poco y cómo se baja.
import api from '../../../services/api';
import { toast } from '../../../components/standard';

const CONECTADA_HORAS = 48;

export const extensionConectada = (ext) => !!ext?.visto && Date.now() - Date.parse(ext.visto) < CONECTADA_HORAS * 3600000;

export function bajarExtension() {
    return api.get('/ext/descargar', { responseType: 'blob' }).then((r) => {
        const url = URL.createObjectURL(r.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'work-extension.zip';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast('Se bajó la extensión', 'success');
    }).catch(() => toast('No se pudo bajar la extensión', 'error'));
}
