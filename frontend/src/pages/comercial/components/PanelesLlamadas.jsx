import { useState } from 'react';
import CierreComercial from './CierreComercial';
import RepartoEstados from './RepartoEstados';
import { DESTINOS_CIERRES } from './destinos';
import { Panel, PanelCab, Tabs, Vacio } from './PiezasAnalizar';

/**
 * Los dos paneles de Analizar › Closers que miran las LLAMADAS: qué destino tuvo cada agenda y cómo
 * cerraron (ADR-W144). Cada cifra abre su lista en Revisar («Mi cartera» del closer), cortada como se contó
 * (ADR-W430): antes abrían una lista aparte, que no se podía filtrar ni corregir.
 */

// Primera o segunda por ORDEN o por su marca (`comercial_llamadas.marcar`). Abre en la 1ª (ADR-W421).
const TABS_LLAMADA = [['todas', 'Todas'], ['primera', '1ª'], ['segunda', '2ª +']];

/** El destino de cada agenda del período, sobre la misma base que el tile Show up; lo que no cuenta va en la tira de abajo. */
export const PanelEstados = ({ bloque, irA, className }) => {
    const porLlamada = bloque.estados_por_llamada;
    const [llamada, setLlamada] = useState(porLlamada ? 'primera' : 'todas');
    const elegida = llamada !== 'todas' && porLlamada?.[llamada];
    const total = elegida ? elegida.agendas : bloque.agendas;
    const estados = elegida ? elegida.estados : bloque.estados;
    const formulario = bloque.descalificadas?.formulario ?? null;
    return (
        <Panel id="p-estados" className={className} cab={
            <PanelCab titulo="Destino de las agendas"
                ayuda="Qué pasó con cada agenda. El show up cuenta las que ya pasaron; abajo, las que no cuentan. Tocá una fila para ver la lista.">
                {porLlamada && <Tabs valor={llamada} onChange={setLlamada} ops={TABS_LLAMADA} aria="Llamada" />}
            </PanelCab>
        }>
            {total === 0 && !formulario
                ? <Vacio texto={llamada === 'segunda' ? 'Sin segundas llamadas en el período.' : 'Sin agendas en el período.'} />
                : <RepartoEstados key={llamada} estados={estados} irA={irA} llamada={elegida ? llamada : null}
                    formulario={elegida ? null : formulario} />}
        </Panel>
    );
};

const AYUDA_CIERRE = 'Ventas son pagos completos y split pay, una por persona. Azul: ventas. Rosa: ventas + señas. '
    + 'Cada anillo usa otra base: todas las personas, las que se presentaron y las que recibieron la oferta.';

export const PanelCierre = ({ bloque, previo, vsLabel, irA, className }) => {
    const c = bloque.cierres;
    // Sin llamadas de este período pero con cierres de llamadas anteriores, el panel se muestra igual.
    const vacio = !c || (bloque.asistieron === 0 && !c.reales?.base);
    return (
        <Panel id="p-cierre" className={className} cab={vacio ? <PanelCab titulo="Cierre" ayuda={AYUDA_CIERRE} /> : null}>
            {vacio
                ? <Vacio texto="Todavía no hay llamadas con show up en el período." />
                : (
                    <CierreComercial cierres={c} previo={previo?.cierres} previoCanal={previo?.cierres_canal} vsLabel={vsLabel}
                        porCanal={bloque.cierres_canal} irA={irA} destinos={DESTINOS_CIERRES}
                        agendas={bloque.personas ?? bloque.agendas ?? null} previoAgendas={previo ? (previo.personas ?? previo.agendas ?? null) : null}
                        sinResultado={bloque.sin_resultado} porLlamada={bloque.cierres_llamada} previoLlamada={previo?.cierres_llamada}
                        ayuda={AYUDA_CIERRE} />
                )}
        </Panel>
    );
};
