// La pista: los siete días hasta la clase con lo que se manda a mano, lo que sale solo y los anuncios.
import { AlertTriangle, Check, ChevronRight, Circle, Megaphone, MessageCircle, Pause, Plus, Send, Video } from 'lucide-react';
import { useReloj, useWk } from './contexto';
import { Hueso, Ico, plural } from './piezas';
import { diaDe, hoyTaller, sumarDias } from './datos/useMensajes';
import { ZONA_TALLER, horaEn } from './datos/useWorkshopDari';
import { landingsMal } from './datos/links';

const DIAS = 7;
const POR_DIA = 3;
const SEM = new Intl.DateTimeFormat('es', { weekday: 'short', timeZone: 'UTC' });
const MES = new Intl.DateTimeFormat('es', { month: 'short', timeZone: 'UTC' });
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1).replace('.', '');
const entre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

const SOLOS = {
    salio: { c: 'sent', Icono: Check }, saliendo: { c: 'sent', Icono: Send }, programado: { c: 'wait', Icono: Circle },
    no_salio: { c: 'late', Icono: AlertTriangle, nota: 'no salió' }, pausado: { c: 'fix', Icono: Pause, nota: 'pausado' }, sin_programar: { c: 'fix', Icono: Pause, nota: 'sin programar' },
};
const PESO = ['no_salio', 'sin_programar', 'pausado', 'saliendo', 'programado', 'salio'];

/** Lo que sale solo ese día, un renglón por flujo: «Recordatorios de la clase · 3 mensajes». */
function solosDe(envios, invitaciones, f) {
    const flujos = new Map();
    const filas = [...envios.filter((e) => e.cu && diaDe(e.cu) === f), ...invitaciones.filter((i) => i.dia === f).map((i) => ({ flujo: 'invitacion', f: 'Invitación', st: 'programado', cu: null, n: i.n, hora: i.hora }))];
    filas.forEach((e) => {
        const clave = e.flujo ?? e.f;
        if (!flujos.has(clave)) flujos.set(clave, { clave, flujo: e.flujo, nombre: e.f, filas: [] });
        flujos.get(clave).filas.push(e);
    });
    return [...flujos.values()].map((x) => {
        const st = PESO.find((p) => x.filas.some((e) => e.st === p)) || 'programado';
        const horas = x.filas.map((e) => e.hora || horaEn(e.cu, ZONA_TALLER));
        const cuantos = x.filas.reduce((s, e) => s + (e.z?.enviados || 0), 0);
        return { ...x, ...SOLOS[st], texto: x.filas.length > 1 ? `${horas[0]} · ${x.filas.length} mensajes` : `${horas[0]}${cuantos ? ` · ${cuantos}` : ''}` };
    });
}

function Chip({ m }) {
    const { verMensaje } = useWk();
    return (
        <button type="button" className={`ch ${m.c}`} onClick={() => verMensaje(m.id)} data-tip={`${m.titulo}|${m.estado}`}>
            <Ico de={m.Icono} s /><span className="el">{m.titulo}</span><small className="el">{m.hora}{m.nota && <span className="xt"> {m.nota}</span>}</small>
        </button>
    );
}

function Anuncios() {
    const { landings, ir } = useWk();
    const lista = landings?.landings;
    const mal = landingsMal(landings);
    if (!lista && !landings?.error) return <div className="ads ads--va">Revisando las landings…</div>;
    const n = (lista || []).reduce((s, l) => s + l.anuncios, 0);
    if (!n) return <button type="button" className="ads ads--no" onClick={() => ir('links')}><Ico de={AlertTriangle} s />{landings?.error || 'Ningún anuncio activo lleva a una landing'}</button>;
    return (
        <button type="button" className={`ads${mal.length ? ' ads--mal' : ''}`} onClick={() => ir('links')}>
            <Ico de={mal.length ? AlertTriangle : Check} s />{plural(n, 'anuncio')}<Ico de={ChevronRight} s />{plural(lista.length, 'landing')}<Ico de={ChevronRight} s />
            {mal.length ? `${mal.length} sin el grupo de nuevos` : 'Grupo de nuevos'}
        </button>
    );
}

