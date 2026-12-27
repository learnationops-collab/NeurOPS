// Sección 1 · Forms: los recursos que usan los eventos. Formularios (lista o editor del abierto) y
// páginas de gracias (lo que ve el lead después de agendar).

import { ord } from '../../core/datos';
import { useDatos, usePermisos, useUi } from '../../data/hooks';
import { Seg } from '../../ui/base';
import CrearEnBarra from '../../ui/CrearEnBarra';
import { ui } from '../../ui/estadoUi';
import { HeaderActions } from '../../../../components/standard';
import ListaForms, { crearForm } from './ListaForms';
import Editor from './Editor';
import ListaGracias, { crearGracias } from './ListaGracias';
import EditorGracias from './EditorGracias';

const RECURSOS = [{ v: 'formularios', n: 'Formularios', icono: 'form' }, { v: 'gracias', n: 'Páginas de gracias', icono: 'video' }];

// Crear va en la fila del título. Con la lista vacía no: ahí está la caja grande, en el centro.
const CREAR = {
    formularios: { label: 'Nuevo formulario', ph: 'Nuevo formulario…', onCrear: crearForm },
    gracias: { id: 'nueva-gracias', label: 'Nueva página de gracias', ph: 'Nueva página…', onCrear: crearGracias },
};

export default function Forms() {
    const { form, gracias, recurso } = useUi();
    const { d } = useDatos();
    const { lectura } = usePermisos();
    if (form) return <Editor key={form.id} />;
    if (gracias) return <EditorGracias key={gracias.id} />;
    return (
        <>
            <HeaderActions>
                <div className="barra">
                    <Seg nav label="Recursos" valor={recurso} opciones={RECURSOS} onChange={v => ui.set({ recurso: v })} />
                    {!lectura && ord(d, recurso).length > 0 && <CrearEnBarra key={recurso} {...CREAR[recurso]} />}
                </div>
            </HeaderActions>
            {recurso === 'gracias' ? <ListaGracias /> : <ListaForms />}
        </>
    );
}
