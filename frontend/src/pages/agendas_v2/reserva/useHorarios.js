// Los horarios que ve el lead. El proveedor local los calcula al instante; el de la API los trae del servidor,
// y se piden apenas responde la última pregunta: cuando llega al calendario ya suelen estar.

import { useEffect, useMemo, useRef, useState } from 'react';
import { conOpciones } from '../core/catalogos';
import { opcionDescalifica } from '../core/formulario';
import { cortePorReglas } from './pasos';

const MSG_LIMITE = 'Demasiados intentos, probá en un minuto.';
const MSG_HORARIOS = 'No pudimos traer los horarios. Revisá tu conexión y probá de nuevo.';
const SIN_REMOTO = { clave: '', base: '', asig: null, error: '' };

// Eligió la opción de la última pregunta y nada lo corta: lo próximo es el calendario.
function porLlegar(s, ctx) {
    const { preguntas } = ctx, q = preguntas[s.idx];
    if (!q || s.idx !== preguntas.length - 1 || !conOpciones(q.tipo) || !s.resp[q.id] || s.fin || s.listo || s.reco || s.buscando) return false;
    const corte = cortePorReglas(ctx, s.resp);
    return !opcionDescalifica(q, s.resp) && !corte.url && !corte.no;
}

/** → {asig (null: todavía no hay), buscando, error} */
export function useHorarios({ proveedor, ctx, s, enCal, prueba, ctxAsig }) {
    const sinc = proveedor.sinc !== false;
    // Las reservas bloquean horarios; cambiar de zona o un «ocupado» (recalc) vuelve a calcular.
    const asigSinc = useMemo(() => {
        if (!enCal || !sinc) return null;
        return proveedor.horarios({ ctx: ctxAsig(s), evento: ctx.evento, resp: s.resp, tz: s.tz, prueba, mas: !!s.mas });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enCal, sinc, proveedor, ctx, s.resp, s.tz, s.recalc, prueba, s.mas]);

    // Cada pedido tiene una clave; uno viejo se cancela. La zona no va: los horarios son instantes, cambiarla no
    // los cambia. `base` son sus respuestas: con las mismas, mientras llega uno nuevo se ven los anteriores.
    const base = !sinc && (enCal || porLlegar(s, ctx)) ? JSON.stringify([ctx.eventoId, s.resp, s.usaPrevias === true]) : '';
    const clave = base ? JSON.stringify([base, s.recalc, !!s.mas]) : '';
    const [remoto, setRemoto] = useState(SIN_REMOTO);
    const sRef = useRef(s);
    useEffect(() => { sRef.current = s; });
    useEffect(() => {
        if (!clave) return undefined;
        const ctl = new AbortController(), { resp, tz, pais, usaPrevias, mas } = sRef.current;
        proveedor.horarios({ evento: ctx.evento, resp, tz, pais, guardadas: usaPrevias === true, mas: !!mas, signal: ctl.signal }).then((asig) => {
            if (!ctl.signal.aborted) setRemoto({ clave, base, asig, error: '' });
        }, (e) => {
            if (ctl.signal.aborted || (e && e.code === 'cancelado')) return;
            setRemoto(r => ({ clave, base, asig: r.base === base ? r.asig : null, error: e && e.code === 'limite' ? MSG_LIMITE : MSG_HORARIOS }));
        });
        return () => ctl.abort();
    }, [clave, base, proveedor, ctx.evento]);

    if (sinc) return { asig: asigSinc, buscando: false, error: '' };
    return { asig: base && remoto.base === base ? remoto.asig : null, buscando: enCal && remoto.clave !== clave, error: enCal && remoto.clave === clave ? remoto.error : '' };
}
