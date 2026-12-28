// Quién agendó y cuándo, contra lo que queda libre en el link del Workshop.
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Video } from 'lucide-react';
import { useReloj } from '../contexto';
import { Boton, Ico, plural } from '../piezas';
import { duracion } from '../datos/tiempo';
import { diaDe, hoyTaller, sumarDias } from '../datos/useMensajes';
import { ZONA_TALLER, horaEn } from '../datos/useWorkshopDari';
import { nombreDia } from '../datos/guion';

const SEM = new Intl.DateTimeFormat('es', { weekday: 'short', timeZone: 'UTC' });
const VUELTA = 188.5;
const JUNTOS = 45;   // minutos: dos llamadas así de cerca van una al lado de la otra
const CERCA = 100;   // minutos: más cerca que esto, el bloque va en un renglón para que no se tapen
const POR_VISTA = 4;

const minutoDe = (iso) => { const [h, m] = horaEn(iso, ZONA_TALLER).split(':').map(Number); return h * 60 + m; };
const iniciales = (n) => n.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Los horarios libres seguidos, en un solo bloque: [{a, b, n}] en minutos del día. */
function bloques(horarios) {
    const m = horarios.map(minutoDe).sort((a, b) => a - b);
    const paso = Math.min(60, ...m.slice(1).map((x, i) => x - m[i]).filter((x) => x > 0));
    return m.reduce((salida, x) => {
        const ultimo = salida[salida.length - 1];
        if (ultimo && x - ultimo.b <= 0) { ultimo.b = x + paso; ultimo.n += 1; } else salida.push({ a: x, b: x + paso, n: 1 });
        return salida;
    }, []);
}

/** Las llamadas del día con su carril, para que dos a la misma hora se lean las dos. */
function enCarriles(agendas) {
    const grupos = [];
    agendas.map((a) => ({ ...a, m: minutoDe(a.llamada_at) })).sort((a, b) => a.m - b.m).forEach((a) => {
        const g = grupos[grupos.length - 1];
        if (g && a.m - g[g.length - 1].m < JUNTOS) g.push(a); else grupos.push([a]);
    });
    return grupos.flatMap((g, k) => g.map((a, i) => ({
        ...a, carril: i, de: g.length, fina: [grupos[k - 1], grupos[k + 1]].some((v) => v && Math.abs(v[0].m - a.m) < CERCA),
    })));
}

