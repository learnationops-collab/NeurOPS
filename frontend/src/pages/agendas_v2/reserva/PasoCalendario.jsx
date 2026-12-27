// Último paso del lead: día y horario, en su zona horaria. Port de rvCalendarioHTML.
// Solo se puede ir a meses con horarios; los días sin horarios quedan deshabilitados.
// Son tres pasos en la misma pantalla (`data-paso`: dia, hora, confirmar): el rosa es siempre lo que toca ahora y lo ya
// elegido queda en blanco (ADR-W674).

import { useEffect } from 'react';

import { lugarDe } from '../core/catalogos';
import { claveDia, fechaClave, fechaTs, horaTxt, mesTitulo } from '../core/tiempo';
import { pad } from '../core/util';
import { Icono, MeetLogo } from '../ui/base';
import HoraLead from './HoraLead';
import NingunHorario from './NingunHorario';

const SEMANA = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
const PROXIMOS = 3;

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
            <div className="rv-horas">
                <p className="rv-dia-tit" role="status">Buscando horarios…</p>
                <div className="rv-horas-lista" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className="rv-esq-h" style={{ '--i': i + 4 }} />)}</div>
            </div>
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

/**
 * acc: {alternarZona, elegirTz, cambiarMes, elegirDia, elegirHora, confirmar, atras, masHorarios}
 * envio: {enviando, error, yaTiene} solo en el link público. yaTiene: {inicio, hora} cuando el lead ya
 * tiene otra agenda próxima: se le pregunta si la cambia a este horario o suma una sesión.
 * asig null: los horarios todavía no llegaron (buscando) o no se pudieron traer (errorHorarios, con
 * acc.reintentarHorarios). Con asig y buscando, se siguen mostrando los anteriores hasta que lleguen los nuevos.
 */
