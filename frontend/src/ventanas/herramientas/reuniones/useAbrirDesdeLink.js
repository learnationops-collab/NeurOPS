// El link «Ver en Work» de la tarjeta de Learnito en el chat (`/?reuniones=<id>`) abre la herramienta en esa reunión
// y saca el parámetro de la URL, para que recargar no la vuelva a abrir.
import { useEffect } from 'react';
import { abrirVentana } from '../../ventanasStore';

export default function useAbrirDesdeLink(user) {
    useEffect(() => {
        if (!user) return;
        const url = new URL(window.location.href);
        const nota = Number(url.searchParams.get('reuniones'));
        if (!nota) return;
        abrirVentana('reuniones', { nota });
        url.searchParams.delete('reuniones');
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }, [user]);
}
