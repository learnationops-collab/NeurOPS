// Aviso cuando alguien agenda. El almacén trae las reservas nuevas solo (pregunta /version cada 5–15 s):
// una que no estaba y se creó hace poco es una agenda recién tomada. Dentro de Agendamiento sale un
// aviso abajo; con la campana prendida (preferencia de este navegador, para cada persona del equipo),
// también la notificación del sistema, aunque la pestaña esté escondida. El closer solo se entera de
// las suyas.

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { almacen, useDatos, usePermisos } from '../data/hooks';
import { buscar } from '../core/datos';
import { pad } from '../core/util';
import { toast } from './toast';
import { irA } from './navegacion';

const CLAVE = 'thalamus-avisos';
// Una reserva creada hace más que esto no es «recién agendada» (llega tarde si la pestaña durmió).
const RECIENTE = 30 * 60000;
const soporta = () => typeof window !== 'undefined' && 'Notification' in window;

let prendido = (() => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } })();
const subs = new Set();
function fijar(v) {
    prendido = v;
    try { localStorage.setItem(CLAVE, v ? '1' : '0'); } catch { /* sin storage */ }
    if (almacen.adaptador.ritmo) almacen.adaptador.ritmo({ oculto: v });
    subs.forEach(fn => fn());
}

/** {prendido, permitido, alternar}: la campana de Stats. */
export function useCampana() {
    const v = useSyncExternalStore(fn => { subs.add(fn); return () => subs.delete(fn); }, () => prendido);
    const permitido = soporta() && Notification.permission === 'granted';
    async function alternar() {
        if (v) { fijar(false); toast('Avisos del navegador apagados'); return; }
        if (!soporta()) { toast('Este navegador no muestra avisos', 'error'); return; }
        const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
        if (p !== 'granted') { toast('El navegador bloqueó los avisos: habilitalos en el candado de la barra de direcciones', 'error'); return; }
        fijar(true);
        toast('Te avisamos cada vez que alguien agenda');
    }
    return { prendido: v && permitido, alternar };
}

function horario(ms) {
    if (ms == null) return '';
    const f = new Date(ms), dias = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    return dias[f.getDay()] + ' ' + f.getDate() + '/' + (f.getMonth() + 1) + ' ' + pad(f.getHours()) + ':' + pad(f.getMinutes());
}

function texto(d, r) {
    const e = buscar(d, 'eventos', r.evento_id), p = buscar(d, 'personas', r.closer_id);
    const ev = r.evento_nombre || (e && e.nombre) || 'Agenda';
    return { titulo: 'Nueva agenda · ' + ev, cuerpo: [p ? 'con ' + p.nombre : '', horario(r.inicio_ms)].filter(Boolean).join(' · ') };
}

/** Va una vez en la app de Agendamiento. */
export function useAvisoDeAgendas() {
    const { d, reservas, cargado } = useDatos();
    const { modoCloser: cm } = usePermisos();
    const vistas = useRef(null);

    useEffect(() => { if (prendido && almacen.adaptador.ritmo) almacen.adaptador.ritmo({ oculto: true }); }, []);

    useEffect(() => {
        if (!cargado) return;
        // La primera carga es lo que ya había: no se avisa.
        if (!vistas.current) { vistas.current = new Set(reservas.map(r => r.id)); return; }
        const ahora = Date.now();
        const nuevas = reservas.filter(r => !vistas.current.has(r.id));
        nuevas.forEach(r => vistas.current.add(r.id));
        nuevas
            .filter(r => r.estado !== 'cancelada' && r.creada && ahora - Date.parse(r.creada) < RECIENTE && (!cm || r.closer_id === cm.id))
            .forEach(r => {
                const t = texto(d, r);
                toast(t.titulo + (t.cuerpo ? ' · ' + t.cuerpo : ''), 'ok', { txt: 'Ver', fn: () => irA('estadisticas') });
                if (prendido && soporta() && Notification.permission === 'granted') {
                    try {
                        const n = new Notification(t.titulo, { body: t.cuerpo, tag: 'agenda-' + r.id, icon: document.querySelector('link[rel="icon"]')?.href });
                        n.onclick = () => { window.focus(); irA('estadisticas'); n.close(); };
                    } catch { /* algunos navegadores solo notifican desde un service worker */ }
                }
            });
    }, [reservas, cargado, d, cm]);
}
