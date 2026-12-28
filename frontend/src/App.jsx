import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AparienciaProvider } from './context/AparienciaContext';
import { ConfiguracionProvider } from './sesion/ConfiguracionContext';
import { PortalProvider, PortalRuta } from './sesion/PortalContext';
import { LearnitoProvider } from './sesion/LearnitoContext';
import { ROLES_LEARNITO } from './sesion/learnito';
import { roleLandingPath } from './utils/roleLanding';
import { ROLES_ANALISIS } from './pages/admin/marketing/unificado/secciones';
import MainLayout from './components/MainLayout';
import LoginPage from './pages/auth/LoginPage';
import InstalarPage from './pages/instalar/InstalarPage';
import CortexPage from './pages/auth/CortexPage';
import SessionEntry from './pages/auth/SessionEntry';
import ConstructionPage from './pages/common/ConstructionPage';
import AdminLeadsPage from './pages/admin/leads/LeadsPage';
import CloserDashboard from './pages/closer/dashboard/CloserDashboard';
import CloserLeadsPage from './pages/closer/leads/LeadsPage';
import CloserNewAppointmentPage from './pages/closer/records/NewAppointmentPage';
import SetterStatisticsPage from './pages/setter/dashboard/StatisticsPage';
import LeadsManagementPage from './pages/shared/LeadsManagementPage';
import SetterEspacioPage from './pages/setter/SetterEspacioPage';
import CloserWorkflowPage from './pages/closer/CloserWorkflowPage';
import OperationsPage from './pages/admin/database/OperationsPage';
import OpsRuta from './pages/operations/OpsRuta';
import ConflictosPage from './pages/conflictos/ConflictosPage';
import BookingPage from './pages/public/BookingPage';
import FinancialAgendasPage from './pages/admin/reports/FinancialAgendasPage';
import TriageWorkflowPage from './pages/triage/TriageWorkflowPage';
import PixelTracker from './components/common/PixelTracker';
import BugReportWidget from './components/feedback/BugReportWidget';
import CentroDeAvisos from './components/avisos/CentroDeAvisos';
import HostVentanas from './ventanas/HostVentanas';
import { GuiasProvider, useGuias } from './guias/GuiasContext';
import ReproductorGuia from './guias/ReproductorGuia';
import { useVersionPractica } from './guias/practica/adaptador';
import BibliotecaGuias from './guias/BibliotecaGuias';
import EditorGuias from './guias/EditorGuias';
import PrivacyPolicyPage from './pages/public/PrivacyPolicyPage';
import TermsOfServicePage from './pages/public/TermsOfServicePage';
import AgendasV2Routes from './pages/agendas_v2/AgendasV2Routes';
import InboxRoutes from './pages/inbox/InboxRoutes';
import CopilotoRoutes from './pages/copiloto/CopilotoRoutes';
import CatalogoUi from './pages/ui/Catalogo';
import AgendasV2Publica from './pages/agendas_v2/AgendasV2Publica';
import UnattributedLeadsPage from './pages/admin/marketing/UnattributedLeadsPage';
import FormsManagementPage from './pages/shared/FormsManagementPage';

import AdminSalesHubPage from './pages/admin/reports/AdminSalesHubPage';
import AdminMarketingHubPage from './pages/admin/marketing/AdminMarketingHubPage';
import TodosPage from './pages/admin/marketing/TodosPage';
import OtrasPage from './pages/admin/marketing/OtrasPage';
import MarketingPage from './pages/admin/marketing/unificado/MarketingPage';
import ProduccionPage from './pages/admin/marketing/produccion/ProduccionPage';
import ProtocoloPage from './pages/protocolo/ProtocoloPage';
import WorkshopPage from './pages/workshop/WorkshopPage';
import WorkshopDashboardPage from './pages/admin/workshop/WorkshopDashboardPage';
import HiringDashboardPage from './pages/admin/hiring/HiringDashboardPage';


import DashboardComercial from './pages/comercial/DashboardComercial';
import TeamManagementPage from './pages/admin/team/TeamManagementPage';
import { ThemeProvider } from './context/ThemeContext';
import { Toaster } from 'react-hot-toast';
import './index.css';

