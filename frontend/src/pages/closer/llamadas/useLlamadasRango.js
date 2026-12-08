// Las llamadas de los días a la vista (`GET /closer/llamadas`), propias o del equipo. Solo la última pregunta
// escribe: moverse rápido de semana no deja la vieja encima de la nueva.
import { useEffect, useRef, useState } from 'react';
import api from '../../../services/api';

export function useLlamadasRango({ desde, hasta, equipo, activo, version }) {
    const [estado, setEstado] = useState({ filas: [], puedeEquipo: false, cargando: false, error: false });
    const pedido = useRef(0);
    useEffect(() => {
        if (!activo || !desde) return;
        const n = ++pedido.current;
        setEstado(e => ({ ...e, cargando: true, error: false }));
        api.get('/closer/llamadas', { params: { desde, hasta, equipo: equipo ? 1 : 0 } })
            .then(res => {
                if (n !== pedido.current) return;
                setEstado({ filas: res.data?.filas || [], puedeEquipo: !!res.data?.puede_equipo, cargando: false, error: false });
            })
            .catch(err => {
                if (n !== pedido.current) return;
                console.error('Error al cargar las llamadas del período:', err);
                setEstado(e => ({ ...e, cargando: false, error: true }));
            });
    }, [desde, hasta, equipo, activo, version]);
    return estado;
}
