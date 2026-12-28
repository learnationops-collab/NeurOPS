// Una plantilla como le llega a la persona, en su WhatsApp.
import { Ico, TextoWa } from '../piezas';
import { conEjemplos } from './partes';
import { BOTONES } from './plantillas/ficha';
import { ENCABEZADOS } from './revisar';

/** `texto`: el que se muestra en vez del de sus ejemplos. */
export default function VistaPlantilla({ X, texto = conEjemplos(X), hora = '09:00' }) {
    const archivo = X.arch && `/api/whatsapp/archivos/${X.arch.id}`;
    return (
        <div className="wb sc">
            <p className="gl in k-min">
                {X.enc === 'imagen' && archivo && <img className="k-med" src={archivo} alt="" />}
                {X.enc === 'video' && archivo && <video className="k-med" src={archivo} controls muted playsInline />}
                {!['no', 'texto'].includes(X.enc) && (!archivo || X.enc === 'doc') && <span className="k-med k-sin"><Ico de={ENCABEZADOS[X.enc][1]} />{X.enc === 'doc' && X.arch && <small className="el">{X.arch.nombre}</small>}</span>}
                {X.enc === 'texto' && X.et && <b className="k-enc">{X.et}</b>}
                {X.tx ? <TextoWa texto={texto} /> : 'Escribí el mensaje…'}
                {X.pie && <span className="k-piewa">{X.pie}</span>}
                <time>{hora}</time>
            </p>
            {X.bt.length > 0 && <div className="wbt">{X.bt.map((b, i) => <span key={i} className="f"><Ico de={(BOTONES[b.tipo] || BOTONES.resp)[1]} s />{b.t || 'Botón sin texto'}</span>)}</div>}
        </div>
    );
}