const ProtectedRoute = ({ children, roles = [], permitir = null }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const { enCurso } = useGuias();
  const { pathname } = useLocation();

  if (loading) return null; // O un spinner de carga

  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }

  // `permitir`: una puerta extra que no es un rol (Learnation Marketing, ADR-W280).
  // Una guía se ve igual para cualquier rol (ADR-W459): mientras corre, abre las pantallas de sus pasos
  // aunque no sean de tu rol. Los clics están tapados y los datos los sigue filtrando el servidor.
  const pantallaDeGuia = (enCurso?.guia?.pasos || []).some((p) => p.ruta && p.ruta.split('?')[0] === pathname);
  if (roles.length > 0 && !roles.includes(user.role) && !(permitir && permitir(user)) && !pantallaDeGuia) {
    // Redirigir a su dashboard correspondiente si intenta entrar a ruta ajena
    // (mapa único en utils/roleLanding.js, el mismo que usa el login).
    return <Navigate to={roleLandingPath(user.role)} />;
  }

  return children;
};

// Páginas que ve un lead o cualquiera sin cuenta: ni el widget de bugs ni las Guías,
// aunque quien las abra tenga la sesión del equipo iniciada.
const RUTAS_PUBLICAS = ['/instalar', '/agendas-v2/agenda', '/book/', '/politica-de-privacidad', '/privacy-policy', '/eliminacion-de-datos', '/terminos-de-servicio', '/terms-of-service'];
const esRutaPublica = (pathname) => RUTAS_PUBLICAS.some((r) => pathname === r || pathname.startsWith(r.endsWith('/') ? r : r + '/'));

function SoloInterno({ children }) {
  const { pathname } = useLocation();
  return esRutaPublica(pathname) ? null : children;
}

