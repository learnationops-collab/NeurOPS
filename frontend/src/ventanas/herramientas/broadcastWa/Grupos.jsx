// Los grupos que dejó un broadcast (ADR-W539): quién tocó cada botón, a quién le llegó sin tocar nada y a quién no le
// llegó. A los de un botón se les manda un mensaje común mientras su ventana de 24 h siga abierta.
import { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { Button, Input, Modal, ModalHeader, TextArea, toast } from '../../../components/standard';
import api from '../../../services/api';
import { mensajeDe } from './useBroadcasts';

const HORA = new Intl.DateTimeFormat('es-AR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

function Hoja({ b, g, onClose, onMandado }) {
    const [texto, setTexto] = useState('{nombre}, ');
    const [titulo, setTitulo] = useState('');
    const [url, setUrl] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const mandar = () => {
        setOcupado(true);
        api.post(`/whatsapp/broadcasts/${b.id}/grupos/mandar`, { boton: g.clave, texto, titulo, url })
            .then((r) => { toast(`${r.data.en_cola} en cola: salen ahora`); onMandado(r.data.grupos); onClose(); })
            .catch((e) => toast(mensajeDe(e, 'No se pudo mandar'), 'error')).finally(() => setOcupado(false));
    };
    return (
        <Modal onClose={onClose} labelledBy="bwc-hoja-t">
            <ModalHeader icon={<Send aria-hidden="true" />} title={`Mandar a los ${g.en_ventana} que tocaron «${g.clave}»`} titleId="bwc-hoja-t"
                subtitle="Dentro de las 24 h, sin plantilla. {nombre} es el primer nombre de cada uno." onClose={onClose} />
            <TextArea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1024} />
            <span className="bwc-fila">
                <Input placeholder="Texto del botón (opcional)" value={titulo} maxLength={20} onChange={(e) => setTitulo(e.target.value)} style={{ width: 210 }} />
                <Input placeholder="https://… link del botón" value={url} onChange={(e) => setUrl(e.target.value)} style={{ flex: 1 }} />
            </span>
            <div className="bwc-fila bwc-fila--fin">
                <Button variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button variant="primary" icon={<Send />} disabled={ocupado || !texto.trim()} onClick={mandar}>Mandar a {g.en_ventana}</Button>
            </div>
        </Modal>
    );
}

export default function Grupos({ b }) {
    const [grupos, setGrupos] = useState(null);
    const [hoja, setHoja] = useState(null);
    const pedir = useCallback(() => api.get(`/whatsapp/broadcasts/${b.id}/grupos`).then((r) => setGrupos(r.data.grupos))
        .catch(() => setGrupos([])), [b.id]);
    useEffect(() => { pedir(); }, [pedir, b.conteo]);
    if (!grupos?.length) return null;
    return (
        <div className="bwc-bloque">
            <span className="bwz-lbl">Grupos que dejó · a los de un botón les podés mandar algo</span>
            <div className="bwc-grupos">
                {grupos.map((g) => (
                    <div key={g.clave} className="bwc-grupo" data-tipo={g.tipo}>
                        <span>
                            <b>{g.tipo === 'boton' ? `Tocaron «${g.clave}»` : g.tipo === 'nada' ? 'Les llegó y no tocaron nada' : 'WhatsApp no les entrega'}</b>
                            <small>{g.tipo === 'boton' ? (g.en_ventana ? `${g.en_ventana} con la ventana abierta hasta el ${HORA.format(new Date(g.cierra))}` : 'Ventana de 24 h cerrada: hace falta una plantilla')
                                : g.tipo === 'nada' ? 'Para escribirles hace falta una plantilla'
                                    : Object.entries(g.motivos || {}).map(([m, n]) => `${n} ${m}`).join(' · ') || 'Quedan afuera de los próximos envíos'}</small>
                        </span>
                        <b className="bwc-num">{g.n}</b>
                        {g.tipo === 'boton' ? <Button disabled={!g.en_ventana} onClick={() => setHoja(g)}>Mandarles algo</Button> : <span />}
                    </div>
                ))}
            </div>
            {hoja && <Hoja b={b} g={hoja} onClose={() => setHoja(null)} onMandado={setGrupos} />}
        </div>
    );
}
