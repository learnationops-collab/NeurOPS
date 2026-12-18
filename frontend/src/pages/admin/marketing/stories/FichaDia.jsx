import { useState } from 'react';
import toast from 'react-hot-toast';
import { Button, Chip, Segmented, Select } from '../../../../components/standard';
import { PanelCab } from '../../../comercial/components/Shared';
import { mensajeDeError } from '../anuncios/marketingApi';
import { OBJETIVOS, guardarFicha } from './storiesApi';

const ESTADO = { idea: 'Idea', redaccion: 'Redacción', optimizacion: 'Optimización', grabacion: 'Grabación', edicion: 'Edición', porpublicar: 'Por publicar', publicado: 'Publicado' };

/**
 * La ficha del día (ADR-W608): el objetivo y la pieza orgánica de Learnation Marketing que se publicó. De la pieza
 * salen el ángulo, el recurso y el texto de cada story; se edita en LM. Sin elegir, se sugiere la de la keyword.
 */
export default function FichaDia({ datos, onCambio }) {
    const [guardando, setGuardando] = useState(false);
    const guardar = async (cambios) => {
        setGuardando(true);
        try {
            onCambio(await guardarFicha(datos.fecha, cambios));
        } catch (e) {
            toast.error(mensajeDeError(e, 'No se pudo guardar la ficha.'));
        } finally {
            setGuardando(false);
        }
    };
    const { pieza, detalle_pieza: detalle } = datos;
    const opciones = [{ value: '', label: 'Ninguna' }, ...datos.piezas.map((p) => ({
        value: p.id, label: p.nombre, meta: [p.keyword, ESTADO[p.estado] || p.estado].filter(Boolean).join(' · '),
    }))];

    return (
        <section className="panel sto-ficha">
            <PanelCab titulo="Ficha del día" tip="El objetivo y la pieza de Learnation Marketing (app Orgánico) que se publicó. El texto, el ángulo y el recurso se editan en LM." />
            <div className="sto-campo">
                <span className="t-eyebrow">Objetivo</span>
                <Segmented value={datos.objetivo || ''} label="Objetivo del día" size="sm"
                    options={OBJETIVOS} onChange={(v) => guardar({ objetivo: v === datos.objetivo ? null : v })} />
            </div>
            <div className="sto-campo">
                <span className="t-eyebrow">Pieza de LM</span>
                <Select value={pieza && !pieza.sugerida ? pieza.id : ''} options={opciones} label="Pieza de Learnation Marketing"
                    placeholder={pieza?.sugerida ? `${pieza.nombre} (sugerida)` : 'Elegir pieza'} disabled={guardando}
                    onChange={(v) => guardar({ creativo_id: v || null })} />
                {pieza?.sugerida && (
                    <p className="sto-nota">Sugerida porque su keyword es la del día.{' '}
                        <Button size="sm" variant="ghost" onClick={() => guardar({ creativo_id: pieza.id })} disabled={guardando}>Confirmar</Button>
                    </p>
                )}
            </div>
            {detalle && (
                <div className="sto-criterios">
                    {detalle.keyword && <Chip>{detalle.keyword}</Chip>}
                    {detalle.criterios.map((c) => <Chip key={c.nombre} subtle data-tip={c.nombre}>{c.valor}</Chip>)}
                    <Chip subtle>{detalle.bloques.length} stories</Chip>
                </div>
            )}
        </section>
    );
}
