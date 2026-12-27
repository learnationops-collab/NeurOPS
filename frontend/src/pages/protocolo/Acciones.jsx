// Lo que se puede marcar en un caso: el paso que toca con su nombre y el resto en íconos (en el panel, todos con nombre).
// Apagar pide el motivo en una ventana: tocar uno ya lo apaga. En Cash, durante la propuesta va también el link del
// grupo de WhatsApp para copiar: el proceso termina cuando la persona entra (ADR-W673).
import { Button, IconButton, Modal, ModalHeader, toast } from '../../components/standard';
import { Link2, PowerOff } from 'lucide-react';
import { ACCIONES, GRUPO_WHATSAPP, accionesDe } from './modelo';

const iconoDe = (clave, s = 15) => {
    const { Icono } = ACCIONES[clave];
    return <Icono size={s} aria-hidden="true" />;
};
const copiarGrupo = () => navigator.clipboard.writeText(GRUPO_WHATSAPP).then(() => toast('Link del grupo copiado', 'success'), () => toast('No se pudo copiar el link', 'error'));

/** `onPaso(clave)`: contacto, seguir, respondio, grupo, acepto, rechazo, reabrio o apago (pide motivo). */
export default function Acciones({ caso, protocolo, onPaso, grande = false, ocupado = false }) {
    const claves = accionesDe(caso, protocolo);
    if (!claves.length) return null;
    const parar = (e) => e.stopPropagation();
    const conLink = protocolo === 'cash' && ['seguimiento', 'propuesta', 'mensual'].includes(caso.etapa);
    return (
        <div className={'pt-acc' + (grande ? ' pt-acc--grande' : '')} onClick={parar} onKeyDown={parar} role="group" aria-label="Pasos">
            {claves.map((clave, i) => {
                const def = ACCIONES[clave];
                if (grande || i === 0) {
                    return (
                        <Button key={clave} variant={i === 0 ? 'primary' : 'secondary'} size={grande ? 'md' : 'sm'} icon={iconoDe(clave)} disabled={ocupado}
                            data-tip={grande ? undefined : def.tip} onClick={() => onPaso(clave)}>
                            {def.label}
                        </Button>
                    );
                }
                return <IconButton key={clave} size="sm" label={def.label} data-tip={def.tip} icon={iconoDe(clave)} disabled={ocupado} onClick={() => onPaso(clave)} />;
            })}
            {conLink && (grande
                ? <Button variant="secondary" size="md" icon={<Link2 size={15} aria-hidden="true" />} onClick={copiarGrupo}>Link del grupo</Button>
                : <IconButton size="sm" label="Copiar el link del grupo" data-tip="Copiar el link del grupo de WhatsApp" icon={<Link2 size={15} aria-hidden="true" />} onClick={copiarGrupo} />)}
        </div>
    );
}

/** El motivo del apagado. `motivos`: {clave: rótulo} del servidor. */
export function ElegirMotivo({ motivos, cuantos, nombre, onElegir, onCerrar, ocupado }) {
    return (
        <Modal onClose={onCerrar} className="pt-motivo" labelledBy="pt-motivo-t">
            <ModalHeader titleId="pt-motivo-t" icon={<span className="pt-ico-m" aria-hidden="true"><PowerOff size={17} /></span>}
                title="¿Por qué se apaga?" subtitle={cuantos > 1 ? `${cuantos} personas` : nombre} onClose={onCerrar} />
            <div className="pt-motivos">
                {Object.entries(motivos || {}).map(([k, rotulo], i) => (
                    <button key={k} type="button" className="pt-motivo-op" style={{ '--d': i * 40 + 'ms' }} disabled={ocupado} onClick={() => onElegir(k)}>{rotulo}</button>
                ))}
            </div>
        </Modal>
    );
}
