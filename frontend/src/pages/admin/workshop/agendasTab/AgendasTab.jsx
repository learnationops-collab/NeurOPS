import React, { useCallback } from 'react';
import { Button, EmptyState, useVerRegistros } from '../../../../components/standard';
import ListaAgendas from '../agendas/ListaAgendas';
import AgendasPorDia from './AgendasPorDia';
import { EtiquetasFiltro } from './BarraFiltroAgendas';
import KpisAgendas from './KpisAgendas';
import TablaClosers from './TablaClosers';
import { KPIS } from './calculos';
import { MAX_TALLERES } from './useAgendasTab';
import './agendasTab.css';

const corta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

/**
 * Pestaña Analizar de Workshop (ADR-W326, ADR-W327): las agendas de los talleres que deja el filtro de arriba, con sus
 * fechas y el filtro de la Dirección comercial (país, segmento, closer, fuente, origen, resultado…), sus cifras, el
 * volumen diario y la tabla por closer. `a` es `useAgendasTab`, que vive en la página porque la barra de arriba
 * también lo usa. Toda cifra abre la lista de agendas que la suma.
 */
const AgendasTab = ({ a, analizados, alcance }) => {
    const registros = useVerRegistros();
    const abrirRegistros = registros.abrir;

    const ver = useCallback((filas, titulo, subtitulo = alcance) => {
        abrirRegistros({ titulo, subtitulo, contenido: <ListaAgendas filas={filas} titulo={titulo} /> });
    }, [abrirRegistros, alcance]);
    const verKpi = (clave, titulo) => ver(a.filtradas.filter(KPIS[clave].de), titulo);
    const verDia = (d) => ver(d.filas, `Agendas del ${corta(d.dia)}`, `Por fecha de ${a.base.label.toLowerCase()}`);

    if (analizados && !analizados.length) {
        return (
            <div className="dc-shell dc-shell--embebido">
                <EmptyState title="Ningún taller en esta selección">Elegí otros talleres en el filtro de arriba.</EmptyState>
            </div>
        );
    }
    if (a.fallo && !a.filas) {
        return (
            <div className="dc-shell dc-shell--embebido">
                <EmptyState title="No se pudieron cargar las agendas" action={<Button onClick={a.recargar}>Reintentar</Button>}>
                    Revisá la conexión y volvé a intentar.
                </EmptyState>
            </div>
        );
    }

    return (
        <div className="dc-shell dc-shell--embebido wag">
            <EtiquetasFiltro ag={a} />
            {a.recortados > 0 && (
                <p className="t-cap mut wag-aviso">
                    Se muestran las agendas de los {MAX_TALLERES} talleres más nuevos de la selección ({a.recortados} quedaron afuera).
                </p>
            )}
            <KpisAgendas totales={a.totales} onVer={verKpi} />
            <AgendasPorDia dias={a.dias} base={a.base} color={a.color} onColor={a.cambiarColor} onDia={verDia} />
            <TablaClosers closers={a.closers} onVer={ver} />
            {registros.panel}
        </div>
    );
};

export default AgendasTab;