/** Dónde va la línea de ahora, en días desde el primero de la pista (con la hora de Brasil). */
function Ahora({ desde }) {
    const ahora = useReloj();
    const [h, m] = horaEn(new Date(ahora).toISOString(), ZONA_TALLER).split(':').map(Number);
    const x = entre(desde, diaDe(new Date(ahora))) + (h * 60 + m) / 1440;
    return x >= 0 && x <= DIAS ? <div className="now" style={{ left: `calc(104px + (100% - 104px) / ${DIAS} * ${x})` }} /> : null;
}

export default function Pista() {
    const { taller, guion, envios, invitaciones, abrirCajon, ir } = useWk();
    const hoy = hoyTaller();
    // Arranca 5 días antes de la clase; el lunes de una clase del domingo, 6, para que hoy siempre se vea.
    const desde = sumarDias(taller.date, Math.max(-6, Math.min(-5, entre(taller.date, hoy))));
    const dias = Array.from({ length: DIAS }, (_, i) => {
        const f = sumarDias(desde, i);
        const clase = f === taller.date;
        const msgs = guion.filter((m) => m.f === f);
        return { f, clase, msgs, num: Number(f.slice(8)), lab: f === hoy ? 'Hoy' : mayus(SEM.format(new Date(f))), c: f === hoy ? 'hoyc' : clase ? 'clc' : '', puede: f >= hoy && !clase && msgs.length < POR_DIA };
    });
    const meses = [...new Set([dias[0].f, dias[DIAS - 1].f].map((f) => mayus(MES.format(new Date(f)))))];
    const abrirSolo = (x) => ir('broadcasts', x.flujo === 'invitacion' ? { bc: 'invitacion' } : { bc: 'flujos', flujo: x.flujo });
    return (
        <section className="pis" aria-label="Todo lo que pasa hasta la clase">
            <div className="car"><span>{meses.join(' / ')}</span></div>
            {dias.map((d) => <div key={d.f} className={`dia ${d.c}`}><b>{d.num}</b><span className="t2">{d.lab}</span>{d.clase && <><span className="k-sp" /><Ico de={Video} className="mg" titulo="Día de la clase" /></>}</div>)}
            <div className="car"><Ico de={MessageCircle} />A mano</div>
            {dias.map((d) => (
                <div key={d.f} className={`cel sc ${d.c}`} data-d={`${d.lab} ${d.num}`}>
                    {d.msgs.map((m) => <Chip key={m.id} m={m} />)}
                    {d.clase && <div className="hoy-clase"><Ico de={Video} s />{taller.inicio_at ? horaEn(taller.inicio_at, ZONA_TALLER) : ''} Clase</div>}
                    {d.puede && <button type="button" className="mas" aria-label={`Nuevo mensaje el ${d.num}`} data-tip="Nuevo mensaje" onClick={() => abrirCajon('nuevo', { dias: entre(taller.date, d.f) })}><Ico de={Plus} s /></button>}
                </div>
            ))}
            <div className="car"><Ico de={Send} />Solos</div>
            {dias.map((d) => (
                <div key={d.f} className={`cel sc ${d.c}`} data-d={`${d.lab} ${d.num}`}>
                    {!envios ? <Hueso alto="44px" /> : solosDe(envios, invitaciones, d.f).map((x) => (
                        <button key={x.clave} type="button" className={`ch auto ${x.c}`} onClick={() => abrirSolo(x)} data-tip={x.nombre}>
                            <Ico de={x.Icono} s /><span className="el">{x.nombre}</span><small className="el">{x.texto}{x.nota && <span className="xt"> {x.nota}</span>}</small>
                        </button>
                    ))}
                </div>
            ))}
            <div className="car"><Ico de={Megaphone} />Anuncios</div>
            <Anuncios />
            <div />
            <Ahora desde={desde} />
        </section>
    );
}
