// Los textos del paso del bot elegido, editables en el centro de Embudos (ADR-W627): sus mensajes, variantes y
// seguimientos, con los mismos campos de «Editar textos». Publica una versión nueva a partir de la publicada, como
// ese editor; los botones y el camino se cambian en el flujo.
import { useEffect, useState } from 'react';
import { Button, EmptyState, toast } from '../../../../components/standard';
import { inboxApi } from '../../api';
import { LARGO, Mensaje } from '../../flujos/EditorMensajes';

export default function TextosPaso({ flujoId, ids, onPublicado }) {
    const [datos, setDatos] = useState(null);
    const [cambios, setCambios] = useState({});
    const [publicando, setPublicando] = useState(false);
    useEffect(() => {
        let vigente = true;
        inboxApi.mensajesFlujo(flujoId).then((d) => { if (vigente) setDatos(d); }, () => { if (vigente) setDatos({ error: true }); });
        return () => { vigente = false; };
    }, [flujoId]);

    if (!datos) return <EmptyState>Cargando los textos…</EmptyState>;
    if (datos.error) return <EmptyState>No se pudieron cargar los textos.</EmptyState>;
    const pasos = datos.pasos.filter((p) => p.tipo === 'mensaje' && ids.includes(p.id));
    if (!pasos.length) return null;
    const mios = Object.keys(cambios).filter((k) => pasos.some((p) => p.id === k));
    const pasado = mios.some((k) => cambios[k].some((t) => t.length > LARGO));
    const cambiar = (paso, textos) => setCambios((c) => {
        const { [paso.id]: _, ...resto } = c;
        return textos.every((t, i) => t === paso.textos[i]) ? resto : { ...resto, [paso.id]: textos };
    });
    const publicar = async () => {
        setPublicando(true);
        try {
            const r = await inboxApi.guardarMensajes(flujoId, Object.fromEntries(mios.map((k) => [k, cambios[k]])));
            toast(`${datos.nombre} publicado como v${r.version}`);
            setCambios({});
            setDatos(await inboxApi.mensajesFlujo(flujoId));
            onPublicado?.();
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo publicar', 'error');
        } finally {
            setPublicando(false);
        }
    };
    return (
        <div className="lz-insp-grid">
            {pasos.map((p) => (
                <Mensaje key={p.id} paso={p} textos={cambios[p.id] || p.textos} editado={Boolean(cambios[p.id])}
                    onCambiar={(t) => cambiar(p, t)} onRestaurar={() => setCambios(({ [p.id]: _, ...resto }) => resto)} />
            ))}
            {mios.length > 0 && (
                <div className="lz-insp-fila">
                    <Button onClick={() => setCambios({})}>Descartar</Button>
                    <Button variant="primary" disabled={pasado || publicando} onClick={publicar}>Publicar como v{datos.version + 1}</Button>
                </div>
            )}
        </div>
    );
}
