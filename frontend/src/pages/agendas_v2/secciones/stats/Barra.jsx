// La barra de Stats y Agendas: de borde a borde, alineada con las tarjetas. Período a la izquierda y los
// filtros (procedencia, persona) estirados hasta el final. `children`: lo propio de cada pantalla, antes de los
// filtros; `despues`, al final. `corta`: rótulos de una palabra, para que todo entre en una fila.

import { Avatar, Icono } from '../../ui/base';
import { Select } from '../../../../components/standard';
import { esCloser } from '../../core/datos';
import { atienden, opcionesProcedencia } from './clasificar';
import FiltroPeriodo from './FiltroPeriodo';

export default function Barra({ d, st, setEst, agendas, cm, children, despues, corta }) {
    const procs = opcionesProcedencia(agendas, st.proc);
    return (
        <div className={'est-barra' + (corta ? ' est-barra--corta' : '')}>
            <FiltroPeriodo st={st} onChange={setEst} />
            {children}
            <Select data-nav="" label="Procedencia" value={st.proc} onChange={v => setEst({ proc: v })}
                options={procs.map(o => ({ value: o.v, label: corta && !o.v ? 'Todas las procedencias' : o.n, short: corta && !o.v ? 'Procedencia' : undefined, icon: corta && !o.v ? undefined : <Icono n={o.icono} s={15} />, iconColor: o.color }))} />
            {!cm && (
                <Select data-nav="" label="Persona" value={st.closer} onChange={v => setEst({ closer: v })}
                    options={[corta ? { value: '', label: 'Todo el equipo', short: 'Equipo' } : { value: '', label: 'Todo el equipo', icon: <Icono n="users" s={15} /> }, ...atienden(d, esCloser).map(p => ({ value: p.id, label: p.nombre, icon: <Avatar p={p} clase="avatar--xs" /> }))]} />
            )}
            {despues}
        </div>
    );
}
