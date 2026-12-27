// Último paso del lead, en su zona horaria. Una decisión a la vez, cada una en su vista (ADR-W676): el día en el
// calendario, la hora de ese día y confirmar. «Atrás» vuelve a la anterior. Port de rvCalendarioHTML.
// Solo se puede ir a meses con horarios; los días sin horarios quedan deshabilitados.

import { useEffect, useRef, useState } from 'react';

import { lugarDe } from '../core/catalogos';
import { claveDia, fechaClave, fechaTs, horaTxt, mesTitulo } from '../core/tiempo';
import { pad } from '../core/util';
import { Bandera, Icono, MeetLogo } from '../ui/base';
import HoraLead from './HoraLead';
import NingunHorario from './NingunHorario';
import { puedeVolver } from './pasos';

const SEMANA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
// El orden de las vistas dice de qué lado entra la nueva.
const TITULO = { dia: 'Seleccioná el día', hora: 'Seleccioná la hora', confirmar: 'Confirmá tu sesión' };
const ORDEN = { dia: 0, hora: 1, confirmar: 2 };

// Mientras llegan los horarios: el calendario con la misma forma, para que no salte la pantalla.
function Esqueleto() {
    return (
        <div className="rv-cal rv-esq" aria-busy="true">
            <div aria-hidden="true">
                <div className="rv-mes-cab"><i className="rv-esq-t" /></div>
                <div className="rv-sem">
                    {SEMANA.map(x => <span key={x}>{x}</span>)}
                    {Array.from({ length: 35 }, (_, i) => <i key={i} className="rv-esq-d" style={{ '--i': (i % 7) + Math.floor(i / 7) }} />)}
                </div>
            </div>
            <p className="rv-esq-txt" role="status">Buscando horarios…</p>
        </div>
    );
}

// Horarios agrupados por día (clave YYYY-MM-DD en la zona del lead).
export function diasDeSlots(slots, tz) {
    const dias = {};
    slots.forEach(x => { const k = claveDia(x.t, tz); (dias[k] = dias[k] || []).push(x); });
    return dias;
}

// Día elegido, si todavía tiene horarios. Los horarios aparecen recién cuando el lead elige un día.
export function diaEfectivo(s, dias) { return s.dia && dias[s.dia] ? s.dia : null; }

// Mes visible: el que eligió; si no, el del día elegido o el primero con horarios.
export function mesEfectivo(s, dia, tz, keys = []) { return s.mes || (dia || keys[0] || claveHoy(tz)).slice(0, 7); }
function claveHoy(tz) { return claveDia(Date.now(), tz); }

// El mes: solo se tocan los días con horarios. En verde, los que sumó «Ningún horario me sirve».
function Mes({ dias, keys, mes, tz, acc }) {
    const [y, m1] = mes.split('-').map(Number), m = m1 - 1;
    const off = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const hoy = claveHoy(tz), minM = keys[0].slice(0, 7), maxM = keys[keys.length - 1].slice(0, 7);
    const celdas = [];
    for (let i = 0; i < off; i++) celdas.push(<span key={'v' + i} />);
    for (let dd = 1; dd <= n; dd++) {
        const k = y + '-' + pad(m + 1) + '-' + pad(dd), c = dias[k] ? dias[k].length : 0;
        const nuevos = c > 0 && dias[k].some(x => x.extra);
        celdas.push(
            <button key={k} type="button" className={'rv-dia' + (nuevos ? ' rv-dia--mas' : '')} data-k={k} disabled={!c}
                aria-label={fechaClave(k) + (c ? ', ' + c + (c > 1 ? ' horarios' : ' horario') : ', sin horarios')} onClick={() => acc.elegirDia(k)}>
                {dd}{k === hoy && <i aria-hidden="true" />}
            </button>,
        );
    }
    return (
        <div className="rv-cal">
            <div className="rv-mes-cab">
                <button type="button" className="rv-navbtn" data-mes="-1" aria-label="Mes anterior" disabled={mes <= minM} onClick={() => acc.cambiarMes(mes, -1)}>
                    <Icono n="chevron-left" s={18} />
                </button>
                <b className="rv-mes-tit" aria-live="polite">{mesTitulo(y, m)}</b>
                <button type="button" className="rv-navbtn" data-mes="1" aria-label="Mes siguiente" disabled={mes >= maxM} onClick={() => acc.cambiarMes(mes, 1)}>
                    <Icono n="chevron-right" s={18} />
                </button>
            </div>
            <div className="rv-sem">
                {SEMANA.map(x => <span key={x} aria-hidden="true">{x}</span>)}
                {celdas}
            </div>
        </div>
    );
}

/**
 * acc: {alternarZona, elegirTz, cambiarMes, elegirDia, elegirHora, confirmar, atras, masHorarios}
 * envio: {enviando, error, yaTiene} solo en el link público. yaTiene: {inicio, hora} cuando el lead ya
 * tiene otra agenda próxima: se le pregunta si la cambia a este horario o suma una sesión.
 * asig null: los horarios todavía no llegaron (buscando) o no se pudieron traer (errorHorarios, con
 * acc.reintentarHorarios). Con asig y buscando, se siguen mostrando los anteriores hasta que lleguen los nuevos.
 */
