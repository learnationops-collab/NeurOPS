// La tarjeta de «Cargá estos pedidos» (ADR-W371): el motor parte la lista dictada o escrita en un pedido por renglón y
// adivina el tipo; acá se corrigen, se saca alguno y recién al Confirmar se cargan (POST /copiloto/learnito/pedidos).
// Después quedan en Pedidos con su estado.
import { useState } from 'react';
import { Check, ListPlus, X } from 'lucide-react';
import api from '../../services/api';
import { Button, FieldError, IconButton, Select, TextArea } from '../../components/standard';

const TIPOS = [
    { value: 'bug', label: 'Error' },
    { value: 'solicitud', label: 'Pedido' },
    { value: 'mejora', label: 'Mejora' },
];

export default function PedidosLearnito({ propuestos }) {
    const [items, setItems] = useState(() => propuestos.map((p, i) => ({ ...p, k: i })));
    const [estado, setEstado] = useState('propuesta');  // propuesta | hecha | descartada
    const [creados, setCreados] = useState([]);
    const [ocupado, setOcupado] = useState(false);
    const [error, setError] = useState(null);
    const cambiar = (k, campo, v) => setItems((xs) => xs.map((x) => (x.k === k ? { ...x, [campo]: v } : x)));
    const validos = items.filter((x) => x.texto.trim());

    const confirmar = () => {
        setOcupado(true);
        setError(null);
        api.post('/copiloto/learnito/pedidos', { items: validos.map(({ tipo, texto }) => ({ tipo, texto: texto.trim() })) })
            .then(({ data }) => { setCreados(data.pedidos || []); setEstado('hecha'); })
            .catch((e) => setError(e?.response?.data?.error || 'No se pudieron cargar. Probá de nuevo.'))
            .finally(() => setOcupado(false));
    };

    if (estado === 'hecha') {
        return (
            <div className="cp-accion cp-accion--hecha">
                <p className="cp-accion__titulo"><Check size={14} aria-hidden="true" />
                    {creados.length === 1 ? 'Cargué el pedido' : `Cargué ${creados.length} pedidos`}: {creados.map((c) => `#${c.id}`).join(', ')}
                </p>
                <p className="cp-accion__estado">Están en Pedidos › Pendiente. Te avisamos cuando los devs respondan.</p>
            </div>
        );
    }
    if (estado === 'descartada') return <div className="cp-accion cp-accion--descartada"><p className="cp-accion__estado">Descartados.</p></div>;
    return (
        <div className="cp-accion cp-pedidos">
            <p className="cp-accion__titulo"><ListPlus size={14} aria-hidden="true" />
                {items.length === 1 ? 'Cargar 1 pedido' : `Cargar ${items.length} pedidos`}
            </p>
            {items.map((x) => (
                <div key={x.k} className="cp-pedido">
                    <Select size="sm" label="Tipo" value={x.tipo} options={TIPOS} onChange={(v) => cambiar(x.k, 'tipo', v)} />
                    <TextArea value={x.texto} rows={1} maxLength={1000} aria-label="Pedido" onChange={(e) => cambiar(x.k, 'texto', e.target.value)} />
                    <IconButton size="xs" icon={<X size={13} />} label="Sacar este pedido" disabled={items.length === 1}
                        onClick={() => setItems((xs) => xs.filter((y) => y.k !== x.k))} />
                </div>
            ))}
            <div className="cp-botones">
                <Button variant="ghost" icon={<X size={14} />} disabled={ocupado} onClick={() => setEstado('descartada')}>Descartar</Button>
                <Button variant="primary" icon={<Check size={14} />} disabled={ocupado || !validos.length} onClick={confirmar}>Confirmar</Button>
            </div>
            {error && <FieldError>{error}</FieldError>}
        </div>
    );
}
