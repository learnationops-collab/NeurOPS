// El calendario de la semana del taller (ADR-W615), al estilo de Google Calendar: un bloque por mensaje (o por
// mensaje de Dari + automático a la misma hora). Se arrastra a otro día u otra hora; un clic en un hueco crea uno.
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Calendar, CalendarEvent, calendarY } from '../../../../components/standard';
import { ESTADO_META, acomodar, bloquesDe, diaCorto, hhmm, numeroDia } from './embudoApi';

const DESDE = 8, HASTA = 24, ALTO_HORA = 48, ALTO_EV = 22, DURA_VIVO = 90;

function claseDe(b) {
    const dari = b.items.some((i) => i.fuente === 'dari'), auto = b.items.some((i) => i.fuente === 'auto');
    return clsx('emb-ev', dari && auto ? 'emb-ev--ambos' : auto ? 'emb-ev--auto' : 'emb-ev--dari',
        b.items.every((i) => i.bloqueado || i.enviado) && 'emb-ev--salio',
        b.items.some((i) => i.fuente === 'auto' && i.estado === 'borrador') && 'emb-ev--borrador');
}

function marcaDe(b) {
    const plantilla = b.items.find((i) => i.tipo === 'plantilla');
    const meta = plantilla && ESTADO_META[plantilla.meta];
    return meta ? <i className="emb-ev__meta" style={{ background: meta.color }} aria-label={meta.texto} /> : null;
}

const tituloDe = (b) => b.items.map((i) => i.titulo).filter((t, k, a) => a.indexOf(t) === k).join(' · ');

export default function CalendarioEmbudo({ semana, dias, seleccion, onElegir, onMover, onNuevo, onDia }) {
    const [arrastre, setArrastre] = useState(null);
    const datos = useRef(null);
    const bloques = bloquesDe(semana.items);
    const inicio = semana.taller.inicio;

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
            const crudo = DESDE * 60 + ((e.clientY - r.top) / ALTO_HORA) * 60;
            const minuto = Math.min(HASTA * 60 - paso, Math.max(DESDE * 60, Math.round(crudo / paso) * paso));
            d.dia = dia; d.minuto = minuto;
            setArrastre({ key: d.bloque.key, dia, minuto, x: e.clientX, y: e.clientY });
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
    }, [arrastre, onElegir, onMover]);

    const empezar = (e, bloque) => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (bloque.items.some((i) => i.bloqueado)) { onElegir(bloque, e.currentTarget.getBoundingClientRect()); return; }
        datos.current = { bloque, nodo: e.currentTarget, x0: e.clientX, y0: e.clientY, movio: false };
        setArrastre({ key: bloque.key, dia: bloque.dia, minuto: bloque.minuto });
    };

    const dentro = (m) => Math.min(Math.max(m, DESDE * 60), HASTA * 60 - 15);
    const columna = (dia) => {
        const lista = acomodar(bloques.filter((b) => b.dia === dia), ALTO_EV, ALTO_HORA);
        return (
            <>
                {dia === 0 && inicio != null && (
                    <div className="emb-vivo" style={{ top: calendarY(inicio, DESDE, ALTO_HORA), height: (DURA_VIVO / 60) * ALTO_HORA }}>Taller en vivo</div>
                )}
                {lista.map((b) => {
                    const movido = arrastre?.key === b.key && datos.current?.movio;
                    const ancho = 100 / b.cols;
                    const angosto = dias.length > 1 && b.cols > 2;
                    return (
                        <CalendarEvent key={b.key} top={calendarY(dentro(b.minuto), DESDE, ALTO_HORA)} height={ALTO_EV}
                            className={clsx(claseDe(b), seleccion === b.key && 'emb-ev--sel', movido && 'emb-ev--fantasma', angosto && 'emb-ev--angosto')}
                            style={{ left: `calc(${b.col * ancho}% + 2px)`, width: `calc(${ancho}% - 4px)`, right: 'auto' }}
                            title={<><span className="emb-ev__hora">{hhmm(b.minuto)}</span>{!angosto && tituloDe(b)}</>}
                            marker={marcaDe(b)} tooltip={`${hhmm(b.minuto)} · ${tituloDe(b)}`}
                            role="button" tabIndex={0} aria-label={`${hhmm(b.minuto)} ${tituloDe(b)}`}
                            onPointerDown={(e) => empezar(e, b)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onElegir(b, e.currentTarget.getBoundingClientRect()); } }} />
                    );
                })}
                {arrastre && datos.current?.movio && arrastre.dia === dia && (
                    <div className="emb-sombra" style={{ top: calendarY(arrastre.minuto, DESDE, ALTO_HORA), height: ALTO_EV }}>{hhmm(arrastre.minuto)}</div>
                )}
            </>
        );
    };

    const days = dias.map((d) => ({
        key: d.dia, weekday: diaCorto(d.fecha), number: numeroDia(d.fecha), today: d.dia === 0,
        caption: d.dia === 0 ? 'Taller' : undefined,
        extra: <button type="button" className="emb-dia-btn" onClick={() => onDia(d.dia)} aria-label={`Ver solo el ${diaCorto(d.fecha)}`} />,
    }));

    return (
        <Calendar className="emb-cal" days={days} startHour={DESDE} endHour={HASTA} hourHeight={ALTO_HORA} zoneLabel="AR"
            minWidth={dias.length > 1 ? 860 : 0} renderColumn={(d) => columna(d.key)}
            columnProps={(d) => ({
                'data-emb-dia': d.key,
                onClick: (e) => {
                    if (e.target !== e.currentTarget) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    onNuevo(d.key, Math.round((DESDE * 60 + ((e.clientY - r.top) / ALTO_HORA) * 60) / 15) * 15);
                },
            })} />
    );
}
