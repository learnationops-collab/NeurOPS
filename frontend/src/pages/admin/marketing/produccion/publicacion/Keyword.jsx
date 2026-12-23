import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, Tag } from 'lucide-react';
import api from '../../../../../services/api';
import { Button, Input, Select, toast } from '../../../../../components/standard';
import { Celda } from '../comun/Celda';
import { mensajeDe } from '../datos/api';

const NUEVA = '__nueva';
let cache = null;
const oyentes = new Set();
async function cargar() {
    const { data } = await api.get('/marketing-app/palabras');
    cache = data;
    oyentes.forEach((f) => f(data));
    return data;
}

/** Las keywords vigentes del Inbox y las campañas (con flujo) a las que se puede sumar una nueva. */
export function usePalabras() {
    const [datos, setDatos] = useState(cache);
    useEffect(() => {
        oyentes.add(setDatos);
        if (!cache) cargar().catch((e) => toast(mensajeDe(e, 'No se pudieron leer las keywords'), 'error'));
        return () => oyentes.delete(setDatos);
    }, []);
    return { datos, recargar: useCallback(() => cargar(), []) };
}

/**
 * La keyword de un conjunto: una de las que ya responde el Inbox o una nueva, que se suma a una campaña del Inbox con
 * flujo (así quien la escriba recibe respuesta). Avisa si la elegida no tiene un flujo corriendo.
 */
export default function Keyword({ valor, onElegir }) {
    const { datos, recargar } = usePalabras();
    const [nueva, setNueva] = useState(null);
    const [creando, setCreando] = useState(false);
    const palabras = datos?.palabras || [];
    const elegida = palabras.find((p) => p.texto.toUpperCase() === String(valor || '').toUpperCase());
    const aviso = elegida ? 'La campaña del Inbox no tiene un flujo corriendo' : 'No está en el Inbox: creala con «Keyword nueva…»';

    const crear = async () => {
        setCreando(true);
        try {
            await api.post('/marketing-app/palabras', { texto: nueva.texto.trim(), campana_id: nueva.campana });
            await recargar();
            onElegir(nueva.texto.trim().toUpperCase());
            toast(`«${nueva.texto.trim().toUpperCase()}» ya responde en el Inbox`);
            setNueva(null);
        } catch (e) {
            toast(mensajeDe(e, 'No se pudo crear la keyword'), 'error');
        } finally {
            setCreando(false);
        }
    };

    if (nueva) {
        return (
            <span className="prd-kw prd-kw--nueva">
                <Input autoFocus placeholder="La keyword (ej. MEMORY)" value={nueva.texto} onChange={(e) => setNueva({ ...nueva, texto: e.target.value })} />
                <Select value={nueva.campana} placeholder="Qué campaña del Inbox la responde"
                    options={(datos?.campanas || []).map((c) => ({ value: c.id, label: c.nombre, meta: c.flujo }))}
                    onChange={(v) => setNueva({ ...nueva, campana: v })} />
                <Button variant="primary" disabled={!nueva.texto.trim() || !nueva.campana || creando} onClick={crear}>Crear</Button>
                <Button variant="ghost" onClick={() => setNueva(null)}>Cancelar</Button>
            </span>
        );
    }
    return (
        <span className="prd-kw">
            <Celda label="Keyword" color="#9B7BFF" value={elegida?.texto || valor || ''} placeholder="Keyword" vacia={!valor}
                options={[...palabras.map((p) => ({ value: p.texto, label: p.texto.toUpperCase(), icon: <Tag aria-hidden="true" />, meta: p.corre ? p.campana : 'sin flujo corriendo' })),
                    ...(valor && !elegida ? [{ value: valor, label: String(valor).toUpperCase(), icon: <Tag aria-hidden="true" />, meta: 'no está en el Inbox' }] : []),
                    { value: NUEVA, label: 'Keyword nueva…', icon: <Plus aria-hidden="true" /> }]}
                onChange={(v) => (v === NUEVA ? setNueva({ texto: '', campana: null }) : onElegir(String(v).toUpperCase()))} />
            {datos && valor && (!elegida || !elegida.corre) && (
                <i className="prd-kw__aviso" role="img" aria-label={aviso} data-tip={`Nadie va a recibir respuesta|${aviso}`}><AlertTriangle size={14} aria-hidden="true" /></i>
            )}
        </span>
    );
}
