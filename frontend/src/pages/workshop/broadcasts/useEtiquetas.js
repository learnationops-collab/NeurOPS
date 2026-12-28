// Las etiquetas de WhatsApp que tienen gente, con cuántos: [{nombre, n}]. Se piden al abrir algo que las use.
import { useEffect, useState } from 'react';
import api from '../../../services/api';

let ultimas = null;   // mientras llegan las de ahora se ven las de antes

export function useEtiquetas() {
    const [lista, setLista] = useState(ultimas);
    const [error, setError] = useState(false);
    useEffect(() => {
        let sigue = true;
        api.get('/whatsapp/talleres/etiquetas').then((r) => { ultimas = r.data.etiquetas; if (sigue) { setLista(ultimas); setError(false); } }).catch(() => sigue && setError(true));
        return () => { sigue = false; };
    }, []);
    return { lista: lista || [], listo: !!lista, error };
}
