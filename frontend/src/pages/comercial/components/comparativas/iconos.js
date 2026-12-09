// Un ícono por métrica de las Comparativas: la tarjeta que la prende en «Qué comparar» y el encabezado de su columna.
import {
    BadgePercent, BadgeDollarSign, Banknote, CalendarDays, CalendarPlus, Coins, Crosshair, Filter, Flag,
    Goal, GraduationCap, Hand, Inbox, MessageSquare, MessagesSquare, Medal, Percent, PhoneCall, PhoneForwarded,
    PhoneIncoming, PiggyBank, Presentation, Receipt, Repeat, Target, Ticket, UserCheck, Wallet, Zap,
} from 'lucide-react';

export const ICONO_METRICA = {
    // Closers
    cash: Coins, revenue: Banknote, ticket: Ticket, cash_cuotas: Receipt, comision: Percent,
    agendas: CalendarDays, asistieron: UserCheck, presentaciones: Presentation, cierres_ventas: Medal, senas_cierre: PiggyBank,
    show_up: PhoneCall, show_up_1: PhoneIncoming, show_up_2: PhoneForwarded, presentacion_rate: Flag, senas_conversion: Repeat,
    close_rate: Target, close_presentacion: Crosshair, close_rate_senas: Goal, close_rate_real: BadgePercent,
    completo_pct: Wallet, residency_pct: GraduationCap,
    // Setters
    entrantes: Inbox, cualificacion: Filter, apertura: MessageSquare, respuesta_aperturas: MessagesSquare,
    conversion: Zap, bienvenidas_respuesta: Hand, ventas_originadas: BadgeDollarSign, generadas: CalendarPlus,
};
