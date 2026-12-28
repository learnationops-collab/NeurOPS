// Dibuja las ventanas abiertas, encima de cualquier pantalla. Va una sola vez en App.jsx (dentro de
// SoloInterno): así flota también sobre el espacio del setter y el mazo del closer, que no usan MainLayout,
// y no se cierra al navegar. Una minimizada sigue montada (no pierde lo que tenía), solo no se ve. También dibuja la
// sección Chats (ADR-W373), que por eso no se recarga al cambiar de sección ni de pantalla, y el anuncio de Ágora (ADR-W504).

import { Suspense, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { herramienta, permitida } from './herramientas';
import usePresencia from './chats/usePresencia';
import ChatsPanel from './chats/ChatsPanel';
import AvisoAgora from './chats/AvisoAgora';
import Ventana from './Ventana';
import useAbrirDesdeLink from './herramientas/reuniones/useAbrirDesdeLink';
import useVentanaDeLaUrl from './useVentanaDeLaUrl';
import { cerrarVentana, minimizarTodas, useVentanas } from './ventanasStore';
import './ventanas.css';

/** Una herramienta que es una pantalla (`ruta` en el catálogo): abrirla lleva ahí, no deja ventana y baja al dock las que la tapan. */
function IrARuta({ item, h }) {
    const navigate = useNavigate();
    useEffect(() => {
        cerrarVentana(item.key);
        if (item.estado !== 'abierta') return;
        minimizarTodas();
        navigate(h.ruta(item));
    }, [item, h, navigate]);
    return null;
}

export default function HostVentanas() {
    const { user } = useAuth();
    const items = useVentanas();
    // Conectado en Work, para el chat del equipo (ADR-W171): el host se monta una vez por sesión.
    usePresencia(user);
    useAbrirDesdeLink(user);
    useVentanaDeLaUrl(user);
    if (!user) return null;
    return [<ChatsPanel key="chats" />, <AvisoAgora key="aviso-agora" />, ...items.map(item => {
        const h = herramienta(item.key);
        if (!permitida(h, user)) return null;
        if (h.ruta) return <IrARuta key={item.key} item={item} h={h} />;
        return (
            <Ventana key={item.key} item={item} h={h}>
                <Suspense fallback={<p className="vt-cargando">Cargando…</p>}>
                    <h.Componente item={item} />
                </Suspense>
            </Ventana>
        );
    })];
}
