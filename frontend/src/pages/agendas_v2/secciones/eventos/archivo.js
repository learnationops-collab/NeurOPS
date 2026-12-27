// Archivar ordena la lista: el calendario sale de los activos y nada más. Su link, sus agendas y Stats siguen
// igual; para que deje de recibir agendas está la pausa del evento.

import { versionPublicada } from '../../core/eventos';
import { buscar } from '../../core/datos';
import { almacen } from '../../data/hooks';
import { toast } from '../../ui/toast';

const marcar = (es, f, archivado) => {
    es.forEach(e => almacen.editar('eventos', e.id, { archivado }));
    if (f) almacen.editar('funnels', f.id, { archivado });
    almacen.flush();
};
const recibe = (d, e) => {
    const v = versionPublicada(e), f = v && buscar(d, 'funnels', v.evento.funnel);
    return !!v && v.evento.activo && (!f || f.activo);
};

/** Archiva esos calendarios y, si viene, su funnel. Se deshace desde el aviso. */
export function archivar(es, f = null) {
    const { d } = almacen.getState(), vivos = es.filter(e => recibe(d, e)).length;
    marcar(es, f, true);
    const que = f ? f.nombre : es.length === 1 ? es[0].nombre : es.length + ' calendarios';
    toast(que + (es.length > 1 && !f ? ' archivados' : ' archivado') + (vivos ? '. ' + (vivos > 1 ? 'Sus links siguen' : 'Su link sigue') + ' recibiendo agendas' : ''),
        'ok', { txt: 'Deshacer', fn: () => marcar(es, f, false) });
}

/** Vuelve a los activos. Si su funnel estaba archivado, vuelve también: si no, quedaría escondido. */
export function restaurar(es, f = null) {
    const { d } = almacen.getState();
    marcar(es, f, false);
    es.forEach(e => { const x = buscar(d, 'funnels', e.funnel); if (x && x.archivado) almacen.editar('funnels', x.id, { archivado: false }, true); });
    toast(f ? f.nombre + ' restaurado' : es.length === 1 ? es[0].nombre + ' restaurado' : es.length + ' calendarios restaurados');
}
