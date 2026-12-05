import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { RotateCcw, Snowflake, Trash2 } from 'lucide-react';
import { Button, ConfirmDelete, IconButton, Modal } from '../../../../../components/standard';
import * as apiFz from '../finanzasApi';
import { nombreDelMes } from '../comun';
import { iniciales } from './modelo';

/**
 * Payroll › Fijos: sacar a alguien del equipo (04/12/2026, Mario). «Congelar» lo saca de la nómina
 * desde el mes elegido sin perder lo pagado y se deshace con «Reactivar»; «Eliminar» lo borra, solo si
 * no tiene pagos guardados (si los tiene, el servidor lo frena y ofrece congelar).
 */
const error = (e, txt) => toast.error(e?.response?.data?.error || txt);

const useEquipo = (app, mes) => {
    const congelar = async (id, nombre, si = true) => {
        if (!mes) { toast.error('Elegí un mes'); return false; }
        try {
            const r = await apiFz.congelarIntegrante(id, mes, si);
            toast.success(!si ? `${nombre} vuelve al equipo`
                : r.sigue_en_el_mes ? `${nombre} congelado desde el mes que viene: en ${nombreDelMes(mes)} ya tiene pagos`
                    : `${nombre} congelado desde ${nombreDelMes(mes)}`);
            app.recargarEquipo();
            return true;
        } catch (e) { error(e, 'No se pudo congelar'); return false; }
    };
    const eliminar = async (id, nombre) => {
        try {
            await apiFz.eliminarIntegrante(id);
            toast.success(`${nombre} eliminado`);
            app.recargarEquipo();
            return true;
        } catch (e) { error(e, 'No se pudo eliminar'); return false; }
    };
    return { congelar, eliminar };
};

/** Los dos íconos de la tarjeta de una persona: congelar (o reactivar) y eliminar. */
export const AccionesPersona = ({ p, app, mes, congelado }) => {
    const { congelar, eliminar } = useEquipo(app, mes);
    const [borrando, setBorrando] = useState(false);
    if (!app.editable) return null;
    return (
        <span className="fjt-acc">
            {congelado
                ? <IconButton size="xs" icon={<RotateCcw size={14} />} label={`Reactivar a ${p.n}`} title="Reactivar" onClick={() => congelar(p.k, p.n, false)} />
                : <IconButton size="xs" icon={<Snowflake size={14} />} label={`Congelar a ${p.n}`} title="Congelar: sale de la nómina desde este mes" onClick={() => congelar(p.k, p.n)} />}
            <IconButton size="xs" danger icon={<Trash2 size={14} />} label={`Eliminar a ${p.n}`} title="Eliminar" onClick={() => setBorrando(true)} />
            {/* Fuera de la tarjeta: su transform del hover encerraría al fondo fijo del modal. */}
            {borrando && createPortal(
                <Modal onClose={() => setBorrando(false)}>
                    <ConfirmDelete name={p.n} article="a " detail="Sale del equipo y de Registros. Si tiene pagos guardados, congelalo."
                        icon={<Trash2 size={14} />} onCancel={() => setBorrando(false)}
                        onConfirm={async () => { if (await eliminar(p.k, p.n)) setBorrando(false); }}
                        extraActions={!congelado && (
                            <Button icon={<Snowflake size={14} />} onClick={async () => { if (await congelar(p.k, p.n)) setBorrando(false); }}>Congelar</Button>
                        )} />
                </Modal>,
                document.querySelector('.dc-shell') || document.body,
            )}
        </span>
    );
};

/** Quienes están congelados y ya no figuran en la nómina del mes, con «Reactivar». */
export const Congelados = ({ app, mes, personas }) => {
    const { congelar } = useEquipo(app, mes);
    const enNomina = new Set(personas.map((p) => p.k));
    const lista = (app.integrantes || []).filter((i) => !i.is_active && !enNomina.has(i.id));
    if (!lista.length) return null;
    return (
        <div className="fjt-frios">
            <div className="fjt-ah"><h3><Snowflake size={13} /> Congelados</h3><small>{lista.length}</small></div>
            <div className="fjt-frios-l">
                {lista.map((i) => (
                    <span key={i.id} className="fjt-frio">
                        <i className="fjt-av">{iniciales(i.name)}</i>
                        <span><b>{i.name}</b><small>{i.role}</small></span>
                        {app.editable && (
                            <IconButton size="xs" icon={<RotateCcw size={14} />} label={`Reactivar a ${i.name}`} title="Reactivar"
                                onClick={() => congelar(i.id, i.name, false)} />
                        )}
                    </span>
                ))}
            </div>
        </div>
    );
};
