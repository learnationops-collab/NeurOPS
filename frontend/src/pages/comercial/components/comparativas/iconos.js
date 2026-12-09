// Un ícono por métrica de las Comparativas: el chip que la prende y el encabezado de su columna.
import {
    BadgeDollarSign, CalendarDays, CalendarPlus, Coins, Filter, GraduationCap, Hand, Inbox, MessageSquare,
    MessagesSquare, Percent, Repeat, Target, Ticket, Trophy, UserCheck, Wallet, Zap,
} from 'lucide-react';

export const ICONO_METRICA = {
    cash: Coins, show_up: UserCheck, close_rate: Target, ticket: Ticket, comision: Percent,
    senas_conversion: Repeat, agendas: CalendarDays, completo_pct: Wallet, residency_pct: GraduationCap,
    puntaje: Trophy, entrantes: Inbox, cualificacion: Filter, apertura: MessageSquare,
    respuesta_aperturas: MessagesSquare, conversion: Zap, bienvenidas_respuesta: Hand,
    ventas_originadas: BadgeDollarSign, generadas: CalendarPlus,
};
