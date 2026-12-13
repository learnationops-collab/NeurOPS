// Una marca interna y un pedido al equipo son decisiones independientes.
import { useEffect, useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { Button, Modal, ModalHeader, Segmented, Select, Switch, TextArea } from '../../../components/standard';
import toast from 'react-hot-toast';
import api from '../../../services/api';
import { money } from './seguimientosPiezas';

const marcas = [
    { value: 'sin', label: 'Sin marcar' },
    { value: 'si', label: 'Cobrable' },
    { value: 'no', label: 'No cobrable' },
];
const marcaDe = item => item.cobrable == null ? 'sin' : item.cobrable ? 'si' : 'no';
const tipoDe = ({ cuota: c }) => c.tras_sena ? 'Seña · Primer pago pendiente'
    : 'Split · Cuota ' + c.numero_pago + (c.total_pagos ? '/' + c.total_pagos : '');

const detalle = (item) => {
    const c = item.cuota;
    const que = tipoDe(item);
    const cuando = c.dias < 0 ? `vencida hace ${-c.dias} día${c.dias === -1 ? '' : 's'}` : c.dias === 0 ? 'vence hoy' : `vence en ${c.dias} días`;
    return `${item.lead_name}: ${que} de ${money(c.monto)}, ${cuando}.`;
};

const cajas = (item) => {
    const c = item.cuota;
    return {
        tipo: tipoDe(item),
        monto: money(c.monto),
        vence: c.dias < 0 ? `Hace ${-c.dias} días` : c.dias === 0 ? 'Hoy' : `En ${c.dias} días`,
        atrasada: c.dias < 0,
    };
};


export default function PedirUpdateCobro({ items, onMarcar, onCerrar, onEnviado }) {
    const uno = items.length === 1;
    const inicial = items.every(i => marcaDe(i) === marcaDe(items[0])) ? marcaDe(items[0]) : 'mantener';
    const [original, setOriginal] = useState(inicial);
    const [marca, elegir] = useState(inicial);
    const [feedback, pedir] = useState(false);
    const [closers, setClosers] = useState(null);
    const [para, setPara] = useState('closer');
    const [mensaje, setMensaje] = useState('¿Considerás que este saldo es cobrable? ¿Qué acordaste con el cliente?');
    const [enviando, setEnviando] = useState(false);
    const cambia = marca !== 'mantener' && marca !== original;

    useEffect(() => {
        if (!feedback) return;
        api.get('/closer/followups/cuotas/closers').then(res => setClosers(res.data.closers || []))
            .catch(() => { setClosers([]); toast.error('No se pudo cargar la lista de closers.'); });
    }, [feedback]);

    const opciones = [
        { value: 'closer', label: uno ? 'Closer asignado' : 'Closer de cada cliente' },
        { value: 'cobra', label: uno ? 'Responsable de cobro' : 'Responsable de cada cobro' },
        ...(closers || []).map(c => ({ value: String(c.id), label: c.nombre })),
    ];
    const destino = i => {
        if (para === 'cobra') return i.cobra;
        const id = para === 'closer' ? ('closer_id' in i.cuota ? i.cuota.closer_id : i.closer_id) : Number(para);
        return closers?.find(c => c.id === id);
    };
    const reparto = new Map();
    for (const i of items) {
        const nombre = destino(i)?.nombre || 'Sin responsable';
        reparto.set(nombre, (reparto.get(nombre) || 0) + 1);
    }
    const sinDestino = items.some(i => !destino(i)?.id);
    const texto = i => {
        const estado = marca === 'mantener' ? marcaDe(i) : marca;
        const nota = estado === 'sin' ? '' : (estado === 'si' ? 'Marcado como cobrable. ' : 'Marcado como no cobrable. ');
        return nota + mensaje.trim();
    };

    const guardar = async () => {
        if (enviando) return;
        setEnviando(true);
        let guardada = false;
        try {
            if (cambia) {
                await onMarcar(items, marca === 'sin' ? null : marca === 'si');
                guardada = true;
                setOriginal(marca);
            }
            if (feedback) {
                const envio = items.map(i => ({
                    appointment_id: i.id, para_id: destino(i).id, mensaje: texto(i) + '\n' + detalle(i),
                    lead: i.lead_name, texto: texto(i), detalle: cajas(i),
                }));
                const { data } = await api.post('/closer/followups/cuotas/pedir-update', { items: envio });
                const n = data.creados?.length || 0;
                toast.success(n === 1 ? 'Feedback pedido a ' + data.creados[0].para : n + ' pedidos enviados');
                if (data.errores) toast.error(data.errores + ' pedidos no se pudieron enviar');
            } else toast.success('Cobrabilidad actualizada');
            onEnviado();
        } catch {
            toast.error(guardada ? 'Se guardó la marca, pero falló el pedido de feedback.'
                : cambia ? 'No se pudo guardar la marca.' : 'No se pudo pedir feedback.');
            setEnviando(false);
        }
    };

    return <Modal onClose={enviando ? () => {} : onCerrar} labelledBy="pu-cobro-t" className="pu-cobro">
        <ModalHeader icon={<MessageSquare size={18} />} titleId="pu-cobro-t" onClose={enviando ? undefined : onCerrar}
            title={uno ? items[0].lead_name : items.length + ' cobros seleccionados'} />
        <div className="pu-cobro__cuerpo">
            {uno && <p className="pu-cobro__detalle">{tipoDe(items[0])} · {money(items[0].cuota.monto)}</p>}
            <div className="pu-cobro__fila">
                {inicial === 'mantener'
                    ? <Select label="Cobrabilidad" size="sm" value={marca} onChange={elegir}
                        options={[{ value: 'mantener', label: 'Mantener marcas actuales' }, ...marcas]} />
                    : <Segmented label="Cobrabilidad" size="sm" value={marca} onChange={elegir} options={marcas} />}
            </div>
            <div className="pu-cobro__fila">Pedir feedback al equipo
                <Switch label="Pedir feedback al equipo" checked={feedback} onChange={pedir} />
            </div>
            {feedback && <>
                <div className="pu-cobro__fila">
                    <span>Para</span>
                    <Select size="sm" value={para} options={opciones} onChange={setPara} label="Destinatario" />
                </div>
                <div className="pu-cobro__reparto">
                    {closers === null ? 'Cargando…' : [...reparto].map(([nombre, n]) =>
                        <span key={nombre} className={nombre === 'Sin responsable' ? 'pu-cobro__sin' : ''}><b>{n}</b>{nombre}</span>)}
                </div>
                <TextArea value={mensaje} onChange={e => setMensaje(e.target.value)} aria-label="Mensaje" />
                <p className="pu-cobro__detalle">Se envía el detalle del cobro con su marca, si la tiene. También se publica en Ágora · Ventas General.</p>
            </>}
            <div className="pu-cobro__pie">
                {feedback && sinDestino && closers && <small>Falta un destinatario activo. Elegí a quién enviarlo.</small>}
                {feedback && items.length > 300 && <small>Seleccioná hasta 300 cobros por envío.</small>}
                <Button variant="primary" disabled={enviando || (feedback ? sinDestino || !mensaje.trim() || items.length > 300 : !cambia)}
                    onClick={guardar}>
                    {enviando ? 'Guardando…' : !feedback ? 'Guardar' : cambia ? 'Guardar y enviar' : 'Enviar pedido'}
                </Button>
            </div>
        </div>
    </Modal>;
}
