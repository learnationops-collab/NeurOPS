import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Copy, Trash2 } from 'lucide-react';
import { Button, IconButton, Input, LinkButton, Segmented, Select, ConfirmDelete, toast } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { borrarCreativo, cambiarEstado, duplicarCreativo, ponerCampos, sacarFoto } from '../datos/acciones';
import { ESTADOS, duracion, estadoDe, lista, palabrasPromedio, piezasDe, tramosDe } from '../datos/modelo';
import ColumnaPiezas from './ColumnaPiezas';
import BodyBloques from './BodyBloques';
import PanelLateral from './PanelLateral';
import Historial from './Historial';

export const CAPAS = [
    { value: 'guion', label: 'Guion' },
    { value: 'acting', label: 'Acting' },
    { value: 'post', label: 'Edición' },
    { value: 'todo', label: 'Todo' },
];
// El paso que sigue de cada estado de Guiones (en Learnation Marketing, «Pasar a X»).
const SIGUIENTE = { idea: 'redaccion', redaccion: 'optimizacion', optimizacion: 'grabacion' };

/**
 * El editor de un creativo: Hook → Body → CTA, con el body partido en tramos (cada uno con sus CTA), las capas
 * Guion · Acting · Edición, el panel de criterios y el historial. Todo se guarda solo.
 * `acciones`: lo que la sección suma a la cabecera (Grabación y Edición ponen las suyas); `arriba`, lo que va antes del guion.
 */
export default function EditorCreativo({ cid, datos, onVolver, volverA, acciones, arriba, soloLectura = false }) {
    const c = { ...datos.creativos[cid], id: cid };
    const piezas = useMemo(() => lista(datos.piezas), [datos.piezas]);
    const [capa, setCapa] = useState(() => localStorage.getItem('prd-capa') || 'guion');
    const [borrando, setBorrando] = useState(false);
    const nombre = useCampo(c.nombre, (v) => ponerCampos(cid, { nombre: v }));
    useEffect(() => { localStorage.setItem('prd-capa', capa); }, [capa]);
    // Una foto al abrir y cada 90 s mientras se escribe: el historial del guion.
    useEffect(() => { sacarFoto(cid); }, [cid]);
    useEffect(() => { sacarFoto(cid); }, [cid, c.body, c.nombre]);

    const hooks = piezasDe(piezas, cid, 'hook');
    const tramos = tramosDe(c);
    const siguiente = SIGUIENTE[c.estado];
    const opcionesEstado = ESTADOS.map((e) => ({ value: e.id, label: e.label, iconColor: e.color }));
    const pasar = () => cambiarEstado(cid, siguiente, siguiente === 'grabacion' ? { grPaso: 'grabar', grFechas: { grabar: new Date().toISOString() } } : {});

    return (
        <div className="prd-editor">
            <div className="prd-editor__cab">
                <LinkButton icon={<ArrowLeft size={14} aria-hidden="true" />} onClick={onVolver}>{volverA}</LinkButton>
                <Input className="prd-editor__nombre" placeholder="Nombre del creativo" aria-label="Nombre del creativo" disabled={soloLectura} {...nombre} />
                <span className="prd-editor__dur" data-tip="Duración promedio|A 150 palabras por minuto">
                    {duracion(palabrasPromedio(c, piezas))}
                </span>
                <Select label="Estado" value={c.estado} options={opcionesEstado} disabled={soloLectura}
                    onChange={(v) => cambiarEstado(cid, v)} />
                <Segmented value={capa} options={CAPAS} onChange={setCapa} label="Capa del guion" size="sm" />
                <span className="sp" />
                {acciones}
                {siguiente && !soloLectura && (
                    <Button variant="primary" icon={<ArrowRight size={15} aria-hidden="true" />} onClick={pasar}>
                        Pasar a {estadoDe(siguiente).label}
                    </Button>
                )}
                <Historial cid={cid} />
                <IconButton label="Duplicar" icon={<Copy size={16} aria-hidden="true" />} onClick={() => { if (duplicarCreativo(cid)) toast('Se creó la copia, en Redacción'); }} />
                <IconButton label="Borrar" danger icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => setBorrando(true)} />
            </div>
            {borrando && (
                <ConfirmDelete name={c.nombre || 'este creativo'} detail="Va a la papelera: se puede restaurar." confirmLabel="Borrar"
                    onCancel={() => setBorrando(false)} onConfirm={() => { borrarCreativo(cid); onVolver(); }} />
            )}

            {arriba}
            <div className="prd-editor__cuerpo">
                <div className="prd-guion">
                    <ColumnaPiezas titulo="Hooks" tipo="hook" c={c} piezas={piezas} hooks={hooks} capa={capa} soloLectura={soloLectura} />
                    <BodyBloques c={c} hooks={hooks} capa={capa} soloLectura={soloLectura} estructuras={datos.criterios} />
                    <div className="prd-ctas">
                        {tramos.map((t) => (
                            <ColumnaPiezas key={t.i} titulo={tramos.length > 1 ? `CTA · tramo ${t.i + 1}` : 'CTA'} tipo="cta" tramo={t.i}
                                c={c} piezas={piezas} hooks={hooks} capa={capa} soloLectura={soloLectura} />
                        ))}
                    </div>
                </div>
                <PanelLateral c={c} datos={datos} soloLectura={soloLectura} />
            </div>
        </div>
    );
}
