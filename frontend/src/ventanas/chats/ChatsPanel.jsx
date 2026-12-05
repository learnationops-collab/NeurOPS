// La sección Chats (ADR-W373): el chat del equipo de la Academia (su ChatEmbed, ADR-278) en la página, entre el borde y el
// dock. Se monta la primera vez que se abre y queda montado (escondido) al irse a otra sección, para no volver a cargar
// el chat. Para entrar pide una URL firmada de un solo uso (/chat/entrada); «Volver a entrar» pide otra.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessagesSquare, RotateCw } from 'lucide-react';
import api from '../../services/api';
import { Button, EmptyState, SkeletonPanel } from '../../components/standard';
import { abrirVentana } from '../ventanasStore';
import { cerrarChats, useChats } from './chats';
import './chats.css';

const ACADEMIA = 'https://academy.thelearnation.com';

// «Hacer tarea en Leadership» de un mensaje (ADR-W374): el chat de la Academia lo avisa con postMessage y se abre
// Leadership rápido de Work con el texto en «Definir».
function useTareaDesdeElChat() {
    useEffect(() => {
        const recibir = (e) => {
            if (e.origin !== ACADEMIA || e.data?.tipo !== 'leadership-desde-mensaje' || !e.data.texto) return;
            abrirVentana('leadership', { definir: String(e.data.texto).slice(0, 300), definirId: Date.now() });
        };
        window.addEventListener('message', recibir);
        return () => window.removeEventListener('message', recibir);
    }, []);
}

function useEntrada(montado, canal) {
    const [entrada, setEntrada] = useState({ url: null, error: null });
    const pedir = useCallback(() => {
        api.get('/chat/entrada', { params: canal ? { canal } : {}, skipBugReport: true })
            .then(({ data }) => setEntrada({ url: data.url, error: data.url ? null : 'La Academia no devolvió la entrada.' }))
            .catch((e) => setEntrada({ url: null, error: e.response?.data?.error || 'El chat de la Academia no responde.' }));
    }, [canal]);
    useEffect(() => { if (montado) pedir(); }, [montado, pedir]);
    const reintentar = () => { setEntrada({ url: null, error: null }); pedir(); };
    return { ...entrada, pedir: reintentar };
}

export default function ChatsPanel() {
    const { abierto, montado, canal } = useChats();
    const { url, error, pedir } = useEntrada(montado, canal);
    useTareaDesdeElChat();
    // Navegar a otra pantalla (no una sección del mismo dock, que cierra DockSecciones) también la cierra.
    const { pathname } = useLocation();
    const ruta = useRef(pathname);
    useEffect(() => {
        if (ruta.current !== pathname) cerrarChats();
        ruta.current = pathname;
    }, [pathname]);

    if (!montado) return null;
    return (
        <section className={`chats-panel${abierto ? '' : ' chats-panel--oculto'}`} aria-label="Chats" aria-hidden={!abierto}>
            {error ? (
                <EmptyState icon={<MessagesSquare size={28} />} title="No se pudo abrir el chat"
                    action={<Button icon={<RotateCw size={14} />} onClick={pedir}>Volver a entrar</Button>}>
                    {error}
                </EmptyState>
            ) : url ? (
                <>
                    <iframe className="chats-marco" src={url} title="Chat del equipo" allow="microphone; clipboard-write; autoplay" />
                    <button type="button" className="chats-reentrar" onClick={pedir} title="Volver a entrar al chat (si pide iniciar sesión)"
                        aria-label="Volver a entrar al chat"><RotateCw size={13} /></button>
                </>
            ) : <SkeletonPanel />}
        </section>
    );
}
