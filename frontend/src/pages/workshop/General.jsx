// General: cuánto falta, el próximo mensaje, la pista de la semana y los links (maqueta «A Pista»).
import { AlertTriangle, Check, Copy, ExternalLink, Users } from 'lucide-react';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';
import { useWk } from './contexto';
import { Boton, Ico } from './piezas';
import Pista from './Pista';
import { partesDe, useAhora } from './datos/tiempo';
import { copiarYAbrir } from './datos/useMensajes';
import { ZONA_TALLER, horaEn } from './datos/useWorkshopDari';
import { diaLargo } from './datos/guion';
import { abrir, copiar, corto, linksDe } from './datos/links';

function Cuenta({ inicio, enVivo }) {
    const ahora = useAhora(1000);
    if (!inicio) return <p className="cu cu--txt">Sin hora</p>;
    const falta = Date.parse(inicio) - ahora;
    if (falta <= 0 && !enVivo) return <p className="cu cu--txt">Terminó</p>;
    return (
        <p className="cu" role="timer" aria-live="off" aria-label={enVivo ? 'Tiempo de clase' : 'Falta para la clase'}>
            {partesDe(Math.abs(falta)).map(([n, u]) => [<span key={u}>{n}</span>, <small key={`${u}u`}>{u}</small>])}
        </p>
    );
}

function Proximo() {
    const { guion, mensajes, enVivo, vivo, ir, verMensaje } = useWk();
    const m = guion.find((x) => x.falta);
    if (enVivo) {
        const pasada = vivo?.anterior?.n;
        return (
            <div className="pn prox">
                <div><p className="f mg sm"><span className="k-pt" />En vivo</p><p className="el prox-t">{vivo ? `${vivo.dentro} en la sala` : 'La clase empezó'}</p>{pasada != null && <p className="t2 sm">{pasada} la clase pasada a esta altura</p>}</div>
                <Boton tono="p" Icono={Users} onClick={() => ir('vivo')}>Ver la sala</Boton>
            </div>
        );
    }
    if (!m) {
        return <div className="pn prox"><div><p className="f ok sm"><Ico de={Check} s />Grupos</p><p className="el prox-t">{guion.length ? 'Todo mandado' : 'Sin mensajes'}</p></div><Boton onClick={() => ir('mensajes')}>Ver</Boton></div>;
    }
    return (
        <div className="pn prox">
            <div><p className={`f ${m.color} sm`}><span className="k-pt" />{m.estado}</p><p className="el prox-t" title={m.titulo}>{m.titulo}</p></div>
            <Boton onClick={() => verMensaje(m.id)}>Ver</Boton>
            <Boton tono="p" Icono={Copy} onClick={() => { copiarYAbrir(m, mensajes.variables); verMensaje(m.id); }}>Copiar y abrir</Boton>
        </div>
    );
}

function LinksRapidos() {
    const { datos } = useWk();
    const links = linksDe(datos).slice(0, 4);   // los de la clase; los de agenda están en Links
    return (
        <section className="lks" style={{ '--n': links.length }} aria-label="Links activos">
            {links.map((l) => (
                <div key={l.nombre} className="pn lk">
                    <span className="cam" data-tip={`${l.nombre}|${l.estado}`}><Ico de={l.mal ? AlertTriangle : Check} className={l.mal ? 'wa' : 'ok'} titulo={l.estado} /></span>
                    <div><p className="el">{l.nombre}</p><p className={`sm el ${l.mal ? 'wa' : 't2'}`}>{l.mal ? l.corto || l.estado : corto(l.url)}</p></div>
                    {l.url && <Boton tono="g" Icono={Copy} etiqueta={`Copiar ${l.nombre}`} onClick={() => copiar(l.url)} />}
                    {l.url && <Boton tono="g" Icono={ExternalLink} etiqueta={`Abrir ${l.nombre}`} onClick={() => abrir(l.url)} />}
                </div>
            ))}
        </section>
    );
}

export default function General() {
    const { taller, enVivo } = useWk();
    return (
        <main className="main gA">
            <section className="hero">
                <div className="f fw hero-c">
                    <Cuenta inicio={taller.inicio_at} enVivo={enVivo} />
                    <div className="hero-f">
                        <p>{diaLargo(taller.date)}</p>
                        {taller.inicio_at && (
                            <div className="f">
                                <span className="f" data-tip="Hora de Brasil"><Bandera c="BR" /><b>{horaEn(taller.inicio_at, ZONA_TALLER)}</b></span>
                                <span className="f t2" data-tip="Hora de Venezuela"><Bandera c="VE" /><b>{horaEn(taller.inicio_at, 'America/Caracas')}</b></span>
                            </div>
                        )}
                    </div>
                </div>
                <Proximo />
            </section>
            <Pista />
            <LinksRapidos />
        </main>
    );
}
