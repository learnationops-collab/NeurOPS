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

const tono = () => {
    if (!audio || audio.state !== 'running') return;
    const t = audio.currentTime;
    [[880, 0], [1318.5, 0.11]].forEach(([f, d]) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d);
        g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22);
        o.connect(g).connect(audio.destination);
        o.start(t + d);
        o.stop(t + d + 0.25);
    });
};

export function sonarSiHayNuevo(suena) {
    const id = Number(suena) || 0;
    const oido = Number(localStorage.getItem('chat-suena') || 0);
    if (id > oido) {
        localStorage.setItem('chat-suena', String(id));
        if (oido) tono();
    }
}
