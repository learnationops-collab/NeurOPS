// Sección «Reporte» (cierre del día) de closer, setter y triage: Hoy (paso a paso, ADR-W431) + Historial. Todo se guarda al escribir;
// «Enviar reporte» lo manda ya (ADR-W423) y, si no, el día se cierra solo a las 10:00 del día siguiente.
// Plan y contrato: docs/plan_reporte_unico.md. Mockup: docs/mockups/cierre-del-dia/seccion.html.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { useAuth } from '../../contexts/AuthContext';
import { Skeleton, SkeletonPanel } from '../../components/standard';
import useReporteDia from './useReporteDia';
import Cabecera from './Cabecera';
import Hoy from './Hoy';
import Historial from './Historial';
import DetalleNumero from './DetalleNumero';
import { DetalleCtx } from './Exp';
import { manoVacio } from './Pendientes';
import { okVictoria } from './Victoria';
import { okManana } from './Manana';
import './reporte.css';
import './reporte-hoy.css';

// Estado y lo que falta del día con lo que hay en pantalla (sin esperar al eco del servidor).
const SIN_FALTA = { pendientes: 0, victoria: false, manana: false };
function estadoLocal(dia, resueltas) {
    if (!dia) return { estado: null, falta: SIN_FALTA };
    if (dia.no_laborable) return { estado: 'no_laborable', falta: SIN_FALTA };
    const p = dia.pendientes || {};
    const falta = {
        pendientes: (p.agendas || []).filter((a) => !resueltas[a.id]).length + (p.mano || []).filter(manoVacio).length,
        victoria: !okVictoria(dia.victoria), manana: !okManana(dia.manana),
    };
    // Enviado con el botón, ya no está «en curso» aunque no haya llegado la hora del cierre.
    const abierto = !dia.enviado_en && (dia.cierra_en ? new Date(dia.cierra_en) > new Date() : dia.estado === 'en_curso');
    const algo = falta.pendientes > 0 || falta.victoria || falta.manana;
    return { estado: abierto ? 'en_curso' : algo ? 'incompleto' : 'completo', falta };
}

const Esqueleto = () => (
    <Skeleton label="Cargando el reporte…" className="rp-col">
        {[0, 1].map((i) => <SkeletonPanel key={i} className="rp-card ui-panel" rows={i ? 5 : 1} rowHeight={i ? 40 : 44} step={i} />)}
    </Skeleton>
);

// `onVerEn(tabla, fecha)`: el host abre Mi cartera de ese día (o los seguimientos) para corroborar un número.
export default function ReporteSeccion({ userId, onDia, tabInicial = 'hoy', onVerEn }) {
    const { user } = useAuth();
    // Solo se manda user_id cuando se mira el reporte de otra persona (admin).
    const otro = userId && userId !== user?.id ? userId : undefined;
    const [tab, setTab] = useState(tabInicial);
    const raiz = useRef(null);
    const [detalle, setDetalle] = useState(null);
    const [corrigiendo, setCorrigiendo] = useState(null);
    const { dia, cargando, error, editar, cargarResultado, resueltas, verDia, enviarReporte, mandando } = useReporteDia({ userId: otro, onDia });
    const { estado, falta } = estadoLocal(dia, resueltas);

    // La tira usa el estado en vivo del día que se está viendo.
    const diaCab = dia && { ...dia, semana: (dia.semana || []).map((d) => (d.fecha === dia.fecha && estado ? { ...d, estado } : d)) };

    const irADia = useCallback((f) => {
        verDia(f);
        setTab('hoy');
        setCorrigiendo(null);
        raiz.current?.scrollIntoView({ block: 'start' });
    }, [verDia]);

    // El espacio del closer ofrece su barra de arriba (`#ws-barra`): ahí va la cabecera, más chica (ADR-W573).
    const [arriba, setArriba] = useState(null);
    useEffect(() => { setArriba(document.getElementById('ws-barra')); }, []);
    const cabecera = (
        <Cabecera dia={diaCab} estado={estado} tab={tab} onTab={setTab} onDia={irADia}
            onNoLaborable={() => editar({ no_laborable: true }, true)} />
    );
    return (
        <DetalleCtx.Provider value={setDetalle}>
            <div ref={raiz} className="dc-shell dc-shell--embebido rp">
                {arriba ? createPortal(<div className="dc-shell dc-shell--embebido rp rp-arriba">{cabecera}</div>, arriba) : cabecera}
                {tab === 'hoy' && (
                    !dia ? (error ? <p className="rp-sub">{error}</p> : <Esqueleto />) : (
                        <div key={dia.fecha} className={clsx('rp-col', cargando && 'rp-cargando')}>
                            <Hoy dia={dia} resueltas={resueltas} editar={editar} cargarResultado={cargarResultado}
                                corrigiendo={corrigiendo} onCorregir={setCorrigiendo}
                                falta={falta} onEnviar={enviarReporte} mandando={mandando} ajeno={!!otro} onVerEn={otro ? undefined : onVerEn} onDia={irADia} />
                        </div>
                    )
                )}
                {tab === 'hist' && <Historial userId={otro} hoy={dia?.hoy} onEditar={irADia} />}
                {detalle && (
                    <DetalleNumero dato={detalle} userId={otro} hoy={dia?.hoy} onClose={() => setDetalle(null)}
                        onCorregir={(tit) => { setTab('hoy'); setCorrigiendo(tit); }} />
                )}
            </div>
        </DetalleCtx.Provider>
    );
}
