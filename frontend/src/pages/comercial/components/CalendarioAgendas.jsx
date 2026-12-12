import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { parseUtcIso } from '../../../utils/datetime';
import { ChipTono } from './RevisarLista';
import { segmentoDe } from './tablasDef';
import './calendarioAgendas.css';

/**
 * Las agendas de Revisar como calendario (Mario, 12/12/2026: «una visión tipo calendario para ver las llamadas
 * que tenemos, y que se vea closer, estado, segmento»). Muestra las mismas filas que la lista —el período, los
 * filtros y la búsqueda de la barra— repartidas por día: semana (cada llamada con su hora, cliente, closer,
 * estado y segmento) o mes (la hora y el cliente, con el color del closer). Tocar una llamada abre el lead.
 *
 * La `fecha` de una agenda es un instante en UTC (ver `cuandoDe`): se pasa a la hora de quien mira.
 */

const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
    'Octubre', 'Noviembre', 'Diciembre'];
// Un color por closer, siempre el mismo dentro de la vista (por orden alfabético).
const PALETA = ['cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6', 'warning', 'info'];
const EN_MES = 3;

const dos = (n) => String(n).padStart(2, '0');
const claveDia = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const sumarDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const lunesDe = (d) => sumarDias(d, -((d.getDay() + 6) % 7));
const primerNombre = (s) => (s || '').trim().split(/\s+/)[0] || '—';

/** Las llamadas con su instante local, por día. */
const porDia = (filas) => {
    const dias = new Map();
    filas.forEach((fila) => {
        const cuando = parseUtcIso(fila.fecha);
        if (!cuando) return;
        const k = claveDia(cuando);
        if (!dias.has(k)) dias.set(k, []);
        dias.get(k).push({ fila, cuando });
    });
    dias.forEach(l => l.sort((a, b) => a.cuando - b.cuando));
    return dias;
};

/** El día en que abre: hoy si cae entre las llamadas, si no el de la primera. */
const diaInicial = (dias) => {
    const hoy = new Date();
    const claves = [...dias.keys()].sort();
    if (!claves.length || (claves[0] <= claveDia(hoy) && claveDia(hoy) <= claves[claves.length - 1])) return hoy;
    const [y, m, d] = claves[0].split('-').map(Number);
    return new Date(y, m - 1, d);
};

const Segmento = ({ fila }) => {
    const s = segmentoDe(fila);
    return s && s.length === 1 ? <span className={`cal-seg cal-seg--${s.toLowerCase()}`} title={`Segmento ${s}`}>{s}</span> : null;
};

const Llamada = ({ item, color, onAbrir }) => {
    const { fila, cuando } = item;
    const hora = `${dos(cuando.getHours())}:${dos(cuando.getMinutes())}`;
    return (
        <button type="button" className="cal-llamada" style={{ '--c': `var(--${color})` }} onClick={() => onAbrir(fila)}
            title={`${hora} · ${fila.cliente || 'Sin nombre'} · ${fila.closer || 'Sin closer'} · ${fila.post_call?.label || ''}`}>
            <span className="cal-fila1">
                <span className="cal-hora num">{hora}</span>
                <Segmento fila={fila} />
            </span>
            <span className="cal-cliente trunc">{fila.cliente || 'Sin nombre'}</span>
            <span className="cal-closer trunc"><span className="cal-punto" aria-hidden="true" />{primerNombre(fila.closer)}</span>
            {fila.post_call && <span className="cal-estado"><ChipTono chip={fila.post_call} sinTitulo /></span>}
        </button>
    );
};

const Semana = ({ inicio, dias, colorDe, onAbrir, hoy }) => (
    <div className="cal-semana">
        {Array.from({ length: 7 }, (_, i) => {
            const d = sumarDias(inicio, i), k = claveDia(d), lista = dias.get(k) || [];
            return (
                <section key={k} className={`cal-col${k === hoy ? ' is-hoy' : ''}`} aria-label={`${DIAS[i]} ${d.getDate()}`}>
                    <header className="cal-col-cab">
                        <span className="cal-dia">{DIAS[i]}</span>
                        <span className="cal-num num">{d.getDate()}</span>
                        {lista.length > 0 && <span className="cal-cuenta num">{lista.length}</span>}
                    </header>
                    <div className="cal-col-cuerpo">
                        {lista.map(it => <Llamada key={it.fila.id ?? `${k}-${it.cuando.getTime()}-${it.fila.cliente}`}
                            item={it} color={colorDe(it.fila.closer)} onAbrir={onAbrir} />)}
                    </div>
                </section>
            );
        })}
    </div>
);

