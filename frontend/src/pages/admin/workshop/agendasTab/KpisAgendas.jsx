import React from 'react';
import { Grid, Kpi, Skeleton, SkeletonKpi } from '../../../../components/standard';
import { KPIS } from './calculos';

const num = (n) => (n ?? 0).toLocaleString('es-AR');
export const fmtPct = (p) => (p == null ? '—' : `${Math.round(p * 100)}%`);

/**
 * Las cifras de las agendas filtradas. Cada tarjeta abre la lista que la suma (`onVer(clave, titulo)`); los
 * porcentajes dicen su cuenta debajo.
 */
const KpisAgendas = ({ totales, onVer }) => {
    if (!totales) {
        return (
            <Skeleton label="Cargando las cifras de las agendas…">
                <Grid variant="kpis">{[0, 1, 2, 3].map((i) => <SkeletonKpi key={i} step={i} detail />)}</Grid>
            </Skeleton>
        );
    }
    const t = totales;
    return (
        <Grid variant="kpis">
            <Kpi label="Agendas" value={num(t.agendas)} onSelect={() => onVer('agendas', KPIS.agendas.titulo)}>
                <small>{num(t.pendientes)} sin resultado · {num(t.descartadas)} descartadas</small>
            </Kpi>
            <Kpi label="Show up" value={fmtPct(t.showUp)} onSelect={() => onVer('asistieron', KPIS.asistieron.titulo)}>
                <small>{num(t.asistieron)} asistieron de {num(t.base)} que debían ocurrir</small>
            </Kpi>
            <Kpi label="Ventas" value={num(t.ventas)} onSelect={() => onVer('ventas', KPIS.ventas.titulo)}>
                <small>Cierre {fmtPct(t.cierre)} de {num(t.asistieron)} que asistieron</small>
            </Kpi>
            <Kpi label="Señas" value={num(t.senas)} onSelect={() => onVer('senas', KPIS.senas.titulo)}>
                <small>No suman al cierre</small>
            </Kpi>
        </Grid>
    );
};

export default KpisAgendas;
