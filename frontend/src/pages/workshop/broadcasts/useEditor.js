// Editar un flujo (ADR-W688): cada cambio se ve al instante, se guarda solo y se puede deshacer. Acá está lo que se le hace
// a un mensaje (sumarlo, moverlo, colgarlo de otra salida); cómo queda el mapa lo decide `arbol.js`.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from '../../../components/standard';
import { useWk } from '../contexto';
import { useBc } from './contexto';
import { RESPUESTA } from './Contestar';
import { pausar, prender } from './encender';
import { NO, SIG, cuelga, meter, mudar, normalizar, nuevoId, raiz, rama, respuestas, sacar } from './arbol';
import { DIA, PARA_SUMAR, contesta, diasHasta, enOrden, esPlantilla, fechaDe, horaDe, momento, revisar, sinProgramar, textoDe } from './revisar';

const enlace = (t, url) => ({ id: '__link__', t, tipo: 'link', url, re: null, des: null });
const doc = ({ n, rep, lote, desc, pasos }) => ({ n, rep, lote, desc, pasos });
const deNoche = (ms) => { const h = Number(horaDe(ms).slice(0, 2)); return h < 8 || h >= 23; };
const clon = (x) => JSON.parse(JSON.stringify(x));
/** Los botones de una plantilla en un mensaje: contestan lo que tenga guardado la plantilla hasta que se cambie acá. */
export const botonesDe = (ficha) => (ficha?.bt || []).map((b) => ({ id: b.t, t: b.t, tipo: b.tipo, url: b.v || '', re: b.tipo === 'resp' ? { her: true } : null }));
const parametros = (ficha, antes = []) => Array.from({ length: ficha?.ej.length || 0 }, (_, i) => antes[i] || (i ? 'hora' : 'nombre'));

