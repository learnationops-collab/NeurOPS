import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../../../components/standard';
import ListaCreativos from '../comun/ListaCreativos';
import Papelera from '../comun/Papelera';
import EditorCreativo from '../editor/EditorCreativo';
import { crearCreativo } from '../datos/acciones';
import { SECCIONES } from '../datos/modelo';

const ESTADOS = SECCIONES.find((s) => s.id === 'guiones').estados;

/** Guiones: la tabla de lo que está en Idea, Redacción u Optimización y, al abrir uno, su editor. */
export default function Guiones({ datos, params, setParams }) {
    const [papelera, setPapelera] = useState(false);
    const abierto = params.get('c');
    const abrir = (id) => { const p = new URLSearchParams(params); if (id) p.set('c', id); else p.delete('c'); setParams(p); };
    const nuevo = () => abrir(crearCreativo());

    if (abierto && datos.creativos[abierto]) return <EditorCreativo cid={abierto} datos={datos} onVolver={() => abrir(null)} volverA="Guiones" />;
    return (
        <>
            <ListaCreativos datos={datos} estados={ESTADOS} onAbrir={abrir} claveGuardado="prd-guiones"
                vacio="Todavía no hay guiones. Empezá uno con «Nuevo guion»."
                extra={(
                    <>
                        <Button variant="ghost" icon={<Trash2 size={15} aria-hidden="true" />} onClick={() => setPapelera(true)}>Papelera</Button>
                        <Button variant="primary" icon={<Plus size={15} aria-hidden="true" />} onClick={nuevo}>Nuevo guion</Button>
                    </>
                )} />
            {papelera && <Papelera datos={datos} onClose={() => setPapelera(false)} />}
        </>
    );
}
