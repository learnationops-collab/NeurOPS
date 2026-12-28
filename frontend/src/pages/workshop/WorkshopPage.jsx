// Workshop (`/workshop`, ADR-W680): el tablero de la clase en su propia pantalla. Se entra desde el Portal (Mario,
// 28/12/2026); antes era una sección del dock del triage. El dock ya trae el Portal, para
// volver a lo otro. Sin título propio: arriba manda la cuenta regresiva de la clase.

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Presentation } from 'lucide-react';
import { Toaster, Tooltip } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { dataThemeDe, useApariencia } from '../../context/AparienciaContext';
import { useConfiguracion } from '../../sesion/ConfiguracionContext';
import { armarMenuSesion, rotuloDeSesion } from '../../sesion/menuSesion';
import WorkshopVentana from '../../ventanas/herramientas/workshopDari/WorkshopVentana';
import DockSecciones from '../comercial/components/DockSecciones';
import MenuSesion from '../comercial/components/MenuSesion';
import '../agendas_v2/thalamus.css';
import '../comercial/comercial.css';

const SECCIONES = [{ id: 'workshop', label: 'Workshop', Icono: Presentation }];

export default function WorkshopPage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();
    const apariencia = useApariencia();
    const { abrir: abrirConfiguracion } = useConfiguracion();
    useEffect(() => { document.title = 'Workshop'; }, []);
    const grupos = armarMenuSesion({ user, navigate, logout, configuracion: { onClick: () => abrirConfiguracion() } });
    return (
        <>
            <div className="thalamus thalamus-app" data-theme={dataThemeDe(apariencia)}>
                <div className="wrap">
                    <h1 className="sr-only">Workshop</h1>
                    <main className="vista"><WorkshopVentana fija /></main>
                </div>
                <Toaster />
                <Tooltip />
            </div>
            <div className="dc-shell dc-shell--embebido">
                <DockSecciones secciones={SECCIONES} activa="workshop" onElegir={() => window.scrollTo({ top: 0, behavior: 'smooth' })} ariaLabel="Secciones de Workshop"
                    despues={<MenuSesion nombre={user?.name || user?.username || ''} rol={rotuloDeSesion(user, 'Workshop')} grupos={grupos} />} />
            </div>
        </>
    );
}
