// Instagram y WhatsApp separados a la vista, y WhatsApp por broadcast (ADR-W259): cada respuesta de un broadcast
// trae `broadcast` (la etiqueta del taller, p. ej. «WS 26/11», o «Broadcast» si salió a mano). Los broadcasts de
// taller de los últimos 30 días (`recientes`) aparecen aunque nadie haya contestado; con uno elegido, la lista son
// todos los que lo recibieron (`delBroadcast`) y se filtran por si contestaron (ADR-W369).
import { Segmented, Select } from '../../../components/standard';
import { esWhatsapp } from './colas';

export default function Canales({ lista, filtro, onCambiar, recientes = [], delBroadcast = null }) {
    const wa = lista.filter(esWhatsapp);
    const cuenta = wa.reduce((m, c) => (c.broadcast ? { ...m, [c.broadcast]: (m[c.broadcast] || 0) + 1 } : m), {});
    const nombres = [...recientes.map((b) => b.nombre),
        ...Object.keys(cuenta).filter((b) => !recientes.some((r) => r.nombre === b)).sort((a, b) => cuenta[b] - cuenta[a])];
    const contestaron = delBroadcast ? delBroadcast.filter((c) => c.broadcast_contesto !== false).length : 0;
    return (
        <div className="cv-canales">
            <Segmented size="sm" label="Canal" value={filtro.canal || 'todos'}
                onChange={(v) => onCambiar({ ...filtro, canal: v === 'todos' ? null : v, ...(v === 'wa' ? {} : { broadcast: null, respuesta: null }) })}
                options={[
                    { value: 'todos', label: 'Todos', count: lista.length },
                    { value: 'ig', label: 'Instagram', count: lista.length - wa.length },
                    { value: 'wa', label: 'WhatsApp', count: wa.length },
                ]} />
            {filtro.canal === 'wa' && nombres.length > 0 && (
                <Select size="sm" label="Broadcast" value={filtro.broadcast || ''}
                    onChange={(v) => onCambiar({ ...filtro, broadcast: v || null, respuesta: null })}
                    options={[{ value: '', label: 'Todos los broadcasts' },
                        ...nombres.map((b) => ({ value: b, label: cuenta[b] ? `${b} · ${cuenta[b]}` : b }))]} />
            )}
            {filtro.canal === 'wa' && delBroadcast && (
                <Segmented size="sm" label="Respuesta al broadcast" value={filtro.respuesta || 'todos'}
                    onChange={(v) => onCambiar({ ...filtro, respuesta: v === 'todos' ? null : v })}
                    options={[
                        { value: 'todos', label: 'Todos', count: delBroadcast.length },
                        { value: 'si', label: 'Contestaron', count: contestaron },
                        { value: 'no', label: 'Sin contestar', count: delBroadcast.length - contestaron },
                    ]} />
            )}
        </div>
    );
}
