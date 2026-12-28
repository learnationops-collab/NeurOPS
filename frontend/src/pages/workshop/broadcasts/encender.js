// Programar y pausar un flujo, con su aviso y su «Deshacer». Desde la lista y desde su paso «Programar».
import { plural } from '../piezas';

const casi = (r) => (r.pasados ? `. ${plural(r.pasados, 'ya se pasó', 'ya se pasaron')} de hora` : '');

export const prender = (F, acciones, id) => F.prender(id)
    .then((r) => acciones.hecho(`Programado: ${plural(r.programados, 'mensaje')}${casi(r)}`, { deshacer: () => F.apagar(id), rehacer: () => F.prender(id) }))
    .catch(acciones.fallo('No se pudo programar'));

export const pausar = (F, acciones, id) => F.apagar(id)
    .then(() => acciones.hecho('Flujo en pausa: no sale nada', { deshacer: () => F.prender(id), rehacer: () => F.apagar(id) }))
    .catch(acciones.fallo('No se pudo pausar'));
