// Lo que se hace con los mensajes y con la clase, cada cosa con su «Deshacer» (ADR-W688).
import { useMemo, useRef } from 'react';
import { toast } from '../../../components/standard';
import { inicioLocal, mensajeDe } from './useWorkshopDari';

const CAMPOS = ['titulo', 'texto', 'dias', 'hora', 'grupo'];
const solo = (m) => Object.fromEntries(CAMPOS.map((k) => [k, m[k]]));
/** Los datos de la clase como los guarda el formulario. */
export const formDe = (t) => ({ inicio_at: inicioLocal(t.inicio_at), whatsapp_url: t.whatsapp_url || '', whatsapp_url_antiguos: t.whatsapp_url_antiguos || '', meet_url: t.meet_url || '' });

export function useAcciones(W, M, historia) {
    const ref = useRef({});
    ref.current = { W, M, historia };
    return useMemo(() => {
        const M_ = () => ref.current.M;
        const lista = () => M_().datos.mensajes;
        const fallo = (texto) => (e) => { toast(mensajeDe(e, texto), 'error'); return false; };
        /** Avisa y deja «Deshacer» en el aviso y en Ctrl Z. */
        const hecho = (texto, paso) => {
            ref.current.historia.anotar(paso);
            if (texto) toast(texto, 'success', { label: 'Deshacer', onClick: () => ref.current.historia.deshacer() });
            return true;
        };
        return {
            hecho, fallo,
            marcar: (m) => {
                const si = !m.enviado_at;
                return M_().marcar(m.id, si).then(() => hecho(si ? 'Enviado. Sigue el próximo' : 'Desmarcado', { deshacer: () => M_().marcar(m.id, !si), rehacer: () => M_().marcar(m.id, si) }))
                    .catch(fallo('No se pudo marcar'));
            },
            estaBien: (m) => M_().revisar(m.id, true).then(() => hecho('No se marca más', { deshacer: () => M_().revisar(m.id, false), rehacer: () => M_().revisar(m.id, true) }))
                .catch(fallo('No se pudo guardar')),
            /** `todas`: también para las clases que vienen. */
            editar: (m, cambios, todas) => {
                const [antes, ahora] = [{ ...solo(m), todas }, { ...solo(m), ...cambios, todas }];
                return M_().editar(m.id, ahora).then(() => hecho(todas ? 'Guardado en esta y las próximas' : 'Guardado', {
                    deshacer: () => M_().editar(m.id, antes).then(() => (m.revisado ? M_().revisar(m.id, true) : null)), rehacer: () => M_().editar(m.id, ahora),
                })).catch(fallo('No se pudo guardar'));
            },
            sumar: (nuevo) => {
                let id;
                const poner = () => M_().sumar(nuevo).then((x) => { id = x; });
                return poner().then(() => { hecho('Agregado', { deshacer: () => M_().guardar(lista().filter((m) => m.id !== id)), rehacer: poner }); return id; }).catch(fallo('No se pudo agregar'));
            },
            guardarTodos: (nuevos) => {
                const antes = lista();
                return M_().guardar(nuevos).then(() => hecho('Guardado', { deshacer: () => M_().guardar(antes), rehacer: () => M_().guardar(nuevos) })).catch(fallo('No se pudo guardar'));
            },
            guardarClase: (t, cambios) => {
                const como = formDe(t);
                const antes = Object.fromEntries(Object.keys(cambios).map((k) => [k, como[k]]));
                return ref.current.W.guardarTaller(t.id, cambios).then(() => hecho('Guardado', {
                    deshacer: () => ref.current.W.guardarTaller(t.id, antes).then(() => M_().recargar()), rehacer: () => ref.current.W.guardarTaller(t.id, cambios).then(() => M_().recargar()),
                })).then(() => { M_().recargar(); return true; }).catch(fallo('No se pudo guardar'));
            },
            saltear: (t) => ref.current.W.saltear(t.id).then(() => hecho('Esa semana no hay clase', { deshacer: () => ref.current.W.reponer(t.fecha), rehacer: () => ref.current.W.saltear(ref.current.W.datos.siguiente.id) }))
                .catch(fallo('No se pudo sacar la clase')),
            reponer: (fecha) => ref.current.W.reponer(fecha).then(() => { toast('La clase vuelve a estar', 'success'); return true; }).catch(fallo('No se pudo volver a poner')),
        };
    }, []);
}
