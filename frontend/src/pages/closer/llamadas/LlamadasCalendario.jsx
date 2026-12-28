// Calendario de Llamadas (ADR-W441): de 1 a 9 días, sobre el mismo calendario de Confirmar. Cada llamada lleva
// el color de su estado (lo mío) o el de su closer (todo el equipo), y una etiqueta con lo que pasó. Los horarios disponibles
// sin llamada son «Sales Maximization» (ADR-W694).
import { useLayoutEffect, useMemo, useRef } from 'react';
import { PhoneCall } from 'lucide-react';
import { Calendar, CalendarEvent, calendarY } from '../../../components/standard';
import { viewerTimezoneLabel } from '../../../utils/datetime';
import { DURACION, ubicar } from '../confirmar/VistaCalendario';
import { cuandoEs } from '../confirmar/propiedades';
import { TONO_SEGMENTO } from '../confirmar/Celda';
import { ESTADOS, estadoDeLlamada, primerNombre } from './estado';
import HuecosDelDia, { huecosPorDia } from './HuecosSalesMax';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const SIN_HUECOS = [];
const HECHAS = new Set(['asistio', 'segunda', 'no_show', 'cancelo']);

function Etiquetas({ a, estado, persona, equipo }) {
    const e = ESTADOS[estado];
    const extra = a.tipo_llamada === 'segunda' ? '2ª' : a.tipo_llamada === 'momentum' ? 'Momentum' : null;
    return (
        <span className="cv-ev__chips">
            <i className="cv-chip cv-chip--fuerte" style={{ '--c': e.color }}><b className={`vc-punto${e.late ? ' vc-punto--late' : ''}`} />{e.titulo}</i>
            {equipo && persona && <i className="cv-chip" style={{ '--c': persona.color }}><i className="cv-ini">{persona.nombre[0]}</i>{primerNombre(persona.nombre)}</i>}
            {extra && <i className="cv-chip" style={{ '--c': 'var(--cl-lila, #7D8BFF)' }}><PhoneCall />{extra}</i>}
            {a.segmento && <i className="cv-chip cv-chip--fuerte" style={{ '--c': TONO_SEGMENTO[a.segmento] }}>{a.segmento}</i>}
        </span>
    );
}

/** `huecos`: { bloques, dia(iso) } de `useBloques`. `deQuien`: el nombre si son de otra persona. `onHueco(iso)`: abre ese día; sin él, solo se ven. */
export default function LlamadasCalendario({ filas, periodo, hoy, ahora, alto, equipo, personas, seleccionada, onAbrir, huecos, deQuien = null, onHueco }) {
    const caja = useRef(null);
    const nDias = periodo.dias.length;
    const ahoraMin = (() => { const d = new Date(ahora); return d.getHours() * 60 + d.getMinutes(); })();
    const color = new Map(personas.map(p => [p.id, p]));

    const porDia = new Map();
    filas.forEach(a => { const c = cuandoEs(a); if (!porDia.has(c.dia)) porDia.set(c.dia, []); porDia.get(c.dia).push({ a, minuto: c.minuto, hora: c.hora }); });
    const claves = periodo.dias.map(iso);
    const minutos = claves.flatMap(k => (porDia.get(k) || []).map(x => x.minuto));
    const libres = useMemo(() => huecosPorDia(huecos.bloques), [huecos.bloques]);
    const aLaVista = claves.flatMap(k => libres[k] || SIN_HUECOS);
    const desde = Math.max(0, Math.min(8, Math.floor(Math.min(...minutos, ...aLaVista.map(h => h.a), 8 * 60) / 60)));
    const hasta = Math.min(24, Math.max(21, Math.ceil(Math.max(...minutos.map(m => m + DURACION), ...aLaVista.map(h => h.b), 0) / 60)));

    const days = periodo.dias.map((d, i) => {
        const k = claves[i], del = porDia.get(k) || [];
        const hechas = del.filter(x => HECHAS.has(estadoDeLlamada(x.a, ahora))).length;
        const caption = !del.length ? 'sin llamadas' : nDias <= 3 ? `${hechas} de ${del.length} reportadas` : `${hechas}/${del.length}`;
        return { key: k, weekday: DIAS[d.getDay()], number: d.getDate(), today: k === hoy, caption, finde: d.getDay() % 6 === 0 };
    });

    // Arranca una hora antes de ahora si hoy está a la vista; si no, en lo primero del día.
    const primera = minutos.length || aLaVista.length ? Math.min(...minutos, ...aLaVista.map(h => h.a)) : null;
    const hoyVisible = claves.includes(hoy);
    useLayoutEffect(() => {
        if (!caja.current) return;
        const objetivo = hoyVisible ? ahoraMin - 60 : primera != null ? primera - 30 : 9 * 60;
        caja.current.scrollTop = Math.max(0, calendarY(objetivo, desde, alto));
    }, [periodo.rotulo, alto, nDias, equipo, desde]); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div ref={caja} className={`cv-semana cv-cal ll-cal cv-cal--d${nDias}${nDias >= 5 ? ' cv-cal--angosto' : ''}`}>
            <Calendar days={days} startHour={desde} endHour={hasta} hourHeight={alto} zoneLabel={viewerTimezoneLabel()} minWidth={nDias >= 5 ? 860 : 0}
                nowMinutes={ahoraMin}
                columnProps={(day) => ({ 'data-finde': day.finde || undefined })}
                renderColumn={(day) => [libres[day.key] && <HuecosDelDia key="huecos" huecos={libres[day.key]} info={huecos.dia(day.key)} ahora={ahora}
                    desde={desde} hasta={hasta} alto={alto} quien={deQuien} onAbrir={onHueco && (() => onHueco(day.key))} />, ubicar(porDia.get(day.key) || []).map(({ a, minuto, hora, izq, ancho, carril }) => {
                    const estado = estadoDeLlamada(a, ahora);
                    const persona = color.get(String(a.closer_id));
                    const tono = equipo && persona ? persona.color : ESTADOS[estado].color;
                    const nombre = a.lead_name || 'Sin nombre';
                    const quien = equipo && persona ? ` · ${persona.nombre}` : '';
                    return (
                        <div key={a.id} role="button" tabIndex={0} aria-label={`${hora} ${nombre}, ${ESTADOS[estado].titulo}${quien}`}
                            onClick={() => onAbrir(a)} onKeyDown={(e) => { if (e.key === 'Enter') onAbrir(a); }}>
                            <CalendarEvent
                                className={`cv-ev${seleccionada === a.id ? ' cv-ev--sel' : ''}${HECHAS.has(estado) ? ' cv-ev--pasada' : ''}`}
                                style={{ '--c': tono, '--h': `${DURACION / 60 * alto - 3}px`, left: `calc(${izq}% + 3px)`, right: 'auto', width: `calc(${ancho}% - 6px)`, zIndex: 1 + carril }}
                                top={calendarY(Math.min(Math.max(minuto, desde * 60), hasta * 60 - DURACION), desde, alto) + 1}
                                height={DURACION / 60 * alto - 3}
                                title={<><span className="cv-ev__h">{hora}</span>{nombre}</>}
                                line={<Etiquetas a={a} estado={estado} persona={persona} equipo={equipo} />}
                                tooltip={`${nombre} · ${hora}|${ESTADOS[estado].titulo}${quien}`} />
                        </div>
                    );
                })]} />
        </div>
    );
}
