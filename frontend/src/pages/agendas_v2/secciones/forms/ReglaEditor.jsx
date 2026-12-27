// Editor de una regla: sus condiciones, a dónde manda, la sesión y eliminarla. Se abre debajo de la regla (Regla.jsx).

import { useCallback, useEffect, useRef, useState } from 'react';
import { buscar, ord as ordCol } from '../../core/datos';
import { NO_CALIFICA } from '../../core/formulario';
import { urlOk } from '../../core/normalizar';
import { Icono, Sx } from '../../ui/base';
import { mutarForm, nombreCorto, opcionesPrioridad, setFormUi } from './comun';
import { colorGrupo } from '../stats/clasificar';
import { Button, IconButton, Input } from '../../../../components/standard';
import { useEnPantalla } from '../../../../components/ui/useEnPantalla';

const opsTxt = (q, ops) => (q ? q.opciones.filter(o => ops.includes(o.id)).map(o => o.texto) : []);

// «No califica» ya no se ofrece (nadie se descarta, Mario 02/11): solo se muestra si un destino viejo lo tiene.
const OP_NO = { v: NO_CALIFICA, n: 'No califica', icono: 'prohibido', color: 'var(--error)' };

export function Destino({ d, valor, onChange, label, extra = [] }) {
    const g = buscar(d, 'grupos', valor), no = valor === NO_CALIFICA;
    return (
        <div className="destino" style={{ '--c': g ? colorGrupo(g) : no ? 'var(--error)' : 'var(--idle)' }}>
            <span className="destino-flecha" aria-hidden="true"><Icono n="chevron-right" s={16} /></span>
            <Sx sm label={label} valor={g || no ? valor : ''} opciones={opcionesPrioridad(d).concat(no ? [OP_NO] : [], extra)} onChange={onChange} />
        </div>
    );
}

// La sesión que toma el lead de la regla: la del link por el que agendó (cada embudo tiene su evento con este
// formulario) u otro evento del equipo (C/D → «Sesión diagnóstica» con el triage). Los eventos propios de un
// closer no van. Dos eventos con el mismo nombre se distinguen por su embudo.
const opcionesSesion = (d) => {
    const es = ordCol(d, 'eventos').filter(e => !e.persona);
    const repetido = (e) => es.filter(x => x.nombre === e.nombre).length > 1;
    const embudo = (e) => { const fu = buscar(d, 'funnels', e.funnel); return fu ? ' · ' + fu.nombre : ''; };
    return [{ v: '', n: 'La del link por el que agendó' }, ...es.map(e => ({ v: e.id, n: e.nombre + (repetido(e) ? embudo(e) : '') }))];
};

