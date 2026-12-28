// Pasar a alguien de etapa (ADR-W677): la etapa es el control. En la tabla se elige en su columna; acá están las mismas
// etapas como botones, para el panel de la persona, las filas tildadas y la ventana de marcar con nota.
import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check, PowerOff, Sparkles, StickyNote, Users } from 'lucide-react';
import { IconButton, Modal, ModalHeader, TextArea, toast } from '../../components/standard';
import { GRUPO_WHATSAPP, TIPOS_OBJECION, destinosDe, elegiblesDe, etapaDe, objecionDe } from './modelo';

const copiar = (texto, aviso) => navigator.clipboard?.writeText(texto).then(() => toast(aviso, 'success'), () => toast('No se pudo copiar el link', 'error'));
export const copiarAgenda = (link) => copiar(window.location.origin + link, 'Link para agendar copiado');

/** Los dos links que se le mandan a la gente de Cash: el grupo de WhatsApp y la agenda propia (`link`, si está publicada). */
export function Links({ link, size }) {
    return (
        <>
            <IconButton size={size} label="Copiar el link del grupo de WhatsApp" data-tip="Copiar el link del grupo" icon={<Users size={16} aria-hidden="true" />} onClick={() => copiar(GRUPO_WHATSAPP, 'Link del grupo copiado')} />
            {link && <IconButton size={size} label="Copiar el link para agendar" data-tip="Copiar el link para agendar|El cash de quien agenda por ahí se cuenta en Stats." icon={<CalendarPlus size={16} aria-hidden="true" />} onClick={() => copiarAgenda(link)} />}
        </>
    );
}

/** El estado de un paso en curso: `[fase, correr]`. `fase` es null, 'yendo' o 'hecho'. */
export function useProceso() {
    const [fase, setFase] = useState(null);
    const vivo = useRef(true);
    useEffect(() => { vivo.current = true; return () => { vivo.current = false; }; }, []);
    const correr = async (paso) => {
        if (fase) return;
        setFase('yendo');
        try { await paso({ alHecho: () => vivo.current && setFase('hecho') }); } finally { if (vivo.current) setFase(null); }
    };
    return [fase, correr];
}

/** Las etapas como botones. Con una sola persona, la suya va marcada; volver a tocar «Seguimiento» suma un intento.
 *  `onPaso(etapa, { alHecho })`. */
export function Pasos({ casos, protocolo, onPaso }) {
    const [fase, correr] = useProceso();
    const [cual, setCual] = useState(null);
    const suya = casos.length === 1 ? casos[0].etapa : null;
    return (
        <div className="pt-pasos" role="group" aria-label="Pasar a">
            {(suya ? elegiblesDe(protocolo) : destinosDe(casos, protocolo)).map((id, i) => {
                const e = etapaDe(id), mia = fase && cual === id ? fase : undefined, actual = suya === id, otra = actual && id === 'seguimiento';
                return (
                    <button key={id} type="button" className="pt-paso" style={{ '--c': e.color, '--d': i * 30 + 'ms' }} data-fase={mia} aria-pressed={actual} aria-busy={mia === 'yendo' || undefined}
                        disabled={actual && !otra} data-tip={otra ? 'Sumar otro seguimiento' : undefined} onClick={() => { setCual(id); correr((op) => onPaso(id, op)); }}>
                        {mia === 'yendo' ? <i className="pt-rueda" aria-hidden="true" /> : mia === 'hecho' ? <Check size={15} className="pt-tic" aria-hidden="true" /> : <e.Icono size={15} aria-hidden="true" />}
                        {e.label}
                    </button>
                );
            })}
        </div>
    );
}

/** Si la objeción fue logística o de miedo; tocar la que ya está la saca, y si la puso la IA, la confirma.
 *  `onObjecion(casos, tipo | null)`. */
export function Objeciones({ caso, onObjecion }) {
    const suya = objecionDe(caso);
    return (
        <div className="pt-pasos" role="group" aria-label="Tipo de objeción">
            {TIPOS_OBJECION.map((o, i) => {
                const puesta = suya.id === o.id, ia = suya.de === o.id;
                return (
                    <button key={o.id} type="button" className={'pt-paso' + (ia ? ' pt-paso--ia' : '')} style={{ '--c': o.c, '--d': i * 30 + 'ms' }} aria-pressed={puesta || ia} data-tip={ia ? 'La clasificó la IA|Tocala para confirmarla o elegí la otra.' : puesta ? 'Sacar' : undefined} onClick={() => onObjecion([caso], puesta ? null : o.id)}>
                        <o.Icono size={15} aria-hidden="true" />{o.label}{ia && <Sparkles size={13} aria-label="IA" />}
                    </button>
                );
            })}
        </div>
    );
}

/**
 * La ventana de marcar con nota: se escribe qué pasó y se toca la etapa (tocar ya la marca). Apagar pide además el
 * motivo, que también marca al tocarlo. `paso`: 'apagado' si ya se eligió. `onMarcar(etapa, { nota, motivo })`.
 */
export function VentanaPaso({ casos, protocolo, paso = null, notaInicial = '', motivos, onMarcar, onCerrar }) {
    const [nota, setNota] = useState(notaInicial);
    const [apagando, setApagando] = useState(paso === 'apagado');
    const quien = casos.length > 1 ? `${casos.length} personas` : casos[0]?.nombre;
    const dar = async (etapa, motivo) => onMarcar(etapa, { nota: nota.trim() || undefined, ...(motivo ? { motivo } : {}) });
    return (
        <Modal onClose={onCerrar} className="pt-ventana" labelledBy="pt-ventana-t">
            <ModalHeader titleId="pt-ventana-t" icon={<span className="pt-ico-m" aria-hidden="true">{apagando ? <PowerOff size={17} /> : <StickyNote size={17} />}</span>}
                title={apagando ? '¿Por qué se apaga?' : 'Marcar con nota'} subtitle={quien} onClose={onCerrar} />
            <TextArea className="pt-ventana-nota" aria-label="Nota" name="nota" rows={3} maxLength={500} autoFocus={!apagando}
                placeholder={apagando ? 'Nota (opcional)…' : 'Qué pasó: no contestó, pidió que le escriban el lunes…'} value={nota} onChange={(e) => setNota(e.target.value)} />
            {apagando ? (
                <div className="pt-motivos">
                    {Object.entries(motivos || {}).map(([k, rotulo], i) => (
                        <button key={k} type="button" className="pt-motivo-op" style={{ '--d': i * 40 + 'ms' }} onClick={() => dar('apagado', k)}>{rotulo}</button>
                    ))}
                </div>
            ) : <Pasos casos={casos} protocolo={protocolo} onPaso={async (id) => (id === 'apagado' ? setApagando(true) : dar(id))} />}
        </Modal>
    );
}
