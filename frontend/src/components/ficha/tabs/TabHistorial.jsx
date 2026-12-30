import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../../standard';
import { fechaLegible as fecha, SeccionColapsable } from '../piezas';
import PlanCuotasForm from '../acciones/PlanCuotasForm';
import { CampoPrograma, CampoTotal } from '../acciones/CamposCobro';
import BorrarConConfirmacion from '../historial/BorrarConConfirmacion';
import Recorrido from '../historial/Recorrido';
import FilaPago from '../historial/FilaPago';
import AgregarPago from '../historial/AgregarPago';
import useSeguimientoAcademia from '../useSeguimientoAcademia';
import BloqueSeguimiento from './fulfillment/BloqueSeguimiento';
import VentasWork from './VentasWork';

const plata = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;


// El estado de una cuota tal como lo manda `InstallmentPlan.to_dict()`: 'pendiente', 'pagado' y
// 'vencido' (que no es una columna — lo deriva de una cuota pendiente con la fecha pasada). Acá
// estaban escritos en femenino ('pagada', 'vencida'), así que ninguna cuota encontraba su tono ni
// se contaba en el resumen: un plan cobrado entero se leía "0 pagadas" con todos los chips grises.
const CUOTA = {
    pendiente: { label: 'Pendiente', tone: 'idle' },
    pagado: { label: 'Pagada', tone: 'success' },
    vencido: { label: 'Vencida', tone: 'error' },
};

const chipDeCuota = (cuota) => {
    if (cuota.dias_atraso > 0) {
        return { ...CUOTA.vencido, label: `${cuota.dias_atraso} ${cuota.dias_atraso === 1 ? 'día' : 'días'} de atraso` };
    }
    return CUOTA[String(cuota.estado || '').toLowerCase()] || CUOTA.pendiente;
};

// `ayuda` es el tooltip del estado, que el backend manda en los que hay que explicar («Lead
// perdido», «Archivada sin reporte»).
const Chip = ({ label, tono = 'idle', ayuda = undefined }) => (
    <span className="chip" style={{ '--c': `var(--${tono})` }} title={ayuda}>{label}</span>
);

/** Fila del historial: fecha · detalle · monto/chip. Siempre las mismas tres columnas. */
const Fila = ({ a, b, c = null, chip = null }) => (
    <div className="fi-sec-fila">
        <span className="t-sm mut">{a || '—'}</span>
        <span className="t-sm">{b}</span>
        <span className="fila" style={{ gap: 'var(--s3)', whiteSpace: 'nowrap', justifyContent: 'flex-end' }}>
            {c && <span className="t-sm num" style={{ fontWeight: 600 }}>{c}</span>}
            {chip && <Chip label={chip.label} tono={chip.tone} />}
        </span>
    </div>
);

const Vacio = ({ texto }) => <p className="t-cap mut40" style={{ paddingTop: 'var(--s3)' }}>{texto}</p>;

const Cifra = ({ rotulo, valor, color = undefined }) => (
    <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
        <small className="t-rotulo">{rotulo}</small>
        <span className="t-sm trunc" style={{ fontWeight: 700, color }}>{valor}</span>
    </div>
);

/**
 * Los cuatro datos del cobro, arriba del historial y sin abrir nada: el programa, cuánto va a
 * pagar en total, cuánto pagó y cuánto falta.
 *
 * El total es el que ordena a los otros dos: un historial que muestra pagos y cuotas pero no
 * contra qué total se están pagando no dice si el cliente va bien o mal.
 *
 * El programa y el total se corrigen ACÁ, con el lápiz, y no mandando a Acciones: son los mismos
 * `CamposCobro` que monta esa pestaña, así que no hay dos editores ni dos verdades. Lo que queda
 * del otro lado son las ACCIONES —registrar un pago, un seguimiento, una baja—, que son otra cosa
 * que corregir un dato mal cargado.
 */
const ResumenCobro = ({ cobro, programas, puedeEditar, onAccion }) => {
    const deuda = Number(cobro?.deuda) || 0;
    const alDia = deuda < 0.01;
    return (
        <div className="fi-sec" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--s6)',
            alignItems: 'flex-start', padding: 'var(--s4) var(--s6)' }}>
            <CampoPrograma cobro={cobro} programas={programas} puedeEditar={puedeEditar}
                onGuardar={(programa_code) => onAccion?.('guardar_programa', { programa_code })} />
            <CampoTotal cobro={cobro} puedeEditar={puedeEditar}
                onGuardar={(total) => onAccion?.('guardar_total', { total })} />
            <Cifra rotulo="Pagado" valor={plata(cobro?.pagado)} />
            <Cifra rotulo="Debe" valor={alDia ? 'Al día' : plata(deuda)}
                color={alDia ? 'var(--success)' : 'var(--error)'} />
        </div>
    );
};

