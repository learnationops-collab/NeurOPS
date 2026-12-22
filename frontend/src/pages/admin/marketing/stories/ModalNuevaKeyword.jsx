import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Button, FieldError, Input, Modal, ModalHeader, Select } from '../../../../components/standard';
import { mensajeDeError } from '../anuncios/marketingApi';
import { crearKeyword, horaAR, pedirFlujosKeyword } from './storiesApi';

const ESTANDAR = '';

/**
 * «Nueva keyword» (Ops y Ventas 21/12, t7): la palabra de las stories se declara antes de publicarlas. Crea la campaña
 * solo de historias por 24 h con el flujo estándar (saludo, el link del recurso y la pregunta del examen) o con un
 * flujo que ya corre. Textos y vigencia se cambian después en Inbox › Campañas.
 */
export default function ModalNuevaKeyword({ onCerrar }) {
    const [f, setF] = useState({ palabra: '', link: '', flujo: ESTANDAR });
    const [flujos, setFlujos] = useState([]);
    const [error, setError] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const poner = (k, v) => setF((x) => ({ ...x, [k]: v }));
    const estandar = f.flujo === ESTANDAR;

    useEffect(() => {
        pedirFlujosKeyword().then((d) => setFlujos(d.flujos)).catch(() => setFlujos([]));
    }, []);

    const crear = async () => {
        if (!f.palabra.trim()) { setError('Escribí la palabra clave'); return; }
        if (estandar && !/^https?:\/\//.test(f.link.trim())) { setError('Pegá el link del recurso (empieza con https://)'); return; }
        setOcupado(true); setError('');
        try {
            const hecha = await crearKeyword({ palabra: f.palabra, link: estandar ? f.link : null, flujo_id: estandar ? null : Number(f.flujo) });
            toast.success(`${hecha.clave} lista hasta mañana a las ${horaAR(hecha.hasta)}`);
            onCerrar();
        } catch (e) {
            setError(mensajeDeError(e, 'No se pudo crear la keyword.'));
            setOcupado(false);
        }
    };

    return (
        <Modal onClose={onCerrar} className="sto-modal" labelledBy="sto-kw-t">
            <ModalHeader title="Nueva keyword" titleId="sto-kw-t" subtitle="Para las stories de hoy: dura 24 h" onClose={onCerrar} />
            <div className="sto-modal-cuerpo">
                <label className="sto-modal-campo"><span>Palabra</span>
                    <Input value={f.palabra} onChange={(e) => poner('palabra', e.target.value.toUpperCase())} placeholder="Ej.: SANTI" maxLength={40} autoFocus /></label>
                <label className="sto-modal-campo"><span>Flujo</span>
                    <Select value={f.flujo} onChange={(v) => poner('flujo', v)} label="Flujo"
                        options={[{ value: ESTANDAR, label: 'Estándar de historias' }, ...flujos.map((x) => ({ value: String(x.id), label: x.nombre }))]} /></label>
                {estandar && (
                    <label className="sto-modal-campo"><span>Link del recurso</span>
                        <Input value={f.link} onChange={(e) => poner('link', e.target.value)} placeholder="https://…" /></label>
                )}
                <p className="sto-nota">{estandar
                    ? 'Quien responda la story con la palabra recibe el saludo, el link y la pregunta de para qué examen se prepara.'
                    : 'Quien responda la story con la palabra entra a ese flujo.'}
                {' '}También sirven QUIERO, HOLA, PORFA y GRACIAS con la palabra.</p>
                {error && <FieldError>{error}</FieldError>}
            </div>
            <div className="sto-modal-pie">
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="primary" disabled={ocupado} onClick={crear}>Crear</Button>
            </div>
        </Modal>
    );
}
