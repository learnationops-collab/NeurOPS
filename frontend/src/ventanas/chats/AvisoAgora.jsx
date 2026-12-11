// «El chat ahora se llama Ágora» (ADR-W504, Academia ADR-335): a todo el equipo de Work, adquisición incluida, apenas
// entra, una sola vez. El visto lo guarda la Academia (el mismo de su AgoraIntro), así no sale de nuevo al abrir Ágora
// ni en la Academia. El isotipo sube sobre el humo de marca, los aros laten y el nombre entra letra por letra. Escape, el fondo o «Entendido»
// lo cierran; «Abrir Ágora» lo cierra y abre la sección.
import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../../services/api';
import { IsoAgora } from '../../components/logos/LogosSistemas';
import { abrirChats } from './chats';
import './avisoAgora.css';

const SILENCIOSO = { skipBugReport: true };
const NOMBRE = [...'Ágora'];

export default function AvisoAgora() {
    const [estado, setEstado] = useState('oculto'); // oculto · visible · saliendo
    const tarjeta = useRef(null);

    useEffect(() => {
        let vivo = true;
        const t = setTimeout(() => {
            api.get('/chat/anuncio', SILENCIOSO)
                .then(({ data }) => { if (vivo && data?.mostrar) setEstado('visible'); })
                .catch(() => {});
        }, 1200);
        return () => { vivo = false; clearTimeout(t); };
    }, []);

    const cerrar = useCallback((luego) => {
        setEstado(e => (e === 'visible' ? 'saliendo' : e));
        api.post('/chat/anuncio', {}, SILENCIOSO).catch(() => {}).finally(() => {
            setEstado('oculto');
            if (luego) luego();
        });
    }, []);

    useEffect(() => {
        if (estado !== 'visible') return undefined;
        // El foco va a la tarjeta, no a un botón: con el mouse no aparece un anillo azul de entrada; con Tab, sí.
        const foco = setTimeout(() => tarjeta.current?.focus(), 50);
        const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
        window.addEventListener('keydown', tecla);
        return () => { clearTimeout(foco); window.removeEventListener('keydown', tecla); };
    }, [estado, cerrar]);

    if (estado === 'oculto') return null;
    // `ce-shell`: la clase que el reset global de index.css deja en paz (Inter 400 con !important en todo); sin ella
    // «Ágora» y los botones salían finitos. No tiene estilos propios.
    return (
        <div className={`aviso-agora ce-shell${estado === 'saliendo' ? ' is-out' : ''}`} role="dialog" aria-modal="true" aria-labelledby="aviso-agora-titulo">
            <div className="aviso-agora__velo" aria-hidden="true" onClick={() => cerrar()} />
            <div className="aviso-agora__card" ref={tarjeta} tabIndex={-1}>
                <span className="aviso-agora__humo" aria-hidden="true"><i /><i /><i /></span>
                <div className="aviso-agora__escena" aria-hidden="true">
                    <span className="aviso-agora__aro" />
                    <span className="aviso-agora__aro" style={{ '--d': '.44s' }} />
                    <IsoAgora size={104} titulo="" className="aviso-agora__logo" />
                </div>
                <h2 id="aviso-agora-titulo" className="aviso-agora__titulo">
                    <span className="aviso-agora__antes">El chat ahora se llama</span>
                    <span className="aviso-agora__nombre" aria-label="Ágora" translate="no">
                        {NOMBRE.map((l, i) => <span key={i} aria-hidden="true" style={{ '--i': i }}>{l}</span>)}
                    </span>
                </h2>
                <p className="aviso-agora__porque">Por la plaza griega donde todos se juntaban a conversar.</p>
                <div className="aviso-agora__acciones">
                    <button type="button" className="aviso-agora__btn aviso-agora__btn--main" onClick={() => cerrar(() => abrirChats())}>Abrir Ágora</button>
                    <button type="button" className="aviso-agora__btn" onClick={() => cerrar()}>Entendido</button>
                </div>
            </div>
        </div>
    );
}
