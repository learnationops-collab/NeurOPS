import { useState } from 'react';
import { Instagram } from 'lucide-react';
import { Button, FieldError, InputGroup } from '../../components/standard';
import BuscadorAnuncio from '../setter/agendas/BuscadorAnuncio';
import '../comercial/comercial.css';
import '../setter/agendas/misAgendas.css';

/** La decisión de una venta sin anuncio: elegir la palabra clave por la que llegó, o decir que no vino de una. */
const SinAnuncio = ({ caso, onAsignar, onDescartar }) => {
    const [elegido, setElegido] = useState(null);
    const [ig, setIg] = useState('');
    const [error, setError] = useState(null);
    const [enviando, setEnviando] = useState(false);
    const faltaIg = caso.pide_instagram && !ig.trim();

    const enviar = async (accion) => {
        setEnviando(true);
        setError(null);
        try {
            await accion();
        } catch (e) {
            setError(e.response?.data?.message || 'No se pudo guardar.');
            setEnviando(false);
        }
    };
    const asignar = (anuncio) => {
        if (enviando || !anuncio) return;
        if (faltaIg) { setError('Falta el Instagram: es con lo que Marketing encuentra su conversación.'); return; }
        enviar(() => onAsignar({
            ...(anuncio.id ? { ad_id: anuncio.id } : { palabra_clave: anuncio.keyword }),
            ...(caso.pide_instagram ? { instagram: ig } : {}),
        }));
    };

    return (
        <div className="cf-cerrar">
            {caso.pide_instagram && (
                <InputGroup prefix={<Instagram size={14} aria-hidden="true" />}>
                    <input value={ig} onChange={(e) => { setIg(e.target.value); setError(null); }}
                        placeholder="usuario de Instagram" aria-label={`Instagram de ${caso.persona}`}
                        autoComplete="off" spellCheck={false} disabled={enviando} />
                </InputGroup>
            )}
            <div className="dc-shell dc-shell--embebido cf-buscador">
                <div className="mis-agendas">
                    <BuscadorAnuncio anuncios={caso.anuncios} elegido={elegido} deshabilitado={enviando}
                        onElegir={(a) => { setElegido(a); setError(null); }} onConfirmar={asignar}
                        etiqueta="¿Por qué palabra clave llegó?" />
                </div>
            </div>
            {error && <FieldError>{error}</FieldError>}
            <div className="cf-acciones">
                <Button variant="primary" onClick={() => asignar(elegido)} disabled={enviando || !elegido || faltaIg}>
                    Asignar anuncio
                </Button>
                <Button onClick={() => enviar(onDescartar)} disabled={enviando}>No vino de un anuncio</Button>
            </div>
        </div>
    );
};

export default SinAnuncio;
