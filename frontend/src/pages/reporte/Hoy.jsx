// La vista de un día, paso a paso (ADR-W431): Números → Victoria → Mañana → Enviar. Un paso por pantalla,
// con el reloj de cuánto tarda. Nada bloquea el envío (ADR-W423): lo que falta se ve en la barra de avance.
// Un día ya enviado se ve como hecho (ADR-W433); «Revisar» abre los pasos.
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, Play, Send } from 'lucide-react';
import clsx from 'clsx';
import { Button, IconButton } from '../../components/standard';
import Pendientes from './Pendientes';
import Victoria from './Victoria';
import Manana from './Manana';
import Numeros from './Numeros';
import NumerosCloser from './NumerosCloser';
import { Reloj, borrarTiempo, claveTiempo, iniciarTiempo, leerTiempo, tiempoParaEnviar } from './cronometro';
import { sinMovimiento } from './animar';
import { plano } from './formato';

const PASOS = [['numeros', 'Números'], ['victoria', 'Victoria'], ['manana', 'Mañana']];

const hora = (iso) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
};

const diaSiguiente = (f) => {
    const d = new Date(`${f}T12:00:00`);
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// El día ya enviado: hecho, con la hora y lo que tardó. Recién enviado, felicita.
function Hecho({ dia, recien, onRevisar, onDia }) {
    const sig = dia.fecha < dia.hoy ? diaSiguiente(dia.fecha) : null;
    return (
        <section className={clsx('rp-hecho ui-panel', recien && 'recien')} role="status">
            <span className="rp-hecho__ico">
                <Check size={30} strokeWidth={3} aria-hidden="true" />
                {recien && Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i }} aria-hidden="true" />)}
            </span>
            <h2>{recien ? '¡Felicitaciones!' : 'Reporte enviado'}</h2>
            <p>
                {recien && <span>Reporte enviado</span>}
                <span>{hora(dia.enviado_en)}</span>
                {dia.tiempo?.segundos > 0 && <span data-tip="Tiempo del reporte">{plano(dia.tiempo.segundos, 'seg')}</span>}
            </p>
            <div className="rp-hecho__acc">
                <Button icon={<Eye size={15} aria-hidden="true" />} onClick={onRevisar}>Revisar</Button>
                {sig && onDia && (
                    <Button variant="primary" icon={<ArrowRight size={15} aria-hidden="true" />} onClick={() => onDia(sig)}>
                        {sig === dia.hoy ? 'Ir a hoy' : 'Día siguiente'}
                    </Button>
                )}
            </div>
        </section>
    );
}

const irAPendientes = () => {
    const c = document.getElementById('rp-c-pen');
    c?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
    c?.querySelector('input:placeholder-shown')?.focus({ preventScroll: true });
};

