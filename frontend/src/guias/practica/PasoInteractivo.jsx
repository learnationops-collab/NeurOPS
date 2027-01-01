// Un paso con ayuda (ADR-W660): resalta dónde, deja tocar solo eso y avanza cuando la acción está hecha.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Volume2, VolumeX, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';
import { mostrar } from '../../utils/mostrar';
import { buscarObjetivo } from '../foco';
import { rutaPendiente, usePosicion } from '../reproduccion';
import useVoz from '../useVoz';
import { alCambiar } from './adaptador';
import useGuarda from './useGuarda';

const CADA = 250;
const ABRIR_A = 1500; // sin encontrar el elemento, se toca `abrir`
const REABRIR = 3000;
const ACOMODAR = 1500; // recién aparecido, la pantalla todavía se acomoda: se lo sigue trayendo a la vista
const PERDIDO_A = 7000; // recién ahí se ofrece salir

export default function PasoInteractivo({ raiz, pasos, i, misiones, S, esperas, atado, enVivo = false, onHecho, onYaSe, onSeguirDespues, onCerrar }) {
    const paso = pasos[i];
    const navigate = useNavigate();
    const location = useLocation();
    const tarjeta = useRef(null);
    const nodo = useRef(null);
    const [objetivo, setObjetivo] = useState(null);
    const [perdido, setPerdido] = useState(false);
    const [conVoz, setConVoz] = useState(() => localStorage.getItem('guias_voz') !== '0');
    const { hablar, callar } = useVoz();
    const espera = esperas.find((e) => e.value === paso.espera);
    const narrado = !paso.espera;
    const conBoton = narrado || paso.espera === 'sigue'; // revisa algo a su ritmo y toca Siguiente
    const pos = usePosicion(objetivo, tarjeta, true, `${i}-${perdido}`);

    // Avanza una sola vez por paso, aunque avisen el clic, el pedido y el reloj a la vez.
    const hecho = useRef(false);
    const alHacerlo = useRef(onHecho);
    alHacerlo.current = onHecho;
    const reloj = useRef(null);
    useEffect(() => () => clearTimeout(reloj.current), []);
    const avanzar = useCallback(() => {
        if (hecho.current) return;
        hecho.current = true;
        reloj.current = setTimeout(() => alHacerlo.current(), 150); // que la pantalla termine de hacer lo suyo
    }, []);

    // La tarjeta es la misma en todos los pasos (se desliza de uno a otro): lo de cada paso se limpia acá, primero.
    useEffect(() => {
        hecho.current = false;
        nodo.current = null;
        setPerdido(false);
        const ruta = rutaPendiente(pasos, i, location);
        if (ruta) navigate(ruta);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [i]);

    const buscar = useCallback(() => {
        if (!paso.objetivo) return null;
        const n = nodo.current;
        // Mientras se ve el mismo, no se cambia por otro con igual texto.
        if (!n?.isConnected || !n.getBoundingClientRect().width) nodo.current = buscarObjetivo(paso.objetivo);
        return nodo.current;
    }, [paso]);

    useEffect(() => {
        const revisar = () => { if (espera?.ok(S)) avanzar(); };
        const deja = alCambiar(revisar);
        let falta = Date.now(), abrio = 0, aparecio = 0;
        const mirar = () => {
            revisar();
            const antes = nodo.current;
            const el = buscar();
            setObjetivo(el);
            if (el || !paso.objetivo) {
                falta = Date.now();
                setPerdido(false);
                if (el && el !== antes) aparecio = Date.now();
                if (el && Date.now() - aparecio < ACOMODAR) mostrar(el);
                return;
            }
            const lleva = Date.now() - falta;
            if (paso.abrir && lleva > ABRIR_A && Date.now() - abrio > REABRIR) { abrio = Date.now(); buscarObjetivo(paso.abrir)?.click(); }
            if (lleva > PERDIDO_A) setPerdido(true);
        };
        mirar();
        const id = setInterval(mirar, CADA);
        return () => { clearInterval(id); deja(); };
    }, [paso, espera, S, buscar, avanzar]);

    useGuarda({
        activa: true, libre: enVivo, raiz, actual: buscar,
        onToca: () => { if (paso.espera === 'toca') avanzar(); },
        onFuera: () => {
            const t = tarjeta.current;
            t?.classList.remove('gp-no'); void t?.offsetWidth; t?.classList.add('gp-no');
        },
    });

    // Un paso que solo cuenta algo avanza al terminar la voz, como en una guía narrada; los demás esperan la acción.
    useEffect(() => {
        if (!conVoz && !narrado) { callar(); return; }
        hablar(paso.voz, { conVoz, onFin: () => { if (narrado) avanzar(); } });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [paso, conVoz]);
    const cambiarVoz = () => setConVoz((c) => { localStorage.setItem('guias_voz', c ? '0' : '1'); return !c; });

    const m = Math.max(0, misiones.indexOf(paso.sec));
    return (
        <>
            {pos?.foco ? <div className="guia-foco gp-foco" style={pos.foco} aria-hidden="true" /> : <div className="guia-oscuro gp-oscuro" aria-hidden="true" />}
            <div ref={tarjeta} className="guia-tarjeta guia-tarjeta--visible guia-tarjeta--movil gp-tarjeta" style={pos?.tarjeta}
                role="dialog" aria-label={`Misión ${m + 1}: ${paso.titulo}`}>
                <div className="gp-cab">
                    <span className="gp-tramos" aria-hidden="true">{misiones.map((x, k) => <i key={x} className={k < m ? 'ya' : k === m ? 'on' : undefined} />)}</span>
                    <IconButton size="xs" icon={conVoz ? <Volume2 size={14} /> : <VolumeX size={14} />} label={conVoz ? 'Leer sin voz' : 'Leer con voz'} onClick={cambiarVoz} />
                    {!atado && <IconButton size="xs" icon={<X size={14} />} label={enVivo ? 'Salir de la guía' : 'Salir de la práctica'} onClick={onCerrar} />}
                </div>
                <div className="guia-sec">{enVivo ? 'Parte' : 'Misión'} {m + 1} de {misiones.length} · {paso.sec}</div>
                <div aria-live="polite">
                    <h3 className="guia-titulo">{paso.titulo}</h3>
                    <p className="gp-voz">{paso.voz}</p>
                </div>
                {perdido ? <p className="gp-espera" role="status">No encuentro ese botón en tu pantalla.</p>
                    : !conBoton && <p className="gp-espera"><span className="gp-punto" aria-hidden="true" />Esperando que lo hagas</p>}
                <div className="gp-pie">
                    {perdido ? <Button size="sm" onClick={onSeguirDespues}>Seguir después</Button>
                        : onYaSe && <Button size="sm" variant="ghost" onClick={onYaSe}>Ya sé hacerlo</Button>}
                    {conBoton && <Button size="sm" variant="primary" onClick={avanzar}>Siguiente</Button>}
                </div>
            </div>
        </>
    );
}
