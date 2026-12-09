import { useCallback, useEffect, useRef, useState } from 'react';

// La voz del navegador (speechSynthesis): lee un texto y avisa qué palabra va diciendo. Sin voz (silenciada o
// un navegador sin TTS) avanza al ritmo de lectura, igual que si hablara.
const tts = typeof window !== 'undefined' ? window.speechSynthesis : null;

function elegirVoz() {
    const es = (tts?.getVoices() || []).filter(v => /^es/i.test(v.lang));
    return es.find(v => /google/i.test(v.name) && /419|US|MX|AR/i.test(v.lang))
        || es.find(v => /google/i.test(v.name))
        || es.find(v => /(AR|419|MX|US)/.test(v.lang)) || es[0] || null;
}

// Dónde empieza cada palabra del texto, para pasar del charIndex de la voz al número de palabra.
export const palabrasDe = (texto) => {
    const salida = [];
    let c = 0;
    (texto || '').split(/(\s+)/).forEach(t => {
        if (t && !/\s/.test(t)) salida.push({ t, desde: c });
        c += t.length;
    });
    return salida;
};

export default function useVoz() {
    const [voz, setVoz] = useState(() => elegirVoz());
    const turno = useRef(0);
    const timers = useRef([]);

    useEffect(() => {
        if (!tts) return undefined;
        const alCambiar = () => setVoz(elegirVoz());
        tts.addEventListener?.('voiceschanged', alCambiar);
        return () => tts.removeEventListener?.('voiceschanged', alCambiar);
    }, []);

    const callar = useCallback(() => {
        turno.current += 1;
        timers.current.forEach(clearTimeout);
        timers.current = [];
        tts?.cancel();
    }, []);
    useEffect(() => callar, [callar]);

    /** Lee `texto`. onPalabra(n) con la palabra que dice; onFin() al terminar (no si se cortó). */
    const hablar = useCallback((texto, { velocidad = 1, conVoz = true, onPalabra, onFin }) => {
        callar();
        const mio = turno.current;
        const palabras = palabrasDe(texto);
        const fin = () => { if (mio === turno.current) onFin?.(); };
        if (!conVoz || !tts) {
            const ms = 60000 / (190 * velocidad);
            palabras.forEach((_, n) => timers.current.push(setTimeout(() => { if (mio === turno.current) onPalabra?.(n); }, n * ms)));
            timers.current.push(setTimeout(fin, palabras.length * ms + 300));
            return;
        }
        const u = new SpeechSynthesisUtterance(texto);
        u.lang = voz?.lang || 'es-419';
        if (voz) u.voice = voz;
        u.rate = velocidad;
        u.onboundary = (e) => {
            if (mio !== turno.current) return;
            let n = 0;
            while (n + 1 < palabras.length && palabras[n + 1].desde <= e.charIndex) n += 1;
            onPalabra?.(n);
        };
        u.onend = fin;
        u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') fin(); };
        tts.speak(u);
    }, [voz, callar]);

    return { hablar, callar, hayVoz: !!tts };
}
