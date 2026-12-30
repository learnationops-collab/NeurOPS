// Team: personas (People), prioridades (Priorities) y la semana (Available), con los turnos libres de
// cada closer según las sesiones del evento elegido.

import { almacen, useDatos, usePermisos, useUi } from '../../data/hooks';
import { Seg } from '../../ui/base';
import CrearEnBarra from '../../ui/CrearEnBarra';
import { HeaderActions } from '../../../../components/standard';
import Available from './Available';
import Grupos, { crearGrupo } from './Grupos';
import { ModalHorario } from './Horario';
import Personas from './Personas';
import { setTeam } from './comun';

const TABS = [
    { v: 'personas', n: 'Personas', icono: 'users' },
    { v: 'grupos', n: 'Estrategias', icono: 'rayo' },
    { v: 'available', n: 'Disponibilidad', icono: 'calendar' },
];

export default function Team() {
    const { team } = useUi();
    const { d } = useDatos();
    const { lectura } = usePermisos();
    const tab = TABS.some(t => t.v === team.tab) ? team.tab : 'personas';
    return (
        <>
            <HeaderActions>
                <div className="barra">
                    <Seg nav label="Equipo" valor={tab} opciones={TABS} onChange={v => { almacen.flush(); setTeam({ tab: v }); }} />
                    {tab === 'grupos' && !lectura && d.grupos.length > 0 && <CrearEnBarra label="Nueva estrategia" ph="Nueva estrategia…" onCrear={v => crearGrupo(d, v)} />}
                </div>
            </HeaderActions>
            {tab === 'personas' ? <Personas /> : tab === 'available' ? <Available /> : <Grupos />}
            <ModalHorario />
        </>
    );
}
