import { useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, Compass, LogOut, MessageCircle, Settings } from 'lucide-react';
import AvatarIniciales from '../../../sesion/AvatarIniciales';
import { rotuloDeSesion } from '../../../sesion/menuSesion';
import { abrirVentana } from '../../../ventanas/ventanasStore';
import { abrirChats, useSinLeerChat } from '../../../ventanas/chats/chats';

/**
 * La tarjeta de usuario del dock unificado (docs/mockups/dock-unificado, ADR-W165), igual en Work, Academy
 * y Leadership: Notificaciones arriba a la derecha, el personaje y el nombre, y la fila Cerrar sesión ·
 * Mensajes · Leadership · Herramientas · Configuración. La usa la barra lateral desplegada (DockLateral) y,
 * en el dock de abajo, aparece al pasar el mouse por el avatar (TarjetaFlotante).
 * Mensajes abre la sección Chats: el chat del equipo de la Academia, el mismo de Fulfillment (ADR-W373).
 * Leadership abre Leadership rápido (ADR-W173).
 */
const abrirChat = () => abrirChats();

// Leadership abre Leadership rápido (la ventana `leadership`); entrar a Leadership entero va adentro.
const irALeadership = (usuario) => () => {
    if (usuario?.is_impersonating) { toast.error('Simulando no se puede usar Leadership'); return; }
    abrirVentana('leadership');
};

export const BotonFila = ({ Icono, label, onClick, cuenta = null, clase = '' }) => (
    <button type="button" className={`dock-fijada ${clase}`.trim()} onClick={onClick} aria-label={label} data-dock-tip={label}>
        <Icono size={18} aria-hidden="true" />
        {cuenta != null && <span className="dock-sesion-aviso" aria-hidden="true">{cuenta}</span>}
    </button>
);

export const BotonNotificaciones = ({ avisos }) => (avisos ? (
    <BotonFila Icono={Bell} label={avisos.titulo || 'Notificaciones'} onClick={avisos.onClick}
        cuenta={avisos.cuenta} clase="dock-lado-notif" />
) : null);

export const NombreSesion = ({ usuario }) => (
    <span className="dock-lado-nombre">
        <b className="trunc">{usuario?.name || usuario?.username || ''}</b>
        <small className="trunc">{rotuloDeSesion(usuario)}</small>
    </span>
);

// Mensajes con lo no leído del chat (Equipo y conversaciones directas, ADR-W175).
const BotonMensajes = () => {
    const n = useSinLeerChat();
    return <BotonFila Icono={MessageCircle} label={n ? `Mensajes · ${n} sin leer` : 'Mensajes'} onClick={abrirChat} cuenta={n ? (n > 99 ? '99+' : n) : null} />;
};

/** `herr`: el botón de Herramientas (BotonHerramientas), que ya trae su menú. */
export const FilaSesion = ({ usuario, herr, configuracion, salir }) => (
    <div className="dock-lado-fila">
        {salir && <BotonFila Icono={LogOut} label={salir.label} onClick={salir.onClick} clase="dock-lado-salir" />}
        <BotonMensajes />
        <BotonFila Icono={Compass} label="Leadership" onClick={irALeadership(usuario)} />
        {herr && <span className="dock-lado-herr">{herr}</span>}
        {configuracion && (
            <BotonFila Icono={Settings} label={configuracion.titulo ? `Configuración: ${configuracion.titulo}` : 'Configuración'}
                onClick={configuracion.onClick} cuenta={configuracion.cuenta} />
        )}
    </div>
);

/**
 * El avatar del dock con la tarjeta encima al pasar el mouse (o al llegar con Tab). `avatar` es el
 * MenuSesion de la pantalla: sigue abriendo Configuración. El personaje grande de la tarjeta es solo
 * dibujo y también abre Configuración (no se monta otro MenuSesion: publicaría dos veces).
 */
export const TarjetaFlotante = ({ avatar, usuario, herr, configuracion, avisos, salir, volver }) => {
    // Al tocar algo (el avatar abre Configuración en grande) la tarjeta se va enseguida y no vuelve hasta que el mouse
    // sale y entra de nuevo (ADR-W488): antes quedaba abierta por el foco, encima de lo que se acababa de abrir.
    const [oculta, setOculta] = useState(false);
    const tocar = (e) => {
        if (!e.target.closest('button, a')) return;
        setOculta(true);
        requestAnimationFrame(() => document.activeElement?.blur?.());
    };
    return (
    <div className={`dock-av-hover${oculta ? ' dock-av-hover--oculta' : ''}`} onClickCapture={tocar} onMouseLeave={() => setOculta(false)}>
        {avatar}
        <section className="dock-lado-tarjeta dock-tarjeta-flot" aria-label="Tu sesión">
            <BotonNotificaciones avisos={avisos} />
            <div className="dock-lado-quien">
                <button type="button" className="dock-sesion dock-sesion--grande" onClick={configuracion?.onClick}
                    aria-label="Configuración" title="Configuración">
                    <AvatarIniciales nombre={usuario?.name || usuario?.username} userId={usuario?.id} size={50} />
                </button>
                <NombreSesion usuario={usuario} />
            </div>
            <FilaSesion usuario={usuario} herr={herr} configuracion={configuracion} salir={salir} />
            {volver && (
                <button type="button" className="dock-lado-volver" onClick={volver.onClick} aria-label={volver.label}>
                    <volver.Icono size={17} aria-hidden="true" /><span className="trunc">{volver.label}</span>
                </button>
            )}
        </section>
    </div>
    );
};
