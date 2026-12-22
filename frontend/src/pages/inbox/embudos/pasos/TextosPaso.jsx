// Los textos del paso del bot elegido, editables en el centro de Embudos (ADR-W627): sus mensajes, ramas parecidas y
// seguimientos, con sus variantes A/B (ADR-W628), con los mismos campos de «Editar textos». Publica una versión nueva a partir de la publicada, como
// ese editor; los botones y el camino se cambian en el flujo.
import { useEffect, useState } from 'react';
import { Button, EmptyState, toast } from '../../../../components/standard';
import { inboxApi } from '../../api';
import { LARGO } from '../../flujos/EditorMensajes';
import MensajeAB from './MensajeAB';

export default function TextosPaso({ flujoId, ids, onPublicado }) {
    const [datos, setDatos] = useState(null);
    const [cambios, setCambios] = useState({});
    const [publicando, setPublicando] = useState(false);
    const [medidas, setMedidas] = useState({});
    useEffect(() => {
        let vigente = true;
        inboxApi.mensajesFlujo(flujoId).then((d) => { if (vigente) setDatos(d); }, () => { if (vigente) setDatos({ error: true }); });
        inboxApi.variantesFlujo(flujoId).then((d) => { if (vigente) setMedidas(d.pasos || {}); }, () => {});
        return () => { vigente = false; };
    }, [flujoId]);

    if (!datos) return <EmptyState>Cargando los textos…</EmptyState>;
    if (datos.error) return <EmptyState>No se pudieron cargar los textos.</EmptyState>;
    const pasos = datos.pasos.filter((p) => p.tipo === 'mensaje' && ids.includes(p.id));
    if (!pasos.length) return null;
    const base = (p) => ({ textos: p.textos, variantes: (p.variantes || []).map(({ id, textos, peso }) => ({ id, textos, peso })) });
    const mios = Object.keys(cambios).filter((k) => pasos.some((p) => p.id === k));
    const malos = (v) => [...v.textos, ...v.variantes.flatMap((x) => x.textos)].some((t) => t.length > LARGO || !t.trim());
    const pasado = mios.some((k) => malos(cambios[k]));
    const cambiar = (paso, valor) => setCambios((c) => {
        const { [paso.id]: _, ...resto } = c;
        return JSON.stringify(valor) === JSON.stringify(base(paso)) ? resto : { ...resto, [paso.id]: valor };
    });
    const publicar = async () => {
        setPublicando(true);
        try {
            const r = await inboxApi.guardarMensajes(flujoId, Object.fromEntries(mios.map((k) => [k, cambios[k]])));
            toast(`${datos.nombre} publicado como v${r.version}`);
            setCambios({});
            setDatos(await inboxApi.mensajesFlujo(flujoId));
            inboxApi.variantesFlujo(flujoId).then((d) => setMedidas(d.pasos || {}), () => {});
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
                <MensajeAB key={p.id} paso={p} valor={cambios[p.id] || base(p)} editado={Boolean(cambios[p.id])} medidas={medidas[p.id]?.variantes}
                    onCambiar={(v) => cambiar(p, v)} onRestaurar={() => setCambios(({ [p.id]: _, ...resto }) => resto)} />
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