export default function Agendaron({ agendas, turnos, onElegir }) {
    const ahora = useReloj();
    const [corre, setCorre] = useState(0);
    const hoy = hoyTaller();
    const conHora = agendas.filter((a) => a.llamada_at);
    const libresDe = new Map((turnos || []).map((d) => [d.dia, d]));
    const fechas = [...new Set([...conHora.map((a) => diaDe(a.llamada_at)), ...libresDe.keys()])].sort();
    while (fechas.length < 3) fechas.push(sumarDias(fechas[fechas.length - 1] || hoy, 1));
    const desde = Math.min(corre, Math.max(0, fechas.length - POR_VISTA));
    const vista = fechas.slice(desde, desde + POR_VISTA);
    const dias = vista.map((f) => ({ f, ocupados: enCarriles(conHora.filter((a) => diaDe(a.llamada_at) === f)), libres: bloques(libresDe.get(f)?.horarios || []), closers: libresDe.get(f)?.closers || [] }));
    const minutos = dias.flatMap((d) => [...d.ocupados.flatMap((o) => [o.m, o.m + 60]), ...d.libres.flatMap((l) => [l.a, l.b])]);
    const h0 = Math.min(9, Math.floor(Math.min(...minutos, 540) / 60));
    const h1 = Math.max(19, Math.ceil(Math.max(...minutos, 1140) / 60));
    const y = (m) => ((m - h0 * 60) / ((h1 - h0) * 60)) * 100;
    const libres = (turnos || []).reduce((n, d) => n + d.horarios.length, 0);
    const proxima = conHora.filter((a) => Date.parse(a.llamada_at) > ahora).sort((a, b) => Date.parse(a.llamada_at) - Date.parse(b.llamada_at))[0];
    const n = agendas.length;
    const ya = minutoDe(new Date(ahora).toISOString());
    return (
        <section className="pn agn">
            <div className="agh">
                <svg className="dn" viewBox="0 0 72 72" role="img" aria-label={`${n} agendaron, ${libres} turnos libres`}><circle cx="36" cy="36" r="30" />{n > 0 && <circle className="v" cx="36" cy="36" r="30" strokeDasharray={`${((n / (n + libres || 1)) * VUELTA).toFixed(1)} 189`} transform="rotate(-90 36 36)" />}<text x="36" y="44" textAnchor="middle">{n}</text></svg>
                <div><h3>{n === 1 ? 'Agendó' : 'Agendaron'}</h3><p className="t2">{!turnos ? 'Buscando turnos…' : libres ? plural(libres, 'turno libre', 'turnos libres') : 'Sin turnos libres'}</p></div>
                {fechas.length > POR_VISTA && <span className="f agf"><Boton tono="g" Icono={ChevronLeft} etiqueta="Días anteriores" disabled={!desde} onClick={() => setCorre(desde - 1)} /><Boton tono="g" Icono={ChevronRight} etiqueta="Días siguientes" disabled={desde + POR_VISTA >= fechas.length} onClick={() => setCorre(desde + 1)} /></span>}
            </div>
            {proxima && (
                <button type="button" className="agp" onClick={() => onElegir(proxima)}>
                    <span className="av">{iniciales(proxima.nombre)}</span><span><b className="el">{proxima.nombre}</b><small>{nombreDia(diaDe(proxima.llamada_at))} {horaEn(proxima.llamada_at, ZONA_TALLER)}, en {duracion(Date.parse(proxima.llamada_at) - ahora)}</small></span><Ico de={Video} s />
                </button>
            )}
            <div className={`cal${vista.length > 3 ? ' c4' : ''}`}>
                <div className="cah"><span />{vista.map((f) => <p key={f} className={f === hoy ? 'hoy' : ''}><small>{SEM.format(new Date(f)).replace('.', '')}</small><b>{f.slice(8)}</b></p>)}</div>
                <div className="cag">
                    <div className="hrz">{Array.from({ length: Math.floor((h1 - h0) / 2) + 1 }, (_, i) => h0 + i * 2).map((h) => <span key={h} style={{ top: `${y(h * 60)}%` }}>{h}</span>)}</div>
                    {dias.map((d) => (
                        <div key={d.f} className={`cd${d.f === hoy ? ' hoy' : ''}`}>
                            {d.f === hoy && y(ya) >= 0 && y(ya) <= 100 && <i className="aho" style={{ top: `${y(ya)}%` }} />}
                            {d.libres.map((l) => <span key={l.a} className="lb2" style={{ top: `${y(l.a)}%`, height: `max(22px, ${y(l.b) - y(l.a)}% - 3px)` }} data-tip={`${hm(l.a)} a ${hm(l.b)}, ${plural(l.n, 'turno libre', 'turnos libres')}|${d.closers.join(', ')}`}>{hm(l.a)}</span>)}
                            {d.ocupados.map((o) => (
                                <button key={o.id} type="button" className={`oc${o.fina ? ' oc--1' : ''}`} style={{ top: `${y(o.m)}%`, left: `${(o.carril / o.de) * 100}%`, right: `${100 - ((o.carril + 1) / o.de) * 100}%` }} onClick={() => onElegir(o)}
                                    aria-label={`${o.nombre}, ${hm(o.m)}`} data-tip={`${o.nombre}, ${hm(o.m)}|${o.closer ? `Con ${o.closer}` : ''}`}><b className="el">{o.nombre.split(' ')[0]}</b><small className="el">{hm(o.m)}</small></button>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
