// `?ventana=<clave>` abre esa herramienta también al navegar dentro de Work (no solo al cargar, ver ventanasStore):
// así una guía narrada puede abrir «Workshop de la semana» con la ruta de un paso. Saca el parámetro de la URL.
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { abrirVentana } from './ventanasStore';

export default function useVentanaDeLaUrl(user) {
    const { pathname, search, hash } = useLocation();
    const navigate = useNavigate();
    useEffect(() => {
        if (!user) return;
        const params = new URLSearchParams(search);
        const clave = params.get('ventana');
        if (!clave || !/^[a-z0-9_-]{1,40}$/i.test(clave)) return;
        abrirVentana(clave);
        params.delete('ventana');
        const resto = params.toString();
        navigate(`${pathname}${resto ? `?${resto}` : ''}${hash}`, { replace: true });
    }, [user, pathname, search, hash, navigate]);
}
