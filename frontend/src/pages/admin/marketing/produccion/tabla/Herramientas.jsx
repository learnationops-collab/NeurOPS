import { useState } from 'react';
import { Search } from 'lucide-react';
import { IconButton, Input } from '../../../../../components/standard';

/** La lupa de la cabecera: al tocarla se abre el campo, y se cierra sola si queda vacío. */
export function Buscador({ valor, onCambio, placeholder = 'Buscar en guiones, hooks y CTA' }) {
    const [abierto, setAbierto] = useState(false);
    if (!abierto && !valor) return <IconButton label="Buscar" icon={<Search size={17} aria-hidden="true" />} onClick={() => setAbierto(true)} />;
    return (
        <Input autoFocus className="prd-busca" placeholder={placeholder} aria-label="Buscar" value={valor}
            onChange={(e) => onCambio(e.target.value)} onBlur={() => setAbierto(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') { onCambio(''); setAbierto(false); } }} />
    );
}
