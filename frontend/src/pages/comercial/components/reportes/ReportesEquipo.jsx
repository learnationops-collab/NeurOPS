import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Eye, Pencil, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Avatar, Button, Chip, ConfirmDelete, EmptyState, Segmented, Select } from '../../../../components/standard';
import { PERIODOS, rangoDePeriodo } from '../../../admin/marketing/anuncios/metricas';
import { abrirVistaPrevia } from '../../../../utils/vistaPrevia';
import { EsqueletoPanel, fmt } from '../Shared';
import CorregirReporte from './CorregirReporte';
import { eliminarReporte, leerReporte, pedirReportes, porDia, reenviarReporte, rutaDeTarjeta } from './reportesEquipoApi';
import './reportesEquipo.css';

const ROLES = [{ value: 'todos', label: 'Todos' }, { value: 'closer', label: 'Closers' }, { value: 'setter', label: 'Setters' }];
const OPCIONES_PERIODO = PERIODOS.filter((p) => p.key !== 'personalizado').map((p) => ({ value: p.key, label: p.label }));

/** Un reporte: cerrado muestra sus cifras; abierto, el resto, lo que escribió y las acciones de la dirección. */
const Reporte = ({ r, abierto, onAbrir, onCambio }) => {
    const [modo, setModo] = useState(null); // 'corregir' | 'eliminar'
    const [ocupado, setOcupado] = useState(false);
    const { resumen, detalle, textos } = leerReporte(r);
    const hacer = async (accion, bien, mal) => {
        setOcupado(true);
        try {
            await accion();
            if (bien) toast.success(bien);
            return true;
        } catch (e) {
            toast.error(e.response?.data?.message || e.response?.data?.error || mal);
            return false;
        } finally {
            setOcupado(false);
        }
    };
    const eliminar = async () => {
        if (await hacer(() => eliminarReporte(r), 'Reporte eliminado', 'No se pudo eliminar el reporte.')) onCambio();
    };
    const conTexto = textos.filter(([, t]) => (t || '').trim());

    return (
        <div className="hist-dia">
            <button type="button" className="hist-cab rep-eq-cab" aria-expanded={abierto} onClick={onAbrir}>
                <Avatar name={r.persona} />
                <span className="rep-eq-quien">
                    <span className="celda">{r.persona}</span>
                    <span className="celda-sub">{r.rol === 'closer' ? 'Closer' : 'Setter'}</span>
                </span>
                <span className="rep-eq-res num">
                    {r.is_non_working_day ? 'Día no laborable' : resumen.map(([n, uno, varios]) => (
                        <span key={varios}><b>{typeof n === 'string' ? n : fmt.num(n || 0)}</b> {n === 1 ? uno : varios}</span>
                    ))}
                </span>
                {r.late && <Chip subtle color="var(--warning)">Llegó el {r.sent_day}</Chip>}
                <ChevronRight size={16} className="rep-eq-flecha" aria-hidden="true" />
            </button>
            {abierto && (
                <div className="hist-cuerpo">
                    {modo === 'corregir'
                        ? <CorregirReporte reporte={r} onCancelar={() => setModo(null)} onGuardado={() => { toast.success('Reporte corregido'); onCambio(); }} />
                        : (
                            <>
                                <dl className="rep-eq-det">
                                    {detalle.map(([rotulo, n]) => <div key={rotulo}><dt>{rotulo}</dt><dd className="num">{fmt.num(n || 0)}</dd></div>)}
                                </dl>
                                {conTexto.map(([rotulo, texto]) => (
                                    <div key={rotulo} className="hist-bloque"><span className="t-rotulo">{rotulo}</span><p className="t-sm">{texto}</p></div>
                                ))}
                                {modo === 'eliminar'
                                    ? (
                                        <ConfirmDelete article="el reporte de " name={r.persona} detail="No se puede deshacer."
                                            onCancel={() => setModo(null)} onConfirm={eliminar} />
                                    ) : (
                                        <div className="rep-eq-acc">
                                            <Button icon={<Eye size={14} />} disabled={ocupado}
                                                onClick={() => hacer(() => abrirVistaPrevia(rutaDeTarjeta(r)), null, 'No se pudo abrir la tarjeta.')}>Ver tarjeta</Button>
                                            {r.rol === 'setter' && <Button icon={<Pencil size={14} />} onClick={() => setModo('corregir')}>Corregir</Button>}
                                            <Button icon={<Send size={14} />} disabled={ocupado}
                                                onClick={() => hacer(() => reenviarReporte(r), 'Reporte reenviado a Discord', 'No se pudo reenviar a Discord.')}>Reenviar a Discord</Button>
                                            <Button variant="danger" icon={<Trash2 size={14} />} disabled={ocupado} onClick={() => setModo('eliminar')}>Eliminar</Button>
                                        </div>
                                    )}
                            </>
                        )}
                </div>
            )}
        </div>
    );
};

