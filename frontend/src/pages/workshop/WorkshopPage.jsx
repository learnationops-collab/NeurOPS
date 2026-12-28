// Workshop (`/workshop`): la clase de la semana en seis pantallas (maqueta «A Pista» de Mario, ADR-W688). Se entra desde el
// Portal. El dock es el de Work: a la izquierda las herramientas, a la derecha la sesión y en el medio estas secciones.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarX, History, LayoutGrid, Link, MessageCircle, RefreshCw, Send, Video } from 'lucide-react';
import { Toaster, Tooltip } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import Tablero from './Tablero';
import { Boton, Hueso, Vacio } from './piezas';
import { SECCIONES } from './contexto';
import { useWorkshopDari } from './datos/useWorkshopDari';
import '../comercial/comercial.css';
import './css/index.css';

const DOCK = { general: ['General', LayoutGrid], mensajes: ['Mensajes', MessageCircle], vivo: ['En vivo', Video], broadcasts: ['Broadcasts', Send], links: ['Links', Link], clases: ['Clases', History] };

// Lo que cambia de pantalla. Lo demás (la clase, un mensaje del mapa) se mira en la misma.
const PANTALLA = ['ver', 'bc', 'flujo', 'paso', 'pl'];

function marcaDe(id, { porVer, enVivo }) {
    if (id === 'mensajes' && porVer) return { tipo: 'cuenta', texto: String(porVer), titulo: `${porVer} para ver` };
    return id === 'vivo' && enVivo ? { tipo: 'vivo', texto: '', titulo: 'En vivo ahora' } : null;
}

// Work carga Montserrat sin el peso 500, que es el del texto de esta pantalla. Se pide solo mientras está abierta.
const LETRA = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500&display=swap';
function useLetra() {
    useEffect(() => {
        const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: LETRA });
        document.head.appendChild(link);
        return () => link.remove();
    }, []);
}

export default function WorkshopPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    const [params, setParams] = useSearchParams();
    const [marcas, setMarcas] = useState({});
    const W = useWorkshopDari();
    useLetra();
    const sec = SECCIONES.includes(params.get('ver')) ? params.get('ver') : 'general';
    useEffect(() => { document.title = 'Workshop'; }, []);

    /** Cambia de pantalla. La sección y lo que se abre en ella van en la dirección: recargar vuelve al mismo lugar, y el
     *  «atrás» del navegador, a la pantalla anterior. Elegir otra clase o un mensaje del mapa no suma un paso atrás. */
    const ir = useCallback((ver, extra = {}) => {
        const nuevos = { ...(ver === 'general' ? {} : { ver }), ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v != null)) };
        const antes = new URLSearchParams(window.location.search);
        setParams(nuevos, { replace: PANTALLA.every((k) => (antes.get(k) || '') === String(nuevos[k] ?? '')) });
    }, [setParams]);

    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    const secciones = SECCIONES.map((id) => ({ id, label: DOCK[id][0], Icono: DOCK[id][1], marca: marcaDe(id, marcas) }));
    return (
        <>
            <div className="wk" id="wk">
                <div className="au au--a" /><div className="au au--b" />
                {W.datos?.taller && <Tablero key={W.datos.taller.id} W={W} sec={sec} ir={ir} params={params} onMarcas={setMarcas} />}
                {!W.datos?.taller && (
                    <><header className="top"><h1>Workshop</h1></header>
                        <main className="main">
                            {W.error ? <Vacio Icono={RefreshCw} titulo={W.error}><Boton onClick={W.recargar}>Probar de nuevo</Boton></Vacio>
                                : W.datos ? <Vacio Icono={CalendarX} titulo="No hay ninguna clase por delante" detalle="Se arma sola apenas haya fecha" /> : <Hueso />}
                        </main></>
                )}
            </div>
            <div className="wk-avisos"><Toaster /><Tooltip /></div>
            <div className="dc-shell dc-shell--embebido wk-dock">
                <DockSecciones secciones={secciones} activa={sec} onElegir={(id) => ir(id)} ariaLabel="Workshop"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Workshop')} grupos={grupos} />} />
            </div>
        </>
    );
}