/**
 * Historial: secciones colapsables con el resumen en la cabecera.
 *
 * El resumen es el punto: `4 cuotas de $500 · 1 pagada · 1 vencida` se lee sin
 * abrir nada. Abrir es para ver el detalle, no para enterarse de qué hay.
 *
 * El plan de cuotas se edita ACÁ, en línea. Antes el botón mandaba a la pestaña Acciones, con el
 * argumento de que tenerlo en dos lugares serían dos verdades sobre el mismo plan — pero el
 * closer se da cuenta de que hay que corregirlo mientras lo está MIRANDO, acá, y mandarlo a otra
 * pestaña a buscar la misma tabla no evitaba ninguna contradicción: sólo agregaba un salto.
 *
 * Dos montajes no son dos verdades mientras sea el mismo editor: `PlanCuotasForm` es uno solo,
 * con la misma aritmética (`planCuotas.js`) y la misma acción de guardado, y se monta también en
 * la sub-vista «Armar plan de cuotas» de Acciones.
 */
/**
 * La sección «Pagos»: los pagos del cliente, cada uno corregible y borrable en la fila
 * (`FilaPago`), y al pie un formulario para agregar uno que quedó sin registrar (`AgregarPago`).
 *
 * Es para arreglar un error de carga, no para cobrar: cobrar una cuota es «Registrar pago» en
 * Acciones, que declara la venta y dispara lo que una venta implica. Lo de acá corrige el registro
 * —la venta y lo que cuenta la deuda— y nada más.
 */
const Pagos = ({ pagos, ventas = [], programaDelCliente, vocabulario, puedeEditar, agendaId, onAccion }) => {
    const medios = vocabulario?.medios_pago_venta || [];
    const programas = vocabulario?.programas || [];
    const tipos = vocabulario?.tipos_pago_venta || [];
    // A quién del equipo se le hizo un pago por transferencia: Pedro, Jean Carlo u Otro.
    const transferencias = vocabulario?.transferido_a || [];
    return (
        <>
            {pagos.length ? pagos.map((p, i) => (
                <FilaPago key={p.id ?? `${p.fecha}-${i}`} pago={p} medios={medios}
                    programas={programas} tipos={tipos} transferencias={transferencias} ventas={ventas}
                    closers={vocabulario?.closers || []}
                    // Sin el id de su venta no hay a dónde mandar la corrección (datos viejos).
                    puedeEditar={puedeEditar && p.id != null}
                    onCorregir={(cambios) => onAccion?.('corregir_pago', { pago_id: p.id, ...cambios })}
                    onBorrar={() => onAccion?.('borrar_pago', { pago_id: p.id })}
                    onReenviarAviso={() => onAccion?.('reenviar_aviso_pago', { pago_id: p.id })}
                    agendaId={agendaId}
                    onSubirComprobante={(archivo) => onAccion?.('subir_comprobante', { pago_id: p.id, archivo })}
                    onQuitarComprobante={(id) => onAccion?.('quitar_comprobante', { pago_id: p.id, comprobante_id: id })} />
            )) : <Vacio texto="Todavía no entró ningún pago." />}
            {puedeEditar && (
                <AgregarPago pagos={pagos} programaDelCliente={programaDelCliente} medios={medios}
                    programas={programas} tipos={tipos} transferencias={transferencias} ventas={ventas}
                    onAgregar={(datos) => onAccion?.('agregar_pago', datos)} />
            )}
        </>
    );
};

/**
 * La sección «Plan de cuotas»: la tabla de siempre, y el editor en línea al tocar «Editar».
 *
 * Se monta cerrado. Abrir el editor de entrada haría que leer el plan —que es para lo que se abre
 * el historial— empezara con ocho campos de formulario en pantalla.
 */
