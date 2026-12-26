// El mensaje elegido, como se ve en WhatsApp (ADR-W650): se copia, se abre el grupo, se marca y se edita ahí mismo.
// Al editar se elige si cambia solo en esta clase o también en las que vienen.
import { Fragment, useState } from 'react';
import { AlertTriangle, Copy } from 'lucide-react';
import { Button, Input, Segmented, Select, TextArea, toast } from '../../../components/standard';
import { LANDING_EVENTO } from '../../../pages/admin/workshop/nuevo/zonas';
import { copiarYAbrir, GRUPOS, textoFinal } from './useMensajes';
import { horaEn, mensajeDe, ZONA_TALLER } from './useWorkshopDari';

const ALCANCES = [{ value: 'esta', label: 'Solo esta clase' }, { value: 'todas', label: 'Esta y las que vienen' }];
const A_QUIEN = { nuevos: 'Al grupo de nuevos', antiguos: 'Al grupo de antiguos', ambos: 'A los dos grupos' };

/** *negrita* como en WhatsApp. */
const conNegritas = (texto) => texto.split(/(\*[^*\n]+\*)/g).map((p, i) => (
    /^\*[^*\n]+\*$/.test(p) ? <b key={i}>{p.slice(1, -1)}</b> : <Fragment key={i}>{p}</Fragment>
));

function Editor({ m, editar, onListo }) {
    const [f, setF] = useState({ titulo: m.titulo, hora: m.hora, grupo: m.grupo, texto: m.texto });
    const [alcance, setAlcance] = useState('esta');
    const [ocupado, setOcupado] = useState(false);
    const poner = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
    const guardar = () => {
        setOcupado(true);
        editar(m.id, { ...f, todas: alcance === 'todas' })
            .then(() => { toast(alcance === 'todas' ? 'Guardado en esta clase y en las que vienen' : 'Guardado en esta clase', 'success'); onListo(); })
            .catch((e) => { toast(mensajeDe(e, 'No se pudo guardar'), 'error'); setOcupado(false); });
    };
    return (
        <div className="tb-editor">
            <Input aria-label="Título" maxLength={80} value={f.titulo} onChange={(e) => poner('titulo')(e.target.value)} />
            <div className="tb-linea">
                <Input type="time" aria-label="Hora de Brasil" value={f.hora} onChange={(e) => poner('hora')(e.target.value)} />
                <span className="tb-nota">de Brasil</span>
                <Select size="sm" label="Grupo" value={f.grupo} options={GRUPOS} onChange={poner('grupo')} />
            </div>
            <TextArea aria-label="Texto" value={f.texto} placeholder="Lo que se pega en el grupo" onChange={(e) => poner('texto')(e.target.value)} />
            <p className="tb-nota">Para la hora escribí {'{horas}'}: pone la de cada país y se corrige sola si la clase se mueve. También {'{fecha}'}, {'{meet}'} y {'{grupo}'}.</p>
            <div className="tb-linea">
                <Segmented size="sm" label="Dónde se guarda" value={alcance} options={ALCANCES} onChange={setAlcance} />
                <span className="tb-sp" />
                <Button variant="ghost" onClick={onListo}>Cancelar</Button>
                <Button variant="primary" disabled={ocupado || !f.titulo.trim() || !f.hora} onClick={guardar}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>
            </div>
        </div>
    );
}

function Links({ taller }) {
    const copiar = (url) => navigator.clipboard.writeText(url)
        .then(() => toast('Link copiado', 'success')).catch(() => toast('No se pudo copiar', 'error'));
    const links = [['Landing', LANDING_EVENTO], ['Grupo de nuevos', taller.whatsapp_url], ['Grupo de antiguos', taller.whatsapp_url_antiguos], ['Meet', taller.meet_url]];
    return (
        <div className="tb-links">
            <span className="tb-nota">Copiar el link</span>
            {links.filter(([, url]) => url).map(([nombre, url]) => <Button key={nombre} variant="ghost" icon={<Copy />} title={url} onClick={() => copiar(url)}>{nombre}</Button>)}
        </div>
    );
}

export default function Escenario({ taller, m, problema, mensajes, editando, setEditando }) {
    const variables = mensajes.datos?.variables;
    const marcar = () => mensajes.marcar(m.id, !m.enviado_at).catch((e) => toast(mensajeDe(e, 'No se pudo marcar'), 'error'));
    const texto = m ? textoFinal(m, variables) : '';
    return (
        <section className="tb-esc">
            {!m && <p className="tb-vacio">No quedan mensajes por mandar. Tocá uno de la lista para verlo.</p>}
            {m && (editando ? <Editor key={m.id} m={m} editar={mensajes.editar} onListo={() => setEditando(false)} /> : (
                <>
                    <div className="tb-esc-cab">
                        <h2>{m.titulo}</h2>
                        <p>{A_QUIEN[m.grupo]}, {m.enviado_at ? `enviado a las ${horaEn(m.enviado_at, ZONA_TALLER)}` : `a las ${m.hora} de Brasil`}</p>
                    </div>
                    {problema && <p className="tb-problema"><AlertTriangle aria-hidden="true" /> Este mensaje {problema.motivo}.</p>}
                    <div className="tb-chat">
                        {texto ? <p className="tb-globo">{conNegritas(texto)}<time>{m.hora}</time></p> : <p className="tb-vacio">Todavía no tiene texto.</p>}
                    </div>
                    <div className="tb-linea">
                        <Button size="md" variant={m.enviado_at ? 'secondary' : 'primary'} icon={<Copy />} disabled={!texto} onClick={() => copiarYAbrir(m, variables)}>Copiar y abrir el grupo</Button>
                        <Button size="md" onClick={marcar}>{m.enviado_at ? 'Desmarcar' : 'Ya lo mandé'}</Button>
                        <Button size="md" variant="ghost" onClick={() => setEditando(true)}>Editar</Button>
                    </div>
                </>
            ))}
            <Links taller={taller} />
        </section>
    );
}
