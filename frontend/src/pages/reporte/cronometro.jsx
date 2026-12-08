// Cuánto tarda la persona en hacer el reporte (ADR-W431). Cuenta solo con el reporte en pantalla y la
// pestaña a la vista, y reparte los segundos por paso. Vive en localStorage hasta que el reporte se
// envía: recargar o irse a corregir a Mi cartera no lo pierde.
import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { plano } from './formato';

export const claveTiempo = (fecha, userId) => `rp_tiempo_${userId || 'yo'}_${fecha}`;

export function leerTiempo(clave) {
    try {
        const t = JSON.parse(localStorage.getItem(clave));
        return t && t.inicio ? { inicio: t.inicio, pasos: t.pasos || {} } : null;
    } catch {
        return null;
    }
}

const guardar = (clave, t) => { try { localStorage.setItem(clave, JSON.stringify(t)); } catch { /* sin lugar: el reloj sigue en memoria */ } };
const total = (t) => Object.values(t?.pasos || {}).reduce((a, b) => a + (b || 0), 0);

export function iniciarTiempo(clave) {
    if (!leerTiempo(clave)) guardar(clave, { inicio: new Date().toISOString(), pasos: {} });
}
export function borrarTiempo(clave) {
    try { localStorage.removeItem(clave); } catch { /* nada que borrar */ }
}
// Lo que se manda con «Enviar»: { segundos, pasos, iniciado_en } o null.
export function tiempoParaEnviar(clave) {
    const t = clave && leerTiempo(clave);
    return t ? { segundos: total(t), pasos: t.pasos, iniciado_en: t.inicio } : null;
}

// El reloj a la vista. Suma un segundo al paso en curso mientras está montado.
export function Reloj({ clave, paso, corriendo }) {
    const [seg, setSeg] = useState(() => total(leerTiempo(clave)));
    useEffect(() => {
        setSeg(total(leerTiempo(clave)));
        if (!corriendo) return undefined;
        const id = setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            const t = leerTiempo(clave);
            if (!t) return;
            t.pasos[paso] = (t.pasos[paso] || 0) + 1;
            guardar(clave, t);
            setSeg(total(t));
        }, 1000);
        return () => clearInterval(id);
    }, [clave, paso, corriendo]);
    return (
        <span className={`rp-reloj${corriendo ? ' corre' : ''}`} role="timer" aria-label="Tiempo del reporte" data-tip="Tiempo del reporte">
            <Timer size={14} aria-hidden="true" /><b>{plano(seg, 'seg')}</b>
        </span>
    );
}