export function useEditor(id) {
    const { F, clase, fichas, conInvitacion } = useBc();
    const { historia, acciones } = useWk();
    const f = F.flujos?.find((x) => x.id === id) || null;
    const [cuentas, setCuentas] = useState({ estimados: {}, abiertos: {} });

    const deja = useCallback((d) => {
        if (!F.uno(id)) throw new Error('ya no está');
        F.editar(id, (x) => ({ ...x, ...doc(d) }), true);
    }, [F, id]);
    /** `cambio(copia)` la modifica; con `junta` (escribir, arrastrar) los seguidos son un solo «Deshacer». */
    const mod = useCallback((cambio, junta) => {
        const antes = F.uno(id);
        if (!antes) return;
        const copia = { ...antes, ...clon(doc(antes)) };
        cambio(copia);
        normalizar(copia.pasos);
        F.editar(id, (x) => ({ ...x, ...doc(copia) }));
        historia.anotar({ junta: junta && `${id}:${junta}`, deshacer: () => deja(antes), rehacer: () => deja(copia) });
    }, [F, deja, historia, id]);
    const enPaso = useCallback((pid, cambio, junta) => mod((c) => { const p = c.pasos.find((x) => x.id === pid); if (p) cambio(p, c); }, junta && `${pid}:${junta}`), [mod]);

    const { ficha } = fichas;
    const orden = useMemo(() => (f ? enOrden(f.pasos, clase) : []), [f, clase]);
    const errores = useMemo(() => (f ? revisar(f, clase, ficha, { conInvitacion: f.principal && conInvitacion, cuentas }) : []), [f, clase, ficha, conInvitacion, cuentas]);
    const sueltos = useMemo(() => new Set(f ? sinProgramar(f, clase).map((p) => p.id) : []), [f, clase]);
    const texto = useCallback((p) => textoDe(p, ficha(p.pl)), [ficha]);

    // A cuántos les llegaría cada mensaje: se vuelve a contar cuando cambia la gente o a quién va alguno.
    const cuenta = f && JSON.stringify([f.gente?.cargados, f.desc, f.pasos.map((p) => [p.id, p.a, p.av, p.exc])]);
    const { gente } = F;
    const contar = useCallback(() => gente(id).then((r) => setCuentas({ estimados: r.estimados, abiertos: r.abiertos || {} })).catch(() => {}), [gente, id]);
    useEffect(() => {
        if (!cuenta) return undefined;
        const reloj = setTimeout(contar, 1200);
        return () => clearTimeout(reloj);
    }, [cuenta, contar]);

    const hacer = useMemo(() => {
        const pasos = () => F.uno(id)?.pasos || [];
        const uno = (pid) => pasos().find((p) => p.id === pid);
        const cuando = (p) => momento(p, clase);
        /** Le pone el momento `ms` sin cambiar cómo se cuenta. */
        const aLas = (p, ms) => {
            if (p.modo === 'hora') Object.assign(p, { dias: diasHasta(fechaDe(ms), clase.fecha), hora: horaDe(ms) });
            else Object.assign(p, { modo: 'min', min: Math.max(-30 * DIA, Math.min(30 * DIA, Math.round((ms - clase.ini) / 6e4))) });
        };
        const quitado = (t) => toast(t, 'success', { label: 'Deshacer', onClick: historia.deshacer });
        /** Lo cuelga, con lo que lo sigue, de otra salida. */
        const colgar = (sal, pid) => {
            const [p, padre] = [uno(pid), uno(sal.p)];
            if (!p || !padre || pid === sal.p) return;
            if (rama(pasos(), pid).has(sal.p)) { toast(`No se puede: «${padre.n}» viene después de «${p.n}»`, 'error'); return; }
            const antes = cuando(p) <= cuando(padre) && !p.ya;
            mod((c) => { mudar(c.pasos, pid, sal); if (antes) aLas(c.pasos.find((x) => x.id === pid), cuando(padre) + 36e5); });
            toast(`«${p.n}» ahora sigue a «${padre.n}»${antes ? '. Lo pasé a 1 h después' : ''}`, 'success', { label: 'Deshacer', onClick: historia.deshacer });
        };
        return {
            colgar,
            /** Suma un mensaje en esa salida (`sal` {p, b}, o null: el primero). Devuelve su id. */
            agregar: (k, sal, { xy, plantilla } = {}) => {
                const [, nombre, tx] = PARA_SUMAR.find((x) => x[0] === k);
                const antes = sal && uno(sal.p);
                const despues = sal ? cuelga(pasos(), sal.p, sal.b) : raiz(pasos());
                // Entre los dos; si no hay otro, una hora después o el día antes de la clase a la misma hora.
                let ms = antes && despues ? (cuando(antes) + cuando(despues)) / 2 : antes ? cuando(antes) + 36e5 : despues ? cuando(despues) - 36e5 : clase.ini - 864e5;
                // Si el medio cae de madrugada, mejor una hora después del de antes.
                if (antes && despues && deNoche(ms) && !deNoche(cuando(antes) + 36e5) && cuando(antes) + 36e5 < cuando(despues)) ms = cuando(antes) + 36e5;
                let min = Math.round((ms - clase.ini) / 6e4);
                if (Math.abs(min) > 30) min = Math.round(min / 5) * 5;
                const fi = plantilla ? ficha(plantilla) : null;
                const p = {
                    id: nuevoId(), paso: null, k, n: nombre, on: true, pl: k === 'plantilla' ? plantilla || '' : null, par: parametros(fi), tx, img: '',
                    bt: fi ? botonesDe(fi) : k === 'link' ? [enlace('ENTRAR A LA CLASE', '{meet}')] : k === 'repe' ? [enlace('VER LA REPETICIÓN', '')] : [],
                    modo: 'min', min, dias: 0, hora: '10:00', de: null, a: 'todos', av: '', fijo: false, exc: [], xy: xy || null, st: 'borrador', cu: null, sigue: null, ya: false, salio: null, env: {},
                };
                mod((c) => meter(c.pasos, p, sal));
                return p.id;
            },
            quitar: (pid) => {
                const p = uno(pid);
                mod((c) => { c.pasos = sacar(c.pasos, pid); });
                quitado(`«${p.n}» quitado`);
            },
            /** Lo corre `m` minutos, a él solo o con todos los que lo siguen. */
            correr: (pid, m, todos) => m && mod((c) => {
                const van = todos ? rama(c.pasos, pid) : new Set([pid]);
                c.pasos.forEach((p) => { if (van.has(p.id) && !p.ya) aLas(p, cuando(p) + m * 6e4); });
            }, `${pid}:hora`),
            duplicar: (pid) => {
                const p = uno(pid);
                const n = { ...clon(p), id: nuevoId(), paso: null, n: `${p.n} (copia)`, xy: null, st: 'borrador', ya: false, salio: null, env: {} };
                n.bt = n.bt.map((b) => (esPlantilla(p) || b.tipo !== 'resp' ? b : { ...b, id: nuevoId('b') }));
                aLas(n, cuando(p) + 5 * 6e4);
                mod((c) => meter(c.pasos, n, { p: pid, b: SIG }));
                return n.id;
            },
            /** Otra plantilla para ese mensaje: lo que contestaba cada botón pasa al que quedó en su lugar. */
            cambiarPlantilla: (pid, nombre) => enPaso(pid, (p, c) => {
                const [fi, viejos] = [ficha(nombre), respuestas(p)];
                const nuevos = botonesDe(fi);
                respuestas({ bt: nuevos }).forEach((b, i) => {
                    if (!viejos[i]) return;
                    if (viejos[i].re && !viejos[i].re.her) b.re = viejos[i].re;
                    c.pasos.forEach((q) => { if (q.de?.p === pid && q.de.b === viejos[i].id) q.de = { p: pid, b: b.id }; });
                });
                Object.assign(p, { k: 'plantilla', pl: nombre, par: parametros(fi, esPlantilla(p) ? p.par : []), tx: '', img: '', bt: nuevos });
            }),
            /** De plantilla a mensaje libre: queda el texto que tenía, para editarlo. */
            aMensaje: (pid) => enPaso(pid, (p, c) => {
                const [tx, viejos] = [texto(p), respuestas(p).slice(0, 3)];
                const bt = viejos.map((b) => ({ id: nuevoId('b'), t: b.t.slice(0, 20), tipo: 'resp', url: '', re: contesta(b) && { ...b.re, her: false } }));
                viejos.forEach((b, i) => c.pasos.forEach((q) => { if (q.de?.p === pid && q.de.b === b.id) q.de = { p: pid, b: bt[i].id }; }));
                Object.assign(p, { k: 'otro', pl: null, par: [], tx, bt });
            }),
            // --- Sus botones ---
            boton: (pid, bid, cambio, junta) => enPaso(pid, (p) => { const b = p.bt.find((x) => x.id === bid); if (b) cambio(b, p); }, junta && `${bid}:${junta}`),
            sumarBoton: (pid, tipo) => {
                const b = tipo === 'link' ? enlace('', '{meet}') : { id: nuevoId('b'), t: '', tipo, url: '', re: null };
                enPaso(pid, (p) => { p.bt = tipo === 'link' ? [...p.bt, b] : [...respuestas(p), b, ...p.bt.filter((x) => x.tipo !== 'resp')]; });
                return b.id;
            },
            quitarBoton: (pid, bid) => { enPaso(pid, (p) => { p.bt = p.bt.filter((b) => b.id !== bid); }); quitado('Botón quitado'); },
            /** De contestar a abrir un link, o al revés. Devuelve el id con que queda. */
            tipoBoton: (pid, bid, tipo) => {
                const nuevo = tipo === 'link' ? enlace('', '{meet}') : { id: nuevoId('b'), tipo, url: '', re: null };
                enPaso(pid, (p) => { p.bt = p.bt.map((b) => (b.id === bid ? { ...nuevo, t: b.t } : b)); });
                return nuevo.id;
            },
            /** Le pone una respuesta para escribir, si no tenía. */
            contestar: (pid, bid) => { if (!contesta(uno(pid)?.bt.find((b) => b.id === bid) || {})) enPaso(pid, (p) => { p.bt.find((b) => b.id === bid).re = { ...RESPUESTA }; }); },
            alSetter: (pid, bid, aviso) => { enPaso(pid, (p) => { p.bt.find((b) => b.id === bid).re = null; }); quitado(aviso); },
            /** A quién le llega: lo cuelga de la salida que corresponde. Por etiqueta no depende de ninguna. */
            aQuien: (pid, a, av = '') => {
                const [todos, p] = [pasos(), uno(pid)];
                if (p.a === a && p.av === av && (!p.fijo || a === 'etiqueta')) return;
                if (a === 'etiqueta') { enPaso(pid, (q) => Object.assign(q, { fijo: true, a, av }), 'etiqueta'); return; }
                if (a === 'todos' && !p.de) { enPaso(pid, (q) => { q.fijo = false; }); return; }
                const mios = rama(todos, pid);
                const antes = enOrden(todos, clase).filter((q) => !mios.has(q.id) && cuando(q) <= cuando(p));
                let ultimo = antes.filter((q) => q.a === a && q.av === av).pop();
                if (ultimo) {
                    for (let x = cuelga(todos, ultimo.id, SIG); x && !mios.has(x.id) && cuando(x) <= cuando(p); x = cuelga(todos, ultimo.id, SIG)) ultimo = x;
                    colgar({ p: ultimo.id, b: SIG }, pid);
                    return;
                }
                const con = a !== 'todos' && antes.filter((q) => respuestas(q).some((b) => a === 'no' || b.t === av)).pop();
                if (con) colgar({ p: con.id, b: a === 'no' ? NO : respuestas(con).find((b) => b.t === av).id }, pid);
                else toast(a === 'todos' ? 'Antes tiene que haber un mensaje para todos' : 'Antes tiene que haber una plantilla con botones', 'error');
            },
            prenderTipo: (k, si) => mod((c) => c.pasos.forEach((p) => { if (p.k === k && !p.ya) p.on = si; })),
            ordenar: () => {
                mod((c) => c.pasos.forEach((p) => { p.xy = null; p.bt.forEach((b) => { if (b.re) b.re.xy = null; }); }));
                toast('Mapa ordenado', 'success');
            },
            /** Suma otra plantilla para quienes no tocaron la única que hay. */
            rescate: () => { const p = enOrden(pasos(), clase).find((x) => x.on && esPlantilla(x) && respuestas(x).length); return p && { p: p.id, b: NO }; },
        };
    }, [F, clase, enPaso, ficha, historia, id, mod, texto]);

    const encender = useMemo(() => ({ prender: () => prender(F, acciones, id), pausar: () => pausar(F, acciones, id) }), [F, acciones, id]);
    return { f, id, orden, errores, sueltos, texto, ...cuentas, contar, mod, enPaso, ...encender, ...hacer };
}