export default function Hoy({ dia, resueltas, editar, cargarResultado, corrigiendo, onCorregir, falta, onEnviar, mandando, ajeno, onVerEn, onDia }) {
    const pasado = dia.fecha !== dia.hoy;
    const enviado = !!dia.enviado_en;
    // El reloj corre en el reporte propio que todavía no se envió.
    const clave = !ajeno && !enviado && !dia.no_laborable ? claveTiempo(dia.fecha) : null;
    const [paso, setPaso] = useState(0);
    const [atras, setAtras] = useState(false);
    const [iniciado, setIniciado] = useState(() => !!clave && !!leerTiempo(clave));
    const [revisando, setRevisando] = useState(false);
    const [recien, setRecien] = useState(false);

    if (dia.no_laborable) {
        return (
            <section className="rp-card ui-panel">
                <div className="rp-listo">
                    <span className="ico"><Check size={24} strokeWidth={3} aria-hidden="true" /></span>
                    <b>{pasado ? 'Día no laborable' : 'Hoy no laborable'}</b>
                    <Button onClick={() => editar({ no_laborable: false }, true)}>Sí trabajé</Button>
                </div>
            </section>
        );
    }

    const empezar = () => { if (clave && !iniciado) { iniciarTiempo(clave); setIniciado(true); } };
    const ir = (n) => { empezar(); setAtras(n < paso); setPaso(n); };
    const enviar = async () => {
        const ok = await onEnviar(tiempoParaEnviar(clave));
        if (!ok) return;
        if (clave) borrarTiempo(clave);
        setRecien(true); setRevisando(false); setPaso(0);
    };

    if (enviado && !ajeno && !revisando) return <Hecho dia={dia} recien={recien} onRevisar={() => setRevisando(true)} onDia={onDia} />;

    const p = dia.pendientes || {};
    const esCloser = !!dia.numeros?.closer;
    const slots = (p.mano || []).find((m) => m.clave === 'slots');
    const hayPend = (p.agendas?.length || 0) + (p.avisos?.length || 0) + (esCloser ? 0 : p.mano?.length || 0) + Object.keys(resueltas).length > 0;
    const debe = [falta.pendientes > 0 && `${falta.pendientes} sin cargar`, falta.victoria && 'Falta', falta.manana && 'Falta'];
    const sinIniciar = !!clave && !iniciado;
    const ultimo = paso === PASOS.length - 1;

    let accion;
    if (sinIniciar) accion = <Button variant="primary" icon={<Play size={15} aria-hidden="true" />} onClick={empezar}>Iniciar reporte</Button>;
    else if (!ultimo) {
        accion = (
            <Button variant={enviado ? 'secondary' : 'primary'} onClick={() => ir(paso + 1)}
                icon={paso === 0 && !enviado ? <Check size={15} aria-hidden="true" /> : <ArrowRight size={15} aria-hidden="true" />}>
                {paso === 0 && !enviado ? 'Están bien' : 'Siguiente'}
            </Button>
        );
    } else {
        accion = (
            <Button variant={enviado ? 'secondary' : 'primary'} onClick={enviar} disabled={mandando} icon={<Send size={15} aria-hidden="true" />}>
                {mandando ? 'Enviando…' : enviado ? 'Volver a enviar' : 'Enviar reporte'}
            </Button>
        );
    }

    return (
        <div className="rp-recorrido">
            <div className={clsx('rp-flujo', enviado && 'enviado')}>
                {paso > 0 && <IconButton size="sm" icon={<ArrowLeft size={16} aria-hidden="true" />} label="Volver" data-tip="Volver" onClick={() => ir(paso - 1)} />}
                <h2 key={paso} className="rp-flujo__tit">{PASOS[paso][1]}</h2>
                <nav className="rp-flujo__av" aria-label="Pasos del reporte">
                    {PASOS.map(([k, l], i) => (
                        <button key={k} type="button" aria-label={`${l}${debe[i] ? `: ${debe[i]}` : ''}`} aria-current={i === paso ? 'step' : undefined}
                            className={clsx(i === paso && 'aca', debe[i] ? 'debe' : 'ok')} data-tip={debe[i] ? `${l}|${debe[i]}` : l} onClick={() => ir(i)}><i /></button>
                    ))}
                </nav>
                <span className="rp-flujo__der">
                    {enviado && (
                        <span className="rp-flujo__ok" role="status">
                            <CheckCircle2 size={16} aria-hidden="true" />{hora(dia.enviado_en)}
                            {dia.tiempo?.segundos > 0 && <small data-tip="Tiempo del reporte">{plano(dia.tiempo.segundos, 'seg')}</small>}
                        </span>
                    )}
                    {clave && <Reloj clave={clave} paso={PASOS[paso][0]} corriendo={iniciado} />}
                    {accion}
                </span>
            </div>
            <div key={paso} className={clsx('rp-etapa', atras && 'atras')}>
                {paso === 0 && (
                    <>
                        {hayPend && <Pendientes pendientes={p} resueltas={resueltas} sinMano={esCloser} editar={editar} cargarResultado={cargarResultado} />}
                        {esCloser ? (
                            <NumerosCloser numeros={dia.numeros} fecha={dia.fecha} slots={slots?.valor}
                                onSlots={(v) => editar({ mano: { slots: v } })} onVer={onVerEn} />
                        ) : (
                            <Numeros numeros={dia.numeros} fecha={dia.fecha} corrigiendo={corrigiendo} onCorregir={onCorregir}
                                editar={editar} onIrPendientes={irAPendientes} />
                        )}
                    </>
                )}
                {paso === 1 && <Victoria victoria={dia.victoria} candidatos={dia.candidatos || []} pasado={pasado} editar={editar} />}
                {paso === 2 && <Manana manana={dia.manana} rol={dia.rol} editar={editar} />}
            </div>
        </div>
    );
}
