// Hora de cada taller, siempre en la de Brasil (la de Mario), la mire quien la mire.
//
// El backend guarda el inicio como instante en UTC (`inicio_at`, con 'Z'). El panel lo muestra y lo carga en
// `ZONA_TALLER`, no en la hora de la compu: Dari está en Venezuela y leía o cargaba una hora menos. Las landings leen
// el mismo instante y lo muestran en la hora de cada visitante.

export const ZONA_TALLER = 'America/Sao_Paulo';
export const NOMBRE_ZONA = 'Brasil';

const DURACION_MS = 30 * 60 * 1000; // lo que dura el taller para las landings (workshops.js)

const dos = (n) => String(n).padStart(2, '0');

const PARTES = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_TALLER, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** '2026-10-19T20:00:00Z' → { fecha: '2026-10-19', hora: '17:00' } en la hora de Brasil. */
export const aCamposLocales = (inicioAt) => {
    if (!inicioAt) return { fecha: '', hora: '' };
    const d = new Date(inicioAt);
    if (Number.isNaN(d.getTime())) return { fecha: '', hora: '' };
    const p = Object.fromEntries(PARTES.formatToParts(d).map((x) => [x.type, x.value]));
    return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
};

/** Fecha y hora del formulario (hora de Brasil) → instante ISO en UTC, o null sin hora. */
export const aInicioUtc = (fecha, hora) => {
    if (!fecha || !hora) return null;
    const comoUtc = Date.parse(`${fecha}T${hora}Z`);
    if (Number.isNaN(comoUtc)) return null;
    const visto = aCamposLocales(new Date(comoUtc).toISOString());
    const desfase = Date.parse(`${visto.fecha}T${visto.hora}Z`) - comoUtc;
    return new Date(comoUtc - desfase).toISOString();
};

/** El día de hoy en Brasil, 'YYYY-MM-DD'. */
export const hoyEnBrasil = (ahora = new Date()) => aCamposLocales(ahora.toISOString()).fecha;

/** Un instante → 'YYYY-MM-DDTHH:mm' de Brasil, como lo quieren el input datetime-local y el backend. */
export const aInputTaller = (fecha) => {
    const p = aCamposLocales(fecha.toISOString());
    return `${p.fecha}T${p.hora}`;
};

/** 'YYYY-MM-DDTHH:mm…' escrito en la hora de Brasil → instante en ms. */
export const instanteDeInput = (texto) => new Date(aInicioUtc(texto.slice(0, 10), texto.slice(11, 16))).getTime();

const DIA_HORA = new Intl.DateTimeFormat('es-AR', {
    timeZone: ZONA_TALLER, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
/** Un instante del backend (UTC, con o sin Z) en la hora de Brasil: '16/10 14:05'. */
export const diaHoraTaller = (iso) => {
    if (!iso) return '—';
    const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`);
    return Number.isNaN(d.getTime()) ? '—' : DIA_HORA.format(d).replace(',', '');
};

/** 'lun 19 oct · 17:00' en la hora de Brasil. */
export const formatearInicio = (inicioAt) => {
    const { hora } = aCamposLocales(inicioAt);
    if (!hora) return '';
    const dia = new Date(inicioAt)
        .toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short', timeZone: ZONA_TALLER }).replace(/\./g, '');
    return `${dia} · ${hora}`;
};

/** 'YYYY-MM-DD' + n días. */
export const sumarDias = (fecha, n) => {
    const d = new Date(`${fecha}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
};

/** Todavía no empezó. Sin hora cargada, cuenta el día (el de hoy ya es del historial). */
export const esProximo = (evento, ahora = new Date()) => {
    if (evento.inicio_at) return new Date(evento.inicio_at).getTime() > ahora.getTime();
    return evento.date > hoyEnBrasil(ahora);
};

/** El que las landings muestran ahora: el primero con hora que no terminó. */
export const enLaLanding = (eventos, ahora = new Date()) => eventos
    .filter((e) => e.inicio_at && new Date(e.inicio_at).getTime() + DURACION_MS > ahora.getTime())
    .sort((a, b) => new Date(a.inicio_at) - new Date(b.inicio_at))[0] || null;

/** Lo que dura «En vivo» en el panel desde que empieza el taller (Kerwin, 16/10/2026: «por 2 horas,
 *  mientras termina el evento»). Las landings lo dan por terminado antes (DURACION_MS). */
export const EN_VIVO_MS = 2 * 60 * 60 * 1000;

/**
 * El rótulo de arriba del panel: `{ fase: 'en_vivo', evento, terminaEn }` si un taller empezó hace
 * menos de 2 horas; si no, `{ fase: 'cuenta', evento, faltan }` con el próximo programado (ms que
 * faltan); `null` si no hay ninguno con hora por delante.
 */
export const estadoDelTaller = (eventos, ahora = new Date()) => {
    const t = ahora.getTime();
    const conHora = (eventos || []).filter((e) => e.inicio_at && !Number.isNaN(new Date(e.inicio_at).getTime()))
        .sort((a, b) => new Date(a.inicio_at) - new Date(b.inicio_at));
    const enVivo = conHora.find((e) => {
        const inicio = new Date(e.inicio_at).getTime();
        return inicio <= t && t < inicio + EN_VIVO_MS;
    });
    if (enVivo) return { fase: 'en_vivo', evento: enVivo, terminaEn: new Date(enVivo.inicio_at).getTime() + EN_VIVO_MS - t };
    const proximo = conHora.find((e) => new Date(e.inicio_at).getTime() > t);
    return proximo ? { fase: 'cuenta', evento: proximo, faltan: new Date(proximo.inicio_at).getTime() - t } : null;
};

/** 93_784_000 ms → '1 d 02:03:04'; menos de un día → '02:03:04'. */
export const formatearCuenta = (ms) => {
    const total = Math.max(0, Math.floor(ms / 1000));
    const dias = Math.floor(total / 86400);
    const resto = `${dos(Math.floor((total % 86400) / 3600))}:${dos(Math.floor((total % 3600) / 60))}:${dos(total % 60)}`;
    return dias ? `${dias} d ${resto}` : resto;
};

/** Propuesta para «Programar»: una semana después del último, a la misma hora y con sus links. */
export const sugerenciaProgramar = (eventos, ahora = new Date()) => {
    const conHora = eventos.filter((e) => e.inicio_at)
        .sort((a, b) => new Date(b.inicio_at) - new Date(a.inicio_at));
    const ultimo = conHora[0];
    if (!ultimo) return { fecha: '', hora: '', meet_url: '', whatsapp_url: '' };
    const { fecha: ultima, hora } = aCamposLocales(ultimo.inicio_at);
    let fecha = ultima;
    do {
        fecha = sumarDias(fecha, 7);
    } while (new Date(aInicioUtc(fecha, hora)).getTime() <= ahora.getTime());
    // Los links del último que los tenga (como hacen las landings con uno que no los trae).
    const meet = conHora.find((e) => e.meet_url)?.meet_url || '';
    const whatsapp = conHora.find((e) => e.whatsapp_url)?.whatsapp_url || '';
    return { fecha, hora, meet_url: meet, whatsapp_url: whatsapp };
};
