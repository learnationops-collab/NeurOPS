import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { FileText, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button, Chip, ConfirmDelete, IconButton, Modal, Skeleton, SkeletonPanel } from '../../../../../components/standard';
import ListaConfigurable from '../../../../../components/listas/ListaConfigurable';
import { SubirCsv } from '../Cobros';
import * as apiFz from '../finanzasApi';
import { pctDe, sum } from './modelo';
import { verMonto } from './montos';
import { Humo, Numero } from './piezas';
import PagoManual from './PagoManual';
import CargasCsv from '../diferencias/CargasCsv';

/**
 * Procesadores (04/12/2026): cada cobro que entró por Stripe y Hotmart en el período, del más viejo al
 * más nuevo, con quién pagó (nombre y correo), lo que entró y lo que se quedó la plataforma. Pedido de
 * Mario: la lista de los CSV de las pasarelas en Finanzas, filtrable. Son los cobros tal como los dicen
 * los exports (los fallidos no entran); el cruce con las ventas del sistema es Diferencias. Los montos son
 * netos: el bruto no se muestra.
 */
const PLATAFORMAS = {
    // Colores del tema que se leen sobre fondo oscuro y claro (el azul de marca no contrastaba).
    stripe: { label: 'Stripe', color: 'var(--neu)' },
    hotmart: { label: 'Hotmart', color: 'var(--amb)' },
    paypal: { label: 'PayPal', color: 'var(--vio)' },
    transferencia: { label: 'Transferencia', color: 'var(--ok)' },
};
const plataforma = (f) => PLATAFORMAS[f.pasarela]?.label || f.pasarela;
const fechaHora = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)} · ${iso.slice(11, 16)}`;
const nCobros = (n) => `${n} ${n === 1 ? 'cobro' : 'cobros'}`;

const columnasDe = (onBorrar) => [
    { key: 'fecha', header: 'Fecha', width: '120px', valor: (f) => f.fecha, render: (f) => <span className="mut">{fechaHora(f.fecha)}</span> },
    { key: 'nombre', header: 'Nombre', width: 'minmax(170px,1.3fr)', valor: (f) => f.nombre || '',
        render: (f) => <b className="trunc">{f.nombre || '—'}</b> },
    { key: 'email', header: 'Correo', width: 'minmax(190px,1.3fr)', valor: (f) => f.email || '',
        render: (f) => <span className="trunc mut">{f.email || '—'}</span> },
    { key: 'plataforma', header: 'Plataforma', width: '120px', valor: plataforma,
        render: (f) => <Chip color={PLATAFORMAS[f.pasarela]?.color} subtle>{plataforma(f)}</Chip> },
    { key: 'neto', header: 'Entró', width: '120px', alinear: 'der', valor: (f) => f.neto,
        render: (f) => <b>{verMonto(f.neto)}</b> },
    { key: 'comision', header: 'Comisión', width: '120px', alinear: 'der', valor: (f) => f.comision,
        render: (f) => (f.comision == null ? <span className="mut" title="El CSV no trae el bruto: no se sabe cuánto se quedó">—</span>
            : <span className="mut">{verMonto(-f.comision)}</span>) },
    { key: 'borrar', header: '', width: '44px', ordenable: false, valor: () => null,
        render: (f) => (f.manual ? (
            <IconButton size="xs" danger label="Borrar pago manual" icon={<Trash2 />}
                onClick={(e) => { e.stopPropagation(); onBorrar(f); }} />
        ) : null) },
];
const FACETAS = [{ key: 'plataforma', label: 'Plataforma', de: plataforma }];
const AGRUPABLES = [
    { key: 'plataforma', label: 'Plataforma', de: plataforma },
    { key: 'persona', label: 'Persona', de: (f) => f.email || f.nombre || null },
];

/** La franja de totales: lo ingresado, cada plataforma con su % y la comisión; debajo, la barra del reparto. */
const Resumen = ({ cobros }) => {
    const neto = sum(cobros, (c) => c.neto);
    const com = sum(cobros, (c) => c.comision);
    const personas = new Set(cobros.map((c) => c.email || c.nombre)).size;
    // PayPal es de vez en cuando: sin cobros no ocupa lugar.
    const partes = Object.entries(PLATAFORMAS).map(([k, p]) => {
        const suyos = cobros.filter((c) => c.pasarela === k);
        return { k, ...p, v: sum(suyos, (c) => c.neto), n: suyos.length };
    }).filter((p) => p.n || p.k !== 'paypal');
    return (
        <section className="card aura fz-prk">
            <Humo />
            <div className="fz-prk-fila" style={{ '--n': partes.length + 1 }}>
                <div className="fz-prk-t fz-prk-t--total">
                    <span>Total ingresado</span><Numero valor={neto} />
                    <small>{nCobros(cobros.length)} · {personas} {personas === 1 ? 'persona' : 'personas'}</small>
                </div>
                {partes.map((p) => (
                    <div key={p.k} className={`fz-prk-t${p.v ? '' : ' fz-prk-t--cero'}`} style={{ '--c': p.color }}>
                        <span><i aria-hidden="true" />{p.label}</span><Numero valor={p.v} />
                        <small><b>{pctDe(p.v, neto)}%</b> · {nCobros(p.n)}</small>
                    </div>
                ))}
                <div className="fz-prk-t fz-prk-t--com">
                    <span>Comisiones</span><Numero valor={-com} className="neg" signo />
                    <small><b>{pctDe(com, com + neto)}%</b> de lo cobrado</small>
                </div>
            </div>
            <div className="fz-prk-barra" role="img"
                aria-label={partes.filter((p) => p.v).map((p) => `${p.label} ${pctDe(p.v, neto)}%`).join(', ')}>
                {partes.filter((p) => p.v > 0).map((p, i) => (
                    <i key={p.k} title={`${p.label} · ${verMonto(p.v)} · ${pctDe(p.v, neto)}%`}
                        style={{ flex: p.v, background: p.color, '--d': `${0.15 + i * 0.12}s` }} />
                ))}
            </div>
        </section>
    );
};

const VistaProcesadores = ({ periodo }) => {
    const [datos, setDatos] = useState(null);
    const [auto, setAuto] = useState({});
    const [trayendo, setTrayendo] = useState(false);
    const vigente = useRef(null);
    const clave = `${periodo.desde}|${periodo.hasta}`;
    const cargar = useCallback(() => {
        const k = clave;
        vigente.current = k;
        return apiFz.getProcesadores(periodo)
            .then((r) => { if (vigente.current === k) { setDatos(r.cobros); setAuto(r.automatico || {}); } })
            .catch(() => toast.error('No se pudieron cargar los cobros de las plataformas'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);
    useEffect(() => { setDatos(null); cargar(); }, [cargar]);
    const [agregando, setAgregando] = useState(false);
    const [borrando, setBorrando] = useState(null);
    const [verCsv, setVerCsv] = useState(false);
    const columnas = useMemo(() => columnasDe(setBorrando), []);
    const conectadas = Object.entries(auto).filter(([, a]) => a.conectada);
    const actualizar = async () => {
        setTrayendo(true);
        try {
            const { resultado } = await apiFz.actualizarProcesadores(periodo);
            const partes = Object.values(resultado);
            partes.filter((r) => r.error).forEach((r) => toast.error(r.error));
            const nuevas = sum(partes, (r) => r.nuevas || 0);
            if (partes.some((r) => !r.error)) toast.success(nuevas ? `${nCobros(nuevas)} ${nuevas === 1 ? 'nuevo' : 'nuevos'}` : 'Todo al día');
            await cargar();
        } catch (e) {
            toast.error(e?.response?.data?.error || 'No se pudieron traer los cobros');
        } finally {
            setTrayendo(false);
        }
    };
    const borrar = async () => {
        const f = borrando;
        setBorrando(null);
        try {
            await apiFz.borrarPagoManual(f.id);
            toast.success('Pago borrado');
            cargar();
        } catch (e) {
            toast.error(e?.response?.data?.error || 'No se pudo borrar el pago');
        }
    };

    return (
        <>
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
                            vacio={datos.length ? 'Ningún cobro cumple el filtro.' : 'Sin cobros de Stripe ni Hotmart en el período: subí sus CSV.'}
                            extra={(
                                <>
                                    {conectadas.length > 0 && (
                                        <Button icon={<RefreshCw />} onClick={actualizar} disabled={trayendo}
                                            title={conectadas.map(([k, a]) => `${PLATAFORMAS[k].label}: ${a.ultima ? new Date(a.ultima).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sin datos todavía'}`).join(' · ')}>
                                            {trayendo ? 'Actualizando…' : 'Actualizar'}
                                        </Button>
                                    )}
                                    <Button icon={<Plus />} onClick={() => setAgregando(true)}>Agregar pago</Button>
                                    <SubirCsv onListo={cargar} />
                                    <Button icon={<FileText />} onClick={() => setVerCsv(true)}>Ver CSV</Button>
                                </>
                            )} />
                    </section>
                </>
            )}
            {agregando && (
                <PagoManual fechaInicial={periodo.hasta < new Date().toISOString().slice(0, 10) ? periodo.hasta : null}
                    onCerrar={() => setAgregando(false)}
                    onListo={() => { setAgregando(false); toast.success('Pago agregado'); cargar(); }} />
            )}
            {verCsv && createPortal(
                <CargasCsv periodo={periodo} onCerrar={() => setVerCsv(false)} onCambio={cargar} />,
                document.body,
            )}
            {borrando && (
                <Modal onClose={() => setBorrando(null)} labelledBy="pm-borrar">
                    <ConfirmDelete name={`el pago de ${borrando.nombre} (${verMonto(borrando.neto)})`}
                        onCancel={() => setBorrando(null)} onConfirm={borrar} />
                </Modal>
            )}
        </>
    );
};

export default VistaProcesadores;
