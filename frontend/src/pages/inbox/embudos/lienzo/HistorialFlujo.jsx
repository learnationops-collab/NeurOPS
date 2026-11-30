// Historial del lienzo (ADR-W299): las versiones publicadas del flujo y sus propuestas de cambio. La Guía tiene su
// propio historial (con restaurar y sus propuestas), que se abre desde acá.
import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Button, Chip, Modal, ModalHeader, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { inboxApi } from '../../api';

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const ESTADO = { pendiente: ['Espera aprobación', 'var(--warning)'], aprobada: ['Aprobada', 'var(--success)'], rechazada: ['Rechazada', 'var(--error)'] };

export default function HistorialFlujo({ flujo, onGuia, onPropuesta, onCerrar }) {
    const [datos, setDatos] = useState(null);
    useEffect(() => {
        if (!flujo) { setDatos({ versiones: [], propuestas: [] }); return; }
        inboxApi.versionesFlujo(flujo.id).then(setDatos, () => setDatos({ versiones: [], propuestas: [] }));
    }, [flujo]);
    return (
        <Modal onClose={onCerrar} className="gu-modal gu-modal--ancho" labelledBy="lz-hist-t">
            <ModalHeader titleId="lz-hist-t" icon={<History />} title="Historial" subtitle={flujo ? `Flujo «${flujo.nombre}»` : undefined} onClose={onCerrar}
                actions={<Button variant="ghost" onClick={onGuia}>Historial de la Guía</Button>} />
            <div className="gu-modal-cuerpo lz-insp-grid">
                {!datos ? <Skeleton label="Cargando el historial…"><SkeletonPanel rows={5} rowHeight={40} /></Skeleton> : (
                    <>
                        {datos.propuestas.length > 0 && <h3 className="lz-insp-h">Propuestas</h3>}
                        {datos.propuestas.map((p) => (
                            <button key={p.id} type="button" className="lz-hist" onClick={() => onPropuesta(p.id)}>
                                <span className="lz-insp-fila"><b>{p.autor || 'Alguien'}</b><span className="lz-nota">{fecha(p.creada_en)}</span>
                                    <Chip subtle color={ESTADO[p.estado]?.[1]}>{ESTADO[p.estado]?.[0] || p.estado}</Chip></span>
                                {p.nota && <span className="lz-nota">{p.nota}</span>}
                                {p.respuesta && <span className="lz-nota">Respuesta: {p.respuesta}</span>}
                            </button>
                        ))}
                        <h3 className="lz-insp-h">Versiones publicadas</h3>
                        {datos.cambios_sin_publicar && <p className="lz-nota">Hay cambios guardados en el flujo que todavía no se publicaron.</p>}
                        {datos.versiones.map((v) => (
                            <div key={v.id} className="lz-hist">
                                <span className="lz-insp-fila"><b>Versión {v.numero}</b><span className="lz-nota">{fecha(v.publicada_en)} · {v.pasos} pasos</span>
                                    {v.vigente && <Chip subtle color="var(--success)">La que corre</Chip>}</span>
                            </div>
                        ))}
                        {!datos.versiones.length && <p className="lz-nota">El flujo todavía no se publicó.</p>}
                    </>
                )}
            </div>
        </Modal>
    );
}
