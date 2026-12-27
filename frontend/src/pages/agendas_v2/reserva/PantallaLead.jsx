// Pantalla del lead: formulario de a una pregunta por vez, calendario y confirmación.
// Port de ctxNuevo … rvAtras, montarRv y los manejadores rv-* del prototipo.
//
// modo:
//   'prueba'   → a pantalla completa desde Thalamus (no se agenda nada; Salir/Escape cierra)
//   'embebida' → vista previa dentro del editor (no se agenda nada; Reiniciar en vez de Salir)
//   'publico'  → el link real: confirma con proveedor.reservar y registra a los que no califican
//
// proveedor (reserva/proveedores.js): de dónde salen los horarios y dónde se agenda. El local calcula
// todo al instante; el de la API trae los horarios del servidor (con "Buscando horarios…" mientras tanto).

import '../thalamus.css';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { paisDe } from '../core/catalogos';
import { buscar } from '../core/datos';
import { nombreLead, personalizar } from '../core/formulario';
import { COLECCIONES } from '../core/normalizar';
import { claveDia } from '../core/tiempo';
import { Humo, Icono } from '../ui/base';
import PasoCalendario from './PasoCalendario';
import PasoConocido, { PasoPrevias } from './PasoConocido';
import { PasoFin, PasoListo, Respuestas } from './PasoFinal';
import PasoPregunta, { opcionesVisibles } from './PasoPregunta';
import { armarCtx, atrasDe, conFoco, elegirPrevias, estadoInicial, ofrecePrevias, ordenDe, puedeVolver, seguirDe, usarGuardados } from './pasos';
import { borrarGuardado, guardar, leerGuardado } from './retomar';
import { useAtrasNavegador } from './useAtrasNavegador';
import { useHorarios } from './useHorarios';
import './reserva.css';

const HUMO_RV = ['var(--rv-humo-a)', 'var(--rv-humo-b)', 'var(--rv-humo-b)', 'var(--rv-humo-a)'];
const AUTO_AVANCE = 380;
const MSG_OCUPADO = 'Ese horario se acaba de ocupar. Elegí otro.';
const MSG_FALLO = 'No pudimos agendar la llamada. Revisá tu conexión y probá de nuevo.';
const MSG_LIMITE = 'Demasiados intentos, probá en un minuto.';
// Sin datos locales (proveedor de la API): colecciones vacías para que buscar() no falle.
const SIN_DATOS = Object.fromEntries(COLECCIONES.map(c => [c, []]));

