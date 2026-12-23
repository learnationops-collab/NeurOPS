import { useEffect, useState } from 'react';
import { mensajeDe } from '../datos/api';
import { bloquesDe, palabras, tramosDe } from '../datos/modelo';
import { cero, derivar, leerMeta, num, sumar } from './lecturaMetricas';

// La retención de cada parte del guion: Meta da cuántos llegan al 25, 50, 75, 95 y 100 % del video; el guion dice, por
// palabras, en qué parte del video empieza cada pieza.
const P = (n) => `video_p${n}_watched_actions`;
const CAMPOS = ['id', 'impressions', 'video_play_actions', 'video_continuous_2_sec_watched_actions', ...[25, 50, 75, 95, 100].map(P), 'video_thruplay_watched_actions', 'video_avg_time_watched_actions'];
export const ctasDe = (a) => (a.ctaIds?.length ? a.ctaIds : a.ctaId ? [a.ctaId] : []);

function curvaDe(v) {
    const pl = num(v?.video_play_actions);
    if (!pl) return null;
    const p = (n) => Math.max(0, Math.min(1, num(v[P(n)]) / pl));
    // Meta no siempre manda los 2 segundos: sin el dato no hay gancho, que no es lo mismo que 0 %.
    const c2 = v.video_continuous_2_sec_watched_actions;
    return { pl, impr: num(v.impressions), c2: num(c2), base2: c2 == null ? 0 : num(v.impressions), thru: num(v.video_thruplay_watched_actions), avg: num(v.video_avg_time_watched_actions),
        pts: [[0, 1], [0.25, p(25)], [0.5, p(50)], [0.75, p(75)], [0.95, p(95)], [1, p(100)]] };
}
function enPunto({ pts }, f) {
    const i = pts.findIndex((b, j) => j > 0 && f <= b[0]);
    if (i < 1) return pts[pts.length - 1][1];
    const [a, b] = [pts[i - 1], pts[i]];
    return a[1] + (b[1] - a[1]) * ((f - a[0]) / (b[0] - a[0]));
}
/** Las piezas de un anuncio en el orden del video, con dónde empieza y termina cada una (0 a 1). */
function partesDe(c, a, piezas) {
    const de = (id) => piezas.find((p) => p.id === id);
    const bloques = bloquesDe(c); const ctas = ctasDe(a); const h = de(a.hookId); const l = [];
    if (h) l.push([`h:${h.id}`, palabras(h.texto)]);
    tramosDe(c).forEach((t) => {
        for (let i = t.desde; i <= t.hasta && i < bloques.length; i += 1) l.push([`b:${i}`, palabras(bloques[i])]);
        const x = de(ctas[t.i]); if (x) l.push([`c:${x.id}`, palabras(x.texto)]);
    });
    const total = l.reduce((n, [, w]) => n + w, 0);
    let van = 0;
    return total ? l.map(([k, w]) => { const ini = van / total; van += w; return { k, ini, fin: van / total }; }) : [];
}
function calcular(ads, c, piezas, por) {
    const partes = {}; const hooks = {}; const t = { pl: 0, impr: 0, c2: 0, base2: 0, thru: 0, visto: 0 };
    ads.forEach(({ ad }) => {
        const cv = curvaDe(por[String(ad.metaId)]);
        if (!cv) return;
        t.pl += cv.pl; t.impr += cv.impr; t.c2 += cv.c2; t.base2 += cv.base2; t.thru += cv.thru; t.visto += cv.avg * cv.pl;
        const h = (hooks[ad.hookId] ||= { c2: 0, impr: 0 }); h.c2 += cv.c2; h.impr += cv.base2;
        partesDe(c, ad, piezas).forEach((s) => { const q = (partes[s.k] ||= { ll: 0, pa: 0, pl: 0 }); q.ll += enPunto(cv, s.ini) * cv.pl; q.pa += enPunto(cv, s.fin) * cv.pl; q.pl += cv.pl; });
    });
    const razon = (a, b) => (b ? a / b : null);
    return { hay: t.pl > 0, gancho: razon(t.c2, t.base2), thru: razon(t.thru, t.impr), visto: razon(t.visto, t.pl),
        partes: Object.fromEntries(Object.entries(partes).map(([k, q]) => [k, { llega: q.ll / q.pl, sigue: q.pa / q.pl }])),
        hooks: Object.fromEntries(Object.entries(hooks).map(([k, h]) => [k, razon(h.c2, h.impr)])) };
}

const cache = new Map();
/** `{ cargando, error, hay, gancho, thru, visto, partes, hooks }` de los anuncios de un creativo en un período. */
export function useRetencion(cuenta, per, ads, c, piezas) {
    const ids = ads.map((x) => String(x.ad.metaId)).sort();
    const clave = `${per.max ? 'max' : ''}${per.desde}~${per.hasta}|${ids.join(',')}`;
    const [res, setRes] = useState({});
    useEffect(() => {
        let vivo = true;
        (cache.has(clave) ? Promise.resolve(cache.get(clave)) : leerMeta(cuenta, ids, per, CAMPOS)).then((por) => { cache.set(clave, por); if (vivo) setRes({ clave, por }); })
            .catch((e) => { if (vivo) setRes({ clave, error: mensajeDe(e, 'Meta no respondió') }); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clave]);
    if (res.clave !== clave) return { cargando: true };
    return res.error ? { error: res.error } : calcular(ads, c, piezas, res.por);
}
/** Cómo le fue a una pieza: la suma de los anuncios que la usan, o `null` si no salió en ninguno. */
export function rendimiento(ads, usa) {
    const l = ads.filter((x) => usa(x.ad));
    if (!l.length) return null;
    const r = cero(); l.forEach((x) => sumar(r, x.r));
    return derivar(r);
}
