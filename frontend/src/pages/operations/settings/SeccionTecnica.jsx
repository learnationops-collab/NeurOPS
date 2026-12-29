import TeamManagementPage from '../../admin/team/TeamManagementPage';
import CloserAliasesPanel from '../../../components/operations/CloserAliasesPanel';
import BitacoraPanel from '../../../components/operations/BitacoraPanel';
import BugReportsPanel from '../../../components/operations/BugReportsPanel';
import BackupPage from '../../admin/backup/BackupPage';
import ProgramasYCobros from './ProgramasYCobros';
import VentasParaRevisar from './VentasParaRevisar';

/**
 * Las secciones del panel técnico de Operaciones, por id. Es la ÚNICA lista de lo que hay: el espacio de
 * Operaciones (`OperadorEspacioPage`) las reparte en pestañas. El panel antiguo, que el admin abría por URL,
 * se fue con «Administración» (10/10/2026).
 */
export const ETIQUETAS_TECNICAS = {
    team: 'Gestión de Equipo',
    closer_aliases: 'Alias de Closers',
    bug_reports: 'Reportes de Bugs',
    bitacora: 'Bitácora de Cambios',
    cobros: 'Programas y cobros',
    // El respaldo completo de la base (todas las tablas, con la clave de BACKUP_SECRET_KEY): era del panel
    // de «Administración» y solo se abría por URL hasta el 10/10/2026.
    // La pestaña «Restaurar» se fue el 26/10/2026: se restaura a mano con pg_restore.
    respaldo: 'Respaldo',
    // Las ventas activas con un motivo de revisión (21/10/2026): se abren en la ficha.
    ventas_revisar: 'Ventas para revisar',
};

const SeccionTecnica = ({ id, embebido = false }) => {
    switch (id) {
        case 'team': return <TeamManagementPage embebido={embebido} />;
        case 'closer_aliases': return <CloserAliasesPanel />;
        case 'bug_reports': return <BugReportsPanel />;
        case 'bitacora': return <BitacoraPanel />;
        case 'cobros': return <ProgramasYCobros />;
        case 'respaldo': return <BackupPage embebido />;
        case 'ventas_revisar': return <VentasParaRevisar />;
        default: return null;
    }
};

export default SeccionTecnica;