// Destino de una regla: una estrategia o una página (el lead no agenda y va a esa URL).
// Lo que se escribe queda en borrador hasta salir del campo o tocar Enter: al guardarse, la regla pasa a otro grupo.
const A_URL = '__url';
function DestinoRegla({ d, r, onGrupo, onUrl }) {
    const [enUrl, setEnUrl] = useState(!!r.url);
    const [borrador, setBorrador] = useState(r.url || 'https://');
    // La url cambió desde afuera (deshacer, otra pestaña): se toma esa.
    const [previa, setPrevia] = useState(r.url);
    if (previa !== r.url) { setPrevia(r.url); if (r.url) { setEnUrl(true); setBorrador(r.url); } }
    if (!enUrl) {
        return <Destino d={d} valor={r.grupo} label="Estrategia" extra={[{ v: A_URL, n: 'Ir a una página (URL)', icono: 'link', color: 'var(--info)' }]}
            onChange={v => { if (v === A_URL) setEnUrl(true); else onGrupo(v); }} />;
    }
    const mal = !urlOk(borrador);
    return (
        <div className="destino destino--url" style={{ '--c': 'var(--info)' }}>
            <span className="destino-flecha" aria-hidden="true"><Icono n="link" s={15} /></span>
            <Input invalid={mal} type="url" value={borrador} aria-label="Página a la que va el lead" placeholder="https://…"
                onChange={e => setBorrador(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                onBlur={() => { const u = urlOk(borrador); if (u && u !== r.url) onUrl(u); }} />
            <IconButton label="Mandar a una estrategia" icon={<Icono n="x" />} size="xs" title="Mandar a una estrategia"
                onMouseDown={e => e.preventDefault()} onClick={() => { setEnUrl(false); setBorrador('https://'); if (r.url) onUrl(''); }} />
        </div>
    );
}

// Selector de varias respuestas de una pregunta (alcanza cualquiera de las marcadas).
function Msel({ id, q, ops, abierto, onAbrir, onCerrar, onToggle }) {
    const caja = useRef(null);
    const enPantalla = useEnPantalla();
    const elegidas = opsTxt(q, ops);
    useEffect(() => {
        if (!abierto) return;
        const fuera = (e) => { if (!caja.current?.contains(e.target)) onCerrar(false); };
        document.addEventListener('mousedown', fuera, true);
        return () => document.removeEventListener('mousedown', fuera, true);
    }, [abierto, onCerrar]);
    const tecla = (e) => {
        if (e.key === 'Escape' && abierto) { e.preventDefault(); e.stopPropagation(); onCerrar(true); return; }
        if (!abierto || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
        const bs = [...caja.current.querySelectorAll('.msel-op')], k = bs.indexOf(document.activeElement);
        e.preventDefault();
        const j = k < 0 ? 0 : Math.max(0, Math.min(bs.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1)));
        bs[j]?.focus();
    };
    return (
        <div className="msel-caja" ref={caja} onKeyDown={tecla}>
            <button type="button" className={'msel' + (elegidas.length ? '' : ' msel--vacio')} id={id} aria-haspopup="listbox" aria-expanded={abierto}
                aria-label={'Respuestas' + (elegidas.length ? ': ' + elegidas.join(' o ') : '')} disabled={!q} onClick={abierto ? () => onCerrar(false) : onAbrir}>
                {elegidas.length ? <span className="msel-fichas">{elegidas.map(x => <i key={x}>{x}</i>)}</span> : <span>Elegí las respuestas</span>}
                <Icono n="chevron-down" s={14} />
            </button>
            {abierto && q && (
                <div ref={enPantalla} className="msel-pop" role="listbox" aria-multiselectable="true">
                    {q.opciones.filter(o => o.texto.trim()).map(o => (
                        <button key={o.id} type="button" className="msel-op" role="option" aria-selected={ops.includes(o.id)} onClick={() => onToggle(o.id)}>
                            <i aria-hidden="true"><Icono n="check" s={12} /></i><span>{o.texto}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

/** onMudar: la regla cambió de destino, así que pasa a otro grupo de la lista. */
export default function ReglaEditor({ r, i, f, d, qs, msel, enfocar, onCerrar, onMudar }) {
    const cambiar = (fn) => mutarForm(f.id, 'reglas', rs => { const x = rs.find(y => y.id === r.id); if (x) fn(x); });
    const cerrarMsel = useCallback((foco) => { setFormUi({ msel: null }); if (foco) enfocar('#ms-' + r.id + '-' + foco); }, [enfocar, r.id]);
    const opcQ = [{ v: '', n: 'Elegí una pregunta' }].concat(qs.map(x => ({ v: x.id, n: nombreCorto(x) || 'Pregunta sin escribir' })));
    return (
        <div className="sgr-ed" id={'sgr-ed-' + r.id}>
            <div className="conds">
                {r.cond.map((c, j) => {
                    const q = qs.find(x => x.id === c.q) || null, clave = r.id + ':' + j;
                    return (
                        <div className="cond" key={j} data-c={j}>
                            <span className="cond-y">{j ? 'y' : 'Si'}</span>
                            <Sx sm id={'cq-' + r.id + '-' + j} label="Pregunta" valor={q ? c.q : ''} opciones={opcQ}
                                onChange={v => cambiar(x => { x.cond[j] = { q: v, ops: [] }; })} />
                            <Msel id={'ms-' + r.id + '-' + j} q={q} ops={c.ops} abierto={msel === clave}
                                onAbrir={() => setFormUi({ msel: clave })} onCerrar={(foco) => cerrarMsel(foco ? String(j) : null)}
                                onToggle={o => cambiar(x => { const cs = x.cond[j]; cs.ops = cs.ops.includes(o) ? cs.ops.filter(y => y !== o) : cs.ops.concat([o]); })} />
                            <IconButton label="Quitar condición" icon={<Icono n="x" />} size="xs" disabled={r.cond.length < 2}
                                onClick={() => { cambiar(x => { x.cond.splice(j, 1); }); enfocar('[data-r="' + i + '"] .cond-mas'); }} />
                        </div>
                    );
                })}
                {r.cond.length < 8 && (
                    <button type="button" className="cond-mas" onClick={() => { cambiar(x => { x.cond.push({ q: '', ops: [] }); }); enfocar('[data-r="' + i + '"] .cond-mas'); }}>
                        <Icono n="plus" />Condición
                    </button>
                )}
            </div>
            <div className="sgr-ed-pie">
                <div className="sgr-campo"><span>Va a</span>
                    <DestinoRegla d={d} r={r} onGrupo={v => { cambiar(x => { x.grupo = v; x.url = ''; }); onMudar(); }}
                        onUrl={u => { cambiar(x => { x.url = u; if (u) { x.grupo = ''; delete x.evento; } }); onMudar(); }} />
                </div>
                {!r.url && r.grupo !== NO_CALIFICA && (
                    <div className="sgr-campo"><span>Sesión</span>
                        <Sx sm label="Sesión" valor={r.evento || ''} opciones={opcionesSesion(d)}
                            onChange={v => cambiar(x => { if (v) x.evento = v; else delete x.evento; })} />
                    </div>
                )}
                <div className="sgr-ed-acc">
                    <IconButton label="Eliminar regla" title="Eliminar regla" icon={<Icono n="basura" />} size="sm" danger
                        onClick={() => { onCerrar(); mutarForm(f.id, 'reglas', rs => rs.filter(y => y.id !== r.id)); }} />
                    <Button data-nav="" onClick={onCerrar}>Listo</Button>
                </div>
            </div>
        </div>
    );
}