// Al entrar y salir de la práctica de una guía se remonta la pantalla: un ejemplo no queda al lado de un lead real (ADR-W660).
function Rutas({ children }) {
  return <Routes key={useVersionPractica()}>{children}</Routes>;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AparienciaProvider>
        <GuiasProvider>
        <Router>
        <ConfiguracionProvider>
        <PortalProvider>
        <LearnitoProvider>
          <PixelTracker />
          <Toaster position="top-right" />
          <SoloInterno>
            <BugReportWidget />
            <HostVentanas />
            <CentroDeAvisos />
            <BibliotecaGuias />
            <EditorGuias />
            <ReproductorGuia />
          </SoloInterno>
          <Rutas>
            <Route path="/login" element={<LoginPage />} />
            {/* Instalar Work en el teléfono (ADR-W493): pública, para mandarla por WhatsApp. */}
            <Route path="/instalar" element={<InstalarPage />} />
            <Route path="/session-entry" element={<SessionEntry />} />
            {/* El Portal (10/10/2026) es una pantalla encima de lo que se ve, no una ruta
                (sesion/PortalContext.jsx): /portal, /inicio y /vistas quedan por los links guardados. */}
            <Route path="/portal" element={<ProtectedRoute><PortalRuta /></ProtectedRoute>} />
            {/* Cortex (10/10/2026): el área de todos, con Learnito y las Guías. */}
            <Route path="/cortex" element={<ProtectedRoute><CortexPage /></ProtectedRoute>} />
            <Route path="/inicio" element={<Navigate to="/portal?elegir=1" replace />} />
            <Route path="/vistas" element={<Navigate to="/portal?elegir=1" replace />} />
            <Route path="/book/:setter_id/:event_slug" element={<BookingPage />} />
            <Route path="/book/:event_slug" element={<BookingPage />} />
            <Route path="/politica-de-privacidad" element={<PrivacyPolicyPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/eliminacion-de-datos" element={<PrivacyPolicyPage />} />
            <Route path="/terminos-de-servicio" element={<TermsOfServicePage />} />
            <Route path="/terms-of-service" element={<TermsOfServicePage />} />
            {/* Agendas 2.0: la página de reserva del lead es pública; Thalamus (la gestión) pide sesión
                de la dirección comercial, o de un setter, que entra en solo lectura (10/10/2026; lo
                aplica el servidor: app/agendas_v2/api_admin.py). Van en rutas y módulos separados para
                que la página pública no cargue la herramienta de gestión ni sus llamadas a la API. */}
            <Route path="/agendas-v2/agenda/*" element={<AgendasV2Publica />} />
            <Route
              path="/agendas-v2/*"
              element={
                <ProtectedRoute roles={['admin', 'director_comercial', 'setter']}>
                  <AgendasV2Routes />
                </ProtectedRoute>
              }
            />

            {/* Catálogo de los componentes estándar (components/standard): la referencia para construir UI. */}
            <Route
              path="/ui"
              element={
                <ProtectedRoute roles={['admin', 'director_comercial']}>
                  <CatalogoUi />
                </ProtectedRoute>
              }
            />

            {/* Inbox: automatizaciones de Instagram (el motor propio que reemplaza a ManyChat) y conversaciones.
                Admin y dirección comercial arman flujos; el setter mira (lo aplica app/automatizaciones/api.py). */}
            <Route
              path="/inbox/*"
              element={
                <ProtectedRoute roles={['admin', 'operator', 'director_comercial', 'setter', 'triage']}>
                  <InboxRoutes />
                </ProtectedRoute>
              }
            />

            {/* Learnito: el chat de todo el equipo con el cerebro de la Academia (app/api/copiloto.py). */}
            <Route
              path="/copiloto"
              element={
                <ProtectedRoute roles={ROLES_LEARNITO}>
                  <CopilotoRoutes />
                </ProtectedRoute>
              }
            />

            {/* Operaciones: un solo espacio con su dock (ver OpsRuta). Desde el 10/10/2026 el admin
                entra al mismo que el operador: «Administración» se retiró y lo suyo pasó acá. Las
                rutas viejas llevan a su sección. */}
            <Route
              path="/ops/dashboard"
              element={
                <ProtectedRoute roles={['operator', 'admin']} permitir={(u) => !!u?.marketing_app}>
                  <OpsRuta />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ops/agendas"
              element={
                <ProtectedRoute roles={['operator', 'admin']}>
                  <OpsRuta paso="agendas" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ops/ventas"
              element={
                <ProtectedRoute roles={['operator', 'admin']}>
                  <OpsRuta paso="ventas" />
                </ProtectedRoute>
              }
            />
            {/* Dashboard comercial. La MISMA pantalla para tres audiencias: la direccion
                comercial la ve completa (todo el equipo, switch Closers/Setters y Reportar) y
                closers y setters la ven como "Mis datos", acotada a ellos. Quien ve que lo
                decide el backend a partir de la sesion (ver app/api/comercial.py), no la ruta:
                estas solo cambian donde vive la pantalla dentro de cada dock. El setter la ve
                embebida en su espacio (/setter/deck?step=datos); su ruta vieja redirige ahi.

                SIN MainLayout, como /closer/deck y /admin/hiring: la pantalla trae su propio
                dock fijo abajo y el de la app le quedaba encima, superpuesto pixel a pixel. La
                salida (volver al mazo, o volver a tu sesion si es una simulacion) la ofrece la
                propia pantalla en su header. */}
            <Route
              path="/admin/comercial"
              element={
                <ProtectedRoute roles={['admin', 'director_comercial']}>
                  <DashboardComercial />
                </ProtectedRoute>
              }
            />
            <Route
              path="/closer/mis-datos"
              element={
                <ProtectedRoute roles={['closer']}>
                  <DashboardComercial />
                </ProtectedRoute>
              }
            />
            <Route path="/setter/mis-datos" element={<Navigate replace to="/setter/deck?step=datos" />} />
            {/* Conflictos: casos de datos que no cierran. La dirección y Operaciones ven todos; el closer, los suyos. */}
            <Route
              path="/conflictos"
              element={
                <ProtectedRoute roles={['admin', 'operator', 'director_comercial', 'closer']}>
                  <MainLayout>
                    <ConflictosPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/ventas"
              element={
                <ProtectedRoute roles={['admin', 'director_comercial']}>
                  <MainLayout>
                    <AdminSalesHubPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            {/* /finanzas: el mismo tablero con solo Finanzas y Payroll en el dock, la vista Finances
                (08/10/2026), aparte del dashboard de la dirección comercial, que ya no las trae.
                SIN MainLayout, como /admin/comercial. Los links viejos (/admin/finance, /admin/payroll
                y /admin/comercial?s=finanzas o payroll) llevan acá; sin el permiso «ver finanzas»
                la pantalla lo avisa. */}
            <Route
              path="/finanzas"
              element={
                <ProtectedRoute roles={['admin', 'director_comercial']}>
                  <DashboardComercial espacio="finanzas" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/finance"
              element={<Navigate to="/finanzas?s=finanzas" replace />}
            />
            <Route
              path="/admin/payroll"
              element={<Navigate to="/finanzas?s=payroll" replace />}
            />
            <Route
              path="/admin/todos"
              element={
                <ProtectedRoute roles={['admin', 'director_marketing']}>
                  <MainLayout>
                    <TodosPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/otras"
              element={
                <ProtectedRoute roles={['admin', 'director_marketing']}>
                  <MainLayout>
                    <OtrasPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            {/* Workshop (ADR-W680): el tablero de la clase, desde el Portal. Los roles de `broadcast_taller_required`. */}
            <Route path="/workshop" element={<ProtectedRoute roles={['admin', 'operator', 'director_marketing', 'triage', 'workshop']}><WorkshopPage /></ProtectedRoute>} />
            {/* Cash Protocol e Installments Protocol (ADR-W669): la misma pantalla con su dock, sin MainLayout. */}
            <Route path="/cash-protocol" element={<ProtectedRoute><ProtocoloPage /></ProtectedRoute>} />
            <Route path="/installments-protocol" element={<Navigate to="/cash-protocol?s=installments" replace />} />
            {/* Marketing unificado (ADR-W449): una vista con 5 secciones y su propio dock, sin MainLayout (como Talent).
                Convive con las pantallas de arriba hasta que cada sección se apruebe; reemplaza a «Marketing (nuevo)» (W443). */}
            {/* Marketing › Producción (t5 de Ventas 17/12): Learnation Marketing en React. Entra quien tiene Learnation Marketing. */}
            <Route
              path="/marketing/produccion"
              element={
                <ProtectedRoute roles={['__solo-con-acceso']} permitir={(u) => !!u?.marketing_app}>
                  <ProduccionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/marketing"
              element={
                <ProtectedRoute roles={ROLES_ANALISIS}>
                  <MarketingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/marketing"
              element={
                <ProtectedRoute roles={['admin', 'director_marketing']}>
                  <MainLayout>
                    <AdminMarketingHubPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            {/* «Importaciones Sheets» se retiró el 10/10/2026: su «Ventas DB» siempre fallaba (la
                sincronización desde la hoja está apagada) y su «Agendas DB» repetía Agendas. Los links
                viejos llevan a Registros de Operaciones. */}
            <Route path="/admin/sheets" element={<Navigate to="/ops/dashboard?step=registros" replace />} />
            {/* Formularios es una sección de Operaciones desde el 10/10/2026. */}
            <Route path="/admin/formularios" element={<Navigate to="/ops/dashboard?step=formularios" replace />} />
            <Route
              path="/admin/workshops"
              element={
                <ProtectedRoute roles={['admin', 'director_marketing']}>
                  <MainLayout>
                    <WorkshopDashboardPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            {/* Respaldo de la base: desde el 10/10/2026 es una pestaña de Operaciones › Datos (admin u
                operador; el servidor lo vuelve a exigir, además de la clave BACKUP_SECRET_KEY que escribe la
                persona en la pantalla). La restauración desde la web se retiró el 26/10/2026 (pg_restore a mano). */}
            <Route path="/admin/backup" element={<Navigate to="/ops/dashboard?step=datos&tab=respaldo" replace />} />
            {/* El editor de curso del Playbook se fue con las Guías (ADR-W459): se editan desde Herramientas › Guías. */}
            <Route path="/ops/course-editor" element={<Navigate to="/ops/dashboard" replace />} />
            {/* Postulaciones (la búsqueda de Closer de ventas) es desde el 10/10/2026 la sección
                Closers de Learnation Talent: se retiró la vista «Administración». Los links viejos
                llevan ahí. */}
            <Route path="/admin/postulaciones" element={<Navigate replace to="/admin/hiring?s=closers" />} />
            <Route
              path="/admin/hiring"
              element={
                // Learnation Talent: sub-app con header y dock propios, sin MainLayout.
                // Es la única pantalla del rol `hiring` (Asistente y, desde el 10/10/2026,
                // la sección Closers, que eran las Postulaciones del admin).
                <ProtectedRoute roles={['admin', 'hiring', 'hiring_closers']}>
                  <HiringDashboardPage />
                </ProtectedRoute>
              }
            />


            {/* Protected Role-Specific Routes */}
            {/* El espacio del setter: el mazo, las agendas, el reporte y sus datos en UNA pantalla
                con un solo dock (ver SetterEspacioPage). Sin MainLayout, como el mazo del
                closer: el dock de la app quedaba encima del propio. Antes eran cinco paginas y
                "Mis datos" traia otro dock, asi que al entrar a los datos se perdia la vuelta
                al trabajo. Las rutas viejas redirigen a su seccion para no romper links. */}
            <Route
              path="/setter/deck"
              element={
                <ProtectedRoute roles={['setter']}>
                  <SetterEspacioPage />
                </ProtectedRoute>
              }
            />
            <Route path="/setter/dashboard" element={<Navigate replace to="/setter/deck?step=datos" />} />
            <Route path="/setter/report" element={<Navigate replace to="/setter/deck?step=reporte" />} />
            <Route path="/setter/statistics" element={<Navigate replace to="/setter/deck?step=reporte&tab=historial" />} />
            <Route path="/setter/agendas" element={<Navigate replace to="/setter/deck?step=agendas" />} />
            {/* El reporte del día es una sección del mazo (pages/reporte/, reporte único): la ruta vieja lleva ahí. */}
            <Route path="/closer/report" element={<Navigate replace to="/closer/deck?view=report" />} />
            {/* /closer/stats (solo admin) dibujaba la misma pantalla que la pestaña Closers de
                /admin/ventas: desde el 10/10/2026 lleva ahí. */}
            <Route path="/closer/stats" element={<Navigate to="/admin/ventas" replace />} />
            <Route
              path="/closer/dashboard"
              element={
                <ProtectedRoute roles={['closer', 'admin']}>
                  <MainLayout>
                    <CloserDashboard />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/closer/deck"
              element={
                <ProtectedRoute roles={['closer']}>
                  <CloserWorkflowPage />
                </ProtectedRoute>
              }
            />
            {/* La venta se declara en la ficha del cliente, con el mismo recorrido que la venta de
                una llamada: el mazo abre el buscador para elegir a quién. */}
            <Route path="/closer/sales/new" element={<Navigate replace to="/closer/deck?venta=1" />} />
            <Route
              path="/closer/appointments/new"
              element={
                <ProtectedRoute roles={['closer']}>
                  <MainLayout>
                    <CloserNewAppointmentPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/triage/agendas"
              element={
                <ProtectedRoute roles={['triage']}>
                  <MainLayout>
                    <FinancialAgendasPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            {/* El triage trabaja en la vista del closer, con sus agendas (sin MainLayout, como
                /closer/deck). La pantalla vieja de confirmaciones queda en /triage/confirmaciones. */}
            <Route
              path="/triage/deck"
              element={
                <ProtectedRoute roles={['triage']}>
                  <CloserWorkflowPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/triage/confirmaciones"
              element={
                <ProtectedRoute roles={['triage']}>
                  <MainLayout>
                    <TriageWorkflowPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/triage/formularios"
              element={
                <ProtectedRoute roles={['triage']}>
                  <MainLayout>
                    <FormsManagementPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />
            <Route path="/triage/report" element={<Navigate replace to="/triage/deck?view=report" />} />

            <Route
              path="/unattributed-leads"
              element={
                <ProtectedRoute roles={['admin', 'setter', 'closer']}>
                  <MainLayout>
                    <UnattributedLeadsPage />
                  </MainLayout>
                </ProtectedRoute>
              }
            />



            {/* Fallback */}
            <Route path="*" element={<Navigate to="/login" />} />
          </Rutas>
        </LearnitoProvider>
        </PortalProvider>
        </ConfiguracionProvider>
        </Router>
        </GuiasProvider>
        </AparienciaProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