export default function PasoCalendario({ s, asig, nombre, ids, dur, tzFija, aviso, envio, acc, buscando = false, errorHorarios = '' }) {
    const tz = s.tz;
    // Que se vea lo que sigue: en el celular las horas quedan debajo del calendario, y «Confirmar», debajo de las horas.
    useEffect(() => {
        const el = document.querySelector(s.hora != null ? '.rv-conf' : s.dia ? '.rv-horas' : null);
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [s.dia, s.hora]);
    const slots = asig ? asig.slots : [];
    const dias = diasDeSlots(slots, tz);
    const keys = Object.keys(dias).sort();
    const dia = diaEfectivo(s, dias);
    const mes = mesEfectivo(s, dia, tz, keys);
    const hora = s.hora != null && slots.some(x => x.t === s.hora) ? s.hora : null;

    const yaTiene = envio && envio.yaTiene && envio.yaTiene.hora === hora ? envio.yaTiene : null;
    const error = envio && envio.error ? (
        <p key={envio.n} className="rv-err rv-sacude" role="alert"><Icono n="alerta" s={16} /><span>{envio.error}</span></p>
    ) : null;
    const conMas = !!asig && !!s.mas && slots.some(x => x.extra), pideMas = !!asig && !s.mas && !!asig.hayMas, trayendoMas = !!asig && buscando && !!s.mas && !conMas;

    let cal = null;
    if (!asig && errorHorarios) {
        cal = (
            <div className="rv-cal">
                <div>
                    <p className="rv-err" role="alert"><Icono n="alerta" s={16} /><span>{errorHorarios}</span></p>
                    <button type="button" className="rv-link" onClick={acc.reintentarHorarios}>Buscar de nuevo</button>
                </div>
            </div>
        );
    } else if (!asig) {
        cal = <Esqueleto />;
    } else if (!keys.length) {
        cal = <p className="rv-ayuda">No hay horarios en las próximas semanas.</p>;
    } else {
        const [y, m1] = mes.split('-').map(Number), m = m1 - 1;
        const off = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        const hoy = claveHoy(tz), minM = keys[0].slice(0, 7), maxM = keys[keys.length - 1].slice(0, 7);
        const celdas = [];
        for (let i = 0; i < off; i++) celdas.push(<span key={'v' + i} />);
        for (let dd = 1; dd <= n; dd++) {
            const k = y + '-' + pad(m + 1) + '-' + pad(dd), c = dias[k] ? dias[k].length : 0;
            const soloMas = c > 0 && dias[k].every(x => x.extra);
            celdas.push(
                <button key={k} type="button" className={'rv-dia' + (soloMas ? ' rv-dia--mas' : '')} data-k={k} disabled={!c} aria-pressed={k === dia}
                    aria-label={fechaClave(k) + (c ? ', ' + c + ' horarios' : ', sin horarios')} onClick={() => acc.elegirDia(k)}>
                    {dd}{k === hoy && <i aria-hidden="true" />}
                </button>,
            );
        }
        const hs = (dia && dias[dia]) || [];
        cal = (
            <div className="rv-cal" data-paso={hora != null ? 'confirmar' : dia ? 'hora' : 'dia'} aria-busy={buscando ? true : undefined} style={buscando ? { opacity: 0.6, transition: 'opacity .2s' } : undefined}>
                <div>
                    <div className="rv-mes-cab">
                        <button type="button" className="rv-navbtn" data-mes="-1" aria-label="Mes anterior" disabled={mes <= minM} onClick={() => acc.cambiarMes(mes, -1)}>
                            <Icono n="chevron-left" s={18} />
                        </button>
                        <b className="rv-mes-tit">{mesTitulo(y, m)}</b>
                        <button type="button" className="rv-navbtn" data-mes="1" aria-label="Mes siguiente" disabled={mes >= maxM} onClick={() => acc.cambiarMes(mes, 1)}>
                            <Icono n="chevron-right" s={18} />
                        </button>
                    </div>
                    <div className="rv-sem">
                        {SEMANA.map(x => <span key={x} aria-hidden="true">{x}</span>)}
                        {celdas}
                    </div>
                </div>
                <div className="rv-horas">
                    <p className="rv-dia-tit">{dia ? fechaClave(dia) : 'Elegí un día'}{dia && <small>{tzFija ? 'Hora' : 'Tu hora'}, {lugarDe(tz).pais}</small>}</p>
                    {!dia && (
                        <div className="rv-prox">
                            {keys.slice(0, PROXIMOS).map((k, i) => (
                                <button key={k} type="button" style={{ '--i': i }} onClick={() => acc.elegirDia(k)}><b>{fechaClave(k).replace(/ de .*/, '')}</b><span>{dias[k].length} {dias[k].length > 1 ? 'horarios' : 'horario'}</span></button>
                            ))}
                        </div>
                    )}
                    {hs.length > 0 && (
                        <div className="rv-horas-lista" role="group" aria-label="Horarios">
                            {hs.map(x => (
                                <button key={x.t} type="button" className={'rv-hora' + (x.extra ? ' rv-hora--mas' : '')} data-t={x.t} aria-pressed={x.t === hora} onClick={() => acc.elegirHora(x.t)}>
                                    {horaTxt(x.t, tz)}
                                </button>
                            ))}
                        </div>
                    )}
                    {error}
                    {hora != null && !yaTiene && (
                        <div className="rv-conf">
                            <p className="rv-conf-que"><b>{horaTxt(hora, tz)}</b><span>{fechaTs(hora, tz)}</span></p>
                            <button type="button" className="rv-seguir" data-rv="confirmar" disabled={!!(envio && envio.enviando)} aria-busy={envio && envio.enviando ? true : undefined}
                                onClick={() => acc.confirmar(hora)}>
                                {envio && envio.enviando ? 'Agendando…' : 'Confirmar'}<Icono n="check" s={18} />
                            </button>
                            <button type="button" className="rv-link rv-conf-otro" disabled={!!(envio && envio.enviando)} onClick={acc.atras}>Elegir otro horario</button>
                        </div>
                    )}
                </div>
                {yaTiene && (
                    <div className="rv-yatiene" role="alertdialog" aria-labelledby={ids.q + '-yatiene'}>
                        <p id={ids.q + '-yatiene'}>
                            Vemos que ya tenés una sesión agendada para el <b>{fechaTs(yaTiene.inicio, tz)}</b> a las {horaTxt(yaTiene.inicio, tz)}.
                            ¿Querías cambiarla a este nuevo horario o te gustaría tener una sesión adicional?
                        </p>
                        <div className="rv-acc">
                            <button type="button" className="rv-seguir" data-rv="confirmar" disabled={!!envio.enviando} onClick={() => acc.confirmar(hora, 'reprogramar')}>
                                Cambiar la fecha<Icono n="check" s={18} />
                            </button>
                            <button type="button" className="rv-link" disabled={!!envio.enviando} onClick={() => acc.confirmar(hora, 'adicional')}>
                                Quiero una sesión adicional
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="rv-paso rv-paso--entra rv-paso--cal">
            <div className="rv-cal-info">
                <h1 className="rv-q rv-q--l1" id={ids.q}>{(nombre ? nombre + ', elegí' : 'Elegí') + ' día y horario'}</h1>
                <div className="rv-info">
                    <span><Icono n="clock" s={16} />{dur} min</span>
                    <span><MeetLogo />Google Meet</span>
                </div>
                {aviso && <div className="rv-zona"><Icono n="alerta" s={16} /><span>{aviso}</span></div>}
            </div>
            <div className="rv-cal-panel">
                <HoraLead tz={tz} fija={!!tzFija} abierta={s.zonaAbierta} acc={acc} />
                {cal}
            </div>
            {/* Solo si la estrategia tiene respaldo con lugar: suma sus horarios, en verde (ADR-W370). Con una hora elegida
                se va, y vuelve si la deshace (ADR-W674). */}
            {hora == null && (conMas || pideMas || trayendoMas) && (
                <div className="rv-cal-sin">
                    {conMas ? <p className="rv-mas-ok" role="status"><Icono n="check" s={16} />Sumamos más horarios: los nuevos están en verde</p>
                        : <NingunHorario alTocar={acc.masHorarios} buscando={trayendoMas} />}
                </div>
            )}
        </div>
    );
}
