import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import api from '../../../../../services/api';
import { Button, Input, LinkButton, Select, toast } from '../../../../../components/standard';
import { mensajeDe } from '../datos/api';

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
            <Select value={elegida?.texto || valor || ''} placeholder="Keyword"
                options={[...palabras.map((p) => ({ value: p.texto, label: p.texto.toUpperCase(), meta: p.corre ? p.campana : 'sin flujo corriendo' })),
                    ...(valor && !elegida ? [{ value: valor, label: String(valor).toUpperCase(), meta: 'no está en el Inbox' }] : [])]}
                onChange={(v) => onElegir(String(v).toUpperCase())} />
            <LinkButton icon={<Plus size={13} aria-hidden="true" />} onClick={() => setNueva({ texto: '', campana: null })}>Nueva</LinkButton>
            {valor && (!elegida || !elegida.corre) && (
                <small className="prd-kw__aviso">{elegida ? 'Su campaña no tiene un flujo corriendo: nadie va a recibir respuesta.' : 'No está en el Inbox: creala con «Nueva».'}</small>
            )}
        </span>
    );
}
