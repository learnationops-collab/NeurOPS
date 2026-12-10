import { useId, useRef, useState } from 'react';
import { Check, ClipboardPaste } from 'lucide-react';
import toast from 'react-hot-toast';
import { IconButton, InputGroup } from '../../../../components/standard';

const esLink = (texto) => /^https?:\/\/\S+$/i.test(texto);

/**
 * Un link (Meet, grupo de WhatsApp) con su botón de pegar: toma lo copiado, lo pone en el campo y el ícono pasa a
 * tilde. Si lo copiado no es un link no toca lo que había.
 */
const CampoLink = ({ rotulo, nombre, icono, valor, onChange, placeholder }) => {
    const id = useId();
    const [pegado, setPegado] = useState(false);
    const reloj = useRef(null);

    const pegar = async () => {
        let texto = '';
        try {
            texto = (await navigator.clipboard.readText()).trim();
        } catch {
            toast.error('El navegador no dejó leer lo copiado. Pegalo con Ctrl o ⌘ + V.');
            return;
        }
        if (!esLink(texto)) {
            toast.error('Lo copiado no es un link');
            return;
        }
        onChange(texto);
        setPegado(true);
        clearTimeout(reloj.current);
        reloj.current = setTimeout(() => setPegado(false), 1600);
    };

    return (
        <div className="nw-campo">
            <label className="t-rotulo" htmlFor={id}>{rotulo}</label>
            <InputGroup prefix={icono} invalid={Boolean(valor) && !esLink(valor.trim())}>
                <input id={id} name={nombre} type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder={placeholder}
                    value={valor} onChange={(e) => onChange(e.target.value)} />
                <IconButton size="sm" className="nw-pegar" data-pegado={pegado ? '1' : undefined} onClick={pegar}
                    label={pegado ? `${rotulo}: link pegado` : `Pegar el link de ${rotulo}`} data-tip={pegado ? undefined : 'Pegar'}
                    icon={pegado ? <Check aria-hidden="true" /> : <ClipboardPaste aria-hidden="true" />} />
            </InputGroup>
        </div>
    );
};

export default CampoLink;
