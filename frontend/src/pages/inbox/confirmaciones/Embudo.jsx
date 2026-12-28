// Confirmar › Embudo (ADR-W689): las llamadas de un día, o de todos, en columnas por etapa (arrastrando se cambia), en tabla
// o en calendario, con las vistas propias de ADR-W201. Tocar una abre su chat.
import { useEffect, useState } from 'react';
import { EmptyState, Segmented, Skeleton, SkeletonBlock } from '../../../components/standard';
import useNow from '../../../hooks/useNow';
import useAltoLibre from '../conversaciones/useAltoLibre';
import BarraVistas from '../../closer/confirmar/BarraVistas';
import { ETAPAS_CONFIRMACION, etapaDeConfirmacion } from '../../closer/confirmar/etapas';
import { agrupacionesDe } from '../../closer/confirmar/PopoverVista';
import { agrupar } from '../../closer/confirmar/propiedades';
import { useTelefono } from '../../closer/confirmar/useTelefono';
import VistaCalendario, { periodoDe } from '../../closer/confirmar/VistaCalendario';
import VistaLista from '../../closer/confirmar/VistaLista';
import Tarjeta from './Tarjeta';

const DIAS = [['todas', 'Todas'], ['hoy', 'Hoy'], ['manana', 'Mañana'], ['despues', 'Después'], ['pasaron', 'Ya pasaron']];
const VACIO = { por_contactar: 'Ninguna sin tocar.', contactado: 'Nadie esperando confirmar.', confirmado: 'Todavía no hay confirmadas.' };
const ALTO_MINIMO = 420;

// Dónde quedó el scroll de cada columna: abrir un chat desmonta el Embudo y al volver se sigue desde ahí.
const scrollDe = new Map();

