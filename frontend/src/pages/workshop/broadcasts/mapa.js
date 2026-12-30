// Las medidas y el dibujo del mapa de un flujo (ADR-W688): dónde va cada tarjeta, sus salidas y las líneas. Son las cuentas
// de la maqueta. Todo en px del lienzo; la tarjeta con la que empieza el flujo va en 0,0 y ocupa 210 × 96.
import { NO, SIG, cuelga, raiz, respuestas } from './arbol';
import { renglones } from './renglones';
import { contesta, esPlantilla } from './revisar';

export const ANCHO = 290;
export const ANCHO_RE = 270;
const HUECO = 124;
export const ENTRA = 31;   // a qué altura entra la línea a una tarjeta
export const SALE_INI = [210, 46];

const COMPACTO = 7;        // renglones que se ven sin «Textos completos»
const LADOS = 52;          // lo que el globo le saca al ancho de la tarjeta, con un margen
const visibles = (texto, ancho, completo) => { const n = renglones(texto, ancho - LADOS); return completo ? n : Math.min(COMPACTO, n); };

/** El alto de un mensaje y a qué altura sale cada línea. `edita`: mientras se escribe ahí, cuánto ocupan sus herramientas. */
export function medir(p, texto, completo, edita) {
    const r = edita == null ? visibles(texto, ANCHO, completo) : Math.max(3, visibles(texto, ANCHO, true));
    const pide = respuestas(p).length > 0;
    let y = 62;
    if (esPlantilla(p)) y += 46;
    if (p.img) y += 106;
    const globo = esPlantilla(p) && !texto ? 0 : r * 18 + 20;
    if (globo) y += globo + 10;
    if (edita != null) y += edita + 10;
    const de = {};
    p.bt.forEach((b) => { de[b.id] = y + 19; y += 44; });
    let no = 0;
    if (pide) { no = y + 15; y += 30; }
    return { alto: y + 38, de, no, sig: y + 15, renglones: r, globo, pide, edita: edita != null };
}

export function medirRespuesta(re, completo) {
    const r = visibles(re.tx, ANCHO_RE, completo);
    let y = 54 + r * 18 + 20 + 10 + (re.lk ? 44 : 0) + (re.bt?.length || 0) * 44;
    if (re.pon || re.sac) y += 32;
    return { alto: y + 38, sig: y + 15, renglones: r };
}

const punta = (x, y, abajo) => (abajo ? `M${x - 6} ${y - 9}L${x} ${y}L${x + 6} ${y - 9}` : `M${x - 9} ${y - 6}L${x} ${y}L${x - 9} ${y + 6}`);
/** Una línea con su flecha, de costado o hacia abajo. */
export function linea(a, b, abajo) {
    const d = Math.max(46, Math.abs(abajo ? b[1] - a[1] : b[0] - a[0]) / 2);
    const curva = abajo ? `M${a}C${a[0]} ${a[1] + d} ${b[0]} ${b[1] - d} ${b}` : `M${a}C${a[0] + d} ${a[1]} ${b[0] - d} ${b[1]} ${b}`;
    return curva + punta(b[0], b[1], abajo);
}

/** Ubica todo el flujo. `textoDe(p)`: lo que dice cada uno. `movido`: {id, xy} mientras se arrastra una tarjeta. `completo`: con
 *  el texto entero. `edita`: {id, alto} de la que se está escribiendo. */
export function dibujar(pasos, textoDe, movido, { completo, edita } = {}) {
    const [mensajes, respuestasDe, uniones, vivas, apagadas] = [[], [], [], [], []];
    const [cajas, puertos] = [{}, { ini: SALE_INI }];
    const lugar = (id, xy) => (movido?.id === id ? movido.xy : xy);
    const unir = (a, b, abajo, apagada) => (apagada ? apagadas : vivas).push(linea(a, b, abajo));
    /** La línea a un mensaje, con el botón del medio: suma uno ahí o cambia el tiempo. */
    const unirMensaje = (a, hijo, sal, abajo) => {
        const c = cajas[hijo.id];
        const b = abajo ? [c[0] + ANCHO / 2, c[1]] : [c[0], c[1] + ENTRA];
        unir(a, b, abajo, !hijo.on);
        uniones.push({ id: hijo.id, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, sal });
    };
    const poner = (p, x0, y0) => {
        const [x, y] = lugar(p.id, p.xy) || [x0, y0];
        const texto = textoDe(p);
        const m = medir(p, texto, completo, edita?.id === p.id ? edita.alto : null);
        const der = x + ANCHO + HUECO;
        cajas[p.id] = [x, y, ANCHO, m.alto];
        mensajes.push({ p, x, y, texto, ...m });
        let [cur, fin] = [y, y + m.alto];
        const avanzar = (hasta) => { cur = hasta + 46; fin = Math.max(fin, hasta); };
        respuestas(p).forEach((b) => {
            const hijo = cuelga(pasos, p.id, b.id);
            const a = [x + ANCHO, y + m.de[b.id]];
            const re = contesta(b);
            const sal = { p: p.id, b: b.id };
            puertos[`${p.id}|${b.id}`] = a;
            if (re) {
                const id = `${p.id}~${b.id}`;
                const mr = medirRespuesta(re, completo);
                const [rx, ry] = lugar(id, re.xy) || [der, cur];
                const sale = [rx + ANCHO_RE, ry + mr.sig];
                cajas[id] = [rx, ry, ANCHO_RE, mr.alto];
                puertos[`${p.id}|${b.id}`] = sale;
                unir(a, [rx, ry + ENTRA], false, !p.on);
                respuestasDe.push({ id, p, b, re, x: rx, y: ry, ...mr });
                let hasta = re.xy ? cur : ry + mr.alto;
                if (hijo) { hasta = Math.max(hasta, poner(hijo, rx + ANCHO_RE + HUECO, ry)); unirMensaje(sale, hijo, sal); }
                avanzar(hasta);
            } else if (hijo) { const hasta = poner(hijo, der, cur); unirMensaje(a, hijo, sal); avanzar(hasta); }
        });
        if (m.pide) {
            const a = [x + ANCHO, y + m.no];
            const hijo = cuelga(pasos, p.id, NO);
            puertos[`${p.id}|${NO}`] = a;
            if (hijo) { const hasta = poner(hijo, der, cur); unirMensaje(a, hijo, { p: p.id, b: NO }); avanzar(hasta); }
        }
        const sigue = cuelga(pasos, p.id, SIG);
        const a = m.pide ? [x + ANCHO / 2, y + m.alto] : [x + ANCHO, y + m.sig];
        puertos[`${p.id}|${SIG}`] = a;
        if (sigue && m.pide) { fin = poner(sigue, x, fin + 92); unirMensaje(a, sigue, { p: p.id, b: SIG }, true); }
        else if (sigue) { fin = Math.max(fin, poner(sigue, der, y)); unirMensaje(a, sigue, { p: p.id, b: SIG }); }
        return p.xy ? y0 : fin;
    };
    const primero = raiz(pasos);
    if (primero) { poner(primero, SALE_INI[0] + HUECO, 0); unirMensaje(SALE_INI, primero, null); }
    return { mensajes, respuestas: respuestasDe, uniones, vivas: vivas.join(''), apagadas: apagadas.join(''), cajas, puertos };
}

/** Hasta dónde llega el dibujo: [arriba, derecha, abajo]. */
export function bordes(cajas) {
    const c = Object.values(cajas);
    return [Math.min(0, ...c.map((q) => q[1])), Math.max(210, ...c.map((q) => q[0] + q[2])), Math.max(150, ...c.map((q) => q[1] + q[3]))];
}
