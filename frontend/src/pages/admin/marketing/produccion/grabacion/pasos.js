import { cambiarEstado, ponerCampos } from '../datos/acciones';
import { docDe } from '../datos/store';

const ahora = () => new Date().toISOString();

/** Pasa a la etapa que sigue; Grabación arranca en su primer paso. */
export const pasarA = (cid, estado) => cambiarEstado(cid, estado, estado === 'grabacion' ? { grPaso: 'grabar', grFechas: { grabar: ahora() } } : {});

/** «Ya está grabado»: falta subir el material. */
export const yaGrabado = (cid) => {
    const c = docDe('creativos', cid);
    ponerCampos(cid, { grPaso: 'subir', grFechas: { ...(c.grFechas || {}), subir: ahora() } });
};

/** «Material subido»: pasa a Edición y abre la primera ronda del editor. */
export const materialSubido = (cid) => {
    const c = docDe('creativos', cid);
    const rondas = [...(c.edRondas || [])];
    if (!rondas.length || rondas[rondas.length - 1].fin) rondas.push({ ed: c.editor || '', ini: ahora() });
    cambiarEstado(cid, 'edicion', { edPaso: 'editar', edFechas: { ...(c.edFechas || {}), editar: ahora() }, edRondas: rondas });
};
