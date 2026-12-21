// El calendario de la semana del taller (ADR-W615, W620), al estilo de Google Calendar: un bloque por momento, con
// las marcas de por dónde sale (Grupo, Respondieron, Todos). Tres o más seguidos van en una pila que se abre en lista.
// Se arrastra a otro día u otra hora (la pila, entera); un clic en un hueco crea uno. Lo que ya salió queda fijo.
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Calendar, CalendarEvent, calendarY } from '../../../../components/standard';
import { ESTADO_META, SALIDAS, acomodar, apilar, bloquesDe, diaCorto, fijo, hhmm, numeroDia, resultadoDe, salidaDe } from './embudoApi';

const HASTA = 24, ALTO_HORA = 48, ALTO_EV = 22, DURA_VIVO = 90, ANCHO_TALLER = 1.8;
const SEP = (ALTO_EV / ALTO_HORA) * 60;   // a menos de esto, dos bloques se pisarían

function claseDe(b) {
    const s = new Set(b.items.map(salidaDe));
    const dari = s.has('grupo'), auto = s.size > (dari ? 1 : 0);
    return clsx('emb-ev', dari && auto ? 'emb-ev--ambos' : auto ? 'emb-ev--auto' : 'emb-ev--dari',
        b.items.every(fijo) && 'emb-ev--salio',
        b.items.some((i) => i.fuente === 'auto' && i.estado === 'borrador') && 'emb-ev--borrador');
}

const marcas = (items) => [...new Set(items.map(salidaDe))].map((k) => (
    <i key={k} className="emb-marca" style={{ '--k': SALIDAS[k].color }}>{SALIDAS[k].texto}</i>
));

function metaDe(b) {
    const plantilla = b.items.find((i) => i.tipo === 'plantilla');
    const meta = plantilla && ESTADO_META[plantilla.meta];
    return meta ? <i className="emb-ev__meta" style={{ background: meta.color }} aria-label={meta.texto} /> : null;
}

function resultadoCorto(b) {
    const r = b.items.map(resultadoDe).find(Boolean);
    if (r) return <span className="emb-ev__res"><Check aria-hidden="true" />{r.pctLeido}% leído</span>;
    return b.items.some((i) => i.enviado) ? <span className="emb-ev__res"><Check aria-hidden="true" />pegado</span> : null;
}

const tituloDe = (b) => b.items.map((i) => i.titulo).filter((t, k, a) => a.indexOf(t) === k).join(' · ');

function tituloPila(p) {
    const palabra = p.items[0].titulo.split(/[ ·]/)[0];
    const igual = p.pila.every((b) => b.items.every((i) => i.titulo.startsWith(palabra)));
    return igual ? `${palabra}s ×${p.pila.length}` : `${p.pila.length} mensajes`;
}

