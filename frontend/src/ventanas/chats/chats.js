// La sección Chats (ADR-W373): el chat del equipo de la Academia, el mismo que usa Fulfillment, dentro de Work. Es una
// sección más del dock de cada espacio (DockSecciones la suma sola) y se dibuja una sola vez en HostVentanas, así no se
// recarga al cambiar de sección ni de pantalla. Este módulo guarda si está abierta, a qué canal ir y lo no leído.
import { useSyncExternalStore } from 'react';
import { fijarCuentaPestana } from '../../utils/tituloPestana';

let estado = { abierto: false, montado: false, canal: null, sinLeer: 0 };
const oyentes = new Set();

const cambiar = (parcial) => {
    estado = { ...estado, ...parcial };
    oyentes.forEach(f => f());
};

/** Abre Chats; con `canal` (un id de la Academia), en esa conversación. */
export const abrirChats = (canal = null) => cambiar({ abierto: true, montado: true, canal: canal || estado.canal });
export const cerrarChats = () => { if (estado.abierto) cambiar({ abierto: false }); };
export const publicarSinLeer = (n) => {
    fijarCuentaPestana('chat', n);
    if (n !== estado.sinLeer) cambiar({ sinLeer: n });
};

export function useChats() {
    return useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => estado);
}

export const useSinLeerChat = () => useChats().sinLeer;