/**
 * Reportar › Historial › Equipo (ADR-W692): los reportes diarios de closers y setters, día por día. Los de setters se
 * corrigen acá; los de closers los corrige cada closer. `miembros`: el equipo activo, para decir quién no reportó un día.
 */
const ReportesEquipo = ({ miembros }) => {
    const [rol, setRol] = useState('todos');
    const [periodo, setPeriodo] = useState('ultimos_7');
    const [reportes, setReportes] = useState(null);
    const [error, setError] = useState(false);
    const [version, setVersion] = useState(0);
    const [abierto, setAbierto] = useState(null);

    useEffect(() => {
        let vivo = true;
        pedirReportes(rangoDePeriodo(periodo))
            .then((lista) => { if (vivo) { setReportes(lista); setError(false); } })
            .catch(() => { if (vivo) setError(true); });
        return () => { vivo = false; };
    }, [periodo, version]);

    const cambio = useCallback(() => { setAbierto(null); setVersion((v) => v + 1); }, []);
    const dias = useMemo(() => porDia((reportes || []).filter((r) => rol === 'todos' || r.rol === rol)), [reportes, rol]);
    // Se nombra a quien reportó algún otro día del período y ese no, si de su rol reportó alguien: así no salen un día
    // que no se trabajó ni las cuentas que no reportan nunca (la de revisión de Meta, la de pruebas).
    const reportan = useMemo(() => new Set((reportes || []).map((r) => r.persona_id)), [reportes]);
    const faltan = (dia) => {
        const roles = new Set(dia.reportes.map((r) => r.rol));
        const estan = new Set(dia.reportes.map((r) => r.persona_id));
        return miembros.filter((m) => reportan.has(m.id) && roles.has(m.rol) && !estan.has(m.id)).map((m) => m.nombre);
    };

    return (
        <>
            <div className="rep-eq-filtros">
                <Segmented size="sm" label="De qué equipo" value={rol} options={ROLES} onChange={setRol} />
                <Select size="sm" label="Período" value={periodo} options={OPCIONES_PERIODO} onChange={(p) => { setReportes(null); setPeriodo(p); }} />
            </div>
            {error && <EmptyState title="No se pudieron cargar los reportes."><Button onClick={cambio}>Reintentar</Button></EmptyState>}
            {!error && !reportes && <EsqueletoPanel rotulo="Cargando los reportes del equipo…" />}
            {!error && reportes && !dias.length && <EmptyState title="Sin reportes en este período">Elegí un período más largo o sacá el filtro de equipo.</EmptyState>}
            {!error && dias.map((d) => {
                const sin = faltan(d);
                return (
                    <section key={d.fecha} className="rep-eq-dia">
                        <h2 className="t-h3">{fmt.fechaLarga(d.fecha)}</h2>
                        {sin.length > 0 && <p className="t-cap mut">Sin reporte: {sin.join(', ')}</p>}
                        {d.reportes.map((r) => (
                            <Reporte key={r.clave} r={r} abierto={abierto === r.clave} onCambio={cambio}
                                onAbrir={() => setAbierto(abierto === r.clave ? null : r.clave)} />
                        ))}
                    </section>
                );
            })}
        </>
    );
};

export default ReportesEquipo;
