import { aCamposLocales, aInicioUtc, nombreZona, zonaNavegador } from '../agendaTaller';

/** Lo que leen las landings de un taller: día, hora (en la zona de quien lo carga), Meet y grupo. */
const CamposTaller = ({ form, onCambio }) => {
    const campo = (clave) => ({ value: form[clave], onChange: (e) => onCambio(clave, e.target.value) });
    return (
        <>
            <div className="wp-campos-2">
                <label className="wp-campo">
                    <span className="t-rotulo">Fecha</span>
                    <input type="date" required {...campo('fecha')} />
                </label>
                <label className="wp-campo">
                    <span className="t-rotulo">Hora · {nombreZona()}</span>
                    <input type="time" required {...campo('hora')} />
                </label>
            </div>
            <label className="wp-campo">
                <span className="t-rotulo">Google Meet</span>
                <input type="url" placeholder="https://meet.google.com/..." {...campo('meet_url')} />
            </label>
            <label className="wp-campo">
                <span className="t-rotulo">Grupo de WhatsApp</span>
                <input type="url" placeholder="https://chat.whatsapp.com/..." {...campo('whatsapp_url')} />
            </label>
        </>
    );
};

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
