// Los filtros que comparten Stats y Agendas (período, procedencia y persona) y cómo se mira el gráfico. Viven en
// el estado de la interfaz, así tocar algo en Stats abre la misma selección en Agendas. Cómo te gusta ver el
// gráfico se recuerda en este navegador; los días elegidos a mano, no.

import { useEffect } from 'react';
import { almacen, useUi } from '../../data/hooks';
import { ui } from '../../ui/estadoUi';
import { irA } from '../../ui/navegacion';
import { PERIODO_DEF } from './periodo';

const CLAVE = 'thalamus-stats';
const RECORDAR = ['ver', 'forma', 'separar', 'promedio', 'comp'];
const recordado = (() => {
    try { const x = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; return Object.fromEntries(RECORDAR.filter(k => k in x).map(k => [k, x[k]])); } catch { return {}; }
})();

export const EST_DEF = {
    periodo: PERIODO_DEF, desde: '', hasta: '', comp: 'antes', compDesde: '', proc: '', closer: '',
    ver: 'dia', forma: 'curva', separar: '', promedio: false, ...recordado,
};
// Solo de la lista de Agendas.
const LISTA_DEF = { q: '', seg: '', sesion: '', estado: '', cuales: 'nuevas', orden: 't', asc: false };

export function useFiltros() {
    const estado = useUi();
    const st = { ...EST_DEF, ...(estado.est || {}) };
    const setEst = (parcial) => ui.set(e => {
        const est = { ...EST_DEF, ...(e.est || {}), ...parcial };
        try { localStorage.setItem(CLAVE, JSON.stringify(Object.fromEntries(RECORDAR.map(k => [k, k === 'comp' && est.comp === 'rango' ? 'antes' : est[k]])))); } catch { /* sin storage */ }
        return { est };
    });
    const lista = { ...LISTA_DEF, ...(estado.agendas || {}) };
    const setLista = (parcial) => ui.set(e => ({ agendas: { ...LISTA_DEF, ...(e.agendas || {}), ...parcial } }));
    return { st, setEst, lista, setLista };
}

/** Abre Agendas con lo que se tocó en Stats: el mismo período y, además, esos filtros. */
export function verAgendas({ est = {}, lista = {} } = {}) {
    ui.set(e => ({ est: { ...EST_DEF, ...(e.est || {}), ...est }, agendas: { ...LISTA_DEF, ...lista } }));
    irA('agendas');
}

/** En vivo: con la pantalla a la vista, el almacén pregunta cada 5 s. */
export function useEnVivo() {
    useEffect(() => {
        const a = almacen.adaptador;
        if (a.ritmo) a.ritmo({ rapido: true });
        return () => { if (a.ritmo) a.ritmo({ rapido: false }); };
    }, []);
}