const Mes = ({ ancla, dias, colorDe, onAbrir, onVerSemana, hoy }) => {
    const inicio = lunesDe(new Date(ancla.getFullYear(), ancla.getMonth(), 1));
    const fin = new Date(ancla.getFullYear(), ancla.getMonth() + 1, 0);
    const semanas = Math.ceil((((fin - inicio) / 864e5) + 1) / 7);
    return (
        <div className="cal-mes">
            {DIAS.map(d => <span key={d} className="cal-mes-dia">{d}</span>)}
            {Array.from({ length: semanas * 7 }, (_, i) => {
                const d = sumarDias(inicio, i), k = claveDia(d), lista = dias.get(k) || [];
                const fuera = d.getMonth() !== ancla.getMonth();
                return (
                    <div key={k} className={`cal-celda${fuera ? ' is-fuera' : ''}${k === hoy ? ' is-hoy' : ''}`}>
                        <span className="cal-num num">{d.getDate()}</span>
                        {lista.slice(0, EN_MES).map(({ fila, cuando }) => (
                            <button key={fila.id ?? `${k}-${cuando.getTime()}-${fila.cliente}`} type="button" className="cal-mini"
                                style={{ '--c': `var(--${colorDe(fila.closer)})` }} onClick={() => onAbrir(fila)}
                                title={`${fila.cliente || 'Sin nombre'} · ${fila.closer || 'Sin closer'} · ${fila.post_call?.label || ''}`}>
                                <span className="cal-punto" aria-hidden="true" />
                                <span className="num">{`${dos(cuando.getHours())}:${dos(cuando.getMinutes())}`}</span>
                                <span className="trunc">{primerNombre(fila.cliente)}</span>
                                <Segmento fila={fila} />
                            </button>
                        ))}
                        {lista.length > EN_MES && (
                            <button type="button" className="cal-mas" onClick={() => onVerSemana(d)}>+{lista.length - EN_MES}</button>
                        )}
                    </div>
                );
            })}
        </div>
    );
};

const CalendarioAgendas = ({ filas, onAbrirFila }) => {
    const reducir = useReducedMotion();
    const dias = useMemo(() => porDia(filas), [filas]);
    const [modo, setModo] = useState('semana');
    const [ancla, setAncla] = useState(() => diaInicial(dias));
    const closers = useMemo(() => [...new Set(filas.map(f => f.closer || 'Sin closer'))].sort((a, b) => a.localeCompare(b, 'es')), [filas]);
    const colorDe = (c) => (c ? PALETA[closers.indexOf(c) % PALETA.length] || 'idle' : 'idle');
    const hoy = claveDia(new Date());

    const inicioSemana = lunesDe(ancla);
    const mover = (n) => setAncla(a => (modo === 'semana' ? sumarDias(a, 7 * n) : new Date(a.getFullYear(), a.getMonth() + n, 1)));
    const finSemana = sumarDias(inicioSemana, 6);
    const titulo = modo === 'semana'
        ? `${inicioSemana.getDate()}${inicioSemana.getMonth() !== finSemana.getMonth() ? ` ${MESES[inicioSemana.getMonth()]}` : ''} – ${finSemana.getDate()} ${MESES[finSemana.getMonth()]}`
        : `${MESES_LARGOS[ancla.getMonth()]} ${ancla.getFullYear()}`;
    const clave = modo === 'semana' ? claveDia(inicioSemana) : `${ancla.getFullYear()}-${ancla.getMonth()}`;

    return (
        <div className="cal">
            <div className="cal-barra">
                <div className="cal-nav">
                    <button type="button" className="cal-flecha" aria-label="Anterior" onClick={() => mover(-1)}><ChevronLeft size={16} /></button>
                    <button type="button" className="cal-flecha" aria-label="Siguiente" onClick={() => mover(1)}><ChevronRight size={16} /></button>
                    <button type="button" className="cal-hoy" onClick={() => setAncla(new Date())}>Hoy</button>
                    <span className="cal-titulo">{titulo}</span>
                </div>
                <div className="cal-closers" aria-label="Closers">
                    {closers.map(c => (
                        <span key={c} className="cal-closer" style={{ '--c': `var(--${colorDe(c)})` }}>
                            <span className="cal-punto" aria-hidden="true" />{primerNombre(c)}
                        </span>
                    ))}
                </div>
                <div className="seg" role="group" aria-label="Vista del calendario">
                    <button type="button" aria-pressed={modo === 'semana'} onClick={() => setModo('semana')}>Semana</button>
                    <button type="button" aria-pressed={modo === 'mes'} onClick={() => setModo('mes')}>Mes</button>
                </div>
            </div>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div key={`${modo}-${clave}`} initial={reducir ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }} exit={reducir ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}>
                    {modo === 'semana'
                        ? <Semana inicio={inicioSemana} dias={dias} colorDe={colorDe} onAbrir={onAbrirFila} hoy={hoy} />
                        : <Mes ancla={ancla} dias={dias} colorDe={colorDe} onAbrir={onAbrirFila} hoy={hoy}
                            onVerSemana={(d) => { setAncla(d); setModo('semana'); }} />}
                </motion.div>
            </AnimatePresence>
        </div>
    );
};

export default CalendarioAgendas;
