// Las etapas del embudo y sus macroetapas, en Ajustes (ADR-W307). Es una sola lista: cada macroetapa es un
// encabezado con sus etapas debajo. Subir o bajar una etapa por encima de un encabezado la pasa a la macroetapa de
// al lado; «Empezar una macroetapa acá» corta la lista en esa etapa; «Unir con la anterior» saca el corte.
// En Conversión, las etapas de siempre quedan fijas: no se sacan, no se renombran y no se cruzan entre ellas (lo
// que pasó y el reporte se cuentan con ellas). Una etapa agregada es una columna más en el reporte del setter.
import { ArrowDown, ArrowUp, Combine, Plus, Scissors, Trash2 } from 'lucide-react';
import { Chip, IconButton, Input, LinkButton, Select } from '../../../components/standard';
import { FASES } from '../conversaciones/fasesSetting';
import { TRAMOS_EMBUDO, nuevoId } from './useEmbudos';

const opciones = (conversion) => Object.entries(TRAMOS_EMBUDO)
    .filter(([k]) => !conversion || k !== 'auto')
    .map(([value, t]) => ({ value, label: t.nombre }));

/** La lista de Ajustes a partir del embudo: [{tipo: 'grupo'|'fase', key, ...}]. */
export function aItems(embudo) {
    if (!embudo) {
        return [{ tipo: 'grupo', key: 'g0', nombre: 'Todo' },
            { tipo: 'fase', key: 'f0', nombre: 'Entrega', tramo: 'auto' }, { tipo: 'fase', key: 'f1', nombre: 'Puente', tramo: 'manual' }];
    }
    const items = [];
    const usadas = new Set();
    for (const g of embudo.grupos || []) {
        items.push({ tipo: 'grupo', key: `g:${g.id}`, id: g.id, nombre: g.nombre });
        for (const fid of g.fases) {
            const f = embudo.fases.find((x) => x.id === fid);
            if (f) { items.push({ tipo: 'fase', key: `f:${f.id}`, ...f }); usadas.add(f.id); }
        }
    }
    if (!items.length) items.push({ tipo: 'grupo', key: 'g0', nombre: embudo.nombre });
    embudo.fases.filter((f) => !usadas.has(f.id)).forEach((f) => items.push({ tipo: 'fase', key: `f:${f.id}`, ...f }));
    return items;
}

const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** {fases, grupos} para guardar. Las etapas nuevas llevan un id propio, así entran en su macroetapa en el mismo
 * guardado (el servidor lo cambia si choca). Las macroetapas vacías se descartan. */
export function desdeItems(items, conversion) {
    const usados = new Set([...FASES.map((f) => f.id), ...items.filter((i) => i.tipo === 'fase' && i.id).map((i) => i.id)]);
    const idPara = (nombre) => {
        const base = (conversion ? `c-${slug(nombre) || 'etapa'}` : slug(nombre) || 'fase').slice(0, 17).replace(/-+$/, '');
        let id = base;
        for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
        usados.add(id);
        return id;
    };
    const fases = [];
    const grupos = [];
    for (const it of items) {
        if (it.tipo === 'grupo') { grupos.push({ id: it.id, nombre: it.nombre, fases: [] }); continue; }
        const id = it.id || idPara(it.nombre);
        fases.push({ id, nombre: it.nombre, tramo: it.tramo });
        grupos[grupos.length - 1]?.fases.push(id);
    }
    return { fases, grupos: grupos.filter((g) => g.fases.length) };
}

