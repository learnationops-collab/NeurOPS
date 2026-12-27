// Lo que se puede marcar en un caso: el paso que toca con su nombre y el resto en íconos (en el panel, todos con nombre).
// Apagar pide el motivo en una ventana: tocar uno ya lo apaga.
import { Button, IconButton, Modal, ModalHeader } from '../../components/standard';
import { IsoThalamus } from '../../components/logos/LogosSistemas';
import { PowerOff } from 'lucide-react';
import { ACCIONES, accionesDe } from './modelo';

const iconoDe = (clave, s = 15) => {
    if (clave === 'agendar') return <IsoThalamus size={s + 3} titulo="" aria-hidden="true" />;
    const { Icono } = ACCIONES[clave];
    return <Icono size={s} aria-hidden="true" />;
};

/** `onPaso(clave)`: contacto, seguir, respondio, acepto, rechazo, reabrio, apago (pide motivo) o agendar. */
export default function Acciones({ caso, onPaso, grande = false, ocupado = false }) {
    const claves = accionesDe(caso);
    if (!claves.length) return null;
    const parar = (e) => e.stopPropagation();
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
