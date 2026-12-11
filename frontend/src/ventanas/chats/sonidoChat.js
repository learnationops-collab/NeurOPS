// El tono del chat con la pantalla abierta (ADR-W491, ADR-321 de la Academia): la bandeja trae `suena`, el último mensaje
// que le suena a la persona según «Qué suena» de la Academia (0 si lo silenció). Si sube, un tono corto. El último oído
// queda en localStorage, así con dos pestañas suena una vez. El navegador solo deja sonar después de un toque en la página.
let audio = null;

const despertar = () => {
    try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        audio.resume();
    } catch (e) {
        console.error(`Audio del chat: ${e}`);
    }
};

if (typeof document !== 'undefined') {
    ['pointerdown', 'keydown'].forEach((e) => document.addEventListener(e, despertar, { capture: true }));
}

// Las notas las elige cada persona en Qué suena del Ágora (ADR-W528, ADR-372 de la Academia): una para cuando la
// etiquetan y otra para lo demás. Cada nota: [Hz, arranque s, duración s, onda].
const CLASICO = [[880, 0, 0.22, 'sine'], [1318.5, 0.11, 0.22, 'sine']]; // si la Academia no manda `tono`

const tono = (notas = CLASICO) => {
    if (!audio || audio.state !== 'running' || !Array.isArray(notas)) return;
    const t = audio.currentTime;
    notas.forEach(([f, d, dur, onda]) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = onda || 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + dur);
        o.connect(g).connect(audio.destination);
        o.start(t + d);
        o.stop(t + d + dur + 0.03);
    });
};

export function sonarSiHayNuevo(suena, notas) {
    const id = Number(suena) || 0;
    const oido = Number(localStorage.getItem('chat-suena') || 0);
    if (id > oido) {
        localStorage.setItem('chat-suena', String(id));
        if (oido) tono(notas);
    }
}
