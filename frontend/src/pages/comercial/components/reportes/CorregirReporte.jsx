import { useState } from 'react';
import { Button, FieldError, Input } from '../../../../components/standard';
import { cambiosDe, camposDe, corregirReporte, valoresDe } from './reportesEquipoApi';

/** Corregir los números de un reporte de setter, en el mismo lugar donde se lee. */
const CorregirReporte = ({ reporte, onCancelar, onGuardado }) => {
    const [valores, setValores] = useState(() => valoresDe(reporte));
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const cambios = cambiosDe(reporte, valores);
    const poner = (seccion, campo, v) => setValores((x) => ({ ...x, [seccion]: { ...x[seccion], [campo]: v.replace(/\D/g, '') } }));

    const guardar = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setError(null);
        try {
            await corregirReporte(reporte, cambios);
            onGuardado();
        } catch (err) {
            setError(err.response?.data?.message || 'No se pudo guardar la corrección.');
            setGuardando(false);
        }
    };

    return (
        <form className="rep-eq-form" onSubmit={guardar} aria-label={`Corregir el reporte de ${reporte.persona}`}>
            {camposDe(reporte).map(([seccion, rotulo, campos]) => (
                <fieldset key={seccion}>
                    <legend className="t-rotulo">{rotulo}</legend>
                    {campos.map(([campo, nombre]) => (
                        <label key={campo}>
                            <span className="t-cap mut">{nombre}</span>
                            <Input inputMode="numeric" value={valores[seccion][campo]} onChange={(e) => poner(seccion, campo, e.target.value)} />
                        </label>
                    ))}
                </fieldset>
            ))}
            {error && <FieldError>{error}</FieldError>}
            <div className="rep-eq-acc">
                <Button onClick={onCancelar} disabled={guardando}>Cancelar</Button>
                <Button type="submit" variant="primary" disabled={guardando || !cambios}>Guardar corrección</Button>
            </div>
        </form>
    );
};

export default CorregirReporte;
