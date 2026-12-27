// Una agenda en un renglón: segmento y lead, con quién (T triage, C closing), de dónde vino, el recorrido de
// cuándo agendó a cuándo es la sesión, y cómo está.

import { Avatar, Icono } from '../../ui/base';
import { nombreSegmento, segmentoDe, SESIONES } from '../stats/clasificar';
import { diaCorto, diaHora, horaDe, mesCorto } from '../stats/periodo';
import { avance, estadoDe } from './estados';

const VIA = { segunda: '2ª llamada', pase: 'Pasó de triage', adicional: 'Adicional', manual: 'La cargó el equipo' };

function cuandoAgendo(t, ahora) {
    const m = Math.max(0, Math.round((ahora - t) / 60000)), dia = diaCorto(t, ahora);
    return m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : dia === 'hoy' ? 'hace ' + Math.floor(m / 60) + ' h' : dia === 'ayer' ? 'ayer ' + horaDe(t) : diaHora(t).split(' ').slice(0, 2).join(' ');
}

export default function Fila({ l, p, ahora, nueva, i, onAbrir }) {
    const s = segmentoDe(l), e = estadoDe(l, ahora), se = SESIONES[l.sesion], hijo = l.proc.hijo && l.proc.hijo !== 'Link general' ? l.proc.hijo : '';
    const [nom, ...ape] = (p ? p.nombre : 'Sin asignar').split(' ');
    return (
        <tr className={nueva ? 'ag-nueva' : undefined} style={{ '--d': Math.min(i, 14) * 22 + 'ms', '--c': e.c }} data-e={e.k} onClick={onAbrir}>
            <td data-l="Segmento"><span className={'seg-letra' + (s.k === 'Alfa' ? ' seg-letra--alfa' : '')} style={{ '--c': s.c }} data-tip={nombreSegmento(s.k)}>{s.letra}</span></td>
            <th scope="row">
                <button type="button" data-nav="" title={l.nombre || undefined} onClick={ev => { ev.stopPropagation(); if (onAbrir) onAbrir(); }}>{l.nombre || 'Lead'}</button>
                {l.via && <em>{VIA[l.via]}</em>}
            </th>
            <td data-l="Con quién">
                <span className="ag-quien" data-tip={(p ? p.nombre : 'Sin asignar') + '|' + se.n}>
                    <span className="ag-cara">{p && <Avatar p={p} clase="avatar--sm" />}<i style={{ '--c': se.c }}>{se.n[0]}</i></span>
                    <span className="trunc">{nom}{ape.length > 0 && <span className="ag-ape"> {ape.join(' ')}</span>}<span className="sr">, {se.n}</span></span>
                </span>
            </td>
            <td data-l="Procedencia"><span className="ag-proc" style={{ '--c': l.proc.c }} title={l.proc.g + (hijo ? ' · ' + hijo : '')}><i /><span className="trunc">{l.proc.g}{hijo && <em> {hijo}</em>}</span></span></td>
            <td data-l="Agendó" className="num">
                <span className="ag-via" data-tip={'Agendó|' + diaHora(l.t)}>{cuandoAgendo(l.t, ahora)}<span className="ag-riel" style={{ '--p': avance(l, ahora) }} aria-hidden="true"><i /><b /></span></span>
            </td>
            <td data-l="Sesión" className="num">
                {l.inicio != null ? (
                    <span className={'ag-ses' + (l.inicio < ahora ? ' ag-ses--fue' : '')} data-tip={diaHora(l.inicio) + (l.movida ? '|Cambió de fecha' : '')}>
                        <span className="ag-hoja" aria-hidden="true"><i>{diaCorto(l.inicio, ahora).slice(0, 4).replace('maña', 'mañ')}</i><b>{new Date(l.inicio).getDate()}</b></span>
                        <span className="sr">{diaHora(l.inicio).split(' ').slice(0, 2).join(' ')}</span><b>{horaDe(l.inicio)}</b>
                        {mesCorto(l.inicio) !== mesCorto(ahora) && <em>{mesCorto(l.inicio)}</em>}
                    </span>
                ) : '–'}
            </td>
            <td data-l="Estado"><span className="ag-estado" data-tip={e.n + '|' + e.tip}><i><Icono n={e.i} s={13} /></i>{e.n}</span></td>
        </tr>
    );
}
