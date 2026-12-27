// Un calendario en la lista: el funnel de título (es lo que se busca) y el estado, la sesión, el formulario y la
// duración, su link (tocarlo lo copia),
// y abajo quiénes reciben, con su foto, y las acciones. En un funnel de setting, el link de cada setter.

import { buscar, colorVar, nombreGrupo } from '../../core/datos';
import { estadoEvento, linkEvento } from '../../core/eventos';
import { gruposDeForm } from '../../core/formulario';
import { usePermisos } from '../../data/hooks';
import { urlPrueba } from '../../reserva/segmentos';
import { Avatar, Icono } from '../../ui/base';
import { ui } from '../../ui/estadoUi';
import { copiarTexto } from '../../ui/toast';
import { Card, IconButton } from '../../../../components/standard';
import { archivar, restaurar } from './archivo';
import { EstadoEv, LinksSetters, PasosPendientes, abrirEvento, copiarLink, probarEvento, probarSegmento } from './comun';
import { equipoDelLink } from './cupos';

const CARAS = 5;

function Caras({ d, e }) {
    const ps = [...new Set(equipoDelLink(d, e).filter(x => x.recibe).map(x => x.p))];
    if (!ps.length) return null;
    const segs = e.persona ? 'Siempre con ' + ps[0].nombre : gruposDeForm(buscar(d, 'formularios', e.formulario)).map(id => nombreGrupo(d, id)).join(' · ');
    return (
        <span className="evt-caras" role="img" aria-label={'Reciben: ' + ps.map(p => p.nombre).join(', ')} data-tip={ps.map(p => p.nombre).join(', ') + '|' + segs}>
            {ps.slice(0, CARAS).map(p => <Avatar key={p.id} p={p} clase="avatar--sm" />)}
            {ps.length > CARAS && <span className="evt-mas num">+{ps.length - CARAS}</span>}
            {ps.length === 1 && <b className="trunc">{ps[0].nombre}</b>}
        </span>
    );
}

// enFunnel: la lista ya está agrupada por funnel, que es el título del grupo; acá va la sesión.
export default function TarjetaEvento({ d, e, enFunnel = false }) {
    const { lectura } = usePermisos();
    const f = buscar(d, 'funnels', e.funnel), fo = buscar(d, 'formularios', e.formulario);
    const tit = f && !enFunnel ? f.nombre : e.nombre;
    const color = f ? colorVar(f.color) : 'var(--idle)';
    const accion = (label, icono, onClick, corto = label) => (
        <IconButton label={label + ' ' + e.nombre} icon={<Icono n={icono} s={15} />} size="sm" data-nav="" data-tip={corto} onClick={onClick} />
    );
    return (
        <Card as="article" className={'evt' + (e.archivado ? ' evt--archivado' : '')} data-id={e.id} style={{ '--c': color }} aura={[color, 'var(--brand-primary)', color, 'var(--brand-navy)']} soft>
            <div className="evt-cab">
                <button type="button" className="evt-nom" data-nav="" aria-label={tit === e.nombre ? undefined : tit + ', ' + e.nombre} title={tit} onClick={() => abrirEvento(e.id)}>
                    {f && <i aria-hidden="true" />}<span className="trunc">{tit}</span>
                </button>
                {f && !enFunnel && !lectura && (
                    <IconButton className="evt-ed" label={'Editar funnel ' + f.nombre} icon={<Icono n="edit" s={13} />} size="sm" data-tip="Editar funnel" onClick={() => ui.set({ funnel: { id: f.id } })} />
                )}
                <EstadoEv est={estadoEvento(e, fo)} />
            </div>
            <div className="evt-datos">
                {tit !== e.nombre && <span className="evt-ses"><span className="trunc" title={e.nombre}>{e.nombre}</span></span>}
                {!f && <span>Sin funnel</span>}
                {fo && <span className="evt-form"><Icono n="form" s={13} /><span className="trunc">{fo.nombre}</span></span>}
                <span className="evt-min num"><Icono n="clock" s={13} />{e.duracion} min</span>
            </div>
            <button type="button" className="evt-link" data-nav="" aria-label={'Copiar link de ' + e.nombre} data-tip="Copiar link" onClick={() => copiarLink(d, e)}>
                <span className="trunc">{linkEvento(d, e)}</span><Icono n="copiar" s={13} />
            </button>
            <PasosPendientes d={d} e={e} sinEstado />
            {f && f.setting && <LinksSetters d={d} e={e} compacto />}
            <div className="evt-pie">
                <Caras d={d} e={e} />
                <div className="evt-acc">
                    {accion('Probar', 'play', () => probarEvento(d, e))}
                    {!lectura && (
                        <>
                            {accion('Probar segmento de', 'users', () => probarSegmento(e), 'Probar por segmento')}
                            {accion('Copiar enlace de prueba de', 'link', () => copiarTexto(urlPrueba(e.id), 'Enlace de prueba copiado'), 'Copiar enlace de prueba')}
                            {e.archivado ? accion('Restaurar', 'desarchivar', () => restaurar([e])) : accion('Archivar', 'archivar', () => archivar([e]))}
                        </>
                    )}
                    {accion('Abrir', lectura ? 'ojo' : 'edit', () => abrirEvento(e.id))}
                </div>
            </div>
        </Card>
    );
}
