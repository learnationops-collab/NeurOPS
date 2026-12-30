// El ensayo de «En vivo» (ADR-W688): la última clase, de nuevo y a un minuto por segundo, para practicar cuándo tocar «Marcar
// pitch». Pasa solo en esta pantalla: no se guarda nada ni cambia los números de nadie.
import { useCallback, useEffect, useMemo, useState } from 'react';

const DESDE_MIN = 50;
const HASTA_MIN = 112;
const AGENDAN = 6;

const estaba = (p, m) => p.tramos.some(([a, b]) => a <= m && (b == null || m < b));

/** Una clase inventada, para cuando todavía no hay ninguna registrada. */
function inventada(fecha, inicio) {
    const gente = Array.from({ length: 34 }, (_, i) => {
        const a = -8 + ((i * 7) % 26);
        return { clave: `e${i}`, nombre: `Persona ${i + 1}`, cuenta: true, veces: i % 5 ? 1 : 2, tramos: [[a, i % 4 ? 105 : 40 + ((i * 11) % 50)]], agenda: null, sugerida: null, persona: null };
    });
    return { taller: { id: 0, fecha, inicio_at: inicio }, gente, curva: [], hasta: 110, exacta: true };
}

function hastaMinuto(base, m, pitch, turnos) {
    const { taller } = base;
    const cuando = (min) => new Date(Date.parse(taller.inicio_at) + min * 60000).toISOString();
    const libres = (turnos || []).flatMap((d) => d.horarios.filter((_, i) => i % 3 === 0).slice(0, 3));
    const agendas = [];
    const enPitch = pitch.inicio ? base.gente.filter((p) => estaba(p, pitch.inicio.minuto)).slice(0, AGENDAN) : [];
    enPitch.forEach((p, i) => {
        const min = pitch.inicio.minuto + 4 + i * 4;
        if (min <= m && libres[i]) agendas.push({ id: `e${i}`, clave: p.clave, nombre: p.nombre, closer: null, agendo_at: cuando(min), llamada_at: libres[i] });
    });
    const gente = base.gente.filter((p) => p.tramos[0][0] <= m).map((p) => ({
        ...p, agenda: agendas.find((a) => a.clave === p.clave) || null, tramos: p.tramos.filter(([a]) => a <= m).map(([a, b]) => [a, b != null && b <= m ? b : null]),
    }));
    const curva = Array.from({ length: m + 16 }, (_, i) => [i - 15, gente.filter((p) => estaba(p, i - 15)).length]);
    return {
        taller, gente, agendas, curva, pitch, minuto: m, hasta: m, abierta: true, exacta: true, sin_meet: false,
        anterior: base.curva.length ? {
            fecha: taller.fecha, curva: base.curva, pico: Math.max(base.pico || 0, ...base.curva.map(([, n]) => n)), agendas: base.agendas.length,
            pitch: base.pitch?.inicio || null, pitch_fin: base.pitch?.fin || null,
        } : null,
    };
}

export function useEnsayo({ base, taller, turnos }) {
    const [e, setE] = useState(null);   // {m, pitch}
    const corre = !!e;
    useEffect(() => {
        if (!corre) return undefined;
        const reloj = setInterval(() => setE((x) => (x && x.m < HASTA_MIN ? { ...x, m: x.m + 1 } : x)), 1000);
        return () => clearInterval(reloj);
    }, [corre]);
    const de = useMemo(() => (base?.gente?.length ? base : inventada(taller.date, taller.inicio_at || `${taller.date}T16:30:00Z`)), [base, taller.date, taller.inicio_at]);
    const datos = useMemo(() => {
        if (!e) return null;
        const n = (m) => ({ minuto: m, n: de.gente.filter((p) => estaba(p, m)).length });
        return hastaMinuto(de, e.m, { inicio: e.ini == null ? null : n(e.ini), fin: e.fin == null ? null : n(e.fin) }, turnos);
    }, [e, de, turnos]);
    const marcar = useCallback((momento) => {
        setE((x) => (momento === 'inicio' ? { ...x, ini: x.m, fin: null } : { ...x, fin: x.m }));
        return Promise.resolve();
    }, []);
    return { datos, marcar, empezar: () => setE({ m: DESDE_MIN, ini: null, fin: null }), salir: () => setE(null) };
}
