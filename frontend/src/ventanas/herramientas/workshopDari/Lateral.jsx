// La extensión del navegador (si está conectada, y bajarla) y los números que mide Dari en «Workshop de la semana».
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

export function Numeros({ taller }) {
    const filas = [['En el grupo', taller.whatsapp_leads], ['En vivo, el pico', taller.show_up], ['Al terminar el pitch', taller.pitch_final_leads], ['Agendaron', taller.agendas_exitosas]];
    return (
        <dl className="tb-nums">
            {filas.map(([rotulo, n]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{n || '—'}</dd></div>)}
        </dl>
    );
}
