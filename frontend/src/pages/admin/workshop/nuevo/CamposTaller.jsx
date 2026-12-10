import { MessageCircle, Video } from 'lucide-react';
import SelectorFecha from '../../../../components/ficha/piezas/SelectorFecha';
import SelectorHora from '../../../../components/ficha/piezas/SelectorHora';
import { aCamposLocales, aInicioUtc, nombreZona, zonaNavegador } from '../agendaTaller';
import CampoLink from './CampoLink';
import '../../../../components/ficha/ficha.css';

/**
 * Lo que leen las landings de un taller: día, hora (en la zona de quien lo carga), Meet y grupo. El día y la hora
 * usan los selectores de la ficha (calendario con atajos y reloj de 24 h), no los del navegador.
 * `rotuloFecha`: «Primer taller» al programar varias semanas. `pasado`: deja elegir un día que ya pasó (al editar).
 * `children`: un campo más en la fila del día y la hora (las semanas).
 */
const CamposTaller = ({ form, onCambio, rotuloFecha = 'Fecha', pasado = false, children }) => (
    <div className="nw-campos">
        <div className="nw-campos-fila" data-con-mas={children ? '1' : undefined}>
            <div className="nw-campo">
                <span className="t-rotulo">{rotuloFecha}</span>
                <SelectorFecha etiqueta={rotuloFecha} valor={form.fecha} minimo={pasado ? null : undefined} nota=""
                    onChange={(iso) => onCambio('fecha', iso)} />
            </div>
            <div className="nw-campo">
                <span className="t-rotulo nw-rotulo-doble">Hora <span className="mut40">{nombreZona()}</span></span>
                <SelectorHora etiqueta={`Hora, en ${nombreZona()}`} valor={form.hora} onChange={(hora) => onCambio('hora', hora)} />
            </div>
            {children}
        </div>
        <div className="nw-campos-fila">
            <CampoLink rotulo="Google Meet" nombre="meet_url" icono={<Video aria-hidden="true" />} placeholder="https://meet.google.com/…"
                valor={form.meet_url} onChange={(v) => onCambio('meet_url', v)} />
            <CampoLink rotulo="Grupo de WhatsApp" nombre="whatsapp_url" icono={<MessageCircle aria-hidden="true" />} placeholder="https://chat.whatsapp.com/…"
                valor={form.whatsapp_url} onChange={(v) => onCambio('whatsapp_url', v)} />
        </div>
    </div>
);

/** Los campos de un taller ya guardado, en la hora del navegador. */
export const formDe = (taller) => {
    const local = aCamposLocales(taller.inicio_at);
    return {
        fecha: local.fecha || taller.date, hora: local.hora,
        meet_url: taller.meet_url || '', whatsapp_url: taller.whatsapp_url || '',
    };
};

/** Lo que se le manda a la API (`workshop/events`). */
export const cuerpoDe = (form) => ({
    date: form.fecha,
    inicio_at: aInicioUtc(form.fecha, form.hora),
    zona: zonaNavegador(),
    meet_url: form.meet_url.trim() || null,
    whatsapp_url: form.whatsapp_url.trim() || null,
});

export default CamposTaller;
