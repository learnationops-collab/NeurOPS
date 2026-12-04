import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Chip, Skeleton, SkeletonPanel } from '../../../../../components/standard';
import ListaConfigurable from '../../../../../components/listas/ListaConfigurable';
import { SubirCsv } from '../Cobros';
import * as apiFz from '../finanzasApi';
import { money, pctDe, sum } from './modelo';
import { Apilada, Humo, Numero, Titulo } from './piezas';

/**
 * Procesadores (04/12/2026): cada cobro que entró por Stripe y Hotmart en el período, del más viejo al
 * más nuevo, con quién pagó (nombre y correo), lo que entró y lo que se quedó la plataforma. Pedido de
 * Mario: la lista de los CSV de las pasarelas en Finanzas, filtrable. Son los cobros tal como los dicen
 * los exports (los fallidos no entran); el cruce con las ventas del sistema es Diferencias. Los montos son
 * netos: el bruto no se muestra.
 */
const PLATAFORMAS = {
    stripe: { label: 'Stripe', color: 'var(--blue)' },
    hotmart: { label: 'Hotmart', color: 'var(--amb)' },
};
const plataforma = (f) => PLATAFORMAS[f.pasarela]?.label || f.pasarela;
const fechaHora = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)} · ${iso.slice(11, 16)}`;
const nCobros = (n) => `${n} ${n === 1 ? 'cobro' : 'cobros'}`;

const COLUMNAS = [
    { key: 'fecha', header: 'Fecha', width: '120px', valor: (f) => f.fecha, render: (f) => <span className="mut">{fechaHora(f.fecha)}</span> },
    { key: 'nombre', header: 'Nombre', width: 'minmax(170px,1.3fr)', valor: (f) => f.nombre || '',
        render: (f) => <b className="trunc">{f.nombre || 'Sin nombre'}</b> },
    { key: 'email', header: 'Correo', width: 'minmax(190px,1.3fr)', valor: (f) => f.email || '',
        render: (f) => <span className="trunc mut">{f.email || '—'}</span> },
    { key: 'plataforma', header: 'Plataforma', width: '120px', valor: plataforma,
        render: (f) => <Chip color={PLATAFORMAS[f.pasarela]?.color} subtle>{plataforma(f)}</Chip> },
    { key: 'neto', header: 'Entró', width: '120px', alinear: 'der', valor: (f) => f.neto,
        render: (f) => <b>{money(f.neto)}</b>,
        total: (filas) => ({ texto: money(sum(filas, (f) => f.neto)), tipo: 'neto' }) },
    { key: 'comision', header: 'Comisión', width: '120px', alinear: 'der', valor: (f) => f.comision,
        render: (f) => (f.comision == null ? <span className="mut" title="El CSV no trae el bruto: no se sabe cuánto se quedó">—</span>
            : <span style={{ color: 'var(--bad)' }}>{money(-f.comision)}</span>),
        total: (filas) => {
            const com = sum(filas, (f) => f.comision);
            return { texto: money(-com), tipo: `${pctDe(com, com + sum(filas, (f) => f.neto))}%` };
        } },
];
const FACETAS = [{ key: 'plataforma', label: 'Plataforma', de: plataforma }];
const AGRUPABLES = [
    { key: 'plataforma', label: 'Plataforma', de: plataforma },
    { key: 'persona', label: 'Persona', de: (f) => f.email || f.nombre || null },
];

const Resumen = ({ cobros }) => {
    const neto = sum(cobros, (c) => c.neto);
    const com = sum(cobros, (c) => c.comision);
    const personas = new Set(cobros.map((c) => c.email || c.nombre)).size;
    const partes = Object.entries(PLATAFORMAS)
        .map(([k, p]) => [p.label, sum(cobros.filter((c) => c.pasarela === k), (c) => c.neto), p.color])
        .filter(([, v]) => v > 0);
    return (
        <div className="card kpi aura">
            <Humo />
            <div className="krow">
                <div className="k"><span>Entró</span><Numero valor={neto} /><small>{nCobros(cobros.length)} · {personas} {personas === 1 ? 'persona' : 'personas'}</small></div>
                <div className="k"><span>Se quedaron las plataformas</span><Numero valor={-com} className="neg" signo /><small>{pctDe(com, com + neto)}% de lo cobrado</small></div>
                <div className="st fz-pr-reparto"><span>Por plataforma</span><Apilada items={partes} total={neto} /></div>
            </div>
        </div>
    );
};

const VistaProcesadores = ({ periodo }) => {
    const [datos, setDatos] = useState(null);
    const vigente = useRef(null);
    const clave = `${periodo.desde}|${periodo.hasta}`;
    const cargar = useCallback(() => {
        const k = clave;
        vigente.current = k;
        return apiFz.getProcesadores(periodo)
            .then((r) => { if (vigente.current === k) setDatos(r.cobros); })
            .catch(() => toast.error('No se pudieron cargar los cobros de las plataformas'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);
    useEffect(() => { setDatos(null); cargar(); }, [cargar]);
    const columnas = useMemo(() => COLUMNAS, []);

    return (
        <>
            <Titulo num="05" texto="Procesadores" />
            {datos == null ? (
                <Skeleton label="Cargando los cobros de Stripe y Hotmart…"><SkeletonPanel className="card" rows={8} rowHeight={44} /></Skeleton>
            ) : (
                <>
                    {datos.length > 0 && <Resumen cobros={datos} />}
                    <section className="card fz-pr">
                        <ListaConfigurable columnas={columnas} facetas={FACETAS} agrupables={AGRUPABLES} filas={datos}
                            clave={(f) => f.id} buscar={(f) => `${f.nombre || ''} ${f.email || ''}`}
                            buscarPlaceholder="Buscar nombre o correo…" claveGuardado="finanzas_procesadores_columnas"
                            ordenInicial={{ key: 'fecha', dir: 'asc' }}
                            totales={{ etiqueta: 'Total', sub: (filas) => nCobros(filas.length) }}
                            vacio={datos.length ? 'Ningún cobro cumple el filtro.' : 'Sin cobros de Stripe ni Hotmart en el período: subí sus CSV.'}
                            extra={<SubirCsv onListo={cargar} />} />
                    </section>
                </>
            )}
        </>
    );
};

export default VistaProcesadores;
