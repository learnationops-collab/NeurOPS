import { useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconButton } from '../../../../../components/standard';
import { ocultarMontos, useMontosOcultos } from './montos';

/** El ojito que tapa todos los montos de Finanzas, junto al título de cada vista. */
const Ojito = () => {
    const ocultos = useMontosOcultos();
    // Los campos con montos no pasan por `verMonto`: los tapa el CSS (`data-montos`, finanzasApp.css).
    useEffect(() => {
        const raiz = document.documentElement;
        raiz.dataset.montos = ocultos ? 'ocultos' : 'visibles';
        return () => { raiz.dataset.montos = 'visibles'; };
    }, [ocultos]);
    const rotulo = ocultos ? 'Mostrar montos' : 'Ocultar montos';
    return (
        <IconButton className="fz-ojito" icon={ocultos ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            label={rotulo} title={rotulo} data-on={ocultos || undefined} onClick={() => ocultarMontos(!ocultos)} />
    );
};

export default Ojito;
