import { AlignLeft, Anchor, Clock, Copy, ExternalLink, Layers, Maximize2, Megaphone, MousePointerClick, Trash2 } from 'lucide-react';
import { IconButton, toast } from '../../../../../components/standard';
import { Celda, CeldaCriterio, CeldaEstado } from '../comun/Celda';
import { Icono } from '../comun/iconos';
import { borrarCreativo, duplicarCreativo, ponerCampos } from '../datos/acciones';
import { COLOR_PARTE, duracion, segundosDe, valoresDe } from '../datos/modelo';

const PARTES = [['hook', Anchor, 'hooks'], ['body', AlignLeft, 'bloques'], ['cta', MousePointerClick, 'CTA']];
const Cuenta = ({ n, color, Icono: I, tip }) => <span className={`prd-cuenta${n ? '' : ' is-cero'}`} style={{ '--c': color }} data-tip={tip}><I size={14} aria-hidden="true" />{n}</span>;

function Editor({ c, editores }) {
    return (
        <Celda label="Editor" color="#F2994A" vacia={!c.editor} value={c.editor || ''} onChange={(v) => ponerCampos(c.id, { editor: v || null })}
            options={[{ value: '', label: 'Sin editor' }, ...editores.map((e) => ({ value: e, label: e, icon: <Icono n="persona" />, iconColor: '#F2994A' }))]} />
    );
}

function Acciones({ c, onAbrir }) {
    return (
        <span className="prd-fila__acc">
            <IconButton size="sm" label="Abrir" className="prd-acc prd-acc--abrir" icon={<Maximize2 size={14} aria-hidden="true" />} onClick={() => onAbrir(c.id)} />
            <IconButton size="sm" label="Duplicar" className="prd-acc prd-acc--copiar" icon={<Copy size={14} aria-hidden="true" />}
                onClick={() => { if (duplicarCreativo(c.id)) toast('Se creó la copia, en Redacción'); }} />
            <IconButton size="sm" label="Borrar" className="prd-acc prd-acc--borrar" icon={<Trash2 size={14} aria-hidden="true" />} onClick={() => borrarCreativo(c.id)} />
        </span>
    );
}

/**
 * Todas las columnas que puede tener la tabla. `min`: lo menos que mide en px (`fija`: mide siempre eso); `num(c)` si es
 * de números, `valores(c)` si no; `orden(c)`: por qué se ordena.
 */
export function columnasDe({ crits, pestana, editores, onAbrir, propias = [] }) {
    const texto = (c, k) => valoresDe(c, k.id).map((v) => k.valores.findIndex((x) => x.id === v))[0];
    return [
        { key: 'estado', header: 'Estado', icono: 'conversion', color: '#8A94A6', min: 118, valores: (c) => [c.estado], orden: (c) => pestana.estados.indexOf(c.estado), render: (c) => <CeldaEstado c={c} /> },
        ...propias,
        { key: 'duracion', header: 'Duración', icono: 'reloj', color: '#5B7CFF', min: 88, fija: true, num: (c) => (c._palabras ? segundosDe(c._palabras) : null), orden: (c) => c._palabras,
            render: (c) => (c._palabras ? <span className="prd-dur"><Clock size={13} aria-hidden="true" />{duracion(c._palabras)}</span> : <span className="prd-nada">—</span>) },
        { key: 'versiones', header: 'Anuncios', icono: 'version', color: '#9B7BFF', min: 92, fija: true, num: (c) => c._vers, orden: (c) => c._vers,
            render: (c) => <Cuenta n={c._vers} color="#9B7BFF" Icono={Layers} tip="Anuncios que pueden salir|Hooks por CTA" /> },
        { key: 'armados', header: 'Armados', icono: 'campana', color: '#2BB3C4', min: 92, fija: true, num: (c) => c._ads, orden: (c) => c._ads,
            render: (c) => <Cuenta n={c._ads} color="#2BB3C4" Icono={Megaphone} tip="Anuncios ya armados" /> },
        { key: 'formula', header: 'Fórmula', icono: 'guion', color: '#8A94A6', min: 172, fija: true, num: (c) => c._vers, orden: (c) => c._vers,
            render: (c) => (
                <span className="prd-formula">
                    {PARTES.map(([k, I, que]) => <span key={k} className="prd-parte" style={{ '--c': COLOR_PARTE[k] }} data-tip={`${c._n[k]} ${que}`}><I size={12} aria-hidden="true" />{c._n[k]}</span>)}
                </span>
            ) },
        { key: 'entrega', header: 'Entrega', icono: 'exportar', color: '#2FBF8F', min: 100, valores: (c) => (c.entrega ? [c.entrega] : []), orden: (c) => c.entrega || '',
            render: (c) => (/^https?:\/\//.test(c.entrega || '')
                ? <a className="prd-celda" style={{ '--c': '#2FBF8F' }} href={c.entrega} target="_blank" rel="noreferrer"><span>Carpeta</span><ExternalLink size={12} aria-hidden="true" /></a> : <span className="prd-nada">—</span>) },
        { key: 'editor', header: 'Editor', icono: 'persona', color: '#F2994A', min: 104, valores: (c) => (c.editor ? [c.editor] : []), orden: (c) => c.editor || '', render: (c) => <Editor c={c} editores={editores} /> },
        ...crits.map((k) => ({ key: `c:${k.id}`, header: k.nombre, icono: k.icono, color: k.color, min: 104, valores: (c) => valoresDe(c, k.id), orden: (c) => texto(c, k), render: (c) => <CeldaCriterio c={c} k={k} /> })),
        { key: 'acciones', header: 'Acciones', icono: 'ajustes', color: '#8A94A6', min: 112, fija: true, muda: true, render: (c) => <Acciones c={c} onAbrir={onAbrir} /> },
    ];
}
