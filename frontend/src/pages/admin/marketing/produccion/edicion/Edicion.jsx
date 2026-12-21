import { useMemo, useState } from 'react';
import { CheckCheck, RotateCcw, Send } from 'lucide-react';
import { Button, Chip, Input, toast } from '../../../../../components/standard';
import ListaCreativos from '../comun/ListaCreativos';
import EditorCreativo from '../editor/EditorCreativo';
import { lista } from '../datos/modelo';
import { aprobarYSubir, estadoVideos, mandarARevisar, pedirCorreccion } from './acciones';
import Videos from './Videos';

const PASOS = { editar: ['Editando', '#2BB3C4'], revisar: ['Para revisar', '#E0A93F'], subir: ['Aprobado', '#2FBF8F'] };

function PedirCorreccion({ cid, onListo }) {
    const [abierto, setAbierto] = useState(false);
    const [texto, setTexto] = useState('');
    if (!abierto) return <Button icon={<RotateCcw size={15} aria-hidden="true" />} onClick={() => setAbierto(true)}>Volver a editar</Button>;
    return (
        <span className="prd-corregir prd-corregir--cab">
            <Input autoFocus placeholder="Qué tiene que corregir (lo marcado en cada video ya va)" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <Button variant="primary" onClick={() => { pedirCorreccion(cid, { texto }); setAbierto(false); onListo(); }}>Mandar</Button>
            <Button variant="ghost" onClick={() => setAbierto(false)}>Cancelar</Button>
        </span>
    );
}

/** Edición: las rondas con el editor (editar → revisar → corregir) y la aprobación de cada video. */
export default function Edicion({ datos, params, setParams }) {
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const abierto = params.get('c');
    const abrir = (id) => { const p = new URLSearchParams(params); if (id) p.set('c', id); else p.delete('c'); setParams(p); };
    const columnas = [
        { key: 'paso', header: 'Paso', width: '130px', valor: (c) => Object.keys(PASOS).indexOf(c.edPaso || 'editar'),
            render: (c) => { const [t, col] = PASOS[c.edPaso] || PASOS.editar; return <Chip color={col} subtle>{t}</Chip>; } },
        { key: 'ronda', header: 'Ronda', width: '70px', alinear: 'der', valor: (c) => (c.edRondas || []).length || 1 },
        { key: 'videos', header: 'Videos', width: '110px', alinear: 'der', valor: (c) => estadoVideos(c, piezas).conVideo,
            render: (c) => { const e = estadoVideos(c, piezas); return `${e.conVideo}/${e.total} · ${e.ok} ok`; } },
    ];
    const c = abierto && datos.creativos[abierto] ? { ...datos.creativos[abierto], id: abierto } : null;

    if (c) {
        const paso = c.edPaso || 'editar';
        const ev = estadoVideos(c, piezas);
        const subir = () => { const n = aprobarYSubir(abierto); if (n || ev.ok) { toast(`Listo: ${n} anuncios nuevos en Publicación`); abrir(null); } };
        const acciones = c.estado !== 'edicion' ? null : paso === 'editar' ? (
            <Button variant="primary" icon={<Send size={15} aria-hidden="true" />} disabled={!ev.conVideo} onClick={() => mandarARevisar(abierto)}
                data-tip="El editor terminó|Pasa a revisión">Presentar</Button>
        ) : (
            <>
                <PedirCorreccion cid={abierto} onListo={() => {}} />
                <Button variant="primary" icon={<CheckCheck size={15} aria-hidden="true" />} disabled={!ev.ok} onClick={subir}
                    data-tip={`Aprobar y subir|Crea los anuncios de los ${ev.ok} videos aprobados y los pasa a Publicación`}>Aprobar y subir</Button>
            </>
        );
        const ronda = (c.edRondas || []).at(-1);
        return (
            <EditorCreativo cid={abierto} datos={datos} onVolver={() => abrir(null)} volverA="Edición" acciones={acciones}
                arriba={(
                    <>
                        {ronda?.fb && (ronda.fb.texto || ronda.fb.loom) && paso === 'editar' && (
                            <p className="prd-aviso">Corrección pedida: {ronda.fb.texto}{ronda.fb.loom && <> · <a href={ronda.fb.loom} target="_blank" rel="noreferrer">Loom</a></>}</p>
                        )}
                        <Videos c={c} piezas={piezas} puedeRevisar={paso !== 'editar'} />
                    </>
                )} />
        );
    }
    return (
        <ListaCreativos datos={datos} estados={['edicion']} onAbrir={abrir} columnasExtra={columnas} claveGuardado="prd-edicion"
            vacio="No hay nada en edición. Llega acá cuando en Grabación se marca «Material subido»." />
    );
}
