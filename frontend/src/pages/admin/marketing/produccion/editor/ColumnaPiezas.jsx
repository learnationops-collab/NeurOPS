import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { IconButton, Input, LinkButton, TextArea } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { borrarPieza, duplicarPieza, nuevaPieza, ponerPieza } from '../datos/acciones';
import { HUECO, bloquesDe, ctasDeTramo, duracion, palabras, piezasDe } from '../datos/modelo';

const dos = (n) => String(n).padStart(2, '0');

/** Las partes variables del creativo: las marcas {1}, {2}… del body y de las CTA. */
export function marcasDe(c, piezas) {
    const textos = [...bloquesDe(c), ...piezasDe(piezas, c.id, 'cta').map((p) => p.texto)];
    const out = new Set();
    textos.forEach((t) => { for (const m of String(t || '').matchAll(HUECO)) if (/^\d+$/.test(m[1].trim())) out.add(m[1].trim()); });
    return [...out].sort((a, b) => a - b);
}

function Capa({ valor, onGuardar, placeholder, disabled }) {
    const campo = useCampo(valor, onGuardar);
    return <TextArea className="prd-capa" placeholder={placeholder} disabled={disabled} {...campo} />;
}

function Variable({ hook, k, disabled }) {
    const vars = hook.vars || [];
    const actual = vars.find((x) => x.k === k)?.v || '';
    const campo = useCampo(actual, (v) => ponerPieza(hook.id, { vars: [...vars.filter((x) => x.k !== k), { k, v }] }));
    return (
        <label className="prd-var">
            <span>{`{${k}}`}</span>
            <Input placeholder="Lo que dice este hook" disabled={disabled} {...campo} />
        </label>
    );
}

function Pieza({ p, n, tipo, capa, marcas, soloLectura }) {
    const texto = useCampo(p.texto, (v) => ponerPieza(p.id, { texto: v }));
    const verGuion = capa === 'guion' || capa === 'todo';
    return (
        <article className={`prd-pieza${p.grabado ? ' is-grabada' : ''}`}>
            <header>
                <b>{tipo === 'hook' ? 'Hook' : 'CTA'} {dos(n)}</b>
                <small>{duracion(palabras(texto.value))}</small>
                {p.grabado && <span className="prd-pieza__ok" data-tip="Ya está grabada"><Check size={13} aria-hidden="true" /></span>}
                <span className="sp" />
                {!soloLectura && (
                    <>
                        <IconButton size="xs" label="Duplicar" icon={<Copy size={13} aria-hidden="true" />} onClick={() => duplicarPieza(p.id)} />
                        <IconButton size="xs" danger label="Borrar" icon={<Trash2 size={13} aria-hidden="true" />} onClick={() => borrarPieza(p.id)} />
                    </>
                )}
            </header>
            {verGuion && <TextArea className="prd-texto" placeholder={tipo === 'hook' ? 'La primera frase' : 'Lo que le pedís que haga'} disabled={soloLectura} {...texto} />}
            {tipo === 'hook' && verGuion && marcas.map((k) => <Variable key={k} hook={p} k={k} disabled={soloLectura} />)}
            {(capa === 'acting' || capa === 'todo') && (
                <Capa valor={p.acting} onGuardar={(v) => ponerPieza(p.id, { acting: v })} placeholder="Cómo lo actúo" disabled={soloLectura} />
            )}
            {(capa === 'post' || capa === 'todo') && (
                <Capa valor={p.post} onGuardar={(v) => ponerPieza(p.id, { post: v })} placeholder="Qué hace el editor acá" disabled={soloLectura} />
            )}
        </article>
    );
}

/** Una columna de versiones: los hooks del creativo, o las CTA de un tramo del body. */
export default function ColumnaPiezas({ titulo, tipo, tramo = 0, c, piezas, capa, soloLectura }) {
    const propias = tipo === 'hook' ? piezasDe(piezas, c.id, 'hook') : ctasDeTramo(piezas, c.id, tramo);
    const marcas = tipo === 'hook' ? marcasDe(c, piezas) : [];
    return (
        <section className="prd-col">
            <h3>{titulo} <span>{propias.length}</span></h3>
            {propias.map((p, i) => <Pieza key={p.id} p={p} n={i + 1} tipo={tipo} capa={capa} marcas={marcas} soloLectura={soloLectura} />)}
            {!soloLectura && (
                <LinkButton icon={<Plus size={14} aria-hidden="true" />} onClick={() => nuevaPieza(c.id, tipo, tramo)}>
                    {propias.length ? 'Otra versión' : `Escribir ${tipo === 'hook' ? 'el hook' : 'la CTA'}`}
                </LinkButton>
            )}
        </section>
    );
}