function Columnas({ grupos, porEtapa, conDias, fechas, props, ahora, seleccionada, onAbrir, onMover, onEliminado }) {
    const [arrastra, setArrastra] = useState(null); // la llamada que se está arrastrando
    const [sobre, setSobre] = useState(null);
    const soltar = (destino) => {
        const a = arrastra;
        setArrastra(null);
        setSobre(null);
        if (a) onMover(a, destino);
    };
    const tarjeta = (a) => (
        <Tarjeta key={a.id} a={a} props={props} ahora={ahora} conEtapa={!porEtapa} elegida={seleccionada === a.id} onAbrir={onAbrir} onEliminado={onEliminado}
            arrastrando={arrastra?.id === a.id} onArrastrar={porEtapa ? setArrastra : null} onSoltar={() => { setArrastra(null); setSobre(null); }} />
    );
    return (
        <div className={`cfe-cols${porEtapa ? ' cfe-cols--etapas' : ''}`}>
            {grupos.map((g) => {
                const recibe = porEtapa && arrastra && etapaDeConfirmacion(arrastra) !== g.clave;
                return (
                    <section key={g.clave} className={`cfe-col${recibe && sobre === g.clave ? ' cfe-col--sobre' : ''}`} style={{ '--c': g.color || 'var(--brand-secondary)' }}
                        aria-label={g.titulo}
                        onDragOver={recibe ? (e) => { e.preventDefault(); if (sobre !== g.clave) setSobre(g.clave); } : undefined}
                        onDragLeave={recibe ? (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSobre(null); } : undefined}
                        onDrop={recibe ? (e) => { e.preventDefault(); soltar(g.clave); } : undefined}>
                        <header className="cfe-col-cab"><b>{g.titulo}</b><span>{g.items.length}</span></header>
                        <div className="cfe-col-lista" ref={(el) => { if (el && !el.dataset.listo) { el.dataset.listo = '1'; el.scrollTop = scrollDe.get(g.clave) || 0; } }}
                            onScroll={(e) => scrollDe.set(g.clave, e.currentTarget.scrollTop)}>
                            {!g.items.length && <p className="cfe-vacia">{VACIO[g.clave] || 'Sin llamadas.'}</p>}
                            {conDias
                                ? agrupar(g.items, 'dia', fechas).map((d) => (
                                    <div key={d.clave} className="cfe-dia"><h3>{d.titulo}</h3>{d.items.map(tarjeta)}</div>
                                ))
                                : g.items.map(tarjeta)}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

export default function Embudo({
    cargando, error, porDia, dia, onDia, hoy, manana, vistas, vista, onElegirVista, onCambioVista, onCrear, onBorrar, puedeCrear,
    opciones, nombreCloser, userId, seleccionada, onAbrir, onMover, onEliminado,
}) {
    const ahora = useNow(30000);
    const [cuerpo, alto] = useAltoLibre(ALTO_MINIMO);
    const [offset, setOffset] = useState(0);
    const esCalendario = vista.tipo === 'semana';
    const lista = porDia[dia];

    const agrupacion = agrupacionesDe(vista, true).some((a) => a.valor === vista.agrupar) ? vista.agrupar : 'etapa';
    const fechas = { hoy, manana, ahora, nombreCloser };
    const grupos = agrupar(lista, agrupacion, fechas);

    // En el teléfono el calendario guarda sus propios días (3 de entrada): la semana de la compu no entra.
    const telefono = useTelefono();
    const campoDias = telefono ? 'diasTel' : 'dias';
    const dias = vista[campoDias] || (telefono ? 3 : 7);
    const periodo = periodoDe(hoy, offset, dias);

    // En el calendario: las teclas 1 a 9 eligen cuántos días ver; ← y → se mueven; T vuelve a hoy. No con el foco en un
    // campo ni con una ventana abierta.
    useEffect(() => {
        if (!esCalendario) return undefined;
        const tecla = (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
            if (e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], .ui-modal')) return;
            if (document.querySelector('[aria-modal="true"]')) return;
            if (/^[1-9]$/.test(e.key)) { e.preventDefault(); setOffset(0); onCambioVista(vista.id, { [campoDias]: Number(e.key) }); return; }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setOffset((o) => o + (e.key === 'ArrowLeft' ? -1 : 1)); return; }
            if (e.key === 't' || e.key === 'T') setOffset(0);
        };
        window.addEventListener('keydown', tecla);
        return () => window.removeEventListener('keydown', tecla);
    }, [esCalendario, vista.id, onCambioVista, campoDias]);

    return (
        <div className="vc cfe cfe-tokens">
            <BarraVistas vistas={vistas} vista={vista} onElegir={(id) => { onElegirVista(id); setOffset(0); }} onCambio={onCambioVista}
                onCrear={onCrear} onBorrar={onBorrar} puedeCrear={puedeCrear} menu={opciones}
                inicio={!esCalendario && (
                    <Segmented size="sm" label="Días" value={dia} onChange={onDia} options={DIAS.map(([value, label]) => ({
                        value, label, count: porDia[value].length, props: { 'data-alerta': (value === 'pasaron' && porDia.pasaron.length > 0) || undefined },
                    }))} />
                )}
                calendario={{
                    rotulo: periodo.rotulo, desplazado: offset !== 0, dias, alto: vista.alto || 104,
                    mover: (d) => setOffset((o) => (d === 0 ? 0 : o + d)),
                    cambiar: ({ dias: d, ...resto }) => {
                        if (d) setOffset(0);
                        onCambioVista(vista.id, d ? { ...resto, [campoDias]: d } : resto);
                    },
                }} />
            <div className={`cfe-cuerpo cfe-cuerpo--${vista.tipo}`} ref={cuerpo} style={alto ? { height: alto } : undefined}>
                {error && <EmptyState>{error}</EmptyState>}
                {!error && cargando && (
                    <Skeleton label="Cargando las llamadas…" className="cfe-cols cfe-cols--etapas">
                        {ETAPAS_CONFIRMACION.map((e, i) => <SkeletonBlock key={e.clave} height="100%" radius={16} step={i} />)}
                    </Skeleton>
                )}
                {!error && !cargando && vista.tipo === 'tablero' && (
                    <Columnas grupos={grupos} porEtapa={agrupacion === 'etapa'} conDias={agrupacion !== 'dia' && !['hoy', 'manana'].includes(dia)} fechas={fechas}
                        props={vista.props} ahora={ahora} seleccionada={seleccionada} onAbrir={onAbrir} onMover={onMover} onEliminado={onEliminado} />
                )}
                {!error && !cargando && vista.tipo === 'lista' && (
                    <VistaLista vista={{ ...vista, agrupar: agrupacion }} grupos={grupos} catalogo={opciones.catalogo} ahora={ahora} nombreCloser={nombreCloser}
                        seleccionada={seleccionada} onAbrir={onAbrir} onMover={(id, destino) => onMover(lista.find((l) => l.id === id), destino)} primario />
                )}
                {!error && !cargando && esCalendario && (
                    <VistaCalendario vista={vista} agendas={[...porDia.todas, ...porDia.pasaron]} periodo={periodo} hoy={hoy} ahora={ahora} nombreCloser={nombreCloser}
                        catalogo={opciones.catalogo} userId={userId} esTriage seleccionada={seleccionada} onAbrir={onAbrir} />
                )}
            </div>
        </div>
    );
}
