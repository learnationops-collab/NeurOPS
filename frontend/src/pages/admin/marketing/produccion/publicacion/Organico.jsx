import { Input } from '../../../../../components/standard';
import { ponerCampos } from '../datos/acciones';
import Tabla from '../tabla/Tabla';
import Keyword from './Keyword';

const PROPIAS = [
    { key: 'fecha', header: 'Día', width: '150px', valor: (c) => c.fecha || '',
        render: (c) => <Input variant="date" type="date" aria-label={`Día de ${c.nombre || 'la pieza'}`} value={c.fecha || ''} onChange={(e) => ponerCampos(c.id, { fecha: e.target.value })} /> },
    { key: 'kw', header: 'Keyword', width: '210px', valor: (c) => c.kw || '', render: (c) => <Keyword valor={c.kw} onElegir={(kw) => ponerCampos(c.id, { kw })} /> },
];
const PORDEFECTO = ['estado', 'c:formato', 'fecha', 'kw', 'duracion'];
const VACIO = { titulo: 'No hay nada orgánico', detalle: 'Llega acá con «Sale orgánico» en Montaje, o al pasar un creativo a Por publicar.' };

/** Orgánico: lo que falta publicar y lo publicado, con formato, día y keyword en la fila. */
export default function Organico({ datos, pestana, onAbrir }) {
    return <Tabla datos={datos} pestana={pestana} onAbrir={onAbrir} propias={PROPIAS} porDefecto={PORDEFECTO} vacio={VACIO} />;
}
