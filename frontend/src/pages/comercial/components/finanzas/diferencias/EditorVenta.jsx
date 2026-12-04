import { useState } from 'react';
import { Button, FieldError, Input, InputGroup, Select } from '../../../../../components/standard';
import { esTransferencia } from './modelo';

/** Corregir a mano lo que reportó el equipo: monto, fecha y medio (con a quién, si fue transferencia). */
const EditorVenta = ({ fila, opciones, onCorregir }) => {
    const venta = fila.venta;
    const [monto, setMonto] = useState(String(venta.monto));
    const [fecha, setFecha] = useState(venta.fecha.slice(0, 10));
    const [medio, setMedio] = useState(venta.metodo_pago || '');
    const [quien, setQuien] = useState('');
    const [error, setError] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const medios = opciones?.medios || [];
    const conActual = medios.some((m) => m.clave === venta.metodo_pago) || !venta.metodo_pago
        ? medios : [{ clave: venta.metodo_pago, label: venta.metodo_pago }, ...medios];
    const cobro = fila.movimientos[0];

    const cambios = {};
    if (monto.trim() !== '' && Number(monto) !== venta.monto) cambios.monto = Number.isFinite(Number(monto)) ? Number(monto) : monto;
    if (fecha && fecha !== venta.fecha.slice(0, 10)) cambios.fecha = fecha;
    if (medio && medio !== venta.metodo_pago) cambios.metodo_pago = medio;
    if (esTransferencia(medio) && quien) cambios.transferido_a = quien;
    const hayCambios = Object.keys(cambios).length > 0;

    const guardar = async () => {
        setGuardando(true);
        setError(null);
        try {
            await onCorregir(venta.id, cambios, 'Venta corregida');
        } catch (e) {
            setError(e?.response?.data?.error || 'No se pudo corregir la venta');
            setGuardando(false);
        }
    };

    return (
        <div className="fz-acc-editor" role="group" aria-label="Corregir lo reportado">
            <label>
                <small>Monto</small>
                <InputGroup prefix="$">
                    <input type="number" inputMode="decimal" step="0.01" value={monto} aria-label="Monto reportado"
                        onChange={(e) => setMonto(e.target.value)} />
                </InputGroup>
            </label>
            <label>
                <small>Fecha</small>
                <Input variant="date" type="date" value={fecha} aria-label="Fecha de la venta" onChange={(e) => setFecha(e.target.value)} />
            </label>
            <label>
                <small>Medio</small>
                <Select label="Medio de pago" value={medio} onChange={setMedio}
                    options={conActual.map((m) => ({ value: m.clave, label: m.label }))} />
            </label>
            {esTransferencia(medio) && (
                <label>
                    <small>Se le hizo a</small>
                    <Select label="A quién se le hizo la transferencia" value={quien} onChange={setQuien}
                        options={[{ value: '', label: 'Elegí…' }, ...(opciones?.transferido_a || []).map((o) => ({ value: o.clave, label: o.label }))]} />
                </label>
            )}
            {cobro && (
                <span className="fz-acc-atajos">
                    <Button variant="ghost" onClick={() => setMonto(String(fila.ingresado))}>Monto de bancos</Button>
                    <Button variant="ghost" onClick={() => setFecha(cobro.fecha.slice(0, 10))}>Fecha de bancos</Button>
                </span>
            )}
            {error && <FieldError>{error}</FieldError>}
            <Button variant="primary" disabled={!hayCambios || guardando} onClick={guardar}>
                {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
        </div>
    );
};

export default EditorVenta;
