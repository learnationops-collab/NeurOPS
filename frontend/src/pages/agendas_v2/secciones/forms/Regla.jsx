// Una regla en la lista de Segmentación: se lee entera, una columna por pregunta, y se edita al tocarla. Si choca con
// otra, acá mismo dice con cuál, en qué respuestas y a dónde mandar esos leads (ADR-W676).

import { useLayoutEffect, useRef } from 'react';
import { buscar } from '../../core/datos';
import { Icono } from '../../ui/base';
import { nombreCorto } from './comun';
import ReglaEditor from './ReglaEditor';
import { Button } from '../../../../components/standard';

const limpio = (t) => t.trim().replace(/\.$/, '');
const renglones = (ts) => ts.reduce((n, t) => n + Math.ceil(t.length / 26), 0);

// Las respuestas de una condición, en su forma más corta: las que entran o «Todas menos …».
function Respuestas({ q, ops }) {
    const os = q.opciones.filter(o => o.texto.trim()), si = os.filter(o => ops.includes(o.id)).map(o => limpio(o.texto)), no = os.filter(o => !ops.includes(o.id)).map(o => limpio(o.texto));
    if (!si.length) return <em className="sgr-falta">Faltan respuestas</em>;
    if (!no.length) return <em>Cualquiera</em>;
    const menos = no.length < si.length && renglones(no) + 1 < renglones(si);
    return <>{menos && <em>Todas menos</em>}{(menos ? no : si).map(t => <span key={t} className={menos ? 'sgr-no' : undefined}>{t}</span>)}</>;
}

// «Decide» es «No, depende 100% de mí» y …
function Cuando({ difiere, preguntas }) {
    return difiere.map((x, j) => {
        const q = preguntas.find(y => y.id === x.q);
        const ts = q.opciones.filter(o => x.ops.includes(o.id)).map(o => '«' + limpio(o.texto) + '»');
        return <span key={x.q}>{j ? ' y ' : ''}<b>{nombreCorto(q)}</b> es {ts.join(' o ')}</span>;
    });
}

/**
 * choca: [{con (posición de la otra), nombre, difiere, gana: {n, c}, propio: {n, c}}] cuando la otra gana hoy;
 * chocan: [{con, nombre}] cuando gana esta. aviso: texto si la regla tiene otro problema.
 */
export default function Regla({ r, i, n, f, d, qs, cols, msel, abierta, sesion, choca, chocan, aviso, resaltada, enfocar, onAbrir, onIr, onGana, onEliminar, onMudar }) {
    const raiz = useRef(null);
    useLayoutEffect(() => {
        if (resaltada && raiz.current && raiz.current.scrollIntoView) raiz.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, [resaltada]);
    const marcadas = new Set(choca.flatMap(c => c.difiere.map(x => x.q)));
    const ev = sesion && r.evento ? buscar(d, 'eventos', r.evento) : null;
    return (
        <li ref={raiz} className={'sgr' + (abierta ? ' sgr--abierta' : '') + (choca.length ? ' sgr--choca' : '') + (resaltada ? ' sgr--aca' : '')} data-r={i}>
            <button type="button" className="sgr-fila" data-nav="" aria-expanded={abierta} aria-controls={abierta ? 'sgr-ed-' + r.id : undefined} onClick={onAbrir}>
                <span className="sgr-n num">{n}</span>
                {cols.map(q => {
                    const c = r.cond.find(x => x.q === q.id);
                    return (
                        <span key={q.id} className={'sgr-cel' + (marcadas.has(q.id) ? ' sgr-cel--ojo' : '') + (c ? '' : ' sgr-cel--libre')}>
                            <small>{nombreCorto(q)}</small>
                            <span className="sgr-res">{c ? <Respuestas q={q} ops={c.ops} /> : <em>Cualquiera</em>}</span>
                        </span>
                    );
                })}
                <span className="sgr-ver" aria-hidden="true"><Icono n="chevron-down" s={16} /></span>
            </button>
            {(ev || r.url) && <p className="sgr-ses"><Icono n={ev ? 'calendar' : 'link'} s={14} />{ev ? ev.nombre : r.url.replace(/^https:\/\//i, '')}</p>}
            {aviso && <p className="sgr-aviso" role="note"><Icono n="alerta" s={15} /><span>{aviso.t}</span>{aviso.borrar && <Button className="sgr-aviso-b" onClick={onEliminar}>Eliminar</Button>}</p>}
            {choca.map(c => (
                <div key={c.con} className="sgr-choque">
                    <Icono n="alerta" s={17} />
                    <p>Choca con <button type="button" className="sgr-ir" data-nav="" onClick={() => onIr(c.con)}>{c.nombre}</button>{' '}
                        {c.difiere.length ? <>cuando <Cuando difiere={c.difiere} preguntas={f.preguntas} /></> : 'en todos sus casos'}</p>
                    <div className="sgr-gana" role="group" aria-label="¿A dónde van esos leads?">
                        <span>¿A dónde van?</span>
                        <button type="button" style={{ '--c': c.gana.c }} onClick={() => onGana(c.con, i)}>{c.gana.n}<small>como hoy</small></button>
                        <button type="button" style={{ '--c': c.propio.c }} onClick={() => onGana(i, c.con)}>{c.propio.n}</button>
                    </div>
                </div>
            ))}
            {chocan.length > 0 && (
                <p className="sgr-chocan"><Icono n="alerta" s={14} />Choca con {chocan.map((c, j) => <span key={c.con}>{j ? ', ' : ''}<button type="button" className="sgr-ir" data-nav="" onClick={() => onIr(c.con)}>{c.nombre}</button></span>)}</p>
            )}
            {abierta && <ReglaEditor r={r} i={i} f={f} d={d} qs={qs} msel={msel} enfocar={enfocar} onCerrar={onAbrir} onMudar={onMudar} />}
        </li>
    );
}
