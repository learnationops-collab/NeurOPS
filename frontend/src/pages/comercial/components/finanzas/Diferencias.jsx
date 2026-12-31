import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';
import FichaLeadModal from '../../../../components/ficha/FichaLeadModal';
import { EsqueletoTablero } from '../Shared';
import Tip from '../Tip';
import { esFresco, guardarCache, leerCache } from '../../../../services/cacheDeVistas';
import * as apiFz from './finanzasApi';
import NucleoDiferencias from './NucleoDiferencias';
import { money } from './app/modelo';
import Accionar from './diferencias/Accionar';
import FilaDiferencia from './diferencias/FilaDiferencia';
import FiltroMultiple from './diferencias/FiltroMultiple';
import { ElegirPasarela, ZonaDeCarga } from './diferencias/carga';
import { FILTROS, REGLA, dia, nombreDe, normal, pasaFiltro, pendiente, pistasDe, resumenDeCarga, textoDeFila } from './diferencias/modelo';
import './diferencias/diferencias.css';

export { ESTADOS, TIPOS, UMBRAL_CHICA, pasaFiltro, resumenDeCarga, tipoDe } from './diferencias/modelo';

/**
 * Conciliación › Diferencias. Lo que reportó el equipo contra lo que entró a los bancos (Stripe, Hotmart):
 * arriba el núcleo (llegó, se reportó, diferencia) y abajo la lista para ir bajando los pendientes.
 *
 * Rediseño de Mario (04/12/2026, ADR-W354): dos lados con nombre, «Equipo» y «Bancos»; cada fila dice qué
 * pasó en pocas palabras («En bancos, no en equipo») y con qué fila suelta puede ir (correo o nombre
 * parecido, mismo monto). Un solo botón, «Accionar», abre la fila con las decisiones; al resolver pasa a
 * la siguiente pendiente. Los CSV subidos se ven desde Procesadores («Ver CSV»).
 */
const PENDIENTES = ['sin_reportar', 'sin_ingreso', 'grande', 'chica'];
const TIPOS_FILTRO = [...PENDIENTES, 'coincide', 'revisadas'];
const TONO_FILTRO = { sin_reportar: 'info', sin_ingreso: 'error', grande: 'error', chica: 'warning', coincide: 'success', revisadas: 'text-muted' };

