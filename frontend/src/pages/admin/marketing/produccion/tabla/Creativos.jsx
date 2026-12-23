import { useCallback, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../../../../components/standard';
import { crearCreativo } from '../datos/acciones';
import { lista } from '../datos/modelo';
import { AvanceTotal, Seguimiento } from './seguimiento';
import Tabla from './Tabla';

const ESCRITURA = ['estado', 'duracion', 'c:formato', 'c:pais', 'c:canal', 'c:funnel', 'c:recurso', 'acciones'];
const PRODUCCION = ['duracion', 'c:recurso', 'c:arquetipo', 'c:topico-central', 'c:topicos-secundarios', 'editor'];
const VACIO = {
    copywriting: { titulo: 'Todavía no hay guiones', detalle: 'Empezá uno con «Nuevo» o con la tecla N.' },
    grabacion: { titulo: 'No hay nada para grabar', detalle: 'Los guiones llegan acá con «Pasar a Grabación».' },
    edicion: { titulo: 'No hay nada en edición', detalle: 'Llega acá cuando en Grabación se marca «Material subido».' },
};
const escribiendo = (el) => el?.closest?.('input, textarea, select, [contenteditable="true"]');

/** Copywriting, Grabación y Edición: la misma tabla, cada una con sus columnas, su paso y su avance. */
export default function Creativos({ datos, pestana, onAbrir }) {
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const escribe = pestana.id === 'copywriting';
    const nuevo = useCallback(() => onAbrir(crearCreativo()), [onAbrir]);
    useEffect(() => {
        if (!escribe) return undefined;
        const tecla = (e) => {
            if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented) return;
            // Con algo abierto encima (la hoja, un modal o un menú) la N no crea.
            if (escribiendo(e.target) || document.querySelector('[aria-modal="true"], .ui-select__pop, .prd-panel')) return;
            e.preventDefault();
            nuevo();
        };
        document.addEventListener('keydown', tecla);
        return () => document.removeEventListener('keydown', tecla);
    }, [escribe, nuevo]);

    return (
        <Tabla datos={datos} pestana={pestana} onAbrir={onAbrir} vacio={VACIO[pestana.id]} porDefecto={escribe ? ESCRITURA : PRODUCCION}
            seguimiento={escribe ? undefined : (c) => <Seguimiento c={c} etapa={pestana.id} piezas={piezas} onAbrir={onAbrir} />}
            acciones={(filas) => (escribe ? (
                <Button size="md" variant="primary" className="prd-nuevo" data-guia="Nuevo guion" icon={<Plus size={16} aria-hidden="true" />} onClick={nuevo}>Nuevo<kbd className="prd-tecla">N</kbd></Button>
            ) : <AvanceTotal etapa={pestana.id} filas={filas} datos={datos} piezas={piezas} />)} />
    );
}
