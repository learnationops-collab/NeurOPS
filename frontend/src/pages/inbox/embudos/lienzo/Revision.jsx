// «Publicar» del lienzo (ADR-W299): antes de publicar, la revisión del flujo (`GET /flujos/<id>/revision`) y lo que
// cambió en la Guía. Un error frena; un aviso se puede publicar igual. Tocar un problema lleva a su caja.
import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { Button, Modal, ModalHeader, Skeleton, SkeletonPanel } from '../../../../components/standard';
import { inboxApi } from '../../api';

export default function Revision({ flujo, sucias, nombre, publicando, onPublicar, onDescartar, onIr, onAbrirFlujo, onCerrar }) {
    const [chequeos, setChequeos] = useState(null);
    useEffect(() => {
        if (!flujo) { setChequeos([]); return; }
        inboxApi.revisionFlujo(flujo.id).then((d) => setChequeos(d.chequeos), () => setChequeos([]));
    }, [flujo]);
    const errores = (chequeos || []).flatMap((c) => c.problemas).filter((p) => p.nivel === 'error').length;
    const fases = [...sucias].filter((f) => f !== 'quien');
    return (
        <Modal onClose={onCerrar} className="gu-modal gu-modal--ancho" labelledBy="lz-rev-t">
            <ModalHeader titleId="lz-rev-t" icon={<ClipboardCheck />} title="Antes de publicar" onClose={onCerrar}
                subtitle="Los errores frenan la publicación; los avisos no." />
            <div className="gu-modal-cuerpo lz-rev">
                <section className="lz-insp-grid">
                    <h3 className="lz-insp-h">La Guía y los seguimientos</h3>
                    {sucias.size ? (
                        <>
                            <p className="lz-nota">Cambios sin publicar en: {[...fases.map((f) => nombre[f] || f), ...(sucias.has('quien') ? ['Quién es lead'] : [])].join(', ')}.</p>
                            <div className="lz-insp-fila">
                                <Button onClick={onDescartar} disabled={publicando}>Descartar</Button>
                                <Button variant="primary" onClick={onPublicar} disabled={publicando}>Publicar la Guía</Button>
                            </div>
                        </>
                    ) : <p className="lz-nota">Sin cambios: lo que se ve es lo publicado.</p>}
                </section>
                {flujo && (
                    <section className="lz-insp-grid">
                        <h3 className="lz-insp-h">El flujo «{flujo.nombre}»</h3>
                        {chequeos === null ? (
                            <Skeleton label="Revisando el flujo…"><SkeletonPanel rows={4} rowHeight={28} /></Skeleton>
                        ) : chequeos.map((c) => (
                            <div key={c.id} className="lz-rev-chk">
                                <div className={`lz-rev-t${c.problemas.length ? (c.problemas.some((p) => p.nivel === 'error') ? ' lz-rev-t--err' : ' lz-rev-t--av') : ''}`}>
                                    {c.problemas.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}<b>{c.titulo}</b>
                                    {c.problemas.length > 0 && <span>{c.problemas.length}</span>}
                                </div>
                                {c.problemas.map((p, i) => (
                                    <button key={i} type="button" className="lz-rev-p" disabled={!p.nodo} onClick={() => onIr(p.nodo)}>{p.texto}</button>
                                ))}
                            </div>
                        ))}
                        {chequeos && (
                            <div className="lz-insp-fila">
                                {errores > 0 && <span className="lz-nota">Hay {errores} error{errores > 1 ? 'es' : ''}: el flujo no se puede publicar hasta arreglarlo.</span>}
                                <Button onClick={onAbrirFlujo}>{flujo.cambios_sin_publicar ? 'Abrir el flujo para publicarlo' : 'Abrir el flujo'}</Button>
                            </div>
                        )}
                    </section>
                )}
            </div>
        </Modal>
    );
}