const PlanDeCuotas = ({ ficha, cuotas, onAccion, puedeEditar }) => {
    const [editando, setEditando] = useState(false);
    const [guardando, setGuardando] = useState(false);

    const guardar = async (payload) => {
        setGuardando(true);
        try {
            // El aviso —de éxito o de error— lo pone el cascarón, igual que en Acciones.
            await onAccion?.('guardar_plan', payload);
            setEditando(false);
        } catch {
            // Se queda abierto con lo cargado, para corregir sin volver a tipear el plan entero.
        } finally {
            setGuardando(false);
        }
    };

    if (editando) {
        return (
            // La `key` son las cuotas guardadas: al volver de un guardado, el editor se remonta
            // con el plan que quedó en la base y no con el que tenía en la mano.
            <PlanCuotasForm key={(ficha?.cobro?.cuotas || []).map(c => c.id).join('-')}
                ficha={ficha} onGuardar={guardar} guardando={guardando}>
                {({ formulario, boton }) => (
                    <div style={{ display: 'grid', gap: 'var(--s6)' }}>
                        {formulario}
                        {/* «Cancelar» con el mismo alto que el guardado: al lado de un botón de
                            44 px, el `btn--sm` de 34 se leía como una etiqueta suelta y no como
                            la otra salida. */}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--s3)',
                            flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn--linea"
                                disabled={guardando} onClick={() => setEditando(false)}>
                                Cancelar
                            </button>
                            {boton}
                        </div>
                    </div>
                )}
            </PlanCuotasForm>
        );
    }

    return (
        <>
            {cuotas.length
                ? cuotas.map((c, i) => (
                    <Fila key={c.id ?? i} a={fecha(c.fecha_vencimiento || c.fecha)}
                        b={`Cuota ${c.numero_cuota ?? c.numero ?? i + 1}${c.fecha_pago ? ' · Pagada el ' + fecha(c.fecha_pago) : ''}`}
                        c={plata(c.monto)} chip={chipDeCuota(c)} />
                ))
                : <Vacio texto="Sin plan de cuotas armado." />}
            {puedeEditar && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--s3)',
                    paddingTop: 'var(--s3)', flexWrap: 'wrap' }}>
                    {cuotas.length > 0 && (
                        <BorrarConConfirmacion texto="Eliminar el plan"
                            titulo="¿Eliminar el plan de cuotas?" confirmar="Eliminar plan"
                            onBorrar={() => onAccion?.('borrar_plan', {})}>
                            <span>
                                <strong>{cuotas.length} {cuotas.length === 1 ? 'cuota' : 'cuotas'}</strong>
                                {' · '}{plata(cuotas.reduce((x, c) => x + (Number(c.monto) || 0), 0))} en total.
                            </span>
                            <span>
                                También las marcadas como pagadas. Lo cobrado en Pagos no cambia.
                            </span>
                        </BorrarConConfirmacion>
                    )}
                    <button type="button" className="btn btn--linea btn--sm" onClick={() => setEditando(true)}>
                        {cuotas.length ? 'Editar el plan' : 'Armar el plan'}
                    </button>
                </div>
            )}
        </>
    );
};

/**
 * `seccionAbierta` (09/10/2026): la sección que arranca abierta y a la vista. Finanzas › Diferencias
 * abre la ficha en «Pagos» para registrar un cobro que entró por la pasarela y nadie reportó.
 */
function Cobranza({ ficha }) {
    const { datos, error, recargar } = useSeguimientoAcademia(ficha);
    const cobranza = datos?.cobranza;
    if (error) return <Button onClick={recargar}>Reintentar consulta de cobranza</Button>;
    if (!cobranza) return null;
    return <BloqueSeguimiento cobranza seguimiento={cobranza} registros={cobranza.registros} />;
}

