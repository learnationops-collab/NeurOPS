import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Pencil, Pin } from 'lucide-react';
import { IconButton, TextArea } from '../../../standard';
import NotaFormateada, { esEstructurada } from '../../piezas/NotaFormateada';
import useMovimiento from '../../piezas/useMovimiento';

/**
 * La nota de la llamada de esta agenda (la de antes «Nota para la llamada»), fija arriba del hilo de la
 * llamada (ADR-W346). Es la misma nota que leen el mazo, el triage y el reporte (`nota_llamada` y
 * `closer_notes`): se edita en el lugar y se guarda al salir del campo, un PATCH por edición y no por tecla.
 */
export const useNotaFija = (conf, appointmentId) => {
    const [editando, setEditando] = useState(false);
    const [nota, setNota] = useState(conf?.nota || '');
    useEffect(() => { setNota(conf?.nota || ''); setEditando(false); }, [appointmentId, conf?.nota]);
    return { editando, setEditando, nota, setNota };
};

const NotaFija = ({ estado, original = '', bloqueado = false, onGuardar }) => {
    const mov = useMovimiento();
    const { editando, setEditando, nota, setNota } = estado;
    const guardada = (original || '').trim();

    const salir = () => {
        setEditando(false);
        if (!bloqueado && nota !== (original || '')) onGuardar(nota);
    };

    if (editando) {
        return (
            <motion.div className="cf-fija cf-fija--edita" {...mov.popover}>
                <Pin size={14} className="cf-fija-ico" aria-hidden="true" />
                <TextArea bare autoFocus value={nota} aria-label="Nota fija de la llamada" className="cf-fija-area"
                    placeholder="Ej: pidió que lo llamemos después de las 20 h. Trabaja de guardia."
                    onChange={(e) => setNota(e.target.value)} onBlur={salir}
                    onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setNota(original || ''); setEditando(false); } }} />
            </motion.div>
        );
    }

    if (!guardada) return null;

    return (
        <motion.div className="cf-fija" {...mov.campo(0)}>
            <Pin size={14} className="cf-fija-ico" aria-hidden="true"
                data-tip="Nota fija de la llamada|La ven el closer y el triage en el mazo" />
            <div className="t-sm cf-fija-texto">
                {esEstructurada(guardada) ? <NotaFormateada texto={guardada} /> : guardada}
            </div>
            {!bloqueado && (
                <IconButton size="xs" label="Editar la nota fija" icon={<Pencil size={13} />}
                    data-tip="Editar la nota fija" onClick={() => setEditando(true)} />
            )}
        </motion.div>
    );
};

/** El botón de la cabecera del hilo para fijar una nota cuando todavía no hay ninguna. */
export const FijarNota = ({ onClick }) => (
    <IconButton size="xs" label="Fijar una nota para la llamada" icon={<Pin size={14} />}
        data-tip="Fijar una nota|La ven el closer y el triage en el mazo" onClick={onClick} />
);

export default NotaFija;
