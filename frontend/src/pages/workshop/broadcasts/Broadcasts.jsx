// Broadcasts: las plantillas de WhatsApp, los flujos de la clase y cómo le fue a cada envío. Lo que se abre va en la
// dirección (`bc`, `flujo`, `pl`…): recargar o compartir el link vuelve al mismo lugar.
import { useCallback, useMemo } from 'react';
import { GitBranch, History, LayoutTemplate, RefreshCw } from 'lucide-react';
import { useCampana } from '../../../ventanas/herramientas/broadcastWa/useCampana';
import { useWk } from '../contexto';
import { Boton, Hueso, Ico, Vacio } from '../piezas';
import { BcCtx } from './contexto';
import EditorFlujo from './EditorFlujo';
import Flujos from './Flujos';
import Historial from './Historial';
import Invitacion from './Invitacion';
import EditorPlantilla from './plantillas/EditorPlantilla';
import Plantillas from './plantillas/Plantillas';
import { relojDe } from './revisar';
import { useFichas } from './useFichas';

const VISTAS = [['plantillas', 'Plantillas', LayoutTemplate], ['flujos', 'Flujos', GitBranch], ['historial', 'Historial', History]];

export default function Broadcasts() {
    const { params, ir, flujos: F } = useWk();
    const fichas = useFichas();
    const campana = useCampana();
    const [vista, deOtra] = [params.get('bc') || 'flujos', params.get('taller')];
    const irA = useCallback((cambios) => ir('broadcasts', { taller: deOtra, ...cambios }), [ir, deOtra]);
    const clase = useMemo(() => (F.clase && F.listo ? relojDe(F.clase) : null), [F.clase, F.listo]);
    // La invitación es una sola y va para la próxima clase: si se mira otra, no entra en estas cuentas.
    const inv = campana.datos;
    const suya = !!clase && inv?.taller?.fecha === clase.fecha;
    const valor = { F, clase, fichas, campana: suya ? campana : null, conInvitacion: suya && !!inv.config.activa, irA, params };

    const barra = (
        <div className="sg" role="group" aria-label="Broadcasts">
            {VISTAS.map(([id, texto, Icono]) => <button key={id} type="button" aria-pressed={vista === id} onClick={() => irA({ bc: id })}><Ico de={Icono} s />{texto}</button>)}
        </div>
    );
    const abierto = vista === 'flujos' && Number(params.get('flujo'));
    let cuerpo;
    if (vista === 'invitacion') cuerpo = <Invitacion campana={campana} />;
    else if (vista === 'plantillas') cuerpo = params.get('pl') ? <EditorPlantilla key={params.get('pl')} pl={params.get('pl')} /> : <Plantillas barra={barra} />;
    else if (!clase) cuerpo = <><div className="bh fw">{barra}</div>{F.error ? <Vacio Icono={RefreshCw} titulo={F.error}><Boton onClick={F.recargar}>Probar de nuevo</Boton></Vacio> : <div className="li"><Hueso n={4} alto="104px" /></div>}</>;
    else if (vista === 'historial') cuerpo = <Historial barra={barra} />;
    else cuerpo = abierto ? <EditorFlujo key={abierto} id={abierto} /> : <Flujos barra={barra} />;
    return <BcCtx.Provider value={valor}><main className="main k-bc">{cuerpo}</main></BcCtx.Provider>;
}

