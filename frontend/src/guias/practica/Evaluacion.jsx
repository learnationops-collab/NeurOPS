// La evaluación (ADR-W660): los mismos pedidos con otros leads y sin nada tapado. La barra va arriba, chica, para no
// cubrir el chat; al terminar, qué quedó bien y qué faltó.
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button, IconButton } from '../../components/standard';

export function BarraEvaluacion({ escenario, S, atado, onPista, onTermine, onCerrar }) {
    const [ayuda, setAyuda] = useState(null);
    const pedir = () => {
        const p = escenario.pista(S);
        setAyuda(p || 'Está todo resuelto: tocá Terminé.');
        if (p) onPista();
    };
    return (
        <div className="gp-barra" role="region" aria-label="Práctica: hacelo solo">
            <div className="gp-barra-fila">
                <span><b>{escenario.consigna}</b><small>Práctica: nada de esto se manda ni se guarda</small></span>
                <Button size="sm" variant="ghost" onClick={pedir}>Ver una pista</Button>
                <Button size="sm" variant="primary" onClick={onTermine}>Terminé</Button>
                {!atado && <IconButton size="xs" icon={<X size={14} />} label="Salir de la práctica" onClick={onCerrar} />}
            </div>
            {ayuda && <p className="gp-pista" role="status">{ayuda}</p>}
        </div>
    );
}

// `guardado`: guardando · ok · error (el resultado no llegó al servidor).
export function Resultado({ resultado, intentos, impacto, guardado, prueba, onGuardar, onRepetir, onSeguirDespues, onCerrar }) {
    const mal = resultado.filter((r) => !r.ok);
    const bien = resultado.length - mal.length;
    return (
        <>
            <h3 className="guia-titulo">{mal.length ? `${bien} de ${resultado.length} quedaron bien` : 'Aprobada'}</h3>
            <ul className="gp-veredicto">
                {resultado.map((r) => (
                    <li key={r.id} className={r.ok ? 'ok' : 'mal'}>
                        <span aria-hidden="true">{r.ok ? <Check size={14} /> : <X size={14} />}</span>
                        <div><b>{r.nombre} · {r.ok ? 'Bien' : 'Falta'}</b><p>{r.texto}</p></div>
                    </li>
                ))}
            </ul>
            <p className="gp-voz">{mal.length ? `Repetís solo ${mal.length === 1 ? 'el que falta' : 'los que faltan'}.`
                : prueba ? 'Fue una prueba: no se guardó nada.'
                    : impacto ? 'Durante 14 días, Work cuenta si lo usás en tu trabajo. No tenés que hacer nada más.'
                        : 'La podés volver a practicar desde Toolbox › Guías.'}</p>
            {guardado === 'error' && <p className="gp-error" role="alert">No se pudo guardar el resultado.</p>}
            <div className="gp-pie">
                {((mal.length > 0 && intentos >= 2) || guardado === 'error') && <Button onClick={onSeguirDespues}>Seguir después</Button>}
                {guardado === 'error' && <Button onClick={onGuardar}>Guardar de nuevo</Button>}
                {mal.length ? <Button variant="primary" onClick={onRepetir}>Repetir</Button>
                    : <Button variant="primary" disabled={guardado !== 'ok'} onClick={onCerrar}>{guardado === 'guardando' ? 'Guardando…' : 'Listo'}</Button>}
            </div>
        </>
    );
}