export default function EstructuraEmbudo({ items, conversion, conGrupos, onCambiar }) {
    const nFases = items.filter((i) => i.tipo === 'fase').length;
    const set = (i, x) => onCambiar(items.map((it, k) => (k === i ? { ...it, ...x } : it)));
    const puedeMover = (i, d) => {
        const j = i + d;
        if (j < 0 || j >= items.length || (j === 0 && items[j].tipo === 'grupo')) return false;
        return !(items[i].base && items[j].base);
    };
    const mover = (i, d) => {
        if (!puedeMover(i, d)) return;
        const l = [...items];
        [l[i], l[i + d]] = [l[i + d], l[i]];
        onCambiar(l);
    };
    const insertar = (i, it) => onCambiar([...items.slice(0, i), it, ...items.slice(i)]);
    // Al final de la macroetapa que empieza en `g` (o de la lista).
    const finDe = (g) => { const k = items.findIndex((it, j) => j > g && it.tipo === 'grupo'); return k < 0 ? items.length : k; };
    const agregar = (g) => insertar(finDe(g), { tipo: 'fase', key: `n:${nuevoId()}`, nombre: '', tramo: 'manual' });
    let n = 0;
    return (
        <div className="gu-campo">
            <h3>{conGrupos ? 'Etapas y macroetapas' : 'Fases'}</h3>
            {items.map((it, i) => {
                if (it.tipo === 'grupo') {
                    if (!conGrupos) return null;
                    return (
                        <div key={it.key} className="em-aj-grupo">
                            <Input value={it.nombre} onChange={(e) => set(i, { nombre: e.target.value })} maxLength={40} aria-label="Nombre de la macroetapa" />
                            {i > 0 && <IconButton size="xs" label="Unir con la anterior" data-tip="Unir con la anterior" icon={<Combine size={13} />}
                                onClick={() => onCambiar(items.filter((_, k) => k !== i))} />}
                            <LinkButton icon={<Plus size={13} />} onClick={() => agregar(i)}>Agregar etapa</LinkButton>
                        </div>
                    );
                }
                n += 1;
                return (
                    <div key={it.key} className="em-aj-fase">
                        <span className="em-seg-n">{n}</span>
                        {it.base
                            ? <span className="em-aj-fija">{it.nombre}</span>
                            : <Input value={it.nombre} onChange={(e) => set(i, { nombre: e.target.value })} maxLength={40} aria-label="Nombre de la etapa" placeholder="Nombre de la etapa" />}
                        {it.base
                            ? <Chip subtle>{TRAMOS_EMBUDO[it.tramo]?.nombre}</Chip>
                            : <Select size="sm" value={it.tramo} onChange={(t) => set(i, { tramo: t })} options={opciones(conversion)} label="Quién la lleva" />}
                        <IconButton size="xs" label="Subir" icon={<ArrowUp size={13} />} onClick={() => mover(i, -1)} disabled={!puedeMover(i, -1)} />
                        <IconButton size="xs" label="Bajar" icon={<ArrowDown size={13} />} onClick={() => mover(i, 1)} disabled={!puedeMover(i, 1)} />
                        {conGrupos && <IconButton size="xs" label="Empezar una macroetapa acá" data-tip="Empezar una macroetapa acá" icon={<Scissors size={13} />}
                            onClick={() => insertar(i, { tipo: 'grupo', key: `g:${nuevoId()}`, nombre: it.nombre || 'Nueva' })} disabled={items[i - 1]?.tipo === 'grupo'} />}
                        <IconButton size="xs" label="Quitar la etapa" icon={<Trash2 size={13} />}
                            onClick={() => onCambiar(items.filter((_, k) => k !== i))} disabled={it.base || nFases < 2} />
                    </div>
                );
            })}
            {!conGrupos && <LinkButton onClick={() => agregar(0)}>Agregar fase</LinkButton>}
            <p className="t-cap mut">
                {conversion
                    ? 'Las etapas de siempre quedan fijas; las nuevas van entre ellas y salen como columna propia en el reporte del setter. '
                    : 'Automática: la arranca un flujo del bot. Manual: escribe el setter. Agendamiento: el link y la llamada. '}
                {conGrupos ? 'Las macroetapas agrupan etapas seguidas: son las bandas del lienzo y el filtro «Ver». ' : ''}
                No lead e In-abrible valen en todos los embudos.
            </p>
        </div>
    );
}