export default function CalendarioEmbudo({ semana, dias, seleccion, onElegir, onMover, onNuevo, onDia }) {
    const [arrastre, setArrastre] = useState(null);
    const datos = useRef(null);
    const inicio = semana.taller.inicio;
    const soloLeer = semana.pasado;
    // Las horas arrancan una antes del primer mensaje: sin la mañana vacía.
    const primero = Math.min(...semana.items.map((i) => i.minuto), inicio ?? 24 * 60, 13 * 60);
    const desde = Math.max(6, Math.floor(primero / 60) - 1);

    useEffect(() => {
        if (!arrastre) return undefined;
        const mover = (e) => {
            const d = datos.current;
            if (!d.movio && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
            d.movio = true;
            const col = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.dataset?.embDia != null);
            if (!col) return;
            const dia = Number(col.dataset.embDia), paso = dia === 0 ? 5 : 15;
            const r = col.getBoundingClientRect();
            const crudo = desde * 60 + ((e.clientY - r.top) / ALTO_HORA) * 60;
            const minuto = Math.min(HASTA * 60 - paso, Math.max(desde * 60, Math.round(crudo / paso) * paso));
            d.dia = dia; d.minuto = minuto;
            setArrastre({ key: d.bloque.key, dia, minuto });
        };
        const soltar = () => {
            const d = datos.current;
            datos.current = null;
            setArrastre(null);
            if (!d.movio) onElegir(d.bloque, d.nodo.getBoundingClientRect());
            else if (d.dia != null && (d.dia !== d.bloque.dia || d.minuto !== d.bloque.minuto)) onMover(d.bloque, d.dia, d.minuto);
        };
        window.addEventListener('pointermove', mover);
        window.addEventListener('pointerup', soltar, { once: true });
        return () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); };
    }, [arrastre, onElegir, onMover, desde]);

    const empezar = (e, bloque) => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (soloLeer || bloque.items.some(fijo)) { onElegir(bloque, e.currentTarget.getBoundingClientRect()); return; }
        datos.current = { bloque, nodo: e.currentTarget, x0: e.clientX, y0: e.clientY, movio: false };
        setArrastre({ key: bloque.key, dia: bloque.dia, minuto: bloque.minuto });
    };
    const teclas = (e, b) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onElegir(b, e.currentTarget.getBoundingClientRect()); } };

    const y = (m) => calendarY(Math.min(Math.max(m, desde * 60), HASTA * 60 - 15), desde, ALTO_HORA);
    const altoDe = (b) => (b.pila ? Math.max(ALTO_EV * 2, ((b.hasta - b.minuto) / 60) * ALTO_HORA + ALTO_EV) : ALTO_EV);
    const columna = (dia) => {
        const lista = acomodar(apilar(bloquesDe(semana.items.filter((i) => i.dia === dia)), SEP), altoDe, ALTO_HORA);
        return (
            <>
                {dia === 0 && inicio != null && (
                    <div className="emb-vivo" style={{ top: y(inicio), height: (DURA_VIVO / 60) * ALTO_HORA }}>
                        <span>Taller en vivo · {hhmm(inicio)}–{hhmm(inicio + DURA_VIVO)}</span>
                    </div>
                )}
                {lista.map((b) => {
                    const movido = arrastre?.key === b.key && datos.current?.movio;
                    const ancho = 100 / b.cols;
                    const angosto = dias.length > 1 && b.cols > 2;
                    const sel = seleccion === b.key || (b.pila && b.pila.some((x) => x.key === seleccion));
                    const comun = {
                        top: y(b.minuto), height: altoDe(b), role: 'button', tabIndex: 0,
                        style: { left: `calc(${b.col * ancho}% + 2px)`, width: `calc(${ancho}% - 4px)`, right: 'auto' },
                        onPointerDown: (e) => empezar(e, b), onKeyDown: (e) => teclas(e, b),
                    };
                    if (b.pila) {
                        return (
                            <CalendarEvent key={b.key} {...comun} className={clsx('emb-ev emb-ev--pila', sel && 'emb-ev--sel', movido && 'emb-ev--fantasma')}
                                title={<><span className="emb-ev__hora">{hhmm(b.minuto)}–{hhmm(b.hasta)}</span><span className="emb-ev__tit">{tituloPila(b)}</span></>}
                                line={b.pila.map((x) => hhmm(x.minuto)).join(' · ')} aria-label={`${b.pila.length} mensajes de ${hhmm(b.minuto)} a ${hhmm(b.hasta)}`} />
                        );
                    }
                    return (
                        <CalendarEvent key={b.key} {...comun}
                            className={clsx(claseDe(b), sel && 'emb-ev--sel', movido && 'emb-ev--fantasma', angosto && 'emb-ev--angosto')}
                            title={<><span className="emb-ev__hora">{hhmm(b.minuto)}</span>{!angosto && <span className="emb-ev__tit">{tituloDe(b)}</span>}
                                {!angosto && resultadoCorto(b)}{!angosto && marcas(b.items)}</>}
                            marker={metaDe(b)} tooltip={`${hhmm(b.minuto)} · ${tituloDe(b)}`} aria-label={`${hhmm(b.minuto)} ${tituloDe(b)}`} />
                    );
                })}
                {arrastre && datos.current?.movio && arrastre.dia === dia && (
                    <div className="emb-sombra" style={{ top: y(arrastre.minuto), height: ALTO_EV }}>{hhmm(arrastre.minuto)}</div>
                )}
            </>
        );
    };

    const days = dias.map((d) => {
        const n = semana.items.filter((i) => i.dia === d.dia).length;
        return {
            key: d.dia, weekday: diaCorto(d.fecha), number: numeroDia(d.fecha), today: d.dia === 0,
            grow: d.dia === 0 && dias.length > 1 ? ANCHO_TALLER : 1,
            caption: n ? `${n} ${soloLeer ? 'enviados' : n === 1 ? 'envío' : 'envíos'}` : (d.dia === 0 ? 'Taller' : ''),
            extra: <button type="button" className="emb-dia-btn" onClick={() => onDia(d.dia)} aria-label={`Ver solo el ${diaCorto(d.fecha)}`} />,
        };
    });

    return (
        <Calendar className={clsx('emb-cal', soloLeer && 'emb-cal--pasado')} days={days} startHour={desde} endHour={HASTA} hourHeight={ALTO_HORA}
            zoneLabel="AR" minWidth={dias.length > 1 ? 900 : 0} renderColumn={(d) => columna(d.key)}
            columnProps={(d) => ({
                'data-emb-dia': d.key,
                onClick: (e) => {
                    if (soloLeer || e.target !== e.currentTarget) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    onNuevo(d.key, Math.round((desde * 60 + ((e.clientY - r.top) / ALTO_HORA) * 60) / 15) * 15);
                },
            })} />
    );
}
