// Lo que se puede marcar en un caso. El botón muestra el proceso: tilda y recién ahí la fila se mueve. En la tabla va
// solo el paso que toca (el resto se elige en la etapa) con «marcar con nota» al lado; en el panel, todos. El link del
// grupo de WhatsApp (ADR-W673) se copia desde el encabezado y desde el panel.
import { useEffect, useRef, useState } from 'react';
import { Check, Link2, PowerOff, StickyNote } from 'lucide-react';
import { Button, IconButton, Modal, ModalHeader, TextArea, toast } from '../../components/standard';
import { ACCIONES, GRUPO_WHATSAPP, accionesDe, accionesEnComun } from './modelo';

const iconoDe = (clave, s = 15) => { const { Icono } = ACCIONES[clave]; return <Icono size={s} aria-hidden="true" />; };
export const copiarGrupo = () => navigator.clipboard?.writeText(GRUPO_WHATSAPP).then(() => toast('Link del grupo copiado', 'success'), () => toast('No se pudo copiar el link', 'error'));
const CON_LINK = ['seguimiento', 'propuesta', 'mensual'];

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

/** `onPaso(clave, { alHecho, nota, conNota })`: contacto, seguir, respondio, grupo, acepto, rechazo, reabrio o apago
 *  (pide motivo). `nota`: lo escrito en el panel viaja con el paso. `conNota`: abre la ventana para escribirla antes. */
export default function Acciones({ caso, protocolo, onPaso, grande = false, nota = '' }) {
    const claves = accionesDe(caso, protocolo);
    const [fase, correr] = useProceso();
    const [cual, setCual] = useState(null);
    if (!claves.length) return null;
    const parar = (e) => e.stopPropagation();
    const dar = (clave) => { setCual(clave); correr((op) => onPaso(clave, { ...op, nota: nota.trim() || undefined })); };
    const conLink = protocolo === 'cash' && CON_LINK.includes(caso.etapa);
    return (
        <div className={'pt-acc' + (grande ? ' pt-acc--grande' : '')} onClick={parar} onKeyDown={parar} role="group" aria-label="Pasos">
            {(grande ? claves : claves.slice(0, 1)).map((clave, i) => {
                const def = ACCIONES[clave], mia = fase && cual === clave ? fase : undefined;
                return (
                    <Button key={clave} variant={grande && i === 0 ? 'primary' : 'secondary'} size={grande ? 'md' : 'sm'} className="pt-paso" data-fase={mia} aria-busy={mia === 'yendo' || undefined}
                        icon={mia === 'yendo' ? <i className="pt-rueda" aria-hidden="true" /> : mia === 'hecho' ? <Check size={15} className="pt-tic" aria-hidden="true" /> : iconoDe(clave)}
                        data-tip={grande ? undefined : def.tip} onClick={() => dar(clave)}>
                        {def.label}
                    </Button>
                );
            })}
            {!grande && <IconButton size="sm" className="pt-con-nota" label="Marcar con nota" data-tip="Marcar con nota|Escribí qué pasó antes de marcar el paso." icon={<StickyNote size={15} aria-hidden="true" />} onClick={() => onPaso(null, { conNota: true })} />}
            {grande && conLink && <Button variant="secondary" size="md" icon={<Link2 size={15} aria-hidden="true" />} onClick={copiarGrupo}>Link del grupo</Button>}
        </div>
    );
}

/**
 * La ventana de un paso con nota: se escribe qué pasó y se toca el paso (tocar ya lo marca). Apagar pide además el
 * motivo, que también marca al tocarlo. `paso`: 'apago' si ya se eligió apagar; si no, se ofrecen los pasos posibles.
 * `onMarcar(clave, { nota, motivo })`.
 */
export function VentanaPaso({ casos, protocolo, paso = null, notaInicial = '', motivos, onMarcar, onCerrar }) {
    const [nota, setNota] = useState(notaInicial);
    const [apagando, setApagando] = useState(paso === 'apago');
    const claves = accionesEnComun(casos, protocolo);
    const quien = casos.length > 1 ? `${casos.length} personas` : casos[0]?.nombre;
    const dar = (clave, motivo) => onMarcar(clave, { nota: nota.trim() || undefined, ...(motivo ? { motivo } : {}) });
    return (
        <Modal onClose={onCerrar} className="pt-ventana" labelledBy="pt-ventana-t">
            <ModalHeader titleId="pt-ventana-t" icon={<span className="pt-ico-m" aria-hidden="true">{apagando ? <PowerOff size={17} /> : <StickyNote size={17} />}</span>}
                title={apagando ? '¿Por qué se apaga?' : 'Marcar con nota'} subtitle={quien} onClose={onCerrar} />
            <TextArea className="pt-ventana-nota" aria-label="Nota" name="nota" rows={3} maxLength={500} autoFocus={!apagando}
                placeholder={apagando ? 'Nota (opcional)…' : 'Qué pasó: no contestó, pidió que le escriban el lunes…'} value={nota} onChange={(e) => setNota(e.target.value)} />
            {apagando ? (
                <div className="pt-motivos">
                    {Object.entries(motivos || {}).map(([k, rotulo], i) => (
                        <button key={k} type="button" className="pt-motivo-op" style={{ '--d': i * 40 + 'ms' }} onClick={() => dar('apago', k)}>{rotulo}</button>
                    ))}
                </div>
            ) : claves.length ? (
                <div className="pt-ventana-pasos">
                    {claves.map((clave, i) => (
                        <Button key={clave} variant={i === 0 ? 'primary' : 'secondary'} icon={iconoDe(clave)} style={{ '--d': i * 40 + 'ms' }}
                            onClick={() => (clave === 'apago' ? setApagando(true) : dar(clave))}>{ACCIONES[clave].label}</Button>
                    ))}
                </div>
            ) : <p className="pt-ventana-nada">Están en etapas distintas: no hay un paso en común.</p>}
        </Modal>
    );
}