const Diferencias = ({ periodo }) => {
    const claveCache = `finanzas:diferencias:${periodo.desde}|${periodo.hasta}`;
    const [datos, setDatos] = useState(() => leerCache(claveCache)?.datos ?? null);
    // Varios filtros a la vez (Mario, 04/12/2026): cada tipo se prende y se apaga; ninguno = todas.
    const [filtros, setFiltros] = useState(PENDIENTES);
    const [buscar, setBuscar] = useState('');
    const [accionando, setAccionando] = useState(null); // clave de la fila abierta en «Accionar»
    const [ficha, setFicha] = useState(null);           // {clientId, seccion, personUuid}
    const [subiendo, setSubiendo] = useState(false);
    const [porElegir, setPorElegir] = useState([]);     // archivos sin pasarela reconocida
    const pedido = useRef(0);

    // Solo la respuesta del último pedido llega a la pantalla.
    const cargar = useCallback(async () => {
        const n = ++pedido.current;
        try {
            const respuesta = await apiFz.getConciliacion(periodo);
            guardarCache(claveCache, respuesta);
            if (n === pedido.current) setDatos(respuesta);
            return respuesta;
        } catch {
            if (n === pedido.current) toast.error('No se pudo cargar la conciliación');
            return null;
        }
    }, [periodo, claveCache]);
    useEffect(() => {
        const guardado = leerCache(claveCache);
        setDatos(guardado ? guardado.datos : null);
        if (!esFresco(guardado)) cargar();
    }, [cargar]); // eslint-disable-line react-hooks/exhaustive-deps

    const filas = datos?.filas || [];
    const texto = normal(buscar);
    const visibles = useMemo(() => filas.filter((f) => (!filtros.length || filtros.some((k) => pasaFiltro(f, k)))
        && (!texto || textoDeFila(f).includes(texto))), [filas, filtros, texto]);
    const soloPendientes = filtros.length === PENDIENTES.length && PENDIENTES.every((k) => filtros.includes(k));
    const alternar = (k) => setFiltros((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));

    const subir = async (archivos, elegida = null) => {
        setSubiendo(true);
        const sinPasarela = [];
        for (const archivo of archivos) {
            try {
                toast.success(resumenDeCarga(await apiFz.subirCsv(archivo, elegida)));
            } catch (e) {
                const cuerpo = e?.response?.data;
                if (cuerpo?.codigo === 'pasarela') sinPasarela.push(archivo);
                else toast.error(`${archivo.name}: ${cuerpo?.error || 'no se pudo subir'}`);
            }
        }
        setPorElegir((lista) => [...lista.filter((a) => !archivos.includes(a)), ...sinPasarela]);
        setSubiendo(false);
        await cargar();
    };

    // La que sigue a `clave` en la lista, salteando las que se acaban de resolver.
    const siguienteDe = (clave, saltear = []) => {
        const i = visibles.findIndex((f) => f.clave === clave);
        return visibles.slice(i + 1).find((f) => !saltear.includes(f.clave) && pendiente(f))?.clave || null;
    };

    /** Hace la acción, recarga y abre la siguiente pendiente (o cierra si no hay más). */
    const resolver = async (fila, fn, aviso, saltear = []) => {
        const siguiente = siguienteDe(fila.clave, [fila.clave, ...saltear]);
        try {
            await fn();
        } catch (e) {
            toast.error(e?.response?.data?.error || 'No se pudo guardar');
            throw e;
        }
        toast.success(aviso);
        const nuevos = await cargar();
        const sigue = nuevos?.filas.find((f) => f.clave === siguiente);
        setAccionando(sigue && pendiente(sigue) ? siguiente : null);
    };

    const accionesDe = (fila) => ({
        corregir: (ventaId, cambios, aviso) => resolver(fila, () => apiFz.corregirVenta(ventaId, cambios), aviso || 'Venta corregida'),
        excluir: (ventaId) => resolver(fila, () => apiFz.marcarExclusion(ventaId, true), 'Fuera del payroll: no suma comisiones'),
        cancelar: (ventaId) => resolver(fila, () => apiFz.cancelarVenta(ventaId), 'Venta cancelada: no cuenta para ingresos ni comisiones'),
        revisar: (revisada, nota = '') => resolver(fila,
            () => apiFz.marcarRevisada(fila.clave, revisada, revisada ? { estado: fila.estado, nota } : {}),
            revisada ? 'Revisada' : 'Volvió a pendientes'),
        // La comisión de la venta va sobre lo reportado (ADR-W358) y la fila queda revisada.
        tomarEquipo: (nota) => resolver(fila, async () => {
            await apiFz.elegirBaseComision(fila.venta.id, 'equipo');
            await apiFz.marcarRevisada(fila.clave, true, { estado: fila.estado, nota });
        }, 'Comisión sobre lo de equipo'),
        volver: () => resolver(fila, async () => {
            if (fila.venta?.base_comision === 'equipo') await apiFz.elegirBaseComision(fila.venta.id, 'bancos');
            await apiFz.marcarRevisada(fila.clave, false);
        }, 'Volvió a pendientes'),
        // Unir dos filas sueltas: quedan revisadas las dos, cada una con la nota de con cuál va.
        // Fusionar (Mario, 04/12/2026): la venta suelta y el cobro suelto pasan a ser una sola fila, y la
        // comisión va sobre ese cobro. Si los dos son del mismo lado, quedan revisadas con la nota.
        unir: (otra) => {
            const [conVenta, conCobro] = fila.venta && !fila.movimientos.length ? [fila, otra] : [otra, fila];
            if (conVenta.venta && !conVenta.movimientos.length && !conCobro.venta && conCobro.movimientos.length) {
                return resolver(fila, () => apiFz.unirCobros(conVenta.venta.id, conCobro.movimientos.map((m) => m.id)),
                    `Fusionadas: el cobro de ${nombreDe(conCobro)} va con la venta de ${nombreDe(conVenta)}`, [otra.clave]);
            }
            const nota = (f) => `Va con ${nombreDe(f)} (${money(f.venta?.monto ?? f.ingresado)}, ${dia(f.venta?.fecha || f.movimientos[0]?.fecha)})`;
            return resolver(fila, async () => {
                await apiFz.marcarRevisada(fila.clave, true, { estado: fila.estado, nota: nota(otra) });
                await apiFz.marcarRevisada(otra.clave, true, { estado: otra.estado, nota: nota(fila) });
            }, 'Unidas: las dos quedan revisadas', [otra.clave]);
        },
        sumarAVenta: (p) => resolver(fila, () => apiFz.unirCobros(p.id, fila.movimientos.map((m) => m.id), true),
            `Sumado: el cobro va con la venta de ${p.nombre || 'esa persona'}`),
        // Un cobro que pagó varias ventas (ADR-W639): cada una queda con su parte.
        unirVarias: (c) => resolver(fila, () => apiFz.unirVarias(c.ventas.map((v) => v.id), c.movimiento),
            `Un pago para ${c.ventas.map((v) => v.nombre).join(' y ')}`,
            filas.filter((f) => f.conjunto?.movimiento === c.movimiento).map((f) => f.clave)),
        rechazar: () => resolver(fila, () => apiFz.rechazarCobros(fila.venta.id, fila.movimientos.map((m) => m.id)),
            'Separadas: la venta y el cobro vuelven a ir solos'),
        separar: () => resolver(fila, () => apiFz.separarCobros(fila.venta.id), 'Separadas: la venta y el cobro vuelven a ir solos'),
        ficha: (seccion) => {
            setAccionando(null);
            setFicha({ clientId: fila.cliente_id, seccion, personUuid: fila.person_uuid });
        },
    });

    if (!datos) return <EsqueletoTablero rotulo="Cargando las diferencias…" />;

    const conCsv = Object.values(datos.pasarelas).some((p) => p.con_csv);
    const cuenta = (k) => filas.filter((x) => pasaFiltro(x, k)).length;
    const titulo = soloPendientes ? 'Pendientes' : !filtros.length ? 'Todas'
        : filtros.length === 1 ? FILTROS.find((f) => f.key === filtros[0])?.label : 'Filtradas';
    const abierta = accionando && filas.find((f) => f.clave === accionando);
    const posicion = abierta && visibles.includes(abierta)
        ? { n: visibles.indexOf(abierta) + 1, total: visibles.length } : null;

    let vacio = null;
    if (!filas.length) vacio = 'No hay ventas por Stripe, Hotmart o PayPal ni cobros en este mes.';
    else if (!visibles.length) {
        vacio = texto ? `Nada coincide con «${buscar.trim()}».`
            : soloPendientes ? 'Nada pendiente: equipo y bancos cierran.' : 'Nada en este filtro.';
    }

    return (
        <>
            <NucleoDiferencias nucleo={datos.kpis.nucleo} filas={filas} />

            <section className="panel fz-dif-lista">
                <div className="fz-dif-barra">
                    <h2 className="t-h3">{titulo}<span className="fz-dif-n">{visibles.length}</span></h2>
                    <Tip texto={REGLA} titulo="Cómo se cruzan" />
                    {conCsv && (
                        <div className="fz-dif-barra-der">
                            <FiltroMultiple texto={titulo} cuenta={visibles.length}
                                atajos={[{ key: 'pendientes', label: 'Pendientes', cuenta: cuenta('pendientes'), activo: soloPendientes },
                                    { key: 'todas', label: 'Todas', cuenta: filas.length, activo: !filtros.length }]}
                                opciones={TIPOS_FILTRO.map((k) => ({ key: k, label: FILTROS.find((x) => x.key === k).label, cuenta: cuenta(k),
                                    color: `var(--${TONO_FILTRO[k]})`, activo: filtros.includes(k) }))}
                                onAtajo={(k) => setFiltros(k === 'todas' ? [] : PENDIENTES)} onAlternar={alternar} />
                            <label className="busca busca--sm fz-dif-busca">
                                <Search aria-hidden="true" />
                                <input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)}
                                    placeholder="Buscar…" aria-label="Buscar cliente, correo, procesador o monto" />
                            </label>
                        </div>
                    )}
                </div>
                <ElegirPasarela archivos={porElegir} onElegir={(archivo, clave) => subir([archivo], clave)}
                    onDescartar={(archivo) => setPorElegir((lista) => lista.filter((a) => a !== archivo))} />
                {!conCsv ? <ZonaDeCarga onArchivos={(a) => subir(a)} subiendo={subiendo} /> : (
                    <div className="fz-scroll">
                        <div className="fz-dl">
                            <div className="fz-dl-cab">
                                <span>Cliente</span><span>Procesador</span><span>Qué pasó</span><span>Equipo</span><span>Bancos</span>
                                <span className="fz-der">Diferencia</span><span />
                            </div>
                            {visibles.map((fila) => (
                                <FilaDiferencia key={fila.clave} fila={fila} pista={pendiente(fila) ? pistasDe(fila, filas)[0] : null}
                                    onAccionar={() => setAccionando(fila.clave)} />
                            ))}
                            {vacio && <p className="fz-vacio">{vacio}</p>}
                        </div>
                    </div>
                )}
            </section>

            {/* En un portal: un `fixed` dentro de la vista animada queda atado a su caja. */}
            {abierta && createPortal(
                <Accionar key={abierta.clave} fila={abierta} filas={filas} pasarelas={datos.pasarelas} pistas={pistasDe(abierta, filas)} opciones={datos.opciones}
                    posicion={posicion} acciones={accionesDe(abierta)} onCerrar={() => setAccionando(null)}
                    onSaltar={() => setAccionando(siguienteDe(abierta.clave))} />,
                document.body,
            )}
            {ficha && createPortal(
                <FichaLeadModal clientId={ficha.clientId} personUuid={ficha.personUuid || null} pestanaInicial="hist" seccionInicial={ficha.seccion}
                    onCerrar={() => setFicha(null)} onCambio={cargar} />,
                document.body,
            )}
        </>
    );
};

export default Diferencias;
