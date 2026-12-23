import { useCallback, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Button, Chip } from '../../../../../components/standard';
import { crearCreativo } from '../datos/acciones';
import { lista } from '../datos/modelo';
import { avanceDe } from '../grabacion/tomas';
import { estadoVideos } from '../edicion/acciones';
import Tabla from './Tabla';

const PASOS = { editar: ['Editando', '#2BB3C4'], revisar: ['Para revisar', '#E0A93F'], subir: ['Aprobado', '#2FBF8F'] };
const BASE = ['estado', 'duracion', 'formula', 'c:pais', 'c:angulo'];
const VACIO = {
    copywriting: { titulo: 'Todavía no hay guiones', detalle: 'Empezá uno con «Nuevo» o con la tecla N.' },
    grabacion: { titulo: 'No hay nada para grabar', detalle: 'Los guiones llegan acá con «Pasar a Grabación».' },
    edicion: { titulo: 'No hay nada en edición', detalle: 'Llega acá cuando en Grabación se marca «Material subido».' },
};
const PROPIAS = {
    copywriting: [],
    grabacion: [{ key: 'paso', header: 'Paso', width: '112px', valor: (c) => (c.grPaso === 'subir' ? 1 : 0),
        render: (c) => (c.grPaso === 'subir' ? <Chip color="#2FBF8F" subtle>Falta subir</Chip> : <Chip color="#C2CC57" subtle>Grabar</Chip>) }],
    edicion: [
        { key: 'paso', header: 'Paso', width: '122px', valor: (c) => Object.keys(PASOS).indexOf(c.edPaso || 'editar'),
            render: (c) => { const [t, color] = PASOS[c.edPaso] || PASOS.editar; return <Chip color={color} subtle>{t}</Chip>; } },
        { key: 'ronda', header: 'Ronda', width: '62px', valor: (c) => (c.edRondas || []).length || 1, render: (c) => <span className="prd-dur">{(c.edRondas || []).length || 1}</span> },
    ],
};
const escribiendo = (el) => el?.closest?.('input, textarea, select, [contenteditable="true"]');

/** Copywriting, Grabación y Edición: la misma tabla, cada una con su paso y su avance. */
export default function Creativos({ datos, pestana, onAbrir }) {
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const escribe = pestana.id === 'copywriting';
    const nuevo = useCallback(() => onAbrir(crearCreativo()), [onAbrir]);
    useEffect(() => {
        if (!escribe) return undefined;
        const tecla = (e) => {
            if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
            // Con algo abierto encima (la hoja, un modal o un menú) la N no crea.
            if (escribiendo(e.target) || document.querySelector('[aria-modal="true"], .ui-select__pop, .prd-ajustes__panel')) return;
            e.preventDefault();
            nuevo();
        };
        document.addEventListener('keydown', tecla);
        return () => document.removeEventListener('keydown', tecla);
    }, [escribe, nuevo]);

    const avance = {
        grabacion: (c) => { const a = avanceDe(c, piezas); return { pct: a.pct, tip: `Grabado|${a.hechas} de ${a.total} partes` }; },
        edicion: (c) => { const v = estadoVideos(c, piezas); return { pct: v.total ? Math.round((v.ok / v.total) * 100) : 0, tip: `Videos|${v.conVideo} de ${v.total} subidos · ${v.ok} aprobados` }; },
    }[pestana.id];
    return (
        <Tabla datos={datos} pestana={pestana} onAbrir={onAbrir} propias={PROPIAS[pestana.id]} avanceDe={avance} vacio={VACIO[pestana.id]}
            porDefecto={escribe ? BASE : ['estado', 'paso', ...BASE.slice(1)]}
            acciones={escribe && (
                <Button variant="primary" data-guia="Nuevo guion" icon={<Plus size={16} aria-hidden="true" />} onClick={nuevo}>Nuevo<kbd className="prd-tecla">N</kbd></Button>
            )} />
    );
}
