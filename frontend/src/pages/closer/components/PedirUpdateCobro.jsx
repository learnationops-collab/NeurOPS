// «Pedir update» de uno o varios cobros (ADR-W572): a quien le cobra a cada cliente le llega un pedido de
// actualización en la campanita («¿qué pasó con esta persona?») y responde desde la ficha, como cualquier
// pedido (ADR-W275). Además sale en Ágora, en Ventas · General, etiquetando a esa persona. Con varios, cada uno va a
// su responsable; se puede mandar todo a otra persona.
import { useEffect, useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { Button, Modal, ModalHeader, Select, TextArea } from '../../../components/standard';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { money } from './seguimientosPiezas';

const detalle = (item) => {
    const c = item.cuota;
    const que = item.tras_sena ? 'Saldo de la seña' : c.numero_cuota ? `Cuota ${c.numero_cuota}` : 'Cobro';
    const cuando = c.dias < 0 ? `vencida hace ${-c.dias} día${c.dias === -1 ? '' : 's'}` : c.dias === 0 ? 'vence hoy' : `vence en ${c.dias} días`;
    return `${item.lead_name}: ${que} de ${money(c.monto)}, ${cuando}.`;
};

const cajas = (item) => {
    const c = item.cuota;
    return {
        tipo: item.tras_sena ? 'Saldo de la seña' : c.agendado ? 'Cobro agendado' : c.numero_cuota ? `Cuota ${c.numero_cuota}${item.cuotas_plan ? ` de ${item.cuotas_plan}` : ''}` : 'Cobro',
        monto: money(c.monto),
        vence: c.dias < 0 ? `Hace ${-c.dias} días` : c.dias === 0 ? 'Hoy' : `En ${c.dias} días`,
        atrasada: c.dias < 0,
    };
};

const PedirUpdateCobro = ({ items, onCerrar, onEnviado }) => {
    const uno = items.length === 1;
    const [closers, setClosers] = useState([]);
    // '' = a quien le cobra a cada cliente; un id = todo a esa persona.
    const [para, setPara] = useState(uno && items[0].cobra ? String(items[0].cobra.id) : '');
    const [mensaje, setMensaje] = useState(uno ? `¿Qué pasó con ${items[0].lead_name}?` : '¿Qué pasó con este cobro?');
    const [enviando, setEnviando] = useState(false);

    useEffect(() => {
        api.get('/closer/followups/cuotas/closers').then(res => setClosers(res.data.closers || [])).catch(() => {});
    }, []);

    const destinoDe = (item) => (para ? Number(para) : item.cobra?.id);
    const porPersona = useMemo(() => {
        const cuenta = {};
        items.forEach(i => {
            const id = para ? Number(para) : i.cobra?.id;
            const nombre = para ? closers.find(c => c.id === id)?.nombre : i.cobra?.nombre;
            const k = id ? nombre || `#${id}` : 'Sin responsable';
            cuenta[k] = (cuenta[k] || 0) + 1;
        });
        return Object.entries(cuenta).sort((a, b) => b[1] - a[1]);
    }, [items, para, closers]);
    const sinDestino = items.filter(i => !destinoDe(i)).length;

    const opciones = [
        ...(uno ? [] : [{ value: '', label: 'A quien le cobra a cada uno' }]),
        ...closers.map(c => ({ value: String(c.id), label: c.nombre })),
    ];

    const enviar = async () => {
        const texto = mensaje.trim();
        if (!texto) return;
        setEnviando(true);
        try {
            const envio = items.filter(destinoDe).map(i => ({
                appointment_id: i.id, para_id: destinoDe(i), mensaje: `${texto}\n${detalle(i)}`,
                // Para la tarjeta de Ágora (Ventas · General): el lead, el texto y el cobro en cajas.
                lead: i.lead_name, texto, detalle: cajas(i),
            }));
            const { data } = await api.post('/closer/followups/cuotas/pedir-update', { items: envio });
            const n = data.creados?.length || 0;
            toast.success(n === 1 ? `Update pedido a ${data.creados[0].para}` : `${n} updates pedidos`);
            if (data.errores) toast.error(`${data.errores} no se pudieron mandar`);
            onEnviado();
        } catch {
            toast.error('No se pudo mandar el pedido');
            setEnviando(false);
        }
    };

    return (
        <Modal onClose={onCerrar} labelledBy="pu-cobro-t" className="pu-cobro">
            <ModalHeader icon={<Send size={18} aria-hidden="true" />} titleId="pu-cobro-t" onClose={onCerrar}
                title={uno ? `Pedir update · ${items[0].lead_name}` : `Pedir update · ${items.length} cobros`} />
            <div className="pu-cobro__cuerpo">
                <div className="pu-cobro__fila">
                    <span>Para</span>
                    <Select size="sm" value={para} options={opciones} onChange={setPara} label="A quién" placeholder="Elegí a quién" />
                </div>
                {!uno && (
                    <div className="pu-cobro__reparto">
                        {porPersona.map(([nombre, n]) => (
                            <span key={nombre} className={nombre === 'Sin responsable' ? 'pu-cobro__sin' : ''}><b>{n}</b>{nombre}</span>
                        ))}
                    </div>
                )}
                <TextArea value={mensaje} onChange={(e) => setMensaje(e.target.value)} aria-label="Mensaje" />
                <p className="pu-cobro__detalle">{uno ? detalle(items[0]) : 'Se suma el detalle de cada cobro.'} Sale en Ágora · Ventas General.</p>
                <div className="pu-cobro__pie">
                    {sinDestino > 0 && <small>{sinDestino} sin responsable: elegí a quién mandarlos.</small>}
                    <Button variant="primary" icon={<Send size={14} />} disabled={enviando || !mensaje.trim() || sinDestino === items.length}
                        onClick={enviar}>
                        {enviando ? 'Mandando…' : uno ? 'Mandar' : `Mandar ${items.length - sinDestino}`}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default PedirUpdateCobro;
