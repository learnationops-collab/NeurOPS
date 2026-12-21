import { useRef } from 'react';
import { ArrowDown, ArrowUp, Braces, Plus, Scissors, Trash2 } from 'lucide-react';
import { IconButton, LinkButton, Select, TextArea, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { ponerBloques, ponerPieza, sacarFoto } from '../datos/acciones';
import { bloquesCrudos, cortesDe, duracion, estructurasDe, lista, palabras } from '../datos/modelo';
import { coleccionDe, docDe } from '../datos/store';
import { marcasDe } from './ColumnaPiezas';

// Las capas paralelas del body: cada bloque tiene su papel, su nota de actuación y su nota para el editor.
const CAPAS = ['bodyEstructura', 'bodyActing', 'bodyPost'];

/** El body como está ahora en el store, con sus capas del mismo largo que los bloques. */
function actual(cid) {
    const c = docDe('creativos', cid) || {};
    const bloques = bloquesCrudos(c);
    const capa = (k) => bloques.map((_, i) => (c[k] || [])[i] ?? null);
    return { c, bloques, estructura: capa('bodyEstructura'), acting: capa('bodyActing'), post: capa('bodyPost'), cortes: cortesDe(c) };
}

/** Reescribe el body aplicando `fn` a sus listas (bloques y capas) y moviendo los cortes con `mover(i) → i | null`. */
function cambiar(cid, fn, mover = (i) => i) {
    const a = actual(cid);
    const listas = { bloques: [...a.bloques], estructura: [...a.estructura], acting: [...a.acting], post: [...a.post] };
    fn(listas);
    const cortes = a.cortes.map(mover).filter((k) => k != null && k >= 0 && k <= listas.bloques.length - 2);
    ponerBloques(cid, { ...listas, cortes: [...new Set(cortes)] });
}

function Bloque({ cid, i, texto, papel, acting, post, estructuras, capa, total, cortado, soloLectura }) {
    const ref = useRef(null);
    const guardar = (k) => (v) => cambiar(cid, (l) => { l[k][i] = v; });
    const campo = useCampo(texto, guardar('bloques'));
    const nActing = useCampo(acting || '', guardar('acting'));
    const nPost = useCampo(post || '', guardar('post'));
    const verGuion = capa === 'guion' || capa === 'todo';
    const color = estructuras.find((e) => e.id === papel)?.color;

    // Marca lo seleccionado como parte variable: queda {n} y cada hook guarda lo que dice ahí.
    const marcarVariable = () => {
        const t = ref.current;
        if (!t || t.selectionStart === t.selectionEnd) { toast('Seleccioná la parte que cambia según el hook', 'error'); return; }
        const elegido = t.value.slice(t.selectionStart, t.selectionEnd);
        const piezas = lista(coleccionDe('piezas'));
        const c = docDe('creativos', cid);
        const n = String(Math.max(0, ...marcasDe({ ...c, id: cid }, piezas).map(Number)) + 1);
        const nuevo = t.value.slice(0, t.selectionStart) + `{${n}}` + t.value.slice(t.selectionEnd);
        campo.onChange(nuevo);
        campo.onBlur();
        piezas.filter((p) => p.creativoId === cid && p.tipo === 'hook')
            .forEach((h) => ponerPieza(h.id, { vars: [...(h.vars || []), { k: n, v: elegido }] }));
    };

    return (
        <>
            <article className="prd-bloque" style={color ? { '--c': color } : undefined}>
                <header>
                    <Select size="sm" label="Papel del bloque" value={papel || ''} disabled={soloLectura} placeholder="Papel"
                        options={[{ value: '', label: 'Sin papel' }, ...estructuras.map((e) => ({ value: e.id, label: e.label, iconColor: e.color }))]}
                        onChange={(v) => cambiar(cid, (l) => { l.estructura[i] = v || null; })} />
                    <small>{duracion(palabras(campo.value))}</small>
                    <span className="sp" />
                    {!soloLectura && (
                        <>
                            <IconButton size="xs" label="Marcar parte que cambia según el hook" icon={<Braces size={13} aria-hidden="true" />} onClick={marcarVariable} />
                            <IconButton size="xs" label="Subir" disabled={i === 0} icon={<ArrowUp size={13} aria-hidden="true" />}
                                onClick={() => cambiar(cid, (l) => Object.values(l).forEach((x) => { [x[i - 1], x[i]] = [x[i], x[i - 1]]; }))} />
                            <IconButton size="xs" label="Bajar" disabled={i === total - 1} icon={<ArrowDown size={13} aria-hidden="true" />}
                                onClick={() => cambiar(cid, (l) => Object.values(l).forEach((x) => { [x[i], x[i + 1]] = [x[i + 1], x[i]]; }))} />
                            <IconButton size="xs" danger label="Borrar el bloque" icon={<Trash2 size={13} aria-hidden="true" />}
                                onClick={() => { sacarFoto(cid, true); cambiar(cid, (l) => Object.values(l).forEach((x) => x.splice(i, 1)), (k) => (k >= i ? k - 1 : k)); }} />
                        </>
                    )}
                </header>
                {verGuion && <TextArea ref={ref} className="prd-texto" placeholder="Lo que decís en este bloque" disabled={soloLectura} {...campo} />}
                {(capa === 'acting' || capa === 'todo') && <TextArea className="prd-capa" placeholder="Cómo lo actúo" disabled={soloLectura} {...nActing} />}
                {(capa === 'post' || capa === 'todo') && <TextArea className="prd-capa" placeholder="Qué hace el editor acá" disabled={soloLectura} {...nPost} />}
            </article>
            {i < total - 1 && !soloLectura && (
                <button type="button" className={`prd-corte${cortado ? ' is-on' : ''}`} aria-pressed={cortado}
                    data-tip={cortado ? 'Acá termina un tramo|Va una CTA antes de seguir' : 'Cortar acá|El body se parte y este tramo lleva su CTA'}
                    onClick={() => { sacarFoto(cid, true); const a = actual(cid); ponerBloques(cid, { ...a, cortes: cortado ? a.cortes.filter((k) => k !== i) : [...a.cortes, i] }); }}>
                    <Scissors size={12} aria-hidden="true" />{cortado ? 'Tramo' : ''}
                </button>
            )}
        </>
    );
}

/** El body del guion, bloque por bloque, con los cortes entre tramos. */
export default function BodyBloques({ c, capa, soloLectura, estructuras: docs }) {
    const bloques = bloquesCrudos(c);
    const estructuras = estructurasDe(docs);
    const cortes = cortesDe(c);
    const capas = Object.fromEntries(CAPAS.map((k) => [k, c[k] || []]));
    const agregar = () => cambiar(c.id, (l) => { l.bloques.push(''); l.estructura.push(null); l.acting.push(null); l.post.push(null); });
    return (
        <section className="prd-col prd-col--body">
            <h3>Body <span>{duracion(palabras(bloques.join(' ')))}</span></h3>
            {bloques.map((b, i) => (
                <Bloque key={`${c.id}-${i}-${bloques.length}`} cid={c.id} i={i} texto={b} papel={capas.bodyEstructura[i]} acting={capas.bodyActing[i]}
                    post={capas.bodyPost[i]} estructuras={estructuras} capa={capa} total={bloques.length} cortado={cortes.includes(i)} soloLectura={soloLectura} />
            ))}
            {!soloLectura && (capa === 'guion' || capa === 'todo') && (
                <LinkButton icon={<Plus size={14} aria-hidden="true" />} onClick={agregar}>{bloques.length ? 'Otro bloque' : 'Escribir el body'}</LinkButton>
            )}
        </section>
    );
}
