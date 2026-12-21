import { MessageCircle, Users, Video } from 'lucide-react';
import { InputGroup, Select } from '../../../../components/standard';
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
 * Al crear uno (ADR-W620): con `form.titulo_meet` el Meet lo crea Google con ese título, en vez de pegar el link; con
 * `antiguos` (opciones de talleres anteriores) el grupo de antiguos se elige de uno de ellos.
 */
const CamposTaller = ({ form, onCambio, rotuloFecha = 'Fecha', pasado = false, antiguos = null, children }) => (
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
            {form.titulo_meet !== undefined ? (
                <label className="nw-campo">
                    <span className="t-rotulo">Título del evento (Google crea el Meet)</span>
                    <InputGroup prefix={<Video aria-hidden="true" />}>
                        <input name="titulo_meet" autoComplete="off" maxLength={120} placeholder="Taller en vivo de Learnation"
                            value={form.titulo_meet} onChange={(e) => onCambio('titulo_meet', e.target.value)} />
                    </InputGroup>
                </label>
            ) : (
                <CampoLink rotulo="Google Meet" nombre="meet_url" icono={<Video aria-hidden="true" />} placeholder="https://meet.google.com/…"
                    valor={form.meet_url} onChange={(v) => onCambio('meet_url', v)} />
            )}
            <CampoLink rotulo="Grupo de WhatsApp" nombre="whatsapp_url" icono={<MessageCircle aria-hidden="true" />} placeholder="https://chat.whatsapp.com/…"
                valor={form.whatsapp_url} onChange={(v) => onCambio('whatsapp_url', v)} />
        </div>
        {antiguos && (
            <div className="nw-campo nw-antiguos">
                <span className="t-rotulo"><Users aria-hidden="true" /> Grupo de antiguos</span>
                <Select value={form.whatsapp_url_antiguos} label="Grupo de antiguos" onChange={(v) => onCambio('whatsapp_url_antiguos', v)}
                    options={antiguos.length ? antiguos : [{ value: '', label: 'Ningún taller anterior tiene grupo cargado' }]} />
            </div>
        )}
    </div>
);

/** El grupo de antiguos sale de un taller anterior: el de nuevos de cada uno (el último primero, la rueda de siempre). */
export const opcionesAntiguos = (eventos, fecha) => {
    const vistos = new Set();
    return eventos.filter((e) => e.whatsapp_url && (!fecha || e.date < fecha))
        .sort((a, b) => (a.date < b.date ? 1 : -1))
        .filter((e) => !vistos.has(e.whatsapp_url) && vistos.add(e.whatsapp_url))
        .slice(0, 8)
        .map((e) => ({ value: e.whatsapp_url, label: `El de nuevos del taller del ${e.date.split('-').reverse().slice(0, 2).join('/')}` }));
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
    ...(form.titulo_meet !== undefined ? { titulo_meet: form.titulo_meet.trim() } : { meet_url: form.meet_url.trim() || null }),
    whatsapp_url: form.whatsapp_url.trim() || null,
    ...(form.whatsapp_url_antiguos !== undefined ? { whatsapp_url_antiguos: form.whatsapp_url_antiguos || null } : {}),
});

export default CamposTaller;
