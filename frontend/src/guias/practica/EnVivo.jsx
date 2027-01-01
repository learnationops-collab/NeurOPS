// Una guía que se hace de verdad (ADR-W723): resalta dónde tocar, la persona lo hace en su cuenta y el paso avanza cuando
// quedó hecho. Sin leads de ejemplo ni evaluación aparte: al final se lee cómo quedó.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';
import { cerrarChats } from '../../ventanas/chats/chats';
import { useGuias } from '../GuiasContext';
import { plazoDe } from '../estados';
import { useCapaGuia } from '../reproduccion';
import { escenarioDe } from './escenarios';
import PasoInteractivo from './PasoInteractivo';
import { marcarRetomar, retoma } from './retomar';
import './practica.css';

export default function EnVivo({ guia, desde = 0, directo, prueba, obligatoria, onCerrar }) {
    const { registrar, evaluar } = useGuias();
    const escenario = escenarioDe(guia);
    const { pasos } = guia;
    const misiones = useMemo(() => [...new Set(pasos.map((p) => p.sec).filter(Boolean))], [pasos]);
    const [S] = useState(escenario.crear);
    const [etapa, setEtapa] = useState('portada'); // portada · pasos · resultado
    const [listo, setListo] = useState(false);
    const [i, setI] = useState(desde);
    const [resultado, setResultado] = useState([]);
    const [guardado, setGuardado] = useState('ok'); // guardando · ok · error
    const raiz = useRef(null);
    const centro = useRef(null);
    const elegido = prueba || directo || desde > 0;
    useCapaGuia(raiz);

    useEffect(() => {
        let vivo = true;
        const volvio = retoma(guia);
        const dejar = escenario.escuchar(S);
        escenario.leer(S).then(() => {
            if (!vivo) return;
            if (!elegido) setI(escenario.desdeDonde(S, pasos));
            setListo(true);
            if (volvio) setEtapa('pasos');
        });
        return () => { vivo = false; dejar(); marcarRetomar(null); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const anotar = useCallback((evento) => (prueba ? Promise.resolve(true) : registrar(guia, evento)), [prueba, registrar, guia]);
    const empezar = () => {
        cerrarChats();
        setEtapa('pasos');
    };
    // Si un paso lo lleva a Google, al volver sigue solo.
    useEffect(() => { if (etapa === 'pasos' && !prueba) marcarRetomar(guia); }, [etapa, prueba, guia]);

    const revisar = async () => {
        setGuardado('guardando');
        setEtapa('resultado');
        marcarRetomar(null);
        await escenario.leer(S);
        const r = escenario.evaluar(S);
        setResultado(r);
        const ok = prueba || await evaluar(guia, r.filter((x) => !x.ok).map((x) => x.nombre));
        setGuardado(ok ? 'ok' : 'error');
    };
    const alHacerPaso = () => {
        const paso = pasos[i], sigue = pasos[i + 1];
        if (paso.sec && sigue?.sec !== paso.sec) anotar({ tipo: 'mision', mision: paso.sec, paso: i + 1 });
        if (sigue) setI(i + 1);
        else revisar();
    };
    const completar = () => { setI(escenario.desdeDonde(S, pasos)); setEtapa('pasos'); };
    const seguirDespues = async () => {
        const ok = await anotar({ tipo: 'seguir_despues', paso: etapa === 'pasos' ? i + 1 : 0 });
        onCerrar({ recargar: ok });
    };
    const bien = resultado.length > 0 && resultado.every((r) => r.ok);
    const atado = Boolean(obligatoria) && !bien;
    const cerrar = useCallback(() => { if (!atado) onCerrar(); }, [atado, onCerrar]);

    const centrada = etapa !== 'pasos';
    useEffect(() => {
        const tecla = (e) => { if (centrada && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } };
        window.addEventListener('keydown', tecla, true);
        window.addEventListener('abrir-herramientas', cerrar);
        return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('abrir-herramientas', cerrar); };
    }, [centrada, cerrar]);
    useEffect(() => { if (centrada) centro.current?.focus({ preventScroll: true }); }, [centrada]);

    return (
        <div ref={raiz} className="guia-capa gp-capa" data-guia-reproductor aria-label={`Guía: ${guia.titulo}`} role="region">
            {etapa === 'pasos' && (
                <PasoInteractivo raiz={raiz} pasos={pasos} i={i} misiones={misiones} S={S} esperas={escenario.esperas} atado={atado} enVivo
                    onHecho={alHacerPaso} onSeguirDespues={seguirDespues} onCerrar={cerrar} />
            )}
            {centrada && (
                <div className="gp-velo">
                    <div ref={centro} className="gp-centro" role="dialog" aria-modal="true" aria-label={guia.titulo} tabIndex={-1}>
                        {!atado && <IconButton className="gp-cerrar" size="sm" icon={<X size={15} />} label="Salir de la guía (Esc)" onClick={cerrar} />}
                        {etapa === 'portada' && (
                            <>
                                {(prueba || plazoDe(guia)) && <div className="guia-sec">{prueba ? 'Prueba desde el editor' : plazoDe(guia)}</div>}
                                <h2 className="gp-titulo">{guia.titulo}</h2>
                                {guia.descripcion && <p className="gp-voz">{guia.descripcion}</p>}
                                <ol className="gp-misiones">{misiones.map((m, k) => <li key={m}><span aria-hidden="true">{k + 1}</span>{m}</li>)}</ol>
                                <p className="gp-nota">Lo hacés en tu cuenta: lo que conectes queda conectado. Si cortás, seguís por lo que falte.</p>
                                <div className="gp-pie">
                                    {atado && <Button onClick={seguirDespues}>Seguir después</Button>}
                                    <Button variant="primary" disabled={!listo} onClick={empezar}>{listo ? 'Empezar' : 'Revisando tu cuenta…'}</Button>
                                </div>
                            </>
                        )}
                        {etapa === 'resultado' && (
                            <>
                                <h2 className="gp-titulo" role="status">{!resultado.length ? 'Revisando tu cuenta…' : bien ? 'Listo: ya podés recibir agendas' : 'Todavía falta algo'}</h2>
                                <ul className="gp-veredicto">
                                    {resultado.map((r) => (
                                        <li key={r.id} className={r.ok ? 'ok' : 'mal'}>
                                            <span aria-hidden="true">{r.ok ? <Check size={14} /> : <X size={14} />}</span>
                                            <div><b>{r.nombre}</b><p>{r.texto}</p></div>
                                        </li>
                                    ))}
                                </ul>
                                {guardado === 'error' && <p className="gp-error" role="alert">No se pudo guardar que la terminaste.</p>}
                                <div className="gp-pie">
                                    {((!bien && resultado.length > 0) || guardado === 'error') && <Button onClick={seguirDespues}>Seguir después</Button>}
                                    {guardado === 'error' ? <Button variant="primary" onClick={revisar}>Guardar de nuevo</Button>
                                        : bien || !resultado.length ? <Button variant="primary" disabled={guardado !== 'ok'} onClick={() => onCerrar()}>Listo</Button>
                                            : <Button variant="primary" disabled={guardado !== 'ok'} onClick={completar}>Completar lo que falta</Button>}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