// Tab no sale de la pantalla a pantalla completa.
function atrapar(e, cont) {
    const fs = Array.from(cont.querySelectorAll('button,input,textarea,select,a[href]')).filter(x => !x.disabled && x.offsetParent !== null);
    if (!fs.length) return;
    const a = fs[0], z = fs[fs.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
}

/**
 * fuente: {form, evento?, persona?, desde?, ejemplo?, resp?, fin?, finUrl?, etiqueta?}. En el link público, evento y form son la versión publicada.
 * etiqueta: lo que se está probando (va junto a «Prueba»).
 * proveedor: proveedorLocal(...) o proveedorApi() (reserva/proveedores.js).
 * origen: slug de ?o=; setter: id de la persona del origen (lo resuelve la página pública en modo local).
 * onReiniciar: en vez de volver a empezar acá, «Probar de nuevo» hace esto (la prueba por segmento vuelve a elegir).
 */
export default function PantallaLead({ fuente, proveedor, modo = 'prueba', prevModo = 'escritorio', origen = '', setter = null, onSalir, onReiniciar }) {
    const d = proveedor.d || SIN_DATOS;
    const prueba = modo !== 'publico';
    const ctx = useMemo(() => armarCtx(fuente.form, fuente.evento || null, fuente.persona || null, d),
        [fuente.form, fuente.evento, fuente.persona, d]);
    const [s, setS] = useState(() => ({ ...estadoInicial(ctx, fuente, modo !== 'embebida'), ...(prueba ? null : leerGuardado(ctx)) }));
    const [envio, setEnvio] = useState({ enviando: false, error: '', n: 0 });
    const uid = useId();
    const ids = { q: uid + 'q', lista: uid + 'lista', zsel: uid + 'zsel' };
    const rootRef = useRef(null), cuerpoRef = useRef(null), timerRef = useRef(null), vivoRef = useRef(true), descRef = useRef(false);
    const sRef = useRef(s), accRef = useRef(null), teclaRef = useRef(null);

    const { preguntas } = ctx;
    const n = preguntas.length;
    const reconocer = typeof proveedor.conocido === 'function' && !!ctx.evento;
    const idx = Math.min(s.idx, n);
    const nombre = nombreLead(s.resp, s.ejemplo);
    const enCal = idx >= n && !s.listo && !s.fin;

    const ctxAsig = (p) => ({ preguntas, resp: p.resp, dur: ctx.dur, margen: ctx.margen, eventoId: ctx.eventoId, ag: ctx.ag, reglas: ctx.reglas, resto: ctx.resto, segmento: ctx.segmento, persona: ctx.persona });
    const { asig: asigViva, buscando, error: errorHorarios } = useHorarios({ proveedor, ctx, s, enCal, prueba, ctxAsig });
    // «Ningún horario me sirve»: el calendario salta al primer día que se sumó.
    const primerExtra = s.mas && asigViva ? (asigViva.slots.find(x => x.extra) || {}).t : undefined;
    useEffect(() => {
        if (primerExtra !== undefined) setS(p => ({ ...p, dia: claveDia(primerExtra, p.tz), mes: null, hora: null }));
    }, [primerExtra]);

    useEffect(() => {
        vivoRef.current = true;
        return () => { vivoRef.current = false; clearTimeout(timerRef.current); };
    }, []);

    // Link público: sus respuestas quedan guardadas en su navegador hasta que agenda (o no califica).
    useEffect(() => {
        if (prueba || !ctx.eventoId) return;
        if (s.listo || s.fin) borrarGuardado(ctx); else if (s.idx > 0) guardar(ctx, s);
    }, [prueba, ctx, s]);
    useAtrasNavegador({ activo: !prueba, orden: ordenDe({ ...s, idx }, preguntas), puede: puedeVolver(s), atras: () => acc.atras() });

    // Foco después de cada cambio de paso o acción, como rvPintar(entra, foco).
    useLayoutEffect(() => {
        if (!s.focoN) return;
        const c = cuerpoRef.current, root = rootRef.current;
        if (!c || !root) return;
        let el = null;
        if (s.foco === 'entra') {
            c.scrollTop = 0;
            el = c.querySelector('[data-rv="in"],[data-rv="busca"]') || c.querySelector('.rv-op[aria-checked="true"],.rv-op[aria-selected="true"]')
                || c.querySelector('.rv-op,.rv-dia[aria-pressed="true"],.rv-seguir');
        } else if (s.foco) el = root.querySelector(s.foco);
        if (el) el.focus({ preventScroll: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.focoN]);

    // Link público: el que no califica queda registrado (sin horario) para contarlo después. Una sola vez.
    // Si una regla lo manda a otra página, se lo lleva ahí después de registrarlo (o a los 3 s, si tarda).
    useEffect(() => {
        if (modo !== 'publico' || !s.fin || descRef.current || !ctx.evento) return;
        descRef.current = true;
        // Si una regla lo manda a otra página, se lo lleva ahí después de registrarlo (o a los 3 s, si tarda).
        // Sin regla, a la página del que no califica del formulario (fin.url), si tiene.
        const url = s.finUrl || (ctx.fin && ctx.fin.url) || '';
        let ido = false;
        const ir = () => { if (url && !ido && vivoRef.current) { ido = true; window.location.assign(url); } };
        if (url) setTimeout(ir, 3000);
        try {
            Promise.resolve(proveedor.reservar({ lead: { preguntas, resp: s.resp, pais: s.pais, tz: s.tz }, ctx: ctxAsig(s), evento: ctx.evento, form: ctx.form, asig: null, slot: null, origen, setter, datosGuardados: s.guardados, respuestasGuardadas: s.usaPrevias === true }))
                .catch(() => { /* no frena al lead */ }).then(ir);
        } catch { ir(); /* no frena al lead */ }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.fin]);

    // Link público: desde que dejó sus datos, cada paso queda registrado (Stats ve dónde se caen).
    // Cuenta el paso al que llegó; el que agenda o no califica lo cierra el servidor al reservar.
    const nContacto = preguntas.filter(q => q.id.startsWith('c-')).length;
    useEffect(() => {
        if (modo !== 'publico' || typeof proveedor.avance !== 'function' || !ctx.evento || s.fin || s.listo || s.reco || s.buscando) return;
        // Sin correo (escrito o guardado) no hay a quién seguir (el servidor tampoco lo registraría).
        if ((idx < nContacto && !s.guardados) || (!s.resp['c-email'] && !s.guardados)) return;
        proveedor.avance({ evento: ctx.evento, resp: s.resp, pais: s.pais, origen, enCalendario: idx >= n, datosGuardados: s.guardados, respuestasGuardadas: s.usaPrevias === true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idx, s.reco, s.buscando, s.usaPrevias]);

    // El lead dejó su WhatsApp o su correo: ¿ya agendó antes? Si no (o si falla la búsqueda), sigue como siempre.
    useEffect(() => {
        if (!s.buscando) return undefined;
        const n0 = s.recoN, seguir = (p) => conFoco({ ...p, buscando: '', idx: p.idx + 1, busca: '' }, 'entra');
        const por = s.buscando, valor = s.resp[por];
        const quien = por === 'c-email' ? { email: valor } : { telefono: valor, pais: s.pais };
        let vivo = true;
        Promise.resolve().then(() => proveedor.conocido({ evento: ctx.evento, form: ctx.form, ...quien })).then((r) => {
            if (!vivo || !vivoRef.current) return;
            setS(p => {
                if (p.recoN !== n0 || !p.buscando) return p;
                if (!r || !r.conocido) return seguir(p);
                const visto = { ...p, visto: por };
                if (!r.proxima) return usarGuardados(visto, r, preguntas);
                return conFoco({ ...visto, buscando: '', reco: r }, 'entra');
            });
        }, () => { if (vivo && vivoRef.current) setS(p => (p.recoN === n0 && p.buscando ? seguir(p) : p)); });
        return () => { vivo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [s.recoN]);

    // Clic afuera cierra el selector de país o de zona.
    useEffect(() => {
        if (!s.paisAbierto && !s.zonaAbierta) return undefined;
        const fn = (e) => {
            const t = e.target;
            if (t.closest && t.closest('.rv-pais-caja,.rv-tzbar') && rootRef.current && rootRef.current.contains(t)) return;
            setS(p => ({ ...p, paisAbierto: false, zonaAbierta: false }));
        };
        document.addEventListener('click', fn);
        return () => document.removeEventListener('click', fn);
    }, [s.paisAbierto, s.zonaAbierta]);

    const limpiarEnvio = () => setEnvio(x => (x.error || x.yaTiene ? { ...x, error: '', yaTiene: null } : x));

    const acc = {
        escribir(v) {
            setS(p => {
                const q = preguntas[p.idx];
                if (!q) return p;
                const r = { ...p, resp: { ...p.resp, [q.id]: v }, error: '' };
                if (q.tipo === 'telefono') r.tel = v;
                return r;
            });
        },
        elegirOp(id) {
            const i = sRef.current.idx, vuelta = sRef.current.vuelta;
            setS(p => {
                const q = preguntas[p.idx];
                return q ? { ...p, resp: { ...p.resp, [q.id]: id }, error: '' } : p;
            });
            clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => {
                setS(p => (p.vuelta === vuelta && p.idx === i && !p.fin && !p.listo ? seguirDe(p, preguntas, reconocer, ctx) : p));
            }, AUTO_AVANCE);
        },
        buscar(v) { setS(p => ({ ...p, busca: v })); },
        seguir() { setS(p => seguirDe(p, preguntas, reconocer, ctx)); },
        // El lead que vuelve con una sesión próxima: la reprograma o suma otra.
        elegirProxima(v) { setS(p => (p.reco ? usarGuardados({ ...p, siYaTiene: v }, p.reco, preguntas) : p)); },
        // Ya respondió este formulario: true confirma sus respuestas, false las responde de nuevo.
        elegirPrevias(si) { setS(p => elegirPrevias(p, si, preguntas, ctx)); },
        atras() { setS(p => atrasDe(p, preguntas)); },
        alternarPais() {
            setS(p => conFoco({ ...p, paisAbierto: !p.paisAbierto }, p.paisAbierto ? '.rv-pais' : '.rv-pais-op[aria-selected="true"]'));
        },
        elegirPais(c) {
            setS(p => {
                const pz = paisDe(c);
                // «Otro país» no tiene zonas propias: queda la que tenía.
                const tz = !ctx.tzFija && pz.z.length && !pz.z.some(z => z[0] === p.tz) ? pz.z[0][0] : p.tz;
                return conFoco({ ...p, pais: c, tz, paisAbierto: false, dia: null, mes: null, hora: null }, '[data-rv="in"]');
            });
        },
        elegirZonaSelect(tz) { setS(p => conFoco({ ...p, tz, dia: null, mes: null, hora: null }, '.rv-zona select')); },
        alternarZona() {
            setS(p => conFoco({ ...p, zonaAbierta: !p.zonaAbierta }, p.zonaAbierta ? '.rv-tzbar .rv-link' : '.rv-zpop [aria-selected="true"]'));
        },
        elegirTz(tz) { limpiarEnvio(); setS(p => conFoco({ ...p, tz, zonaAbierta: false, dia: null, mes: null, hora: null }, '.rv-tzbar .rv-link')); },
        cambiarMes(mes, dlt) {
            const [y, m] = mes.split('-').map(Number), dm = new Date(Date.UTC(y, m - 1 + dlt, 1));
            const nuevo = dm.getUTCFullYear() + '-' + String(dm.getUTCMonth() + 1).padStart(2, '0');
            setS(p => conFoco({ ...p, mes: nuevo, dia: null, hora: null }, '[data-mes="' + dlt + '"]:not(:disabled)'));
        },
        elegirDia(k) { limpiarEnvio(); setS(p => conFoco({ ...p, dia: k, hora: null }, '.rv-dia[data-k="' + k + '"]')); },
        elegirHora(t) { limpiarEnvio(); setS(p => conFoco({ ...p, hora: t }, '[data-rv="confirmar"]')); },
        reintentarHorarios() { setS(p => ({ ...p, recalc: p.recalc + 1 })); },
        // «Ningún horario me sirve» antes de agendar (ADR-W370): suma los horarios de respaldo de su estrategia.
        masHorarios() { limpiarEnvio(); setS(p => ({ ...p, mas: true })); },
        // siYaTiene: la respuesta del lead que ya tenía otra agenda ('reprogramar' | 'adicional').
        confirmar(hora, siYaTiene) {
            const asig = asigViva, slot = asig && asig.slots.find(x => x.t === hora);
            if (!slot) return;
            const per = slot.p ? buscar(d, 'personas', slot.p) : null;
            const delSlot = per ? { nombre: per.nombre, color: per.color } : null;
            if (prueba) { setS(p => conFoco({ ...p, listo: true, slot, asigFinal: asig, consultor: delSlot, invitacion: p.resp['c-email'] || '' }, 'entra')); return; }
            if (envio.enviando) return;
            setEnvio(x => ({ ...x, enviando: true, error: '', yaTiene: null }));
            const p = sRef.current;
            let envioP;
            try {
                envioP = proveedor.reservar({ lead: { preguntas, resp: p.resp, pais: p.pais, tz: p.tz }, ctx: ctxAsig(p), evento: ctx.evento, form: ctx.form, asig, slot, origen, setter,
                    siYaTiene: siYaTiene || p.siYaTiene || undefined, datosGuardados: p.guardados, respuestasGuardadas: p.usaPrevias === true, mas: !!p.mas });
            } catch (e) { envioP = Promise.reject(e); }
            envioP.then((r) => {
                if (!vivoRef.current) return;
                const consultor = (r && r.reserva && r.reserva.consultor) || delSlot;
                setEnvio(x => ({ ...x, enviando: false, error: '' }));
                const rr = (r && r.reserva) || r || {};
                const durReal = rr.duracion || rr.duracion_min || null;
                // El correo al que Google mandó la invitación al evento (vacío si no hubo evento o correo).
                const invitacion = (r && r.reserva && r.reserva.invitacion) || '';
                // Con este token avisa después si ningún horario le sirve (ADR-W199).
                const token = rr.token || '';
                setS(q => conFoco({ ...q, listo: true, slot, asigFinal: asig, consultor, durReal, invitacion, token }, 'entra'));
            }, (e) => {
                if (!vivoRef.current) return;
                if (e && e.code === 'ya_tiene' && e.agenda) {
                    // No se agendó nada todavía: se le pregunta qué quiere hacer con la que ya tiene.
                    setEnvio(x => ({ ...x, enviando: false, yaTiene: { inicio: Date.parse(e.agenda.inicio), hora } }));
                } else if (e && e.code === 'ocupado') {
                    setEnvio(x => ({ enviando: false, error: MSG_OCUPADO, n: x.n + 1 }));
                    setS(q => ({ ...q, hora: null, recalc: q.recalc + 1 }));
                } else setEnvio(x => ({ enviando: false, error: e && e.code === 'limite' ? MSG_LIMITE : MSG_FALLO, n: x.n + 1 }));
            });
        },
        reiniciar() {
            if (onReiniciar) { onReiniciar(); return; }
            clearTimeout(timerRef.current);
            descRef.current = false;
            if (!prueba) borrarGuardado(ctx);
            setEnvio({ enviando: false, error: '', n: 0 });
            setS(p => ({ ...estadoInicial(ctx), vuelta: p.vuelta + 1, foco: 'entra', focoN: p.focoN + 1 }));
        },
        salir: onSalir || null,
    };
    // Nadie de respaldo tiene otro horario: escribe cuándo puede. Sin correo no hay a quién escribirle.
    const escribirCuando = prueba ? () => Promise.resolve()
        : typeof proveedor.sinHorarioAntes === 'function' && (s.resp['c-email'] || s.guardados)
            ? (texto) => proveedor.sinHorarioAntes({ evento: ctx.evento, texto, resp: s.resp, pais: s.pais, origen, datosGuardados: s.guardados, respuestasGuardadas: s.usaPrevias === true })
            : null;

    // Teclado: Enter sigue (Shift+Enter es salto en un párrafo), letras eligen, Escape cierra.
    const tecla = (e) => {
        const root = rootRef.current;
        if (!root) return;
        const t = e.target, dentro = root.contains(t), p = sRef.current, a = accRef.current;
        if (modo === 'embebida' && !dentro) return;
        if (e.key === 'Escape') {
            if (p.paisAbierto || p.zonaAbierta) {
                e.preventDefault();
                const era = p.paisAbierto;
                setS(x => conFoco({ ...x, paisAbierto: false, zonaAbierta: false }, era ? '.rv-pais' : '.rv-tzbar .rv-link'));
            } else if (modo === 'prueba' && onSalir) { e.preventDefault(); onSalir(); }
            return;
        }
        if (e.key === 'Tab') { if (modo === 'prueba') atrapar(e, root); return; }
        const q = preguntas[Math.min(p.idx, n)];
        const rv = t.dataset ? t.dataset.rv : '';
        if (e.key === 'Enter' && !e.isComposing) {
            if (rv === 'in' && (t.tagName !== 'TEXTAREA' || !e.shiftKey)) { e.preventDefault(); a.seguir(); return; }
            if (rv === 'busca' && q) {
                e.preventDefault();
                const vis = opcionesVisibles(q, p.busca);
                if (vis.length === 1) a.elegirOp(vis[0].id); else a.seguir();
                return;
            }
        }
        if (q && !p.listo && !p.fin && !ofrecePrevias(p, preguntas) && q.tipo === 'opciones' && /^[a-z]$/i.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) {
            const o = q.opciones[e.key.toUpperCase().charCodeAt(0) - 65];
            if (o) { e.preventDefault(); a.elegirOp(o.id); }
        }
    };
    // Los manejadores de afuera (teclado, temporizadores) leen siempre lo último.
    useLayoutEffect(() => { sRef.current = s; accRef.current = acc; teclaRef.current = tecla; });
    useEffect(() => {
        const fn = (e) => teclaRef.current && teclaRef.current(e);
        document.addEventListener('keydown', fn);
        return () => document.removeEventListener('keydown', fn);
    }, []);

    const respuestas = prueba
        ? <Respuestas preguntas={preguntas} resp={s.resp} pais={s.pais} nombre={nombre} asig={s.listo ? s.asigFinal : null} slot={s.slot} d={d} />
        : null;

    let paso, clave;
    if (s.fin) {
        clave = 'fin';
        paso = <PasoFin ids={ids} fin={ctx.fin} nombre={nombre} prueba={prueba} respuestas={respuestas} acc={acc} url={s.finUrl || (ctx.fin && ctx.fin.url) || ''} />;
    } else if (s.listo) {
        clave = 'listo';
        paso = <PasoListo ids={ids} nombre={nombre} slot={s.slot} s={s} dur={s.durReal || ctx.dur} redir={ctx.redir} preguntas={preguntas} prueba={prueba} respuestas={respuestas} acc={acc}
            consultor={s.consultor} invitacion={s.invitacion} tapados={s.guardados ? s.tapados : null}
            sinHorario={s.token && typeof proveedor.sinHorario === 'function' ? (texto) => proveedor.sinHorario(s.token, texto) : null} />;
    } else if (s.reco) {
        clave = 'reco';
        paso = <PasoConocido ids={ids} reco={s.reco} tz={s.tz} acc={acc} />;
    } else if (ofrecePrevias(s, preguntas)) {
        clave = 'previas';
        paso = <PasoPrevias ids={ids} nombre={nombre} acc={acc} />;
    } else if (idx < n) {
        const q = preguntas[idx];
        clave = 'q' + idx;
        paso = (
            <PasoPregunta q={q} s={s} ids={ids} titulo={personalizar(q.titulo, nombre) || 'Pregunta sin escribir'}
                ayuda={q.ayuda.trim() ? personalizar(q.ayuda, nombre) : ''} ultima={idx === n - 1} tzFija={ctx.tzFija} acc={acc} />
        );
    } else {
        clave = 'cal';
        paso = (
            <PasoCalendario s={s} asig={asigViva} nombre={nombre} ids={ids} dur={ctx.dur} tzFija={ctx.tzFija}
                aviso={prueba && asigViva ? asigViva.aviso : ''} envio={prueba ? null : envio} acc={acc}
                buscando={buscando} errorHorarios={errorHorarios} escribirCuando={escribirCuando} prueba={prueba} />
        );
    }

    const emb = modo === 'embebida', cel = modo === 'prueba' && prevModo === 'celular';
    const terminado = s.listo || s.fin, tot = n + 1, cur = terminado ? tot : idx;
    const puntos = [];
    for (let i = 0; i < tot; i++) puntos.push(<i key={i} className={i <= cur ? 'on' : undefined} />);

    return (
        <div ref={rootRef} className={'reserva' + (emb ? ' reserva--embebida' : cel ? ' reserva--cel' : '')}
            role={modo === 'prueba' ? 'dialog' : undefined} aria-modal={modo === 'prueba' ? true : undefined}
            aria-label={modo === 'prueba' ? 'Prueba de la agenda' : emb ? 'Vista previa interactiva' : undefined}>
            <Humo cols={HUMO_RV} />
            <header className="rv-top"><span className="rv-marca">Learnation</span><span className="rv-evento">{ctx.eyebrow}</span></header>
            <div className="rv-avance">
                {puedeVolver(s) && <button type="button" className="rv-atras" onClick={acc.atras}><Icono n="chevron-left" s={18} /><span>Atrás</span></button>}
                <div className="rv-progreso" role="progressbar" aria-label="Avance" aria-valuemin={1} aria-valuemax={tot} aria-valuenow={Math.min(idx + 1, tot)}>{puntos}</div>
            </div>
            <main className="rv-cuerpo" ref={cuerpoRef}><Fragment key={s.vuelta + '-' + clave}>{paso}</Fragment></main>
            <div className="rv-control">
                {prueba && <span className="rv-prueba"><Icono n="play" s={13} />Prueba<span className="rv-prueba-largo">&nbsp;· {fuente.etiqueta ? fuente.etiqueta + ' · ' : ''}no se agenda nada</span></span>}
                <div className="rv-nav">
                    {s.retomado && !terminado && <button type="button" className="rv-salir rv-denuevo" onClick={acc.reiniciar}><Icono n="rotar" s={16} /><span>Empezar de nuevo</span></button>}
                    {emb && <button type="button" className="rv-salir" onClick={acc.reiniciar}><Icono n="rotar" s={16} /><span>Reiniciar</span></button>}
                    {modo === 'prueba' && onSalir && <button type="button" className="rv-salir" onClick={onSalir}><Icono n="x" s={16} /><span>Salir</span></button>}
                </div>
            </div>
        </div>
    );
}
