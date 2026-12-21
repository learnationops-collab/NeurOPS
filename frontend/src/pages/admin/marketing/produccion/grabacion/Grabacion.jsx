import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, MonitorPlay, Upload } from 'lucide-react';
import { Button, Chip } from '../../../../../components/standard';
import ListaCreativos from '../comun/ListaCreativos';
import EditorCreativo from '../editor/EditorCreativo';
import { cambiarEstado, ponerCampos } from '../datos/acciones';
import { docDe } from '../datos/store';
import { lista } from '../datos/modelo';
import { avanceDe } from './tomas';
import Teleprompter from './Teleprompter';

const ahora = () => new Date().toISOString();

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

/** Grabación: lo que hay que grabar, con cuánto va, el teleprompter y los dos pasos (grabar → subir). */
export default function Grabacion({ datos, params, setParams }) {
    const [tele, setTele] = useState(null);
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const abierto = params.get('c');
    const abrir = (id) => { const p = new URLSearchParams(params); if (id) p.set('c', id); else p.delete('c'); setParams(p); };
    const columnas = [
        { key: 'paso', header: 'Paso', width: '120px', valor: (c) => (c.grPaso === 'subir' ? 1 : 0),
            render: (c) => (c.grPaso === 'subir' ? <Chip color="#2FBF8F" subtle>Falta subir</Chip> : <Chip color="#C2CC57" subtle>Grabar</Chip>) },
        { key: 'avance', header: 'Grabado', width: '100px', alinear: 'der', valor: (c) => avanceDe(c, piezas).pct,
            render: (c) => { const a = avanceDe(c, piezas); return `${a.pct}% · ${a.hechas}/${a.total}`; } },
    ];
    const c = abierto && datos.creativos[abierto];
    const teleprompter = tele && createPortal(<Teleprompter cid={tele} datos={datos} onClose={() => setTele(null)} />, document.body);

    if (c) {
        const acciones = (
            <>
                <Button icon={<MonitorPlay size={15} aria-hidden="true" />} onClick={() => setTele(abierto)}>Teleprompter</Button>
                {c.estado === 'grabacion' && c.grPaso !== 'subir' && (
                    <Button icon={<Check size={15} aria-hidden="true" />} onClick={() => yaGrabado(abierto)}>Ya está grabado</Button>
                )}
                {c.estado === 'grabacion' && c.grPaso === 'subir' && (
                    <Button variant="primary" icon={<Upload size={15} aria-hidden="true" />} onClick={() => { materialSubido(abierto); abrir(null); }}>Material subido</Button>
                )}
            </>
        );
        return (
            <>
                <EditorCreativo cid={abierto} datos={datos} onVolver={() => abrir(null)} volverA="Grabación" acciones={acciones} />
                {teleprompter}
            </>
        );
    }
    return (
        <>
            <ListaCreativos datos={datos} estados={['grabacion']} onAbrir={abrir} columnasExtra={columnas} claveGuardado="prd-grabacion"
                vacio="No hay nada para grabar. Los guiones llegan acá con «Pasar a Grabación»." />
            {teleprompter}
        </>
    );
}
