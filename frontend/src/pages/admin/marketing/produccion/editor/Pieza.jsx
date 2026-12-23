import { useRef } from 'react';
import { Braces, Check, Clock, Copy, GripVertical, Trash2 } from 'lucide-react';
import { IconButton, Input, TextArea, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { ponerPieza } from '../datos/acciones';
import { HUECO, bloquesCrudos, duracion, lista, palabras, piezasDe } from '../datos/modelo';
import { coleccionDe, docDe } from '../datos/store';
import Rico from './Rico';
import { esRico } from './formato';

const dos = (n) => String(n).padStart(2, '0');

/** Las partes variables del creativo: las marcas {1}, {2}… del body y de las CTA. */
export function marcasDe(c, piezas) {
    const textos = [...bloquesCrudos(c), ...piezasDe(piezas, c.id, 'cta').map((p) => p.texto)];
    const out = new Set();
    textos.forEach((t) => { for (const m of String(t || '').matchAll(HUECO)) if (/^\d+$/.test(m[1].trim())) out.add(m[1].trim()); });
    return [...out].sort((a, b) => a - b);
}

function Nota({ titulo, color, valor, onGuardar, placeholder }) {
    const campo = useCampo(valor || '', onGuardar);
    return <label className="prd-nota2" style={{ '--k': color }}><b>{titulo}</b><TextArea bare placeholder={placeholder} {...campo} /></label>;
}

/** Lo que dice este hook en una parte que cambia ({1}, {2}…). */
export function Variable({ hook, k }) {
    const vars = hook.vars || [];
    const campo = useCampo(vars.find((x) => x.k === k)?.v || '', (v) => {
        const hoy = docDe('piezas', hook.id)?.vars || [];
        ponerPieza(hook.id, { vars: [...hoy.filter((x) => x.k !== k), { k, v }] });
    });
    return <label className="prd-var"><span>{`{${k}}`}</span><Input placeholder="Lo que dice este hook" {...campo} /></label>;
}

/**
 * Una pieza de la hoja (un hook, un bloque del body o una CTA): el riel con la manija y el número, el papel si tiene,
 * el texto y las notas de las capas elegidas. Todo se guarda solo.
 */
export default function Pieza({ cid, n, color, nombre, texto, onTexto, acting, onActing, post, onPost, capas, conFormato, grabada, onGrabada, papel, placeholder,
    variable, arrastre, onDuplicar, onBorrar, children }) {
    const ref = useRef(null);
    const campo = useCampo(texto || '', onTexto);
    const rico = conFormato || esRico(texto);

    // Marca lo elegido como parte variable: queda {n} y cada hook guarda lo que dice ahí.
    const marcar = () => {
        const t = ref.current;
        if (!t || t.selectionStart === t.selectionEnd) { toast('Seleccioná la parte que cambia según el hook', 'error'); return; }
        const elegido = t.value.slice(t.selectionStart, t.selectionEnd);
        const piezas = lista(coleccionDe('piezas'));
        const k = String(Math.max(0, ...marcasDe({ ...docDe('creativos', cid), id: cid }, piezas).map(Number)) + 1);
        campo.onChange(`${t.value.slice(0, t.selectionStart)}{${k}}${t.value.slice(t.selectionEnd)}`);
        campo.onBlur();
        piezasDe(piezas, cid, 'hook').forEach((h) => ponerPieza(h.id, { vars: [...(h.vars || []), { k, v: elegido }] }));
    };

    return (
        <article className={`prd-pieza${grabada ? ' is-grabada' : ''}`} style={{ '--c': color }} {...arrastre.zona}>
            <div className="prd-pieza__riel">
                <span className="prd-manija" {...arrastre.manija}><GripVertical size={14} aria-hidden="true" /></span>
                <i aria-hidden="true" />{dos(n)}
                {onGrabada ? <button type="button" className="prd-casilla prd-casilla--ok" role="checkbox" aria-checked={!!grabada} aria-label={`${nombre}: ya está grabada`} data-tip={grabada ? 'Grabada' : 'Marcar grabada'} onClick={() => onGrabada(!grabada)}><Check size={11} aria-hidden="true" /></button>
                    : grabada && <span className="prd-pieza__ok" data-tip="Ya está grabada"><Check size={13} aria-hidden="true" /></span>}
            </div>
            <div className="prd-pieza__cuerpo">
                {papel}
                {capas.has('guion') && (rico
                    ? <Rico valor={texto} onGuardar={onTexto} placeholder={placeholder} etiqueta={nombre} />
                    : <TextArea bare ref={ref} className="prd-texto" placeholder={placeholder} aria-label={nombre} {...campo} />)}
                {capas.has('guion') && children}
                {capas.has('acting') && <Nota titulo="Acting" color="#E0A93F" valor={acting} onGuardar={onActing} placeholder="Cómo lo actúo" />}
                {capas.has('post') && <Nota titulo="Edición" color="#9B7BFF" valor={post} onGuardar={onPost} placeholder="Qué hace el editor acá" />}
                <small className="prd-pieza__dur"><Clock size={11} aria-hidden="true" />{duracion(palabras(campo.value))}<span data-tip="Caracteres">{String(campo.value || '').length}</span></small>
            </div>
            <div className="prd-pieza__acc">
                {variable && !rico && capas.has('guion') && (
                    <IconButton size="xs" label="Marcar parte que cambia según el hook" icon={<Braces size={13} aria-hidden="true" />}
                        onMouseDown={(e) => e.preventDefault()} onClick={marcar} />
                )}
                <IconButton size="xs" label="Duplicar" icon={<Copy size={13} aria-hidden="true" />} onClick={onDuplicar} />
                <IconButton size="xs" danger label="Borrar" icon={<Trash2 size={13} aria-hidden="true" />} onClick={onBorrar} />
            </div>
        </article>
    );
}
