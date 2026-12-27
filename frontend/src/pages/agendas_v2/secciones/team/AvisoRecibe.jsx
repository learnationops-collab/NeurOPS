// Lo que le falta a alguien de una estrategia para recibir agendas: sin horario, o sin Google Calendar o WhatsApp
// en su cuenta (`elegibles`: a quiénes ofrece la reserva; null = no se sabe). Sin esto parece puesto y no recibe.

import { horasSemana } from '../../core/datos';
import { useDatos } from '../../data/hooks';
import { Icono } from '../../ui/base';

export default function AvisoRecibe({ p, s = 14 }) {
    const { elegibles } = useDatos();
    const falta = !horasSemana(p) ? ['Sin horario', 'No recibe leads hasta que cargue horario.']
        : elegibles && !elegibles.includes(p.id) ? ['Sin conectar', 'No recibe leads hasta que conecte Google Calendar y confirme su WhatsApp.'] : null;
    return falta && <span className="pm-aviso" role="img" aria-label={falta[0]} data-tip={falta.join('|')}><Icono n="alerta" s={s} /></span>;
}
