import { conector } from '../datos/api';

// Drive desde Producción, por el conector de Learnation Marketing (`drive_puente.py`, cuenta `drive_marketing`).

/** El id de una carpeta o un archivo a partir de su link de Drive (o el id suelto). */
export function idDeDrive(url) {
    const t = String(url || '').trim();
    const m = t.match(/\/folders\/([\w-]{10,})/) || t.match(/\/d\/([\w-]{10,})/) || t.match(/[?&]id=([\w-]{10,})/);
    if (m) return m[1];
    return /^[\w-]{20,}$/.test(t) ? t : null;
}
export const linkDeArchivo = (f) => f.viewUrl || `https://drive.google.com/file/d/${f.id}/view`;
const CARPETA = 'application/vnd.google-apps.folder';
const esVideo = (f) => /^video\//.test(f.mimeType || '') || /\.(mp4|mov|m4v|webm|avi|mkv)$/i.test(f.title || '');

async function hijos(id) {
    const out = [];
    let token = null;
    do {
         
        const r = await conector('Google Drive', 'search_files', { query: `parentId = '${id}'`, pageSize: 200, ...(token ? { pageToken: token } : {}) });
        out.push(...(r.files || []));
        token = r.nextPageToken;
    } while (token);
    return out;
}

/** Los videos de una carpeta y de sus subcarpetas (hasta 3 niveles, sin «Publicador»). */
export async function videosDeCarpeta(url, nivel = 0) {
    const id = idDeDrive(url);
    if (!id) throw new Error('Ese link no es de una carpeta de Drive.');
    const todos = await hijos(id);
    const videos = todos.filter(esVideo);
    if (nivel < 2) {
        const subs = todos.filter((f) => f.mimeType === CARPETA && !/publicador/i.test(f.title || ''));
        for (const s of subs) videos.push(...(await videosDeCarpeta(s.id, nivel + 1)));  
    }
    return videos;
}

/** Qué video va con cada combinación: por «H01» y «C01»/«R01» en el nombre; si no, por orden. */
export function repartir(videos, combos) {
    const libres = [...videos].sort((a, b) => String(a.title).localeCompare(String(b.title), 'es', { numeric: true }));
    const out = {};
    const num = (t, re) => { const m = String(t || '').toUpperCase().match(re); return m ? Number(m[1]) : null; };
    combos.forEach((k) => {
        const i = libres.findIndex((f) => num(f.title, /\bH0*(\d+)/) === k.h && (num(f.title, /\b[CR]0*(\d+)/) ?? 1) === k.r);
        if (i >= 0) out[k.clave] = libres.splice(i, 1)[0];
    });
    combos.forEach((k) => { if (!out[k.clave] && libres.length) out[k.clave] = libres.shift(); });
    return out;
}
