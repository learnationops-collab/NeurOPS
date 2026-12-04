import React, { useState } from 'react';
import { Landmark } from 'lucide-react';
import { Button, FieldError, Input, InputGroup, Modal, ModalHeader } from '../../../../../components/standard';
import * as apiFz from '../finanzasApi';

/**
 * Cargar un pago a mano en Procesadores (04/12/2026): una transferencia que no pasa por Stripe ni
 * Hotmart. Entra entera (sin comisión) con la fecha elegida, que define en qué mes cuenta.
 */
const hoy = () => new Date().toISOString().slice(0, 10);

const Campo = ({ rotulo, children }) => (
    <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600 }}>{rotulo}{children}</label>
);

const PagoManual = ({ fechaInicial, onCerrar, onListo }) => {
    const [pago, setPago] = useState({ fecha: fechaInicial || hoy(), nombre: '', email: '', monto: '', nota: '' });
    const [error, setError] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const set = (campo) => (e) => setPago((p) => ({ ...p, [campo]: e.target.value }));

    const guardar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setError(null);
        try {
            const fila = await apiFz.crearPagoManual({ ...pago, medio: 'transferencia' });
            onListo(fila);
        } catch (err) {
            setError(err?.response?.data?.error || 'No se pudo guardar el pago');
            setGuardando(false);
        }
    };

    return (
        <Modal onClose={onCerrar} labelledBy="pm-titulo">
            <form onSubmit={guardar} style={{ display: 'grid', gap: 14 }}>
                <ModalHeader title="Agregar pago" subtitle="Transferencia: entra entera, sin comisión."
                    icon={<Landmark />} titleId="pm-titulo" onClose={onCerrar} />
                <Campo rotulo="Fecha"><Input variant="date" type="date" value={pago.fecha} onChange={set('fecha')} required /></Campo>
                <Campo rotulo="Nombre"><Input value={pago.nombre} onChange={set('nombre')} required autoFocus /></Campo>
                <Campo rotulo="Correo"><Input type="email" value={pago.email} onChange={set('email')} /></Campo>
                <Campo rotulo="Monto (USD)">
                    <InputGroup prefix="$"><input inputMode="decimal" value={pago.monto} onChange={set('monto')} required /></InputGroup>
                </Campo>
                <Campo rotulo="Nota"><Input value={pago.nota} onChange={set('nota')} /></Campo>
                {error && <FieldError>{error}</FieldError>}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <Button type="button" onClick={onCerrar}>Cancelar</Button>
                    <Button type="submit" variant="primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Agregar'}</Button>
                </div>
            </form>
        </Modal>
    );
};

export default PagoManual;