const TabHistorial = ({ ficha, onAccion, onConsultar, puedeEditar = true, seccionAbierta = null }) => {
    const pagosRef = useRef(null);
    useEffect(() => {
        if (seccionAbierta === 'pagos') pagosRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }, [seccionAbierta]);
    const hist = ficha?.historial || {};
    const cobro = ficha?.cobro || {};
    const conf = ficha?.confirmacion || {};

    const agendas = hist.agendas || [];
    const seguimientos = hist.seguimientos || [];
    const pagos = cobro.pagos || [];
    const cuotas = cobro.cuotas || [];

    const puedeCobrar = puedeEditar && ficha?.permisos?.cobrar !== false;
    // Corregir el estado de una agenda es reportar, no cobrar: es el mismo permiso con el que la
    // ruta lo comprueba.
    const puedeReportar = puedeEditar && ficha?.permisos?.reportar !== false;
    // Cambiarle el closer a una agenda es reasignarla: la ruta pide ese permiso aparte.
    const puedeReasignar = puedeReportar && ficha?.permisos?.reasignar !== false;
    // Borrar es su propio permiso (la dirección y cualquier closer, no el setter ni triage).
    const puedeBorrar = puedeEditar && ficha?.permisos?.eliminar === true;
    const etapas = ficha?.vocabulario?.etapas_confirmacion || [];
    // `como_viene` llega como {clave, label}; la clave es la que busca en el vocabulario.
    const claveComoViene = conf.como_viene?.clave ?? conf.como_viene;
    const comoViene = (ficha?.vocabulario?.como_viene || [])
        .flatMap(g => g.opciones || [])
        .find(o => o.clave === claveComoViene);
    // «Confirmado · viene con dudas»: va en la parada de la llamada que abrió la ficha.
    const etapa = [etapas.find(e => e.clave === conf.etapa)?.label,
        claveComoViene && claveComoViene !== 'pendiente' ? comoViene?.label : null].filter(Boolean).join(', ');

    const cuenta = (estado) => cuotas.filter(c => (c.estado || '').toLowerCase() === estado).length;
    const atraso = Math.max(0, ...cuotas.map(c => c.dias_atraso || 0));
    const resumenCuotas = !cuotas.length
        ? 'Sin plan'
        : [
            `${cuotas.length} ${cuotas.length === 1 ? 'cuota' : 'cuotas'} · ${plata(cuotas.reduce((s, c) => s + Number(c.monto || 0), 0))}`,
            `${cuenta('pagado')} pagada${cuenta('pagado') === 1 ? '' : 's'}`,
            cuenta('vencido') ? `${cuenta('vencido')} vencida${cuenta('vencido') === 1 ? '' : 's'}` : null,
            atraso ? `Hasta ${atraso} ${atraso === 1 ? 'día' : 'días'} de atraso` : null,
        ].filter(Boolean).join(' · ');

    const totalPagado = pagos.reduce((x, p) => x + (Number(p.monto) || 0), 0);

    // La banda del cobro es de un cliente: un lead que todavía no compró no tiene nada que poner
    // ahí y la franja quedaría en cuatro guiones.
    const esCliente = pagos.length > 0 || cuotas.length > 0 || cobro.total != null || Boolean(cobro.programa_code)
        || (Number(cobro.deuda) || 0) > 0;

    return (
        <div style={{ display: 'grid', gap: 'var(--s3)' }}>
            {esCliente && (
                <ResumenCobro cobro={cobro} programas={ficha?.vocabulario?.programas}
                    puedeEditar={puedeCobrar} onAccion={onAccion} />
            )}

            <Recorrido agendas={agendas} seguimientos={seguimientos} confirmacion={conf}
                etapa={etapa} citaAbierta={ficha?.identidad?.appointment_id}
                vocabulario={ficha?.vocabulario} closerId={ficha?.identidad?.closer?.id}
                puedeEditar={puedeReportar} puedeReasignar={puedeReasignar}
                puedeBorrar={puedeBorrar} onAccion={onAccion} />

            {/* El historial solo muestra lo que pasó (Mario, 08/12/2026): sin plan, sin pagos y sin
                cobro no hay sección; a un cliente se le ve aunque esté vacía, para cargarle el plan. */}
            {(cuotas.length > 0 || esCliente) && (
                <SeccionColapsable titulo="Plan de cuotas" resumen={resumenCuotas} abiertaPorDefecto={atraso > 0 && seccionAbierta !== 'pagos'}>
                    <PlanDeCuotas ficha={ficha} cuotas={cuotas} onAccion={onAccion}
                        puedeEditar={puedeCobrar} />
                </SeccionColapsable>
            )}

            {(esCliente || seccionAbierta === 'pagos') && <div ref={pagosRef}>
                <SeccionColapsable titulo="Pagos" abiertaPorDefecto={seccionAbierta === 'pagos' || pagos.length > 0}
                    resumen={pagos.length
                        ? `${pagos.length} ${pagos.length === 1 ? 'pago' : 'pagos'} · ${plata(totalPagado)} en total`
                        : 'Sin pagos'}>
                    {/* Mismo permiso que el resto del cobro: es la misma ruta de cobrar. */}
                    <Pagos pagos={pagos} ventas={cobro.ventas || []} programaDelCliente={cobro.programa_code}
                        vocabulario={ficha?.vocabulario} puedeEditar={puedeCobrar}
                        agendaId={ficha?.identidad?.appointment_id} onAccion={onAccion} />
                </SeccionColapsable>
            </div>}

            {ficha?.permisos?.cobrar && onConsultar && (
                <VentasWork onConsultar={onConsultar} onAccion={onAccion} programas={ficha?.vocabulario?.programas} />
            )}
            {ficha?.permisos?.academia && <Cobranza ficha={ficha} />}
        </div>
    );
};

export default TabHistorial;
