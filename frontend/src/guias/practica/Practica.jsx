// Una guía con práctica (ADR-W660): la portada, las misiones con ayuda sobre la pantalla real con leads de ejemplo, la
// evaluación sin ayuda y su resultado. Lo que se practica y cómo se corrige lo pone el escenario (`guia.practica`).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { Button, IconButton, toast } from '../../components/standard';
import { useAuth } from '../../contexts/AuthContext';
import { cerrarChats } from '../../ventanas/chats/chats';
import { minimizarTodas } from '../../ventanas/ventanasStore';
import { useGuias } from '../GuiasContext';
import { plazoDe } from '../estados';
import { rutaPendiente, useCapaGuia } from '../reproduccion';
import { entrar, salir } from './adaptador';
import { escenarioDe } from './escenarios';
import PasoInteractivo from './PasoInteractivo';
import { BarraEvaluacion, Resultado } from './Evaluacion';
import './practica.css';

const segundosDesde = (t) => Math.round((Date.now() - t) / 1000);

export default function Practica({ guia, desde = 0, directo, prueba, obligatoria, onCerrar }) {
    const { registrar, evaluar } = useGuias();
    const { user } = useAuth() || {};
    const navigate = useNavigate();
    const location = useLocation();
    const escenario = escenarioDe(guia);
    const { pasos } = guia;
    const misiones = useMemo(() => [...new Set(pasos.map((p) => p.sec).filter(Boolean))], [pasos]);
    const hechas = useMemo(() => (prueba ? [] : guia.misiones || []), [guia, prueba]);
    // Sigue en la primera misión sin hacer; si están todas, la repasa desde el principio.
    const inicial = desde > 0 || directo ? desde : Math.max(0, pasos.findIndex((p) => p.sec && !hechas.includes(p.sec)));
    const [etapa, setEtapa] = useState('portada'); // portada · ayuda · puente · solo · resultado
    const [i, setI] = useState(inicial);
    const [resultado, setResultado] = useState([]);
    const [intentos, setIntentos] = useState(0);
    const [guardado, setGuardado] = useState('ok');
    const [atado, setAtado] = useState(Boolean(obligatoria));
    const raiz = useRef(null);
    const S = useRef(null);
    const reloj = useRef(0); // cuándo empezó la misión o la evaluación
    useCapaGuia(raiz);
    useEffect(() => () => salir(), []);

    const anotar = useCallback((evento) => (prueba ? Promise.resolve(true) : registrar(guia, evento)), [prueba, registrar, guia]);
    const abrirPantalla = () => {
        const ruta = rutaPendiente(pasos, 0, location);
        if (ruta) navigate(ruta);
    };
    const arrancar = (estado) => {
        // Una ventana o Ágora abiertos taparían la pantalla que se practica.
        cerrarChats();
        minimizarTodas();
        S.current = estado;
        reloj.current = Date.now();
        entrar(escenario, estado);
    };

    const empezar = () => {
        const estado = escenario.crear('ayuda', user?.id);
        // Retomar: lo de las misiones anteriores queda hecho en los leads de ejemplo.
        pasos.slice(0, inicial).forEach((p) => escenario.esperas.find((e) => e.value === p.espera)?.hacer?.(estado));
        arrancar(estado);
        setI(inicial);
        setEtapa('ayuda');
    };
    const alHacerPaso = () => {
        const paso = pasos[i], sigue = pasos[i + 1];
        if (paso.sec && sigue?.sec !== paso.sec) {
            anotar({ tipo: 'mision', mision: paso.sec, paso: i + 1, segundos: segundosDesde(reloj.current) });
            reloj.current = Date.now();
        }
        if (sigue) setI(i + 1);
        else setEtapa('puente');
    };
    const hacerloSolo = (yaSabe) => {
        if (yaSabe) anotar({ tipo: 'ya_se', paso: etapa === 'ayuda' ? i + 1 : 0 });
        arrancar(escenario.crear('solo', user?.id));
        abrirPantalla();
        setEtapa('solo');
    };
    const guardar = async (r, segundos) => {
        if (prueba) return;
        setGuardado('guardando');
        const ok = await evaluar(guia, r.filter((x) => !x.ok).map((x) => x.tema), segundos);
        setGuardado(ok ? 'ok' : 'error');
        if (ok && r.every((x) => x.ok)) setAtado(false);
    };
    const terminar = () => {
        const r = escenario.evaluar(S.current);
        setResultado(r);
        setIntentos((n) => n + 1);
        setEtapa('resultado');
        guardar(r, segundosDesde(reloj.current));
    };
    const repetir = () => {
        escenario.repetir(S.current, resultado.filter((r) => !r.ok).map((r) => r.id));
        arrancar(S.current);
        abrirPantalla();
        setEtapa('solo');
    };
    // La salida de emergencia: que un error de la guía no deje a nadie sin Work. Se guarda antes de cerrar.
    const seguirDespues = async () => {
        if (await anotar({ tipo: 'seguir_despues', paso: etapa === 'ayuda' ? i + 1 : 0 })) onCerrar();
        else { toast('No se pudo guardar, pero podés seguir con tu trabajo', 'error'); onCerrar({ recargar: false }); }
    };
    const cerrar = useCallback(() => { if (!atado) onCerrar(); }, [atado, onCerrar]);

    const centrada = etapa === 'portada' || etapa === 'puente' || etapa === 'resultado';
    useEffect(() => {
        const tecla = (e) => { if (centrada && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } };
        window.addEventListener('keydown', tecla, true);
        window.addEventListener('abrir-herramientas', cerrar);
        return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('abrir-herramientas', cerrar); };
    }, [centrada, cerrar]);
    // El foco del teclado va a la tarjeta del centro: detrás queda la pantalla, tapada.
    const centro = useRef(null);
    useEffect(() => { if (centrada) centro.current?.focus({ preventScroll: true }); }, [etapa, centrada]);

    return (
        <div ref={raiz} className="guia-capa gp-capa" data-guia-reproductor aria-label={`Guía: ${guia.titulo}`} role="region">
            {etapa === 'ayuda' && <div className="gp-franja" role="status">Práctica: nada de esto se manda ni se guarda</div>}
            {etapa === 'ayuda' && (
                <PasoInteractivo raiz={raiz} pasos={pasos} i={i} misiones={misiones} S={S.current} esperas={escenario.esperas} atado={atado}
                    onHecho={alHacerPaso} onYaSe={() => hacerloSolo(true)} onSeguirDespues={seguirDespues} onCerrar={cerrar} />
            )}
            {etapa === 'solo' && (
                <BarraEvaluacion escenario={escenario} S={S.current} atado={atado} onPista={() => anotar({ tipo: 'pista' })}
                    onTermine={terminar} onCerrar={cerrar} />
            )}
            {centrada && (
                <div className="gp-velo">
                    <div ref={centro} className="gp-centro" role="dialog" aria-modal="true" aria-label={guia.titulo} tabIndex={-1}>
                        {!atado && etapa !== 'resultado' && <IconButton className="gp-cerrar" size="sm" icon={<X size={15} />} label="Salir de la guía (Esc)" onClick={cerrar} />}
                        {etapa === 'portada' && (
                            <>
                                {(prueba || plazoDe(guia)) && <div className="guia-sec">{prueba ? 'Prueba desde el editor' : plazoDe(guia)}</div>}
                                <h2 className="gp-titulo">{guia.titulo}</h2>
                                {guia.descripcion && <p className="gp-voz">{guia.descripcion}</p>}
                                <ol className="gp-misiones">
                                    {misiones.map((m) => <li key={m} className={hechas.includes(m) ? 'ya' : undefined}><span aria-hidden="true">{hechas.includes(m) ? <Check size={12} /> : misiones.indexOf(m) + 1}</span>{m}</li>)}
                                </ol>
                                <p className="gp-nota">Practicás con leads de ejemplo: nada se manda ni se guarda. Si cortás, seguís en la misma misión.</p>
                                <div className="gp-pie">
                                    <Button onClick={() => hacerloSolo(true)}>Ya sé hacerlo</Button>
                                    <Button variant="primary" onClick={empezar}>{inicial > 0 ? 'Seguir' : 'Empezar'}</Button>
                                </div>
                            </>
                        )}
                        {etapa === 'puente' && (
                            <>
                                <h2 className="gp-titulo">Ya lo hiciste con ayuda</h2>
                                <p className="gp-voz">Ahora hacelo solo, con otros leads y sin indicaciones. {escenario.detalle} Cuando termines, tocá Terminé y Work revisa cómo quedó cada uno.</p>
                                <div className="gp-pie"><Button variant="primary" onClick={() => hacerloSolo(false)}>Hacerlo solo</Button></div>
                            </>
                        )}
                        {etapa === 'resultado' && (
                            <Resultado resultado={resultado} intentos={intentos} impacto={guia.impacto} guardado={guardado} prueba={prueba}
                                onGuardar={() => guardar(resultado)} onRepetir={repetir} onSeguirDespues={seguirDespues} onCerrar={() => onCerrar()} />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
