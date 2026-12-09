import RangoFechas, { esFecha } from '../../../comercial/components/RangoFechas';
import { PERIODOS, PERIODO_POR_DEFECTO } from '../anuncios/metricas';
import { BASES } from '../anuncios/baseDeConteo';
import FiltroSegmentoMarketing, { segmentoDeUrl } from '../todos/FiltroSegmentoMarketing';
import { Grupo, Opciones } from './FiltroCabecera';

const POR_DEFECTO_BASE = BASES[0].key;

/**
 * Las secciones del Filtro que son de la página (ADR-W456): el período, «Contar por» (si la vista lo usa) y el segmento
 * (si la vista se parte por segmento). Las vistas con tabla les suman las suyas (`TablaAnuncios`).
 */
export const seccionesPagina = ({ periodo, rango, textoPeriodo, elegir, cambiar, base, elegirBase, conBase, conSegmento, params }) => {
    const segmentos = conSegmento ? segmentoDeUrl(params) : [];
    const lista = [{
        key: 'periodo', label: 'Período', eleg: textoPeriodo, n: periodo === PERIODO_POR_DEFECTO ? 0 : 1,
        contenido: (
            <Grupo titulo="Período">
                <Opciones valor={periodo} onElegir={elegir} opciones={PERIODOS.map((p) => ({ value: p.key, label: p.label }))} />
                {periodo === 'personalizado' && (
                    <RangoFechas desde={rango.desde} hasta={rango.hasta} rotulo="Período"
                        onCambiar={({ desde, hasta }) => { if (esFecha(desde) && esFecha(hasta)) cambiar({ periodo: 'personalizado', desde, hasta }); }} />
                )}
            </Grupo>
        ),
    }];
    if (conBase) {
        lista.push({
            key: 'base', label: 'Contar por', eleg: BASES.find((b) => b.key === base)?.label, n: base === POR_DEFECTO_BASE ? 0 : 1,
            contenido: (
                <Grupo titulo="Contar por" ayuda="Qué fecha decide si una agenda o una venta entra en el período.">
                    <Opciones valor={base} onElegir={elegirBase} opciones={BASES.map((b) => ({ value: b.key, label: b.label }))} />
                </Grupo>
            ),
        });
    }
    if (conSegmento) {
        lista.push({
            key: 'segmento', label: 'Segmento', eleg: segmentos.join(', ') || null, n: segmentos.length ? 1 : 0,
            contenido: <Grupo titulo="Segmento"><FiltroSegmentoMarketing params={params} cambiar={cambiar} /></Grupo>,
        });
    }
    return lista;
};

/** Vuelve lo de la página a lo de siempre. */
// Un solo cambio de URL (dos seguidos se pisarían): la base de la URL gana sobre la recordada.
export const limpiarPagina = ({ cambiar, conBase }) => {
    cambiar({ periodo: null, desde: null, hasta: null, segmento: null, ...(conBase ? { base: POR_DEFECTO_BASE } : {}) });
};
