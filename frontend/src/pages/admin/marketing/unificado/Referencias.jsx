import { useState } from 'react';
import { Button, EmptyState, Input, Panel, Segmented, Skeleton, SkeletonPanel, toast } from '../../../../components/standard';
import { guardarCache, useDatosCacheados } from '../../../../services/cacheDeVistas';
import { formatear } from '../anuncios/metricas';
import { guardarReferencias, mensajeDeError, pedirReferencias } from '../anuncios/marketingApi';
import { CIFRAS } from './juicio';

const MODOS = [{ value: 'hist', label: 'Promedio histórico' }, { value: 'fijo', label: 'Valor fijo' }];
const MINIMOS = [
    ['min_e', 'entrantes'], ['min_a', 'agendas'], ['min_v', 'ventas'],
];
const fecha = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const valorDe = (k, v) => {
    if (v == null) return '—';
    if (CIFRAS[k].pct) return `${v}%`;
    if (CIFRAS[k].veces) return formatear(v, 'veces');
    return formatear(v, 'money');
};

/**
 * Marketing › Ajustes › Referencias (ADR-W444): contra qué se colorea cada cifra de Rendimiento y se calcula el veredicto.
 * Cifra por cifra, el promedio de los 90 días anteriores o un valor fijo; además, los mínimos de volumen para juzgar una
 * etapa y los días desde los que cuenta el ROAS. Valen para todos.
 */
const Referencias = () => {
    const { datos, error } = useDatosCacheados('mk:referencias', (signal) => pedirReferencias({ signal }));
    // Lo que se está editando; null = sin cambios (se ve lo guardado).
    const [cambios, setCambios] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const borrador = cambios || (datos && { cifras: datos.cifras, minimos: datos.minimos });

    if (error && !datos) return <EmptyState title={mensajeDeError(error, 'No se pudieron cargar las referencias.')} />;
    if (!borrador) return <Skeleton label="Cargando las referencias…"><SkeletonPanel className="ui-panel" rows={8} rowHeight={52} /></Skeleton>;

    const cifra = (k, cambio) => setCambios((previo) => { const b = previo || borrador; return { ...b, cifras: { ...b.cifras, [k]: { ...b.cifras[k], ...cambio } } }; });
    const minimo = (k, v) => setCambios((previo) => { const b = previo || borrador; return { ...b, minimos: { ...b.minimos, [k]: v } }; });
    const guardar = async () => {
        setGuardando(true);
        try {
            const cuerpo = {
                cifras: Object.fromEntries(Object.entries(borrador.cifras).map(([k, c]) => [k, { modo: c.modo, fijo: Number(c.fijo) }])),
                minimos: Object.fromEntries(Object.entries(borrador.minimos).map(([k, v]) => [k, Number(v)])),
            };
            guardarCache('mk:referencias', await guardarReferencias(cuerpo));
            setCambios(null);
            toast('Referencias guardadas: Rendimiento ya las usa.', 'success');
        } catch (e) {
            toast(mensajeDeError(e, 'No se pudieron guardar las referencias.'), 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Panel className="mku-refs">
            <div className="mku-cab">
                <h2 className="t-h3">Referencias de Rendimiento</h2>
                <Button variant="primary" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</Button>
            </div>
            <p className="t-sm mut">
                Contra qué se colorea cada cifra y se calcula el veredicto; valen para todos. Promedio histórico: el total de las
                palabras clave en los 90 días anteriores al período que se mira (hoy, del {fecha(datos.historia.desde)} al {fecha(datos.historia.hasta)}).
            </p>
            {Object.entries(CIFRAS).map(([k, c]) => {
                const r = borrador.cifras[k];
                return (
                    <div key={k} className="mku-ref">
                        <b>{c.label}</b>
                        <Segmented size="sm" value={r.modo} options={MODOS} label={c.label} onChange={(modo) => cifra(k, { modo })} />
                        <span className="t-cap mut">Histórico: <b className="mku-ref-num">{valorDe(k, r.hist)}</b></span>
                        <span className="mku-ref-fijo t-cap mut">
                            Fijo
                            <Input variant="number" value={r.fijo} disabled={r.modo !== 'fijo'} aria-label={`${c.label}: valor fijo`}
                                onChange={(e) => cifra(k, { fijo: e.target.value })} />
                            {c.costo ? 'máximo' : 'mínimo'}
                        </span>
                    </div>
                );
            })}
            <div className="mku-ref mku-ref--minimos">
                <b>Datos suficientes y madurez</b>
                <span className="t-cap mut mku-ref-frase">
                    Una etapa se juzga con al menos
                    {MINIMOS.map(([k, l], i) => (
                        <span key={k}>
                            <Input variant="number" value={borrador.minimos[k]} aria-label={`Mínimo de ${l}`} onChange={(e) => minimo(k, e.target.value)} />
                            {l}{i < MINIMOS.length - 1 ? (i === MINIMOS.length - 2 ? ' o' : ',') : '.'}
                        </span>
                    ))}
                    El ROAS cuenta desde el día
                    <Input variant="number" value={borrador.minimos.madurez} aria-label="Días de madurez" onChange={(e) => minimo('madurez', e.target.value)} />
                    de la palabra clave.
                </span>
            </div>
        </Panel>
    );
};

export default Referencias;
