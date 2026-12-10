// «El chat ahora se llama Ágora» (ADR-W504, Academia ADR-335): a todo el equipo de Work, adquisición incluida, apenas
// entra, una sola vez. El visto lo guarda la Academia (el mismo de su AgoraIntro), así no sale de nuevo al abrir Ágora
// ni en la Academia. El isotipo entra, los aros laten y el nombre entra letra por letra. Escape, el fondo o «Entendido»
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
    const ok = useRef(null);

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
        const foco = setTimeout(() => ok.current?.focus(), 50);
        const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
        window.addEventListener('keydown', tecla);
        return () => { clearTimeout(foco); window.removeEventListener('keydown', tecla); };
    }, [estado, cerrar]);

    if (estado === 'oculto') return null;
    return (
        <div className={`aviso-agora${estado === 'saliendo' ? ' is-out' : ''}`} role="dialog" aria-modal="true" aria-labelledby="aviso-agora-titulo">
            <div className="aviso-agora__velo" onClick={() => cerrar()} />
            <div className="aviso-agora__card">
                <div className="aviso-agora__escena" aria-hidden="true">
                    <span className="aviso-agora__aro" />
                    <span className="aviso-agora__aro" style={{ '--d': '.9s' }} />
                    <span className="aviso-agora__aro" style={{ '--d': '1.8s' }} />
                    <IsoAgora size={120} titulo="" className="aviso-agora__logo" />
                </div>
                <p className="aviso-agora__antes">El chat ahora se llama</p>
                <h2 id="aviso-agora-titulo" className="aviso-agora__nombre" aria-label="Ágora">
                    {NOMBRE.map((l, i) => <span key={i} aria-hidden="true" style={{ '--i': i }}>{l}</span>)}
                </h2>
                <p className="aviso-agora__porque">En la antigua Grecia, el ágora era la plaza donde la ciudad se juntaba a conversar, decidir y hacer negocios. Esta es la nuestra.</p>
                <p className="aviso-agora__texto">Tus canales, mensajes y favoritos siguen ahí, al lado de tu avatar.</p>
                <div className="aviso-agora__acciones">
                    <button type="button" className="aviso-agora__btn aviso-agora__btn--main" onClick={() => cerrar(() => abrirChats())}>Abrir Ágora</button>
                    <button type="button" ref={ok} className="aviso-agora__btn" onClick={() => cerrar()}>Entendido</button>
                </div>
            </div>
        </div>
    );
}