export default function PasoCalendario({ s, asig, ids, dur, tzFija, aviso, envio, acc, buscando = false, errorHorarios = '' }) {
    const tz = s.tz, raiz = useRef(null);
    const slots = asig ? asig.slots : [];
    const dias = diasDeSlots(slots, tz);
    const keys = Object.keys(dias).sort();
    const dia = diaEfectivo(s, dias);
    const hora = dia && s.hora != null && slots.some(x => x.t === s.hora) ? s.hora : null;
    const vista = hora != null ? 'confirmar' : dia ? 'hora' : 'dia';
    const [previa, setPrevia] = useState({ vista, vuelve: false });
    if (previa.vista !== vista) setPrevia({ vista, vuelve: ORDEN[vista] < ORDEN[previa.vista] });
    // Cada vista arranca arriba.
    useEffect(() => { const c = raiz.current?.closest('.rv-cuerpo'); if (c) c.scrollTop = 0; }, [vista]);

    const enviando = !!(envio && envio.enviando);
    const yaTiene = envio && envio.yaTiene && envio.yaTiene.hora === hora ? envio.yaTiene : null;
    const error = envio && envio.error ? (
        <p key={envio.n} className="rv-err rv-sacude" role="alert"><Icono n="alerta" s={16} /><span>{envio.error}</span></p>
    ) : null;
    const conMas = !!asig && !!s.mas && slots.some(x => x.extra), pideMas = !!asig && !s.mas && !!asig.hayMas, trayendoMas = !!asig && buscando && !!s.mas && !conMas;

    let cal = null;
    if (!asig && errorHorarios) {
        cal = (
            <div className="rv-cal">
                <p className="rv-err" role="alert"><Icono n="alerta" s={16} /><span>{errorHorarios}</span></p>
                <button type="button" className="rv-link" onClick={acc.reintentarHorarios}>Buscar de nuevo</button>
            </div>
        );
    } else if (!asig) {
        cal = <Esqueleto />;
    } else if (!keys.length) {
        cal = <p className="rv-ayuda">No hay horarios en las próximas semanas.</p>;
    } else if (vista === 'dia') {
        cal = <Mes dias={dias} keys={keys} mes={mesEfectivo(s, dia, tz, keys)} tz={tz} acc={acc} />;
    } else if (vista === 'hora') {
        cal = (
            <div className="rv-horas">
                <p className="rv-dia-tit"><Icono n="calendar" s={18} />{fechaClave(dia)}</p>
                <div className="rv-horas-lista" role="group" aria-label={'Horarios del ' + fechaClave(dia)}>
                    {dias[dia].map((x, i) => (
                        <button key={x.t} type="button" className={'rv-hora' + (x.extra ? ' rv-hora--mas' : '')} data-t={x.t} style={{ '--i': Math.min(i, 10) }} onClick={() => acc.elegirHora(x.t)}>
                            {horaTxt(x.t, tz)}
                        </button>
                    ))}
                </div>
            </div>
        );
    } else {
        const { c, pais } = lugarDe(tz);
        cal = yaTiene ? (
            <div className="rv-yatiene" role="alertdialog" aria-labelledby={ids.q + '-yatiene'}>
                <p id={ids.q + '-yatiene'}>
                    Vemos que ya tenés una sesión agendada para el <b>{fechaTs(yaTiene.inicio, tz)}</b> a las {horaTxt(yaTiene.inicio, tz)}.
                    ¿Querías cambiarla a este nuevo horario o te gustaría tener una sesión adicional?
                </p>
                <div className="rv-acc">
                    <button type="button" className="rv-seguir" data-rv="confirmar" disabled={enviando} onClick={() => acc.confirmar(hora, 'reprogramar')}>
                        Cambiar la fecha<Icono n="check" s={18} />
                    </button>
                    <button type="button" className="rv-link" disabled={enviando} onClick={() => acc.confirmar(hora, 'adicional')}>
                        Quiero una sesión adicional
                    </button>
                </div>
            </div>
        ) : (
            <p className="rv-conf-que">
                <span>{fechaTs(hora, tz)}</span>
                <b>{horaTxt(hora, tz)}</b>
                <small>{c ? <Bandera c={c} /> : <Icono n="globo" s={16} />}Hora de {pais}</small>
            </p>
        );
    }

    return (
        <div className="rv-paso rv-paso--entra rv-paso--cal" ref={raiz}>
            <div className="rv-cal-cab">
                <h1 className="rv-q" id={ids.q}>{TITULO[vista]}</h1>
                <p className="rv-cal-dato" title="Por Google Meet"><Icono n="clock" s={17} />{dur} min<MeetLogo /><span className="sr">por Google Meet</span></p>
            </div>
            {aviso && <div className="rv-zona"><Icono n="alerta" s={16} /><span>{aviso}</span></div>}
            <div className="rv-cal-panel" data-paso={vista} aria-busy={asig && buscando ? true : undefined}>
                {vista !== 'confirmar' && <HoraLead tz={tz} fija={!!tzFija} abierta={s.zonaAbierta} acc={acc} />}
                <div key={vista} className={'rv-vista' + (previa.vuelve ? ' rv-vista--vuelve' : '')}>{cal}{error}</div>
            </div>
            <div className="rv-cal-pie">
                {puedeVolver(s) && <button type="button" className="rv-atras" disabled={enviando} onClick={acc.atras}><Icono n="chevron-left" s={18} />Atrás</button>}
                {hora != null && !yaTiene && (
                    <button type="button" className="rv-seguir" data-rv="confirmar" disabled={enviando} aria-busy={enviando || undefined} onClick={() => acc.confirmar(hora)}>
                        {enviando ? 'Agendando…' : 'Confirmar'}<Icono n="check" s={18} />
                    </button>
                )}
                {/* Solo si la estrategia tiene respaldo con lugar: suma sus horarios, en verde (ADR-W370). Con una hora
                    elegida se va, y vuelve si la deshace (ADR-W674). */}
                {hora == null && (pideMas || trayendoMas) && <NingunHorario alTocar={acc.masHorarios} buscando={trayendoMas} />}
                {hora == null && conMas && <p className="rv-mas-ok" role="status"><Icono n="check" s={16} />Los horarios nuevos están en verde</p>}
            </div>
        </div>
    );
}
