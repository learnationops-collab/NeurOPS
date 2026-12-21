import { useMemo } from 'react';
import ListaConfigurable from '../../../../../components/listas/ListaConfigurable';
import { Chip } from '../../../../../components/standard';
import { criteriosDe, duracion, estadoDe, lista, palabrasPromedio, piezasDe, porOrden, sinEtiquetas, valoresDe } from '../datos/modelo';

const textoDe = (c, piezas, crits) => [c.nombre, sinEtiquetas((c.bodyBloques || []).join(' ') || c.body),
    ...piezas.filter((p) => p.creativoId === c.id).map((p) => p.texto),
    ...crits.flatMap((k) => valoresDe(c, k.id).map((v) => k.valores.find((x) => x.id === v)?.label))].join(' ');

/**
 * La tabla de creativos de una sección (Guiones, Grabación, Edición): nombre, estado, duración, hooks, CTAs, editor y
 * cada criterio como columna (ocultos al principio). Filtra y agrupa por estado, editor y criterios.
 * `estados`: los que muestra. `columnasExtra`: las propias de la sección, después del estado.
 */
export default function ListaCreativos({ datos, estados, onAbrir, columnasExtra = [], extra, claveGuardado, vacio }) {
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const crits = useMemo(() => criteriosDe(datos.criterios).filter((k) => !k.soloAd), [datos.criterios]);
    const filas = useMemo(() => lista(datos.creativos).filter((c) => estados.includes(c.estado))
        .sort(porOrden).map((c) => ({ ...c, _texto: textoDe(c, piezas, crits), _palabras: palabrasPromedio(c, piezas) })), [datos.creativos, piezas, crits, estados]);

    const etiquetaCrit = (c, k) => valoresDe(c, k.id).map((v) => k.valores.find((x) => x.id === v)?.label || v).join(', ');
    const columnas = [
        { key: 'nombre', header: 'Nombre', width: '240px', pegada: true, redimensionable: true, valor: (c) => c.nombre || '',
            render: (c) => <b className="prd-nombre">{c.nombre || 'Sin nombre'}</b> },
        { key: 'estado', header: 'Estado', width: '130px', valor: (c) => estados.indexOf(c.estado),
            render: (c) => { const e = estadoDe(c.estado); return <Chip color={e.color} subtle>{e.label}</Chip>; } },
        ...columnasExtra,
        { key: 'duracion', header: 'Duración', width: '90px', alinear: 'der', valor: (c) => c._palabras, render: (c) => (c._palabras ? duracion(c._palabras) : '—') },
        { key: 'hooks', header: 'Hooks', width: '70px', alinear: 'der', valor: (c) => piezasDe(piezas, c.id, 'hook').length },
        { key: 'ctas', header: 'CTA', width: '60px', alinear: 'der', valor: (c) => piezasDe(piezas, c.id, 'cta').length },
        { key: 'editor', header: 'Editor', width: '110px', valor: (c) => c.editor || '', render: (c) => c.editor || '—' },
        ...crits.map((k) => ({ key: `c:${k.id}`, header: k.nombre, width: '150px', oculta: !['angulo', 'arquetipo'].includes(k.id),
            valor: (c) => etiquetaCrit(c, k), render: (c) => etiquetaCrit(c, k) || '—' })),
    ];
    const facetas = [
        { key: 'estado', label: 'Estado', de: (c) => estadoDe(c.estado).label },
        { key: 'editor', label: 'Editor', de: (c) => c.editor || null },
        ...crits.map((k) => ({ key: `c:${k.id}`, label: k.nombre, de: (c) => etiquetaCrit(c, k) || null })),
    ];
    const agrupables = facetas;

    return (
        <ListaConfigurable columnas={columnas} filas={filas} clave={(c) => c.id} facetas={facetas} agrupables={agrupables}
            buscar={(c) => c._texto} buscarPlaceholder="Buscar en guiones, hooks y CTAs…" claveGuardado={claveGuardado}
            onAbrirFila={(c) => onAbrir(c.id)} extra={extra}
            vacio={vacio || 'Nada en esta sección.'} />
    );
}
