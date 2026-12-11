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
import useTecladoMovil from './useTecladoMovil';
import './chats.css';

const ACADEMIA = 'https://academy.thelearnation.com';

// «Hacer tarea en Leadership» de un mensaje (ADR-W374): el chat de la Academia lo avisa con postMessage y se abre
// Leadership rápido de Work con el texto en «Definir». Con el mensaje (ADR-W401): al crearla, Leadership rápido avisa la
// captura (evento `leadership-tarea-creada`) y se la pasamos al chat, que la deja en el mensaje.
function useTareaDesdeElChat(marco) {
    useEffect(() => {
        const recibir = (e) => {
            if (e.origin !== ACADEMIA || e.data?.tipo !== 'leadership-desde-mensaje' || !e.data.texto) return;
            const mensaje = Number(e.data.mensaje) || 0;
            const chat = mensaje > 0 ? { mensaje, ...(e.data.canal ? { canal: String(e.data.canal).slice(0, 120) } : {}) } : null;
            abrirVentana('leadership', { definir: String(e.data.texto).slice(0, 300), definirId: Date.now(), chat });
        };
        const creada = (e) => marco.current?.contentWindow?.postMessage({ tipo: 'leadership-tarea-creada', ...e.detail }, ACADEMIA);
        window.addEventListener('message', recibir);
        window.addEventListener('leadership-tarea-creada', creada);
        return () => {
            window.removeEventListener('message', recibir);
            window.removeEventListener('leadership-tarea-creada', creada);
        };
    }, [marco]);
}

// El chat se ve como Work (ADR-W495, Academia ADR-330): Work le dice su modo (claro u oscuro) y su tema cuando el chat
// avisa que está listo (`chat-listo`) y cada vez que cambian en <html>. Antes el chat iba siempre oscuro, aunque Work
// estuviera claro (la queja de Elias, 10/12).
function useTemaAlChat(marco) {
    useEffect(() => {
        const html = document.documentElement;
        const mandar = () => marco.current?.contentWindow?.postMessage(
            { tipo: 'tema', tema: html.dataset.tema || null, modo: html.dataset.temaModo || null }, ACADEMIA);
        const listo = (e) => { if (e.origin === ACADEMIA && e.data?.tipo === 'chat-listo') mandar(); };
        const observador = new MutationObserver(mandar);
        observador.observe(html, { attributes: true, attributeFilter: ['data-tema', 'data-tema-modo'] });
        window.addEventListener('message', listo);
        return () => {
            observador.disconnect();
            window.removeEventListener('message', listo);
        };
    }, [marco]);
}

function useEntrada(montado, canal) {
    const [entrada, setEntrada] = useState({ url: null, error: null });
    const pedir = useCallback(() => {
        api.get('/chat/entrada', { params: canal ? { canal } : {}, skipBugReport: true })
            .then(({ data }) => setEntrada({ url: data.url, error: data.url ? null : 'La Academia no devolvió la entrada.' }))
            .catch((e) => setEntrada({ url: null, error: e.response?.data?.error || 'El chat de la Academia no responde.' }));
    }, [canal]);
    useEffect(() => { if (montado) pedir(); }, [montado, pedir]);
    const reintentar = useCallback(() => { setEntrada({ url: null, error: null }); pedir(); }, [pedir]);
    return { ...entrada, pedir: reintentar };
}

// Si la sesión del chat vence o se cierra, el login de la Academia lo avisa (`chat-entrada-vencida`) y se entra de nuevo
// solo, con otra URL firmada: nadie tiene que iniciar sesión adentro del chat (09/12/2026). Una vez cada 30 s como mucho,
// para no quedar en un bucle si la entrada no alcanza.
function useReentrarSolo(reentrar) {
    const ultima = useRef(0);
    useEffect(() => {
        const recibir = (e) => {
            if (e.origin !== ACADEMIA || e.data?.tipo !== 'chat-entrada-vencida') return;
            if (Date.now() - ultima.current < 30000) return;
            ultima.current = Date.now();
            reentrar();
        };
        window.addEventListener('message', recibir);
        return () => window.removeEventListener('message', recibir);
    }, [reentrar]);
}

export default function ChatsPanel() {
    const { abierto, montado, canal } = useChats();
    const { url, error, pedir } = useEntrada(montado, canal);
    useReentrarSolo(pedir);
    const teclado = useTecladoMovil(abierto);
    const marco = useRef(null);
    useTareaDesdeElChat(marco);
    useTemaAlChat(marco);
    // Navegar a otra pantalla (no una sección del mismo dock, que cierra DockSecciones) también la cierra.
    const { pathname } = useLocation();
    const ruta = useRef(pathname);
    useEffect(() => {
        if (ruta.current !== pathname) cerrarChats();
        ruta.current = pathname;
    }, [pathname]);

    if (!montado) return null;
    return (
        <section className={`chats-panel${abierto ? '' : ' chats-panel--oculto'}`} aria-label="Ágora" aria-hidden={!abierto}
            style={teclado ? { top: teclado.top, height: teclado.height, bottom: 'auto' } : undefined}>
            {/* El aura del dock a toda la pantalla (ADR-W527): se ve a través de los paneles de vidrio del chat */}
            <span className="chats-humo" aria-hidden="true"><i /><i /><i /><i /></span>
            {error ? (
                <EmptyState icon={<MessagesSquare size={28} />} title="No se pudo abrir el chat"
                    action={<Button icon={<RotateCw size={14} />} onClick={pedir}>Volver a entrar</Button>}>
                    {error}
                </EmptyState>
            ) : url ? (
                <>
                    <iframe ref={marco} className="chats-marco" src={url} title="Chat del equipo" allow="microphone; clipboard-write; autoplay" />
                    <button type="button" className="chats-reentrar" onClick={pedir} title="Volver a entrar al chat (si pide iniciar sesión)"
                        aria-label="Volver a entrar al chat"><RotateCw size={13} /></button>
                </>
            ) : <SkeletonPanel />}
        </section>
    );
}
