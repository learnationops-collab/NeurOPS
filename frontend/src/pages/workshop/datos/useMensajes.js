// Los mensajes del día de un taller (ADR-W460, /api/workshop/dari/<id>/mensajes): el calendario del grupo, que Dari
// copia y pega, y los pasos del broadcast. Cada acción devuelve la lista entera.
import { useCallback, useEffect, useState } from 'react';
import api from '../../../services/api';
import { toast } from '../../../components/standard';
import { ZONA_TALLER, mensajeDe } from './useWorkshopDari';

export const GRUPOS = [['nuevos', 'Nuevos'], ['antiguos', 'Antiguos'], ['ambos', 'Ambos']];

/** 'YYYY-MM-DD' + n días. */
export function sumarDias(fecha, n) {
    const d = new Date(`${fecha}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}

/** El día (en Brasil) de un instante ISO. */
export const diaDe = (iso) => (iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA_TALLER }) : null);

export const hoyTaller = () => new Date().toLocaleDateString('en-CA', { timeZone: ZONA_TALLER });

/** Cada link de agenda del Workshop con el código del taller (ADR-W683), como `workshop_link_service.con_codigo`. */
const LINK_AGENDA = /(https?:\/\/[^\s"'<>?]+\/agendas-v2\/agenda\/workshop\/[\w-]+)(\?[\w=&%-]*)?/g;
const conCodigo = (texto, codigo) => (codigo
    ? texto.replace(LINK_AGENDA, (todo, link, cola) => (!cola || /^\?o=w\d+$/.test(cola) ? `${link}?o=${codigo}` : todo))
    : texto);

/** El texto listo para pegar: {fecha}, {hora}, {meet} y {grupo} (el link del grupo del mensaje). */
export function textoFinal(m, variables) {
    const grupo = m.grupo === 'antiguos' ? variables.antiguos : variables.nuevos;
    const texto = (m.texto || '').replace(/\{(fecha|horas|hora|meet|grupo)\}/g, (_, k) => (k === 'grupo' ? grupo : variables[k]) || '');
    return conCodigo(texto, variables.codigo);
}

/** Copia el texto listo y abre el grupo del mensaje en otra pestaña. */
export function copiarYAbrir(m, variables) {
    const link = m.grupo === 'antiguos' ? variables.antiguos : variables.nuevos;
    navigator.clipboard?.writeText(textoFinal(m, variables))
        .then(() => toast(link ? 'Copiado. Pegalo en el grupo' : 'Copiado. La clase no tiene el link del grupo', 'success'))
        .catch(() => toast('No se pudo copiar', 'error'));
    if (link) window.open(link, '_blank', 'noopener');
}

export function useMensajes(tallerId) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const ruta = `/workshop/dari/${tallerId}/mensajes`;
    const uno = (r) => setDatos((d) => ({ ...d, mensajes: d.mensajes.map((m) => (m.id === r.data.id ? r.data : m)) }));

    const pedir = useCallback(() => api.get(ruta)
        .then((r) => { setDatos(r.data); setError(null); })
        .catch((e) => setError(mensajeDe(e, 'No se pudieron cargar los mensajes'))), [ruta]);
    // Cada minuto: la extensión tilda mensajes y los broadcasts van sumando entregas.
    useEffect(() => {
        pedir();
        const cada = setInterval(pedir, 60000);
        return () => clearInterval(cada);
    }, [pedir]);

    return {
        datos, error, recargar: pedir,
        guardar: (mensajes) => api.put(ruta, { mensajes }).then((r) => { setDatos(r.data); return r.data; }),
        sumar: (mensaje) => api.post(ruta, mensaje).then((r) => { setDatos(r.data); return r.data.nuevo; }),
        editar: (id, cambios) => api.put(`/workshop/dari/mensajes/${id}`, cambios).then((r) => { setDatos(r.data); return r.data; }),
        estandar: () => api.post(`${ruta}/estandar`).then((r) => r.data),
        marcar: (id, enviado) => api.post(`/workshop/dari/mensajes/${id}/enviado`, { enviado }).then(uno),
        // «Está bien»: lo que el tablero marcó para revisar no se marca más hasta que cambie el texto.
        revisar: (id, si) => api.post(`/workshop/dari/mensajes/${id}/revisado`, { si }).then(uno),
    };
}
